import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PROJECTS_CATALOG,
  type ProjectRecord,
} from '../../shared/baajaCatalog.js';
import {
  BAAJA_VALUE_LABELS,
  ECONOMICS_METHODOLOGY_SUMMARY,
  aggregateEconomics,
  formatBillionsRange,
  formatJobsRange,
  formatUsdCompact,
  getProjectEconomics,
  parseCapacityMw,
} from '../../shared/baajaEconomics.js';

describe('Transparent BAAJA Economic Value Model (shared/baajaEconomics.ts)', () => {
  it('returns valid finite bounds and non-empty metadata for all 47 tracked projects', () => {
    assert.equal(PROJECTS_CATALOG.length, 47);

    for (const project of PROJECTS_CATALOG) {
      const econ = getProjectEconomics(project);

      assert.ok(
        Number.isFinite(econ.capexLowB) &&
          Number.isFinite(econ.capexHighB) &&
          econ.capexLowB > 0 &&
          econ.capexLowB <= econ.capexHighB,
        `Invalid CapEx bounds for ${project.id}: [${econ.capexLowB}, ${econ.capexHighB}]`
      );

      assert.ok(
        econ.capexBasis === 'reported' || econ.capexBasis === 'benchmark',
        `Invalid capexBasis for ${project.id}`
      );
      assert.ok(
        econ.capexSource.trim().length > 0,
        `Empty capexSource for ${project.id}`
      );
      assert.ok(
        econ.methodologyNote.trim().length >= 30,
        `Too-short methodologyNote for ${project.id}`
      );

      assert.ok(
        Number.isFinite(econ.constructionJobsLow) &&
          Number.isFinite(econ.constructionJobsHigh) &&
          econ.constructionJobsLow > 0 &&
          econ.constructionJobsLow <= econ.constructionJobsHigh,
        `Invalid construction job bounds for ${project.id}`
      );

      assert.ok(
        Number.isFinite(econ.permanentJobsLow) &&
          Number.isFinite(econ.permanentJobsHigh) &&
          econ.permanentJobsLow > 0 &&
          econ.permanentJobsLow <= econ.permanentJobsHigh,
        `Invalid permanent job bounds for ${project.id}`
      );

      assert.ok(
        Number.isFinite(econ.baajaValueLowB) &&
          Number.isFinite(econ.baajaValueHighB) &&
          econ.baajaValueLowB >= 0 &&
          econ.baajaValueLowB <= econ.baajaValueHighB,
        `Invalid BAAJA value bounds for ${project.id}: [${econ.baajaValueLowB}, ${econ.baajaValueHighB}]`
      );

      assert.equal(
        econ.baajaValueLabel,
        BAAJA_VALUE_LABELS[project.impactType],
        `Unexpected baajaValueLabel for ${project.id}`
      );

      // Deterministic check
      assert.deepEqual(getProjectEconomics(project), econ);
    }
  });

  it('strictly assigns $0 incremental BAAJA value and null years saved to benchmark projects', () => {
    const benchmarkProjects = PROJECTS_CATALOG.filter(
      (p) => p.impactType === 'benchmark'
    );
    assert.ok(benchmarkProjects.length >= 2, 'Expected benchmark projects in catalog');

    for (const project of benchmarkProjects) {
      const econ = getProjectEconomics(project);
      assert.equal(econ.baajaValueLowB, 0, `Expected 0 low value for ${project.id}`);
      assert.equal(econ.baajaValueHighB, 0, `Expected 0 high value for ${project.id}`);
      assert.equal(econ.estimatedYearsSaved, null);
      assert.equal(
        econ.baajaValueLabel,
        'Pre-BAAJA baseline (no incremental unlock)'
      );
    }
  });

  it('models positive, conservative, formula-exact BAAJA value for accelerated, protected, and new-rules projects', () => {
    const accelerated = PROJECTS_CATALOG.filter((p) => p.impactType === 'accelerated');
    const protectedProjects = PROJECTS_CATALOG.filter((p) => p.impactType === 'protected');
    const newRules = PROJECTS_CATALOG.filter((p) => p.impactType === 'new-rules');

    assert.ok(accelerated.length > 0);
    assert.ok(protectedProjects.length > 0);
    assert.ok(newRules.length > 0);

    for (const project of accelerated) {
      const econ = getProjectEconomics(project);
      assert.ok(econ.baajaValueLowB > 0 && econ.baajaValueHighB > 0);
      assert.equal(econ.baajaValueLabel, 'Permitting acceleration value');
      assert.ok(Array.isArray(econ.estimatedYearsSaved));
      const [yLow, yHigh] = econ.estimatedYearsSaved;
      assert.ok(yLow >= 1.0 && yLow <= yHigh && yHigh <= 2.5, `Years saved out of conservative range for ${project.id}`);
      // Verify 5%–7% WACC carrying cost formula consistency
      const expectedLow = Math.round(econ.capexLowB * yLow * 0.05 * 1000) / 1000;
      const expectedHigh = Math.round(econ.capexHighB * yHigh * 0.07 * 1000) / 1000;
      assert.equal(econ.baajaValueLowB, expectedLow);
      assert.equal(econ.baajaValueHighB, expectedHigh);
    }

    for (const project of protectedProjects) {
      const econ = getProjectEconomics(project);
      assert.ok(econ.baajaValueLowB > 0 && econ.baajaValueHighB > 0);
      assert.equal(econ.baajaValueLabel, 'Title IV permit-durability value');
      assert.equal(econ.estimatedYearsSaved, null);
      // Verify 3%–6% Title IV durability formula
      const expectedLow = Math.round(econ.capexLowB * 0.03 * 1000) / 1000;
      const expectedHigh = Math.round(econ.capexHighB * 0.06 * 1000) / 1000;
      assert.equal(econ.baajaValueLowB, expectedLow);
      assert.equal(econ.baajaValueHighB, expectedHigh);
    }

    for (const project of newRules) {
      const econ = getProjectEconomics(project);
      assert.ok(econ.baajaValueLowB > 0 && econ.baajaValueHighB > 0);
      assert.equal(econ.baajaValueLabel, 'Ratepayer cost shielded (§2107)');
      assert.equal(econ.estimatedYearsSaved, null);
    }

    // Spot-check §2107 ratepayer shield math on explicit MW/GW projects
    const aligned = PROJECTS_CATALOG.find((p) => p.id === 'aligned-phoenix-pa')!;
    const alignedEcon = getProjectEconomics(aligned);
    assert.equal(alignedEcon.baajaValueLowB, 0.3); // 2,000 MW * $150k = $300M
    assert.equal(alignedEcon.baajaValueHighB, 0.7); // 2,000 MW * $350k = $700M

    const hyperion = PROJECTS_CATALOG.find((p) => p.id === 'meta-hyperion-louisiana')!;
    const hyperionEcon = getProjectEconomics(hyperion);
    assert.equal(hyperionEcon.baajaValueLowB, 0.75); // 5,000 MW * $150k = $750M
    assert.equal(hyperionEcon.baajaValueHighB, 2.275); // 6,500 MW * $350k = $2.275B
  });

  it('aggregates PROJECTS_CATALOG to match exact sums and has >50% verified reported CapEx', () => {
    const rollup = aggregateEconomics(PROJECTS_CATALOG);
    const individual = PROJECTS_CATALOG.map((p) => ({
      project: p,
      econ: getProjectEconomics(p),
    }));

    const sumMilli = (fn: (item: (typeof individual)[number]) => number) =>
      individual.reduce((acc, item) => acc + Math.round(fn(item) * 1000), 0) / 1000;

    assert.equal(rollup.totalCount, PROJECTS_CATALOG.length);
    assert.equal(rollup.reportedCount + rollup.benchmarkCount, rollup.totalCount);
    assert.ok(
      rollup.reportedCount / rollup.totalCount > 0.5,
      `Expected >50% reported projects, got ${rollup.reportedCount}/${rollup.totalCount}`
    );

    assert.equal(rollup.capexLowB, sumMilli((x) => x.econ.capexLowB));
    assert.equal(rollup.capexHighB, sumMilli((x) => x.econ.capexHighB));
    assert.equal(rollup.baajaValueLowB, sumMilli((x) => x.econ.baajaValueLowB));
    assert.equal(rollup.baajaValueHighB, sumMilli((x) => x.econ.baajaValueHighB));

    const expectedShieldLow = sumMilli((x) =>
      x.project.impactType === 'new-rules' ? x.econ.baajaValueLowB : 0
    );
    const expectedShieldHigh = sumMilli((x) =>
      x.project.impactType === 'new-rules' ? x.econ.baajaValueHighB : 0
    );
    assert.equal(rollup.ratepayerShieldLowB, expectedShieldLow);
    assert.equal(rollup.ratepayerShieldHighB, expectedShieldHigh);

    const expectedJobsLow = individual.reduce(
      (acc, x) => acc + x.econ.constructionJobsLow,
      0
    );
    const expectedJobsHigh = individual.reduce(
      (acc, x) => acc + x.econ.constructionJobsHigh,
      0
    );
    assert.equal(rollup.constructionJobsLow, expectedJobsLow);
    assert.equal(rollup.constructionJobsHigh, expectedJobsHigh);

    // Empty slice edge case
    const empty = aggregateEconomics([]);
    assert.equal(empty.totalCount, 0);
    assert.equal(empty.capexLowB, 0);
    assert.equal(empty.baajaValueHighB, 0);
  });

  it('derives transparent benchmark CapEx for undisclosed/synthetic projects without faking Reported status', () => {
    const syntheticOffshore: ProjectRecord = {
      ...PROJECTS_CATALOG[0],
      id: 'synthetic-offshore-test',
      category: 'clean-power',
      subSector: 'Offshore Wind',
      scale: '1,000 MW Offshore Wind',
      impactType: 'accelerated',
      statutes: ['divA-t1', 'divB-2251'],
    };

    const econ = getProjectEconomics(syntheticOffshore);
    assert.equal(econ.capexBasis, 'benchmark');
    assert.match(econ.capexSource, /NREL ATB/i);
    assert.equal(econ.capexLowB, 4.0);
    assert.equal(econ.capexHighB, 5.5);

    // Verify parseCapacityMw handles common formats
    assert.deepEqual(parseCapacityMw('5.0–6.5 GW Planned Load'), [5000, 6500]);
    assert.deepEqual(parseCapacityMw('2,000 MW (2 GW) Load'), [2000, 2000]);
    assert.deepEqual(parseCapacityMw('1,200+ MW Active'), [1200, 1200]);
    assert.equal(parseCapacityMw('Multi-GW Cluster'), null);
  });

  it('exposes key federal citations in ECONOMICS_METHODOLOGY_SUMMARY', () => {
    const citationNames = ECONOMICS_METHODOLOGY_SUMMARY.citations.map((c) => c.name).join(' | ');
    assert.match(citationNames, /NREL ATB/);
    assert.match(citationNames, /EIA AEO/);
    assert.match(citationNames, /LBNL/);
    assert.match(citationNames, /OMB Circular A-94/);
    assert.match(citationNames, /DOE USEER/);
  });

  it('formats billions, jobs, and compact USD values cleanly across edge cases', () => {
    // formatBillionsRange
    assert.equal(formatBillionsRange(7.0, 11.0), '$7.0–11.0B');
    assert.equal(formatBillionsRange(16.0, 16.0), '$16.0B');
    assert.equal(formatBillionsRange(0.34, 0.62), '$340–620M');
    assert.equal(formatBillionsRange(0.45, 0.45), '$450M');
    assert.equal(formatBillionsRange(0.75, 1.4), '$750M–$1.4B');
    assert.equal(formatBillionsRange(0, 0), 'Baseline');
    assert.equal(formatBillionsRange(-1, 0), 'Baseline');
    assert.equal(formatBillionsRange(NaN, 5), 'Baseline');
    assert.equal(formatBillionsRange(11.0, 7.0), '$7.0–11.0B'); // handles reversed args
    assert.equal(formatBillionsRange(325.4, 412.6), '$325–413B');

    // formatJobsRange
    assert.equal(formatJobsRange(4200, 6800), '4.2k–6.8k');
    assert.equal(formatJobsRange(850, 1400), '850–1,400');
    assert.equal(formatJobsRange(500, 500), '500');
    assert.equal(formatJobsRange(0, 0), '0');
    assert.equal(formatJobsRange(1_200_000, 1_550_000), '1.2M–1.6M');
    assert.equal(formatJobsRange(784_362, 1_493_571), '784k–1.5M');
    assert.equal(formatJobsRange(145_000, 210_000), '145k–210k');
    assert.equal(formatJobsRange(NaN, 100), '0');

    // formatUsdCompact
    assert.equal(formatUsdCompact(2_500_000), '$2.5M');
    assert.equal(formatUsdCompact(1_400_000_000), '$1.4B');
    assert.equal(formatUsdCompact(492_000), '$492k');
    assert.equal(formatUsdCompact(999_800), '$1.0M');
    assert.equal(formatUsdCompact(750), '$750');
    assert.equal(formatUsdCompact(0), '$0');
    assert.equal(formatUsdCompact(-2_500_000), '-$2.5M');
    assert.equal(formatUsdCompact(NaN), '$0');
  });
});
