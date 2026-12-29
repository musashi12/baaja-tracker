import type { StateElectricityMetric } from '../../shared/baajaCatalog';

export interface EiaBaselineMetadata {
  sourceTitle: string;
  tableReference: string;
  period: string;
  periodLabel: string;
  nationalResidentialCentsKwh: number;
  nationalIndustrialCentsKwh: number;
  nationalAllSectorCentsKwh: number;
  sourceUrl: string;
  annualTableUrl: string;
  note: string;
}

/**
 * Official U.S. Energy Information Administration (EIA) baseline state electricity prices.
 * Source: EIA Electric Power Annual (Form EIA-861), Table 2.10 — Average Price of Electricity
 * to Ultimate Customers by End-Use Sector, by State (2024 Final Annual, cents/kWh).
 *
 * Used strictly as a clearly labeled published baseline whenever live monthly EIA Open Data API
 * metrics are unavailable or not yet synced.
 */
export const EIA_BASELINE_METADATA: EiaBaselineMetadata = {
  sourceTitle: 'U.S. EIA Electric Power Annual (Form EIA-861)',
  tableReference:
    'Table 2.10 — Average Price of Electricity to Ultimate Customers by End-Use Sector, by State',
  period: '2024',
  periodLabel: '2024 Annual',
  nationalResidentialCentsKwh: 16.48,
  nationalIndustrialCentsKwh: 8.13,
  nationalAllSectorCentsKwh: 12.94,
  sourceUrl: 'https://www.eia.gov/electricity/monthly/epm_table_grapher.php?t=epmt_5_6_a',
  annualTableUrl: 'https://www.eia.gov/electricity/annual/html/epa_02_10.html',
  note: 'Published EIA annual baseline (cents/kWh). Live monthly updates load automatically when the EIA Open Data API is connected.',
};

const BASELINE_PERIOD = '2024';

function rate(
  stateCode: string,
  residentialCentsKwh: number,
  industrialCentsKwh: number,
  allSectorCentsKwh: number
): StateElectricityMetric {
  return {
    stateCode,
    period: BASELINE_PERIOD,
    residentialCentsKwh,
    industrialCentsKwh,
    allSectorCentsKwh,
  };
}

export const EIA_BASELINE_STATE_RATES: Record<string, StateElectricityMetric> = {
  AL: rate('AL', 15.18, 7.25, 11.90),
  AK: rate('AK', 24.82, 19.31, 22.17),
  AZ: rate('AZ', 14.91, 7.90, 12.74),
  AR: rate('AR', 12.32, 6.61, 9.59),
  CA: rate('CA', 31.97, 21.53, 27.04),
  CO: rate('CO', 14.92, 8.62, 12.07),
  CT: rate('CT', 28.75, 17.12, 24.37),
  DE: rate('DE', 16.57, 8.49, 13.56),
  DC: rate('DC', 17.71, 10.80, 16.88),
  FL: rate('FL', 14.14, 8.50, 12.53),
  GA: rate('GA', 14.08, 7.21, 11.40),
  HI: rate('HI', 42.86, 34.13, 38.00),
  ID: rate('ID', 11.52, 7.69, 9.51),
  IL: rate('IL', 15.87, 8.83, 12.21),
  IN: rate('IN', 14.77, 8.15, 11.38),
  IA: rate('IA', 13.40, 6.80, 9.34),
  KS: rate('KS', 14.15, 7.73, 11.21),
  KY: rate('KY', 12.79, 6.50, 10.07),
  LA: rate('LA', 11.73, 5.61, 8.80),
  ME: rate('ME', 24.29, 12.46, 19.66),
  MD: rate('MD', 17.86, 10.01, 15.04),
  MA: rate('MA', 29.35, 18.19, 23.94),
  MI: rate('MI', 19.30, 8.26, 14.16),
  MN: rate('MN', 15.45, 9.15, 12.35),
  MS: rate('MS', 13.39, 6.81, 10.93),
  MO: rate('MO', 12.91, 7.87, 11.06),
  MT: rate('MT', 12.66, 7.59, 10.83),
  NE: rate('NE', 11.53, 7.66, 9.07),
  NV: rate('NV', 15.00, 8.64, 11.47),
  NH: rate('NH', 23.40, 16.21, 20.60),
  NJ: rate('NJ', 19.34, 11.93, 16.29),
  NM: rate('NM', 14.20, 5.43, 9.18),
  NY: rate('NY', 24.43, 9.17, 19.66),
  NC: rate('NC', 14.13, 7.77, 11.65),
  ND: rate('ND', 11.51, 7.25, 7.93),
  OH: rate('OH', 15.99, 7.10, 11.29),
  OK: rate('OK', 12.24, 5.84, 9.09),
  OR: rate('OR', 14.70, 8.05, 11.11),
  PA: rate('PA', 17.77, 7.87, 12.51),
  RI: rate('RI', 28.65, 19.70, 24.15),
  SC: rate('SC', 14.23, 6.84, 10.90),
  SD: rate('SD', 12.86, 8.28, 10.87),
  TN: rate('TN', 12.42, 6.21, 10.90),
  TX: rate('TX', 14.94, 6.12, 9.79),
  UT: rate('UT', 12.22, 7.86, 9.97),
  VT: rate('VT', 21.90, 11.58, 18.41),
  VA: rate('VA', 14.41, 8.99, 10.62),
  WA: rate('WA', 11.90, 6.61, 10.13),
  WV: rate('WV', 15.07, 7.81, 11.05),
  WI: rate('WI', 17.18, 8.54, 12.72),
  WY: rate('WY', 12.47, 7.96, 9.14),
};
