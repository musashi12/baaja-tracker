import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PROJECTS_CATALOG,
  type FederalFiling,
} from '../../shared/baajaCatalog.js';
import {
  matchFast41RowsToCatalog,
  type RawFast41Row,
} from '../src/sources/fast41.js';
import {
  normalizeUsaSpendingAwards,
  type RawUsaSpendingRow,
} from '../src/sources/usaSpending.js';
import { filterRelevantProjectFilings } from '../src/federalRegister.js';

describe('FAST-41 Permitting Dashboard Matching & Milestone Aggregation', () => {
  it('aggregates completed/total milestones, next target milestone, latest actual milestone, and dashboardUrl', () => {
    const rows: RawFast41Row[] = [
      {
        project_id: '109441',
        project_title: 'Grain Belt Express Transmission - Phase 1',
        project_field_project_status: 'In Progress',
        project_field_project_lead_agency: 'Department of the Army',
        project_category: 'FAST-41 Covered Projects',
        project_url: {
          url: 'https://www.permits.performance.gov/permitting-project/fast-41-covered-projects/grain-belt-express-transmission-phase-1',
        },
        action_milestone_name: 'Initial application submitted\u00a0(Applicant Action)',
        action_milestone_completion_target: '2024-02-01T00:00:00.000',
        action_milestone_completion_actual: '2024-02-05T00:00:00.000',
        action_milestone_na: false,
      },
      {
        project_id: '109441',
        project_title: 'Grain Belt Express Transmission - Phase 1',
        project_field_project_status: 'In Progress',
        project_field_project_lead_agency: 'Department of the Army',
        project_category: 'FAST-41 Covered Projects',
        project_url: {
          url: 'https://www.permits.performance.gov/permitting-project/fast-41-covered-projects/grain-belt-express-transmission-phase-1',
        },
        action_milestone_name: 'Draft Environmental Assessment Published',
        action_milestone_completion_target: '2025-06-15T00:00:00.000',
        action_milestone_completion_actual: '2025-06-10T00:00:00.000',
        action_milestone_na: false,
      },
      {
        project_id: '109441',
        project_title: 'Grain Belt Express Transmission - Phase 1',
        project_field_project_status: 'In Progress',
        project_field_project_lead_agency: 'Department of the Army',
        project_category: 'FAST-41 Covered Projects',
        action_milestone_name: 'Skipped N/A Milestone',
        action_milestone_na: true,
      },
      {
        project_id: '109441',
        project_title: 'Grain Belt Express Transmission - Phase 1',
        project_field_project_status: 'In Progress',
        project_field_project_lead_agency: 'Department of the Army',
        project_category: 'FAST-41 Covered Projects',
        action_milestone_name: 'Final Record of Decision (ROD)',
        action_milestone_completion_target: '2027-09-30T00:00:00.000',
        action_milestone_completion_actual: null,
        action_milestone_na: false,
      },
      {
        project_id: '109441',
        project_title: 'Grain Belt Express Transmission - Phase 1',
        project_field_project_status: 'In Progress',
        project_field_project_lead_agency: 'Department of the Army',
        project_category: 'FAST-41 Covered Projects',
        action_milestone_name: 'Section 404 Permit Issuance',
        action_milestone_completion_target: '2027-03-15T00:00:00.000',
        action_milestone_completion_actual: null,
        action_milestone_na: false,
      },
      // String project_url + action_milestone_complete boolean support
      {
        project_id: '116791',
        project_title: 'South West Arkansas Project',
        project_field_project_status: 'Complete',
        project_field_project_lead_agency: 'Department of Energy',
        project_category: 'FAST-41 Transparency Projects',
        project_url: 'https://www.permits.performance.gov/permitting-project/fast-41-transparency-projects/south-west-arkansas-project',
        action_milestone_name: 'DOE NEPA FONSI Issued',
        action_milestone_completion_target: '2026-05-01T00:00:00.000',
        action_milestone_complete: true,
      },
      // Missing URL defaults to permits.performance.gov + Cancelled project ignored
      {
        project_id: '71696',
        project_title: 'Hudson Tunnel Project',
        project_field_project_status: 'Complete',
        project_field_project_lead_agency: 'Department of Transportation',
        action_milestone_name: 'Final EIS Issued',
        action_milestone_completion_actual: '2021-05-28T00:00:00.000',
      },
      {
        project_id: '99999',
        project_title: 'Boardman to Hemingway Transmission Line',
        project_field_project_status: 'Cancelled',
        project_field_project_lead_agency: 'BLM',
        action_milestone_name: 'Cancelled Milestone',
      },
    ];

    const matched = matchFast41RowsToCatalog(rows, PROJECTS_CATALOG);

    const gbe = matched['grain-belt-express'];
    assert.ok(gbe, 'Expected Grain Belt Express to match');
    assert.equal(gbe.projectId, '109441');
    assert.equal(gbe.status, 'In Progress');
    assert.equal(gbe.leadAgency, 'Department of the Army');
    assert.equal(
      gbe.dashboardUrl,
      'https://www.permits.performance.gov/permitting-project/fast-41-covered-projects/grain-belt-express-transmission-phase-1'
    );
    assert.equal(gbe.totalMilestones, 4, 'N/A milestone should be excluded');
    assert.equal(gbe.completedMilestones, 2);
    assert.deepEqual(gbe.nextMilestone, {
      name: 'Section 404 Permit Issuance',
      targetDate: '2027-03-15',
      actualDate: null,
    });
    assert.deepEqual(gbe.latestActualMilestone, {
      name: 'Draft Environmental Assessment Published',
      targetDate: '2025-06-15',
      actualDate: '2025-06-10',
    });

    const smackover = matched['smackover-lithium-ar'];
    assert.ok(smackover, 'Expected South West Arkansas alias to match smackover-lithium-ar');
    assert.equal(smackover.completedMilestones, 1);
    assert.equal(smackover.totalMilestones, 1);
    assert.equal(
      smackover.dashboardUrl,
      'https://www.permits.performance.gov/permitting-project/fast-41-transparency-projects/south-west-arkansas-project'
    );

    const hudson = matched['gateway-hudson-tunnel'];
    assert.ok(hudson, 'Expected Hudson Tunnel Project to match gateway-hudson-tunnel');
    assert.equal(hudson.dashboardUrl, 'https://www.permits.performance.gov/');

    assert.equal(
      matched['boardman-hemingway'],
      undefined,
      'Cancelled FAST-41 projects must be ignored'
    );
  });
});

describe('USAspending.gov Award Normalization & Relevance Filtering', () => {
  it('filters unrelated recipients, rejects non-positive amounts, sorts descending, caps to 3, and formats award URLs', () => {
    const rawRows: RawUsaSpendingRow[] = [
      {
        'Award ID': 'EDU-999',
        'Recipient Name': 'PIONEER EDUCATION LLC',
        'Loan Value': 708_661_253,
        'Awarding Agency': 'Department of Education',
        'Issued Date': '2023-05-01',
        Description: 'Unrelated federal student loan program',
        generated_internal_id: 'ASST_NON_EDU999_091',
      },
      {
        'Award ID': 'DELP-ZERO',
        'Recipient Name': 'IONEER RHYOLITE RIDGE LLC',
        'Loan Value': 0,
        'Awarding Agency': 'Department of Energy',
        'Issued Date': '2024-01-01',
        Description: 'Zero amount entry',
        generated_internal_id: 'ASST_NON_ZERO_089',
      },
      {
        'Award ID': 'DELP-NEG',
        'Recipient Name': 'IONEER RHYOLITE RIDGE LLC',
        'Award Amount': -5000,
        'Awarding Agency': 'Department of Energy',
        'Start Date': '2024-01-01',
        Description: 'Negative de-obligation',
        generated_internal_id: 'ASST_NON_NEG_089',
      },
      {
        'Award ID': 'DELP-SMALL',
        'Recipient Name': 'IONEER USA CORPORATION',
        'Award Amount': 2_500_000,
        'Awarding Agency': 'Department of Energy',
        'Start Date': '2023-04-10',
        Description: 'Small DOE grant',
        generated_internal_id: 'ASST_NON_SMALL_089',
      },
      {
        'Award ID': 'DELP-MAIN',
        'Recipient Name': 'IONEER RHYOLITE RIDGE LLC',
        'Loan Value': 968_000_000,
        'Awarding Agency': 'Department of Energy',
        'Issued Date': '2025-01-17',
        Description: 'DOE LPO Loan Guarantee for Rhyolite Ridge Lithium-Boron',
        generated_internal_id: 'ASST_NON_DELP0001_089',
      },
      {
        'Award ID': 'DELP-MID',
        'Recipient Name': 'IONEER RHYOLITE RIDGE LLC',
        'Award Amount': 45_000_000,
        'Awarding Agency': 'Department of Energy',
        'Start Date': '2024-08-01',
        Description: 'Mid-tier grant',
        generated_internal_id: 'ASST_NON_MID_089',
      },
      {
        'Award ID': 'DELP-TINY',
        'Recipient Name': 'IONEER RHYOLITE RIDGE LLC',
        'Award Amount': 500_000,
        'Awarding Agency': 'Department of Energy',
        'Start Date': '2022-02-01',
        Description: 'Should be trimmed by top-3 cap',
        generated_internal_id: 'ASST_NON_TINY_089',
      },
    ];

    const awards = normalizeUsaSpendingAwards(rawRows, ['ioneer rhyolite', 'ioneer']);

    assert.equal(awards.length, 3, 'Should cap at top 3 valid awards');
    assert.deepEqual(
      awards.map((a) => a.awardId),
      ['DELP-MAIN', 'DELP-MID', 'DELP-SMALL']
    );
    assert.equal(awards[0].awardAmount, 968_000_000);
    assert.equal(awards[0].startDate, '2025-01-17');
    assert.equal(
      awards[0].awardUrl,
      'https://www.usaspending.gov/award/ASST_NON_DELP0001_089'
    );
    assert.ok(
      awards.every((a) => !a.recipientName.includes('PIONEER')),
      'Word-boundary matching must reject PIONEER EDUCATION LLC'
    );
  });
});

describe('Federal Register Project Filing Relevance Filter', () => {
  const makeFiling = (
    documentNumber: string,
    title: string,
    abstract: string | null = null
  ): FederalFiling => ({
    documentNumber,
    title,
    type: 'Notice',
    publicationDate: '2026-12-15',
    agency: 'Federal Energy Regulatory Commission',
    htmlUrl: `https://www.federalregister.gov/d/${documentNumber}`,
    abstract,
  });

  it('keeps exact project filings matching quoted phrase or docket and rejects generic omnibus notices', () => {
    const cp2Project = PROJECTS_CATALOG.find((p) => p.id === 'cp2-lng')!;
    const filings: FederalFiling[] = [
      makeFiling(
        '2026-10001',
        'Venture Global CP2 LNG, LLC; Notice of Schedule for Environmental Review',
        'Docket No. CP26-530-000 scoping review for Cameron Parish expansion.'
      ),
      makeFiling(
        '2026-10002',
        'Environmental Impact Statements; Notice of Availability',
        'Weekly receipt of Environmental Impact Statements filed across the United States.'
      ),
      makeFiling(
        '2026-10003',
        'Omnibus Pipeline Safety and LNG Reporting Rulemaking',
        'General agency procedural update for natural gas operators.'
      ),
    ];

    const filtered = filterRelevantProjectFilings(cp2Project, filings);
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].documentNumber, '2026-10001');
  });

  it('handles multi-clause OR queries and ignores generic regulatory phrases like Environmental Impact Statement', () => {
    const seGas = PROJECTS_CATALOG.find((p) => p.id === 'southeast-gas-expansions')!;
    const seFiltered = filterRelevantProjectFilings(seGas, [
      makeFiling(
        '2026-20001',
        'Southern Natural Gas Company; Notice of Availability for South System Expansion 4',
        null
      ),
      makeFiling(
        '2026-20002',
        'Tennessee Gas Pipeline; Mississippi Crossing Project Draft EIS',
        null
      ),
      makeFiling(
        '2026-20003',
        'Annual Southeast Gas System Market Report',
        'Unrelated overview of regional natural gas flows.'
      ),
    ]);
    assert.deepEqual(
      seFiltered.map((f) => f.documentNumber),
      ['2026-20001', '2026-20002']
    );

    const larrea = PROJECTS_CATALOG.find((p) => p.id === 'larrea-solar')!;
    const larreaFiltered = filterRelevantProjectFilings(larrea, [
      makeFiling(
        '2026-30001',
        'Notice of Intent for Larrea Solar Project, Nye County, Nevada',
        'BLM Environmental Impact Statement scoping.'
      ),
      makeFiling(
        '2026-30002',
        'Programmatic Environmental Impact Statement for Utility-Scale Solar Energy in Nevada',
        'General BLM Western Solar Plan update.'
      ),
    ]);
    assert.deepEqual(
      larreaFiltered.map((f) => f.documentNumber),
      ['2026-30001']
    );
  });
});
