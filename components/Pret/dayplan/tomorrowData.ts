import { DEMO_TODAY, dayOffset, forecastFor, getRecipe, getSite, PRET_BENCHES, productionItemsAt } from '@/components/Production/fixtures';
import { toMin } from './planner';

/**
 * Tomorrow for one shop: Pret's forecast for the products the shop makes,
 * and the fixed production runs that come from it. Pret send the forecast;
 * Edify shows it, keeps the GM's changes with a reason, and plans from it.
 */

/** Day plan shops to the kitchens in the production fixtures. */
const KITCHEN: Record<string, string> = {
  'fitzroy-espresso': 'hub-central',
  'fitzroy-kings-cross': 'site-spoke-south',
  'fitzroy-heathrow': 'site-hybrid-airport',
  'fitzroy-gatwick': 'site-hybrid-hub-gatwick',
  'fitzroy-islington': 'site-standalone-north',
};

export const kitchenOf = (siteId: string) => KITCHEN[siteId];

/** Tomorrow in the production fixtures, so changes here show on the forecast page. */
export const TOMORROW = dayOffset(1, DEMO_TODAY);
const LAST_WEEK = dayOffset(-6, DEMO_TODAY);

/** When Pret's forecast for tomorrow lands. Demo time until Pret confirm it. */
export const FORECAST_IN = '04:30';

export type Phases = { morning: number; midday: number; afternoon: number };

export type TomorrowLine = {
  skuId: string;
  name: string;
  pret: number;
  phases: Phases;
  /** Made in a fixed run rather than through the day. */
  fixed: boolean;
  flag?: string;
};

export type Run = { label: string; start: number };

export type Tomorrow = {
  kitchen: string;
  lines: TomorrowLine[];
  lastWeek: number;
  /** The shop makes these itself. Otherwise the Hub makes them from the shop's figures. */
  makesHere: boolean;
  runs: Run[];
};

/** Reasons a line is worth a look, where Pret's feed doesn't carry one. Demo data. */
const FLAGS: Record<string, Record<string, string>> = {
  'hub-central': {
    'sku-croissant': 'Sold out at 08:40 last week',
    'sku-chicken-caesar': 'A conference at Church House is on the Support Centre events list',
  },
  'site-standalone-north': { 'sku-croissant': 'Sold out at 09:10 last week' },
};

const split = (n: number, p?: Phases): Phases => {
  if (p) {
    const sum = p.morning + p.midday + p.afternoon || 1;
    const morning = Math.round((n * p.morning) / sum);
    const midday = Math.round((n * p.midday) / sum);
    return { morning, midday, afternoon: Math.max(0, n - morning - midday) };
  }
  const morning = Math.round(n * 0.4);
  const midday = Math.round(n * 0.45);
  return { morning, midday, afternoon: n - morning - midday };
};

export function tomorrowAt(siteId: string): Tomorrow | null {
  const kitchen = KITCHEN[siteId];
  if (!kitchen) return null;
  const own = productionItemsAt(kitchen);
  const hubId = getSite(kitchen)?.hubId;
  const makesHere = own.length > 0;
  const items = makesHere ? own : hubId ? productionItemsAt(hubId) : [];

  const lines: TomorrowLine[] = [];
  let lastWeek = 0;
  for (const item of items) {
    const recipe = getRecipe(item.recipeId);
    if (!recipe || recipe.category === 'Beverage' || recipe.isPrep) continue;
    if (lines.some(l => l.skuId === item.skuId)) continue;
    const f = forecastFor(kitchen, item.skuId, TOMORROW);
    if (!f || f.projectedUnits <= 0) continue;
    lastWeek += forecastFor(kitchen, item.skuId, LAST_WEEK)?.projectedUnits ?? 0;
    const event = f.signals.find(s => s.signal === 'event' && s.note)?.note;
    lines.push({
      skuId: item.skuId,
      name: recipe.name,
      pret: f.projectedUnits,
      phases: split(f.projectedUnits, f.byPhase),
      fixed: item.mode === 'run',
      flag: FLAGS[kitchen]?.[item.skuId] ?? event,
    });
  }
  lines.sort((a, b) => Number(!!b.flag) - Number(!!a.flag) || b.pret - a.pret);

  const starts = new Map<string, number>();
  for (const b of PRET_BENCHES.filter(x => x.siteId === (makesHere ? kitchen : hubId))) {
    for (const r of b.runs ?? []) {
      if (!/^P\d/.test(r.label)) continue;
      const at = toMin(r.startTime);
      starts.set(r.label, Math.min(starts.get(r.label) ?? at, at));
    }
  }
  const runs = [...starts].map(([label, start]) => ({ label, start })).sort((a, b) => a.start - b.start);

  return { kitchen, lines, lastWeek, makesHere, runs };
}

/**
 * What each fixed run makes. The first run lays down the morning and most
 * of lunch, later runs top up lunch and the afternoon. A rough split until
 * the production plan reads the forecast directly.
 */
export function runTotals(lines: { fixed: boolean; value: number; phases: Phases; pret: number }[], runs: Run[]): { run: Run; items: number }[] {
  const scaled = lines.filter(l => l.fixed).map(l => split(l.value, l.pret ? l.phases : undefined));
  const sum = (k: keyof Phases) => scaled.reduce((s, p) => s + p[k], 0);
  const [m, d, a] = [sum('morning'), sum('midday'), sum('afternoon')];
  if (!runs.length) return [];
  if (runs.length === 1) return [{ run: runs[0], items: m + d + a }];
  if (runs.length === 2) {
    const first = m + Math.round(d * 0.6);
    return [{ run: runs[0], items: first }, { run: runs[1], items: m + d + a - first }];
  }
  const first = m + Math.round(d * 0.5);
  const second = d - Math.round(d * 0.5);
  return runs.map((run, k) => ({ run, items: k === 0 ? first : k === 1 ? second : k === 2 ? a : 0 })).filter(r => r.items > 0);
}
