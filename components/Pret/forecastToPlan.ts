import { PRET_RECIPES, PRET_SITES, DEMO_TODAY, dayOffset, type ProductionRecipe, type Site } from '@/components/Production/fixtures';
import { daySummary } from '@/components/Production/salesReport';
import { LOWER_REASONS, RAISE_REASONS, type DayForecastChange, type ForecastAdjustment } from './forecastAdjustments';

/**
 * Support Centre's "forecast to plan" view: for each product, shop and past
 * day, Pret's forecast (Pret sends it to Edify), the manager's number after
 * their changes, the number after Edify applies the production rules, and
 * what sold.
 *
 * The production rules are placeholders until Pret confirms its real ones.
 */

export type RuleId = 'minimum' | 'maximum' | 'tray';

const MIN_ON_SHELF = 6;
const SPOKE_SHELF_MAX = 45;
const TRAY = 6;

export const PRODUCTION_RULES: { id: RuleId; name: string; sentence: string }[] = [
  {
    id: 'minimum',
    name: 'Minimum on shelf',
    sentence: `Every sandwich, wrap and salad on a shop's range starts the day with at least ${MIN_ON_SHELF}, so the shelf looks full. Hot food is made through the day, so it has no minimum.`,
  },
  {
    id: 'maximum',
    name: 'Maximum for the shelf',
    sentence: `A Spoke's shelf holds up to ${SPOKE_SHELF_MAX} of one sandwich, wrap or salad.`,
  },
  {
    id: 'tray',
    name: 'Rounded to full trays',
    sentence: `Bakery bakes in trays of ${TRAY}, so the plan rounds to the nearest full tray, and never below one.`,
  },
];

export function ruleName(id: RuleId): string {
  return PRODUCTION_RULES.find(r => r.id === id)?.name ?? id;
}

export type RuleStep = { rule: RuleId; delta: number };

export type ShopLine = {
  date: string;
  siteId: string;
  shopName: string;
  skuId: string;
  name: string;
  category: ProductionRecipe['category'];
  edify: number;
  /** The manager's number: their product change, else their whole-day change, else Pret's forecast. */
  manager: number;
  managerReason: string | null;
  planned: number;
  steps: RuleStep[];
  sold: number;
  /** Demand reached the plan, so sales stopped when stock ran out. */
  soldOut: boolean;
};

/** The last seven trading days, most recent first. */
export function reviewDates(): string[] {
  return Array.from({ length: 7 }, (_, i) => dayOffset(-(i + 1), DEMO_TODAY));
}

export function shopLabel(site: Site): string {
  return site.name.replace(/^Pret /, '');
}

function hash(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i += 1) h = (h * 31 + input.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/**
 * Demo history: past days need manager changes across the estate, more
 * than anyone will make by hand in a walkthrough. Changes saved in the
 * prototype win over these.
 */
function historicChange(siteId: string, skuId: string, date: string, edify: number): { value: number; reason: string } | null {
  const h = hash(`${siteId}|${skuId}|${date}|manager`);
  if (h % 100 >= 12) return null;
  const raise = (h >> 7) % 100 < 55;
  const pct = 0.1 + ((h >> 3) % 26) / 100;
  const step = Math.max(2, Math.round(edify * pct));
  const list = raise ? RAISE_REASONS : LOWER_REASONS;
  // The first few reasons on each list come up most often, as they would.
  let i = (h >> 11) % (list.length * 2);
  if (i >= list.length) i %= 3;
  return { value: Math.max(0, raise ? edify + step : edify - step), reason: list[i] };
}

/** Fillings and prep feed other recipes; customers never buy them. */
const COMPONENT_IDS = new Set(PRET_RECIPES.flatMap(r => r.subRecipes?.map(s => s.recipeId) ?? []));

function isSoldToCustomers(recipe: ProductionRecipe): boolean {
  return !recipe.isPrep && !COMPONENT_IDS.has(recipe.id) && !/filling|mise/i.test(recipe.name);
}

function applyRules(site: Site, recipe: ProductionRecipe, value: number): { planned: number; steps: RuleStep[] } {
  let v = value;
  const steps: RuleStep[] = [];
  const madeAhead = recipe.defaultMode !== 'increment';
  const category = recipe.category;
  const onShelf = madeAhead && (category === 'Sandwich' || category === 'Salad');
  if (onShelf && v < MIN_ON_SHELF) {
    steps.push({ rule: 'minimum', delta: MIN_ON_SHELF - v });
    v = MIN_ON_SHELF;
  }
  if (onShelf && site.type === 'SPOKE' && v > SPOKE_SHELF_MAX) {
    steps.push({ rule: 'maximum', delta: SPOKE_SHELF_MAX - v });
    v = SPOKE_SHELF_MAX;
  }
  if (madeAhead && category === 'Bakery' && v % TRAY !== 0) {
    const trays = Math.max(TRAY, Math.round(v / TRAY) * TRAY);
    steps.push({ rule: 'tray', delta: trays - v });
    v = trays;
  }
  return { planned: v, steps };
}

/** What a shop's number becomes once the production rules have run. */
export function planFor(siteId: string, recipe: ProductionRecipe, value: number): { planned: number; steps: RuleStep[] } {
  const site = PRET_SITES.find(s => s.id === siteId);
  return site ? applyRules(site, recipe, value) : { planned: value, steps: [] };
}

export function buildShopLines(
  date: string,
  adjustments: ForecastAdjustment[],
  dayChanges: DayForecastChange[],
): ShopLine[] {
  const out: ShopLine[] = [];
  for (const site of PRET_SITES) {
    const dayChange = dayChanges.find(c => c.siteId === site.id && c.date === date);
    const multiplier = dayChange ? dayChange.value / Math.max(dayChange.edify, 1) : 1;
    for (const row of daySummary(site.id, date).rows) {
      if (row.forecast <= 0 || !isSoldToCustomers(row.line.recipe)) continue;
      const skuId = row.line.item.skuId;
      const edify = row.forecast;
      const saved = adjustments.find(a => a.siteId === site.id && a.skuId === skuId && a.date === date);
      const historic = saved || dayChange ? null : historicChange(site.id, skuId, date, edify);
      let manager = edify;
      let managerReason: string | null = null;
      if (saved) {
        manager = saved.value;
        managerReason = saved.reason;
      } else if (dayChange) {
        manager = Math.round(edify * multiplier);
        managerReason = manager !== edify ? dayChange.reason : null;
      } else if (historic) {
        manager = historic.value;
        managerReason = historic.reason;
      }
      const category = row.line.recipe.category;
      const { planned, steps } = applyRules(site, row.line.recipe, manager);
      out.push({
        date,
        siteId: site.id,
        shopName: shopLabel(site),
        skuId,
        name: row.line.recipe.name,
        category,
        edify,
        manager,
        managerReason,
        planned,
        steps,
        sold: Math.min(planned, row.sold),
        soldOut: planned > 0 && row.sold >= planned,
      });
    }
  }
  return out;
}

/** A rule took back at least half of what the manager changed. */
export function undone(l: ShopLine): boolean {
  const managerMove = l.manager - l.edify;
  const rulesMove = l.planned - l.manager;
  return managerMove !== 0 && Math.sign(rulesMove) === -Math.sign(managerMove) && Math.abs(rulesMove) * 2 >= Math.abs(managerMove);
}

export type ProductFlow = {
  skuId: string;
  name: string;
  edify: number;
  manager: number;
  planned: number;
  sold: number;
  shops: ShopLine[];
  raisedShops: number;
  loweredShops: number;
  reasons: { reason: string; count: number }[];
  rules: { rule: RuleId; delta: number; shops: number }[];
  /** Shops where a rule moved the number back against the manager's change. */
  undoneShops: number;
  soldOutShops: number;
};

export function byProduct(lines: ShopLine[]): ProductFlow[] {
  const groups = new Map<string, ShopLine[]>();
  for (const l of lines) groups.set(l.skuId, [...(groups.get(l.skuId) ?? []), l]);
  return [...groups.values()].map(shops => {
    const sum = (f: (l: ShopLine) => number) => shops.reduce((t, l) => t + f(l), 0);
    const reasons = new Map<string, number>();
    const rules = new Map<RuleId, { delta: number; shops: number }>();
    for (const l of shops) {
      if (l.managerReason) reasons.set(l.managerReason, (reasons.get(l.managerReason) ?? 0) + 1);
      for (const s of l.steps) {
        const r = rules.get(s.rule) ?? { delta: 0, shops: 0 };
        rules.set(s.rule, { delta: r.delta + s.delta, shops: r.shops + 1 });
      }
    }
    return {
      skuId: shops[0].skuId,
      name: shops[0].name,
      edify: sum(l => l.edify),
      manager: sum(l => l.manager),
      planned: sum(l => l.planned),
      sold: sum(l => l.sold),
      shops,
      raisedShops: shops.filter(l => l.manager > l.edify).length,
      loweredShops: shops.filter(l => l.manager < l.edify).length,
      reasons: [...reasons].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count),
      rules: PRODUCTION_RULES.flatMap(r => {
        const t = rules.get(r.id);
        return t ? [{ rule: r.id, ...t }] : [];
      }),
      undoneShops: shops.filter(undone).length,
      soldOutShops: shops.filter(l => l.soldOut).length,
    };
  });
}

export function totalsOf(lines: ShopLine[]) {
  const sum = (f: (l: ShopLine) => number) => lines.reduce((t, l) => t + f(l), 0);
  return {
    edify: sum(l => l.edify),
    manager: sum(l => l.manager),
    planned: sum(l => l.planned),
    sold: sum(l => l.sold),
    managerChanges: lines.filter(l => l.manager !== l.edify).length,
    ruleChanges: lines.filter(l => l.steps.length > 0).length,
    soldOut: lines.filter(l => l.soldOut).length,
  };
}
