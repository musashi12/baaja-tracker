import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import {
  CATEGORIES,
  IMPACT_META,
  LAW_METADATA,
  PROJECTS_CATALOG,
  STATUTES,
  type EnrichedProject,
  type FederalFiling,
  type SyncStatus,
} from '../../shared/baajaCatalog.js';
import {
  CSV_COLUMNS,
  buildRssFeed,
  computeStats,
  createExportsRouter,
  escapeCsvCell,
  escapeXml,
  filterRssFeed,
  projectsToCsv,
} from '../src/routes/exports.js';
import { handleChatQuery } from '../src/chat.js';

function isWithinUsBounds([lng, lat]: [number, number]): boolean {
  // Contiguous U.S. (including offshore Atlantic/Gulf/Pacific projects)
  const inContiguousUs = lng >= -126 && lng <= -66 && lat >= 24 && lat <= 50;
  // Alaska
  const inAlaska = lng >= -180 && lng <= -129 && lat >= 51 && lat <= 72;
  // Hawaii
  const inHawaii = lng >= -161 && lng <= -154 && lat >= 18.5 && lat <= 22.5;
  return inContiguousUs || inAlaska || inHawaii;
}

/**
 * Minimal RFC-4180 CSV parser used by tests to validate generated CSV structure.
 */
function parseCsv(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csv.length; i += 1) {
    const ch = csv[i];
    if (inQuotes) {
      if (ch === '"') {
        if (csv[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (csv[i + 1] === '\n') {
        i += 1;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (inQuotes) {
    throw new Error('Unterminated quoted field in CSV');
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

describe('BAAJA Catalog Integrity', () => {
  it('has unique project IDs across the entire catalog', () => {
    const ids = PROJECTS_CATALOG.map((p) => p.id);
    const uniqueIds = new Set(ids);
    assert.ok(PROJECTS_CATALOG.length > 0, 'Catalog must not be empty');
    assert.equal(uniqueIds.size, ids.length, 'Duplicate project IDs found');
  });

  it('has valid U.S. coordinates (including Alaska & Hawaii bounds) for all projects and routes', () => {
    for (const project of PROJECTS_CATALOG) {
      assert.equal(
        project.coordinates.length,
        2,
        `${project.id} must have [lng, lat] coordinates`
      );
      assert.ok(
        isWithinUsBounds(project.coordinates),
        `${project.id} coordinates [${project.coordinates.join(', ')}] out of U.S. bounds`
      );

      if (project.routeCoordinates) {
        for (const pt of project.routeCoordinates) {
          assert.ok(
            isWithinUsBounds(pt),
            `${project.id} route point [${pt.join(', ')}] out of U.S. bounds`
          );
        }
      }
    }
  });

  it('references only valid STATUTES keys and has non-empty states for every project', () => {
    const validStatutes = new Set(Object.keys(STATUTES));
    const validCategories = new Set(CATEGORIES.map((c) => c.id));
    const validImpacts = new Set(Object.keys(IMPACT_META));

    for (const project of PROJECTS_CATALOG) {
      assert.ok(
        project.states.length > 0,
        `${project.id} must have at least one state`
      );
      for (const st of project.states) {
        assert.match(
          st,
          /^[A-Z]{2}$/,
          `${project.id} has invalid state code: ${st}`
        );
      }

      assert.ok(
        project.statutes.length > 0,
        `${project.id} must reference at least one statute`
      );
      for (const statuteId of project.statutes) {
        assert.ok(
          validStatutes.has(statuteId),
          `${project.id} references unknown statute key: ${statuteId}`
        );
      }

      assert.ok(
        validCategories.has(project.category),
        `${project.id} has unknown category: ${project.category}`
      );
      assert.ok(
        validImpacts.has(project.impactType),
        `${project.id} has unknown impactType: ${project.impactType}`
      );
    }
  });
});

describe('Exports Router & Formatting (CSV, JSON, RSS, Stats)', () => {
  const sampleFilings: FederalFiling[] = [
    {
      documentNumber: '2026-99001',
      title: 'Notice of EIS & "Fast-Track" Review <FERC> for Grain Belt Express',
      type: 'Notice',
      publicationDate: '2026-12-20',
      agency: 'Federal Energy Regulatory Commission & DOE',
      htmlUrl: 'https://www.federalregister.gov/d/2026-99001?a=1&b=2',
      abstract: "Review covering <NEPA> & 'Title IV' permitting rules.",
      matchedProjectId: 'grain-belt-express',
      matchedProjectName: 'Grain Belt Express (Phase 1 & 2)',
    },
    {
      documentNumber: '2026-88002',
      title: 'CP2 LNG & Expansion Supplement',
      type: 'Notice',
      publicationDate: '2026-12-18',
      agency: 'Commerce Department',
      htmlUrl: 'https://www.federalregister.gov/d/2026-88002',
      abstract: null,
      matchedProjectId: 'cp2-lng',
      matchedProjectName: 'CP2 LNG & Expansion',
    },
  ];

  const enrichedProjects: EnrichedProject[] = PROJECTS_CATALOG.map((p) => ({
    ...p,
    liveFilings: sampleFilings.filter((f) => f.matchedProjectId === p.id),
  }));

  const syncStatus: SyncStatus = {
    lastSyncedAt: '2026-12-29T17:00:00.000Z',
    source: 'Federal Register Official API (federalregister.gov)',
    feedCount: sampleFilings.length,
    matchedProjectsCount: 2,
    isSyncing: false,
    lastError: null,
  };

  let server: Server;
  let baseUrl: string;

  before(async () => {
    const app = express();
    app.use(
      createExportsRouter({
        getEnrichedProjects: () => enrichedProjects,
        getFeed: () => sampleFilings,
        getSyncStatus: () => syncStatus,
      })
    );

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('escapes commas, double quotes, and newlines per RFC-4180', () => {
    assert.equal(escapeCsvCell('plain'), 'plain');
    assert.equal(escapeCsvCell('a, b'), '"a, b"');
    assert.equal(escapeCsvCell('He said "hi"'), '"He said ""hi"""');
    assert.equal(escapeCsvCell('line1\nline2'), '"line1\nline2"');
    assert.equal(escapeCsvCell(null), '');

    const csv = projectsToCsv(enrichedProjects);
    const rows = parseCsv(csv);
    assert.equal(rows.length, PROJECTS_CATALOG.length + 1);
    assert.deepEqual(rows[0], [...CSV_COLUMNS]);

    // Verify a project with quotes in impactSummary & commas in scale round-trips cleanly
    const alignedRow = rows.find((r) => r[0] === 'aligned-phoenix-pa');
    assert.ok(alignedRow, 'Expected aligned-phoenix-pa row');
    assert.ok(
      alignedRow[10].includes('"and"'),
      'Quoted phrase in impactSummary should round-trip properly'
    );
    assert.equal(alignedRow[6], '2,000 MW (2 GW) Load');

    // Verify live filing columns are populated for matched project
    const gbeRow = rows.find((r) => r[0] === 'grain-belt-express');
    assert.ok(gbeRow, 'Expected grain-belt-express row');
    assert.equal(gbeRow[12], '2026-12-20');
    assert.equal(gbeRow[13], '2026-99001');
    assert.equal(
      gbeRow[14],
      'https://www.federalregister.gov/d/2026-99001?a=1&b=2'
    );
  });

  it('serves GET /api/export/projects.csv with proper headers and state/category/impact filtering', async () => {
    const allRes = await fetch(`${baseUrl}/api/export/projects.csv`);
    assert.equal(allRes.status, 200);
    assert.equal(
      allRes.headers.get('content-type'),
      'text/csv; charset=utf-8'
    );
    assert.equal(
      allRes.headers.get('content-disposition'),
      'attachment; filename="baaja-projects.csv"'
    );
    const allRows = parseCsv(await allRes.text());
    assert.equal(allRows.length, PROJECTS_CATALOG.length + 1);

    const nvMiningRes = await fetch(
      `${baseUrl}/api/export/projects.csv?state=nv&category=mining`
    );
    assert.equal(nvMiningRes.status, 200);
    const nvMiningRows = parseCsv(await nvMiningRes.text());
    const expectedNvMining = PROJECTS_CATALOG.filter(
      (p) => p.states.includes('NV') && p.category === 'mining'
    );
    assert.equal(nvMiningRows.length, expectedNvMining.length + 1);
    for (const row of nvMiningRows.slice(1)) {
      assert.equal(row[3], 'mining');
      assert.ok(row[5].includes('NV'));
    }

    const impactRes = await fetch(
      `${baseUrl}/api/export/projects.csv?impact=new-rules`
    );
    const impactRows = parseCsv(await impactRes.text());
    const expectedNewRules = PROJECTS_CATALOG.filter(
      (p) => p.impactType === 'new-rules'
    );
    assert.equal(impactRows.length, expectedNewRules.length + 1);
  });

  it('serves GET /api/export/projects.json with required metadata and filtering', async () => {
    const res = await fetch(
      `${baseUrl}/api/export/projects.json?category=transmission`
    );
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      generatedAt: string;
      publicLaw: string;
      count: number;
      projects: EnrichedProject[];
    };

    const expected = PROJECTS_CATALOG.filter(
      (p) => p.category === 'transmission'
    );
    assert.ok(!Number.isNaN(Date.parse(body.generatedAt)));
    assert.equal(body.publicLaw, LAW_METADATA.publicLaw);
    assert.equal(body.count, expected.length);
    assert.equal(body.projects.length, expected.length);
  });

  it('generates well-formed, XML-escaped RSS 2.0 at GET /api/feed.xml', async () => {
    assert.equal(
      escapeXml(`A & B <tag> "q" 's'`),
      'A &amp; B &lt;tag&gt; &quot;q&quot; &apos;s&apos;'
    );

    const res = await fetch(`${baseUrl}/api/feed.xml`);
    assert.equal(res.status, 200);
    assert.equal(
      res.headers.get('content-type'),
      'application/rss+xml; charset=utf-8'
    );
    const xml = await res.text();

    assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
    assert.ok(xml.includes('<rss version="2.0"'));
    assert.ok(xml.includes('<channel>'));
    assert.ok(xml.includes('</channel>\n</rss>'));

    const itemOpenCount = (xml.match(/<item>/g) ?? []).length;
    const itemCloseCount = (xml.match(/<\/item>/g) ?? []).length;
    assert.equal(itemOpenCount, sampleFilings.length);
    assert.equal(itemCloseCount, sampleFilings.length);

    // Ensure special characters are escaped and no raw unescaped ampersands exist
    assert.ok(
      xml.includes(
        'Notice of EIS &amp; &quot;Fast-Track&quot; Review &lt;FERC&gt; for Grain Belt Express'
      )
    );
    assert.ok(
      xml.includes(
        'https://www.federalregister.gov/d/2026-99001?a=1&amp;b=2'
      )
    );
    assert.ok(
      xml.includes('Review covering &lt;NEPA&gt; &amp; &apos;Title IV&apos; permitting rules.')
    );
    assert.equal(
      /&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/.test(xml),
      false,
      'RSS XML must not contain unescaped ampersands'
    );

    // Also verify empty feed generates valid RSS shell
    const emptyXml = buildRssFeed([], syncStatus);
    assert.ok(emptyXml.includes('<channel>'));
    assert.ok(emptyXml.includes('</channel>\n</rss>'));
    assert.equal((emptyXml.match(/<item>/g) ?? []).length, 0);
  });

  it('filters GET /api/feed.xml by project, state, agency, and handles unmatched filters cleanly', async () => {
    // 1. Filter by project
    const projectRes = await fetch(
      `${baseUrl}/api/feed.xml?project=grain-belt-express`
    );
    assert.equal(projectRes.status, 200);
    assert.equal(
      projectRes.headers.get('content-type'),
      'application/rss+xml; charset=utf-8'
    );
    const projectXml = await projectRes.text();
    assert.equal((projectXml.match(/<item>/g) ?? []).length, 1);
    assert.ok(
      projectXml.includes(
        '<title>BAAJA Tracker — Live Federal Register Filings — Grain Belt Express (Phase 1 &amp; 2)</title>'
      )
    );
    assert.ok(projectXml.includes('2026-99001'));
    assert.ok(!projectXml.includes('2026-88002'));

    // 2. Filter by state (case-insensitive)
    const stateRes = await fetch(`${baseUrl}/api/feed.xml?state=LA`);
    assert.equal(stateRes.status, 200);
    const stateXml = await stateRes.text();
    assert.equal((stateXml.match(/<item>/g) ?? []).length, 1);
    assert.ok(
      stateXml.includes(
        '<title>BAAJA Tracker — Live Federal Register Filings — LA Projects</title>'
      )
    );
    assert.ok(stateXml.includes('2026-88002'));
    assert.ok(!stateXml.includes('2026-99001'));

    // 3. Filter by agency (case-insensitive substring)
    const agencyRes = await fetch(`${baseUrl}/api/feed.xml?agency=commerce`);
    assert.equal(agencyRes.status, 200);
    const agencyXml = await agencyRes.text();
    assert.equal((agencyXml.match(/<item>/g) ?? []).length, 1);
    assert.ok(agencyXml.includes('2026-88002'));
    assert.ok(!agencyXml.includes('2026-99001'));

    // 4. Unmatched filter returns valid empty RSS 2.0 with XML escaping
    const unmatchedRes = await fetch(
      `${baseUrl}/api/feed.xml?state=ZZ&agency=${encodeURIComponent('Foo & <Bar>')}`
    );
    assert.equal(unmatchedRes.status, 200);
    assert.equal(
      unmatchedRes.headers.get('content-type'),
      'application/rss+xml; charset=utf-8'
    );
    const unmatchedXml = await unmatchedRes.text();
    assert.ok(unmatchedXml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
    assert.ok(unmatchedXml.includes('<rss version="2.0"'));
    assert.ok(unmatchedXml.includes('<channel>'));
    assert.ok(unmatchedXml.includes('</channel>\n</rss>'));
    assert.equal((unmatchedXml.match(/<item>/g) ?? []).length, 0);
    assert.ok(unmatchedXml.includes('Foo &amp; &lt;Bar&gt;'));
    assert.equal(
      /&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/.test(unmatchedXml),
      false,
      'Filtered RSS XML must not contain unescaped ampersands'
    );

    // 5. Pure helper merges project.liveFilings not in feed, deduplicates, and sorts newest-first
    const extraFiling: FederalFiling = {
      documentNumber: '2026-99500',
      title: 'Supplemental Grain Belt Express Permit Notice',
      type: 'Notice',
      publicationDate: '2026-12-25',
      agency: 'Department of Energy',
      htmlUrl: 'https://www.federalregister.gov/d/2026-99500',
      abstract: null,
      matchedProjectId: 'grain-belt-express',
      matchedProjectName: 'Grain Belt Express (Phase 1 & 2)',
    };
    const projectsWithExtra: EnrichedProject[] = enrichedProjects.map((p) =>
      p.id === 'grain-belt-express'
        ? { ...p, liveFilings: [...p.liveFilings, extraFiling] }
        : p
    );
    const mergedProjectFeed = filterRssFeed(sampleFilings, projectsWithExtra, {
      project: 'grain-belt-express',
    });
    assert.equal(mergedProjectFeed.length, 2);
    assert.equal(mergedProjectFeed[0].documentNumber, '2026-99500');
    assert.equal(mergedProjectFeed[1].documentNumber, '2026-99001');

    const categoryFeed = filterRssFeed(sampleFilings, projectsWithExtra, {
      category: 'gas-lng',
    });
    assert.equal(categoryFeed.length, 1);
    assert.equal(categoryFeed[0].documentNumber, '2026-88002');
  });

  it('serves GET /api/stats with totals matching PROJECTS_CATALOG.length and accurate aggregates', async () => {
    const res = await fetch(`${baseUrl}/api/stats`);
    assert.equal(res.status, 200);
    const stats = (await res.json()) as ReturnType<typeof computeStats>;

    assert.equal(stats.totalProjects, PROJECTS_CATALOG.length);

    const categoryTotal = Object.values(stats.byCategory).reduce(
      (sum, n) => sum + n,
      0
    );
    assert.equal(categoryTotal, PROJECTS_CATALOG.length);

    const impactTotal = Object.values(stats.byImpactType).reduce(
      (sum, n) => sum + n,
      0
    );
    assert.equal(impactTotal, PROJECTS_CATALOG.length);

    // Verify states are sorted descending and unique count matches
    const expectedStates = new Set(PROJECTS_CATALOG.flatMap((p) => p.states));
    assert.equal(stats.totalUniqueStates, expectedStates.size);
    assert.equal(stats.byState.length, expectedStates.size);
    for (let i = 1; i < stats.byState.length; i += 1) {
      assert.ok(
        stats.byState[i - 1].count >= stats.byState[i].count,
        'byState must be sorted descending by count'
      );
    }

    // Verify statute counts cover all STATUTES keys
    for (const key of Object.keys(STATUTES)) {
      assert.equal(typeof stats.byStatute[key], 'number');
    }

    // Verify live filing coverage
    assert.equal(stats.liveFilingCoverage.matchedProjects, 2);
    assert.equal(stats.liveFilingCoverage.totalProjects, PROJECTS_CATALOG.length);
    assert.equal(stats.liveFilingCoverage.totalMatchedFilings, 2);
    assert.equal(stats.liveFilingCoverage.feedCount, sampleFilings.length);

    // Verify deterministic deadline calculation for a fixed reference date
    const deterministic = computeStats(
      enrichedProjects,
      syncStatus,
      new Date('2026-12-29T12:00:00Z')
    );
    assert.equal(deterministic.nextStatutoryDeadline?.id, 'm-eia-2114');
    assert.equal(deterministic.daysUntilNextDeadline, 3);
  });

  it('answers state, statute, and deadline questions via handleChatQuery without unrelated citations', async () => {
    const nuclearPermitFiling: FederalFiling = {
      documentNumber: '2026-77701',
      title: 'Nuclear Regulatory Commission Construction Permit Availability and Containment Review',
      type: 'Notice',
      publicationDate: '2026-12-22',
      agency: 'Nuclear Regulatory Commission',
      htmlUrl: 'https://www.federalregister.gov/d/2026-77701',
      abstract: 'Reactor permit availability notice.',
      matchedProjectId: 'terrapower-natrium',
      matchedProjectName: 'TerraPower Natrium Reactor',
    };
    const feedWithNuclear = [...sampleFilings, nuclearPermitFiling];

    const dcRes = await handleChatQuery(
      [{ role: 'user', content: 'How does Section 2107 affect AI data centers?' }],
      enrichedProjects,
      feedWithNuclear,
      syncStatus
    );
    assert.ok(dcRes.reply.includes('2107'));
    assert.ok(dcRes.matchedProjects.length >= 1);
    assert.equal(
      dcRes.matchedFilings.some((f) => f.documentNumber === '2026-77701'),
      false,
      'Data-center chat answer must not attach unrelated nuclear reactor permit filings'
    );

    assert.equal(IMPACT_META.accelerated.label, 'Potential acceleration');
    assert.equal(IMPACT_META.accelerated.shortLabel, 'Potential acceleration');

    const txRes = await handleChatQuery(
      [{ role: 'user', content: 'What projects are in Texas?' }],
      enrichedProjects,
      sampleFilings,
      syncStatus
    );
    assert.ok(txRes.matchedProjects.some((p) => p.states.includes('TX')));

    const dlRes = await handleChatQuery(
      [{ role: 'user', content: 'What is the next deadline?' }],
      enrichedProjects,
      sampleFilings,
      syncStatus
    );
    assert.ok(dlRes.reply.includes('Jan 1, 2027'));
  });
});
