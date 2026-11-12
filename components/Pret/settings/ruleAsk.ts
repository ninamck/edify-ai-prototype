import { PRET_SITES } from '@/components/Production/fixtures';
import { PRET_CATALOGUE } from '@/components/Pret/pretCatalogue';
import { ROUTE_PRODUCTS, type Route } from '@/components/Pret/productRoutes';
import { CASH_SHOPS, type CashRules, type ShopProfile } from '@/components/Pret/cashFixtures';
import type { CountPlan } from '@/components/Pret/countStore';

/**
 * Reads a Support Centre request like "Airport shops do 4 spot checks a day from Monday"
 * into a change Edify can preview. Demo-grade: keyword matching over Pret's own names.
 */

export type CashField = Extract<keyof CashRules, 'tillFloat' | 'safeFloat' | 'safeLimit' | 'spotChecksPerDay' | 'flagAt' | 'reasonAt' | 'maxOuterBag' | 'collectionDays'>;
export type CashScope = ShopProfile | 'all' | string;

export type Ask =
  | { kind: 'cash'; field: CashField; value: number | number[]; scope: CashScope; from: string }
  | { kind: 'key-line-add'; productId: string; every: 'daily' | 'weekly'; day?: string }
  | { kind: 'key-line-remove'; productId: string }
  | { kind: 'full-count-day'; day: CountPlan['fullCountDay'] }
  | { kind: 'route'; productId: string; siteId: string; route: Route; from: string }
  | { kind: 'unclear'; reply: string };

export const ASK_EXAMPLES = [
  'Airport shops do 4 spot checks a day from Monday',
  'Add coconut milk to the daily key lines',
  "King's Cross orders spinach & feta rolls direct from Monday",
];

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const SHORT_DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const STOP = new Set(['the', 'and', 'from', 'with', 'for', 'add', 'key', 'line', 'lines', 'daily', 'weekly', 'every', 'day', 'count', 'counted', 'remove', 'stop', 'counting', 'direct', 'order', 'orders', 'make', 'makes', 'its', 'own', 'shop', 'shops', 'hub']);

function iso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** "from Monday", "from tomorrow", "from 1 December". Rules start tomorrow at the earliest. */
export function parseFrom(text: string, today: Date): string {
  const t = text.toLowerCase();
  const next = new Date(today);
  next.setDate(next.getDate() + 1);
  const day = WEEKDAYS.findIndex(d => new RegExp(`from (next )?${d}`).test(t));
  if (day >= 0) {
    const d = new Date(today);
    do d.setDate(d.getDate() + 1); while (d.getDay() !== day);
    return iso(d);
  }
  const m = /from (\d{1,2})(?:st|nd|rd|th)? ([a-z]{3})/.exec(t);
  if (m && MONTHS.includes(m[2])) {
    const d = new Date(today.getFullYear(), MONTHS.indexOf(m[2]), Number(m[1]));
    if (d <= today) d.setFullYear(d.getFullYear() + 1);
    return iso(d);
  }
  return iso(next);
}

function tokens(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[’']/g, '')
    .split(/[^a-z0-9]+/)
    .filter(w => w.length >= 3 && !STOP.has(w))
    .map(w => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w));
}

function bestProduct<T extends { id: string; name: string }>(text: string, list: T[]): T | undefined {
  const have = new Set(tokens(text));
  let best: { p: T; score: number; ratio: number } | undefined;
  for (const p of list) {
    const want = tokens(p.name);
    if (want.length === 0) continue;
    const score = want.filter(w => have.has(w)).length;
    const ratio = score / want.length;
    if (score === 0 || ratio < 0.6) continue;
    if (!best || score > best.score || (score === best.score && ratio > best.ratio)) best = { p, score, ratio };
  }
  return best?.p;
}

function aliases(name: string): string[] {
  const n = name.toLowerCase().replace(/^pret /, '');
  return [n, n.replace(/[’']/g, '')];
}

function matchSite<T>(text: string, list: T[], nameOf: (x: T) => string): T | undefined {
  const t = text.toLowerCase();
  const full = list.find(x => aliases(nameOf(x)).some(a => t.includes(a)));
  if (full) return full;
  const byFirst = list.filter(x => t.includes(aliases(nameOf(x))[0].split(' ')[0]));
  return byFirst.length === 1 ? byFirst[0] : undefined;
}

const CASH_FIELDS: [RegExp, CashField][] = [
  [/spot ?checks?/, 'spotChecksPerDay'],
  [/safe limit|safe hold/, 'safeLimit'],
  [/safe float/, 'safeFloat'],
  [/till float|float (per|for each) till/, 'tillFloat'],
  [/outer bag/, 'maxOuterBag'],
  [/reason/, 'reasonAt'],
  [/flag/, 'flagAt'],
  [/collect/, 'collectionDays'],
];

function cashScope(t: string): CashScope | undefined {
  if (/every shop|all shops|estate/.test(t)) return 'all';
  if (/airport/.test(t)) return 'airport';
  if (/station/.test(t)) return 'station';
  if (/high street/.test(t)) return 'high-street';
  return matchSite(t, CASH_SHOPS, s => s.name)?.siteId;
}

function routeOf(t: string): Route | undefined {
  if (/reporting only/.test(t)) return 'reporting';
  if (/direct/.test(t)) return 'direct';
  if (/makes? (its|their) own|spoke makes|make it (in|at) the shop/.test(t)) return 'spoke-makes';
  if (/hub makes|from the hub|made at the hub|back to the hub/.test(t)) return 'hub-makes';
  return undefined;
}

export function parseAsk(text: string, now: Date, routeToday: Date): Ask {
  const t = text.toLowerCase().trim();
  if (!t) return { kind: 'unclear', reply: 'Tell me what to change.' };

  if (/full count/.test(t)) {
    const day: CountPlan['fullCountDay'] | undefined = /last day/.test(t) ? 'last-day' : /last sunday/.test(t) ? 'last-sunday' : /first monday/.test(t) ? 'first-monday' : undefined;
    if (day) return { kind: 'full-count-day', day };
    return { kind: 'unclear', reply: 'The full count can be on the last Sunday, the last day or the first Monday of the month. Which one?' };
  }

  if (/key lines?|stop counting/.test(t)) {
    const product = bestProduct(t, PRET_CATALOGUE);
    if (!product) return { kind: 'unclear', reply: "I couldn't find that product in Pret's catalogue. Try its name as it appears on the BFL order." };
    if (/remove|drop|stop counting|take .* off/.test(t)) return { kind: 'key-line-remove', productId: product.id };
    const weekly = WEEKDAYS.findIndex(d => t.includes(`every ${d}`) || t.includes(`on ${d}`));
    if (weekly >= 0) return { kind: 'key-line-add', productId: product.id, every: 'weekly', day: SHORT_DAY[weekly] };
    if (/weekly|once a week/.test(t)) return { kind: 'key-line-add', productId: product.id, every: 'weekly', day: 'Mon' };
    return { kind: 'key-line-add', productId: product.id, every: 'daily' };
  }

  const route = routeOf(t);
  if (route) {
    const product = bestProduct(t, ROUTE_PRODUCTS);
    if (!product) return { kind: 'unclear', reply: "Which product? I couldn't match it to anything Pret sells." };
    const site = /every shop|all shops|across the estate/.test(t) ? 'all' : matchSite(t, PRET_SITES, s => s.name)?.id;
    if (!site) return { kind: 'unclear', reply: 'Which shop? Name it, or say every shop.' };
    return { kind: 'route', productId: product.id, siteId: site, route, from: parseFrom(t, routeToday) };
  }

  const field = CASH_FIELDS.find(([re]) => re.test(t))?.[1];
  if (field) {
    const scope = cashScope(t);
    if (!scope) return { kind: 'unclear', reply: 'Which shops? Say airport, station or high street shops, one shop by name, or every shop.' };
    const before = t.split(/ from /)[0];
    if (field === 'collectionDays') {
      const days = WEEKDAYS.map((d, i) => (new RegExp(`\\b(${d}|${d.slice(0, 3)})s?\\b`).test(before) ? i : -1)).filter(i => i >= 0);
      if (days.length === 0) return { kind: 'unclear', reply: 'Which days should collections be on?' };
      return { kind: 'cash', field, value: days, scope, from: parseFrom(t, now) };
    }
    const n = /£?\s*(\d[\d,]*(?:\.\d+)?)/.exec(before);
    if (!n) return { kind: 'unclear', reply: 'What should the new value be?' };
    return { kind: 'cash', field, value: Number(n[1].replace(/,/g, '')), scope, from: parseFrom(t, now) };
  }

  return {
    kind: 'unclear',
    reply: `I can change cash rules, the count plan and product routes. Try something like "${ASK_EXAMPLES[0]}".`,
  };
}
