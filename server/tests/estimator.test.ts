import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIES, STATUTES } from '../../shared/baajaCatalog.js';
import {
  NEXUS_OPTIONS,
  SECTOR_OPTIONS,
  STAGE_OPTIONS,
  evaluateBaajaProject,
  type EstimatorInput,
} from '../../shared/baajaEstimator.js';

const VALID_CATEGORY_IDS = new Set(CATEGORIES.map((c) => c.id));
const VALID_TONES = new Set(['teal', 'blue', 'amber', 'neutral']);

describe('BAAJA Permitting & Timeline Estimator (evaluateBaajaProject)', () => {
  it('produces valid STATUTES keys and well-formed results for every sector/nexus/stage combination', () => {
    let combinationsChecked = 0;

    for (const sector of SECTOR_OPTIONS) {
      for (const nexus of NEXUS_OPTIONS) {
        for (const stage of STAGE_OPTIONS) {
          const input: EstimatorInput = {
            sector: sector.id,
            nexus: nexus.id,
            stage: stage.id,
          };
          const result = evaluateBaajaProject(input);
          combinationsChecked += 1;

          // Every statute ID must exist in STATUTES and be deduplicated
          assert.ok(
            result.statuteIds.length >= 2,
            `Expected at least 2 statuteIds for ${JSON.stringify(input)}`
          );
          assert.equal(
            new Set(result.statuteIds).size,
            result.statuteIds.length,
            `Duplicate statuteIds found for ${JSON.stringify(input)}`
          );
          for (const id of result.statuteIds) {
            assert.ok(
              Boolean(STATUTES[id]),
              `Invalid statuteId "${id}" for ${JSON.stringify(input)}`
            );
          }

          // Category and badge validity
          assert.ok(
            VALID_CATEGORY_IDS.has(result.relatedCategory),
            `Invalid relatedCategory "${result.relatedCategory}"`
          );
          assert.ok(
            VALID_TONES.has(result.badge.tone),
            `Invalid badge tone "${result.badge.tone}"`
          );
          assert.ok(result.badge.label.trim().length > 0);
          assert.ok(result.headline.trim().length > 0);
          assert.ok(result.nepaPathway.trim().length > 0);

          // Timeline bounds and honesty
          assert.ok(result.timelineComparison.beforeMonths > 0);
          assert.ok(result.timelineComparison.afterMonths > 0);
          assert.ok(
            result.timelineComparison.afterMonths <= result.timelineComparison.beforeMonths,
            `Expected afterMonths <= beforeMonths for ${JSON.stringify(input)}`
          );
          assert.ok(result.timelineComparison.beforeLabel.trim().length > 0);
          assert.ok(result.timelineComparison.afterLabel.trim().length > 0);
          assert.ok(result.timelineComparison.note.trim().length > 0);

          // 3–5 crisp rules
          assert.ok(
            result.keyRules.length >= 3 && result.keyRules.length <= 5,
            `Expected 3–5 keyRules, got ${result.keyRules.length} for ${JSON.stringify(input)}`
          );
          for (const rule of result.keyRules) {
            assert.ok(rule.title.trim().length > 0);
            assert.ok(rule.detail.trim().length > 0);
            assert.ok(rule.timing.trim().length > 0);
          }

          // Deterministic output
          assert.deepEqual(evaluateBaajaProject(input), result);
        }
      }
    }

    assert.equal(
      combinationsChecked,
      SECTOR_OPTIONS.length * NEXUS_OPTIONS.length * STAGE_OPTIONS.length
    );
  });

  it('triggers divA-t1 statutory NEPA exemption when federal nexus is doe-loan-only', () => {
    const res = evaluateBaajaProject({
      sector: 'onshore-renewables',
      nexus: 'doe-loan-only',
      stage: 'pre-nepa',
    });

    assert.ok(res.statuteIds.includes('divA-t1'));
    assert.match(res.nepaPathway, /NEPA Exemption/i);
    assert.match(res.nepaPathway, /DOE Loan/i);
    assert.ok(
      res.keyRules.some((r) => /DOE Loan/i.test(r.title) && /NEPA/i.test(r.detail))
    );
  });

  it('triggers divB-2102 statutory NEPA & NHPA exclusions for existing-ROW reconductoring', () => {
    const res = evaluateBaajaProject({
      sector: 'transmission-reconductor',
      nexus: 'existing-row',
      stage: 'pre-nepa',
    });

    assert.ok(res.statuteIds.includes('divB-2102'));
    assert.match(res.nepaPathway, /NEPA.*NHPA|§2102/i);
    assert.equal(res.relatedCategory, 'transmission');
    assert.ok(res.timelineComparison.afterMonths <= 12);
  });

  it('triggers divB-2107 cost-allocation rules for dedicated computational load sites and excludes ancillary IT (no 20 MW cutoff)', () => {
    const dedicated = evaluateBaajaProject({
      sector: 'data-center-large',
      nexus: 'federal-permit',
      stage: 'pre-nepa',
    });

    assert.ok(dedicated.statuteIds.includes('divB-2107'));
    assert.equal(dedicated.badge.tone, 'amber');
    assert.equal(dedicated.relatedCategory, 'data-centers');
    assert.equal(dedicated.nextDeadline?.dateLabel, 'Jan 1, 2027');
    assert.ok(
      dedicated.keyRules.some((r) =>
        /embedded \+ incremental/i.test(`${r.title} ${r.detail}`)
      )
    );
    assert.ok(
      dedicated.keyRules.some((r) => /Form 861/i.test(`${r.title} ${r.detail}`))
    );
    assert.ok(
      !dedicated.keyRules.some((r) => /5 MW/i.test(`${r.title} ${r.detail}`)),
      'Enrolled §2107 must not claim a <5 MW BTM gas cap'
    );

    const ancillary = evaluateBaajaProject({
      sector: 'data-center-small',
      nexus: 'federal-permit',
      stage: 'pre-nepa',
    });

    assert.ok(!ancillary.statuteIds.includes('divB-2107'));
    assert.match(ancillary.headline, /ancillary/i);
  });

  it('triggers divA-t5 uncontested NRC hearing elimination for nuclear projects', () => {
    const res = evaluateBaajaProject({
      sector: 'nuclear',
      nexus: 'federal-permit',
      stage: 'active-review',
    });

    assert.ok(res.statuteIds.includes('divA-t5'));
    assert.equal(res.relatedCategory, 'clean-power');
    assert.ok(
      res.keyRules.some((r) => /NRC/i.test(r.title) && /uncontested/i.test(r.detail))
    );
  });

  it('triggers divA-t4 Title IV federal permit durability for issued permits and permitted projects', () => {
    const issued = evaluateBaajaProject({
      sector: 'mining',
      nexus: 'issued-permit',
      stage: 'active-review',
    });

    assert.ok(issued.statuteIds.includes('divA-t4'));
    assert.equal(issued.badge.tone, 'blue');
    assert.match(issued.nepaPathway, /Title IV/i);
    assert.ok(
      issued.keyRules.some((r) => /Title IV|§1401/i.test(r.title))
    );

    const permitted = evaluateBaajaProject({
      sector: 'gas-lng',
      nexus: 'federal-permit',
      stage: 'permitted',
    });

    assert.ok(permitted.statuteIds.includes('divA-t4'));
    assert.ok(
      permitted.keyRules.some((r) => /Title IV|§1401/i.test(r.title))
    );
  });

  it('surfaces 150-day litigation cap and remand-without-vacatur across all sectors in litigation stage', () => {
    for (const sector of SECTOR_OPTIONS) {
      const res = evaluateBaajaProject({
        sector: sector.id,
        nexus: 'federal-permit',
        stage: 'litigation',
      });

      assert.ok(
        res.statuteIds.includes('divA-t1'),
        `Expected divA-t1 in litigation for ${sector.id}`
      );
      assert.ok(
        res.keyRules.some((r) => /150-day/i.test(`${r.title} ${r.detail}`)),
        `Expected 150-day litigation rule for ${sector.id}`
      );
      assert.ok(
        res.keyRules.some((r) => /remand-without-vacatur/i.test(`${r.title} ${r.detail}`)),
        `Expected remand-without-vacatur rule for ${sector.id}`
      );
    }
  });

  it('maps sector-specific enacted Division B statutes accurately', () => {
    assert.ok(
      evaluateBaajaProject({
        sector: 'transmission-interstate',
        nexus: 'federal-permit',
        stage: 'pre-nepa',
      }).statuteIds.includes('divB-2101')
    );

    assert.ok(
      evaluateBaajaProject({
        sector: 'geothermal',
        nexus: 'federal-permit',
        stage: 'pre-nepa',
      }).statuteIds.includes('divB-2221')
    );

    const hydro = evaluateBaajaProject({
      sector: 'hydropower',
      nexus: 'federal-permit',
      stage: 'pre-nepa',
    });
    assert.ok(hydro.statuteIds.includes('divB-2231'));
    assert.ok(hydro.statuteIds.includes('divA-t2'));

    assert.ok(
      evaluateBaajaProject({
        sector: 'mining',
        nexus: 'federal-permit',
        stage: 'pre-nepa',
      }).statuteIds.includes('divB-2213')
    );

    const transit = evaluateBaajaProject({
      sector: 'transit',
      nexus: 'existing-row',
      stage: 'pre-nepa',
    });
    assert.ok(transit.statuteIds.includes('divA-t1'));
    assert.ok(transit.statuteIds.includes('divB-2301'));
    assert.match(transit.nepaPathway, /§1102/);

    const gas = evaluateBaajaProject({
      sector: 'gas-lng',
      nexus: 'federal-permit',
      stage: 'pre-nepa',
    });
    assert.ok(gas.statuteIds.includes('divA-t2'));
  });
});
