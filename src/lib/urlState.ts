import {
  CATEGORIES,
  IMPACT_META,
  type CategoryId,
  type ImpactType,
} from '../../shared/baajaCatalog';
import { STATE_CODE_TO_NAME } from '../data/usStates';

export interface AppUrlState {
  tab: 'projects' | 'estimator' | 'statutes' | 'feed' | 'timeline';
  category: CategoryId | 'all';
  impact: ImpactType | 'all';
  state: string | null;
  q: string;
  project: string | null;
  layer: 'projects' | 'eia-res' | 'eia-ind';
}

export const DEFAULT_URL_STATE: AppUrlState = {
  tab: 'projects',
  category: 'all',
  impact: 'all',
  state: null,
  q: '',
  project: null,
  layer: 'projects',
};

const VALID_TABS = new Set<AppUrlState['tab']>([
  'projects',
  'estimator',
  'statutes',
  'feed',
  'timeline',
]);

const VALID_LAYERS = new Set<AppUrlState['layer']>([
  'projects',
  'eia-res',
  'eia-ind',
]);

const VALID_CATEGORIES = new Set<CategoryId>(CATEGORIES.map((c) => c.id));
const VALID_IMPACTS = new Set<ImpactType>(
  Object.keys(IMPACT_META) as ImpactType[]
);

function parseStateCode(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const normalized = raw.trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(normalized) && normalized in STATE_CODE_TO_NAME) {
    return normalized;
  }
  return null;
}

function serializeUrlState(state: Partial<AppUrlState>): URLSearchParams {
  const params = new URLSearchParams();

  if (state.tab && VALID_TABS.has(state.tab) && state.tab !== DEFAULT_URL_STATE.tab) {
    params.set('tab', state.tab);
  }

  if (
    state.category &&
    state.category !== 'all' &&
    VALID_CATEGORIES.has(state.category)
  ) {
    params.set('category', state.category);
  }

  if (
    state.impact &&
    state.impact !== 'all' &&
    VALID_IMPACTS.has(state.impact)
  ) {
    params.set('impact', state.impact);
  }

  const validState = parseStateCode(state.state);
  if (validState) {
    params.set('state', validState);
  }

  const trimmedQuery = state.q?.trim();
  if (trimmedQuery) {
    params.set('q', trimmedQuery);
  }

  const trimmedProject = state.project?.trim();
  if (trimmedProject) {
    params.set('project', trimmedProject);
  }

  if (
    state.layer &&
    VALID_LAYERS.has(state.layer) &&
    state.layer !== DEFAULT_URL_STATE.layer
  ) {
    params.set('layer', state.layer);
  }

  return params;
}

export function readUrlState(): AppUrlState {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_URL_STATE };
  }

  const params = new URLSearchParams(window.location.search);

  const rawTab = params.get('tab') as AppUrlState['tab'] | null;
  const tab = rawTab && VALID_TABS.has(rawTab) ? rawTab : DEFAULT_URL_STATE.tab;

  const rawCategory = params.get('category') as CategoryId | null;
  const category: CategoryId | 'all' =
    rawCategory && VALID_CATEGORIES.has(rawCategory) ? rawCategory : 'all';

  const rawImpact = params.get('impact') as ImpactType | null;
  const impact: ImpactType | 'all' =
    rawImpact && VALID_IMPACTS.has(rawImpact) ? rawImpact : 'all';

  const state = parseStateCode(params.get('state'));
  const q = params.get('q')?.trim() ?? '';
  const project = params.get('project')?.trim() || null;

  const rawLayer = params.get('layer') as AppUrlState['layer'] | null;
  const layer =
    rawLayer && VALID_LAYERS.has(rawLayer) ? rawLayer : DEFAULT_URL_STATE.layer;

  return {
    tab,
    category,
    impact,
    state,
    q,
    project,
    layer,
  };
}

export function writeUrlState(state: AppUrlState): void {
  if (typeof window === 'undefined') return;

  const params = serializeUrlState(state);
  const qs = params.toString();
  const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;

  if (nextUrl !== currentUrl) {
    window.history.replaceState(null, '', nextUrl);
  }
}

export function buildShareUrl(overrides: Partial<AppUrlState>): string {
  const params = serializeUrlState(overrides);
  const qs = params.toString();
  const suffix = qs ? `?${qs}` : '';

  if (typeof window === 'undefined') {
    return `/${suffix}`;
  }

  return `${window.location.origin}${window.location.pathname}${suffix}`;
}
