import { isMultiCurrencyDemo } from '@/lib/demoConfig';
import { PRET_CATALOGUE } from '@/components/Pret/pretCatalogue';
import type { PretCatalogueItem } from '@/components/Pret/pretCatalogueTypes';
import { pretProduct } from '@/components/Pret/pretUnits';
import { addDays, formatTime, isoDate, parseIsoDate } from './format';
import type {
  BasketFixtures, BasketLine, BasketOrder, CatalogueProduct, DemandChange, ForecastTile, SupplierSummary,
} from './types';

export type BasketSite = { id: string; name: string; spoke: boolean };

/** What has happened since the order was first worked out: quick counts and late deliveries that arrived. */
export type BasketInputs = {
  counts?: Record<string, { quantity: number; at: string; by: string }>;
  arrived?: Record<string, string>;
};

export const DEFAULT_BASKET_SITE: BasketSite = { id: 'fitzroy-espresso', name: 'Pret Victoria Hub', spoke: false };
export const APPROVAL_LIMIT = 200;

/** Typical use by weekday, Sunday first. Fridays and Saturdays run busiest. */
const WEEKDAY_SHAPE = [1.1, 0.8, 0.85, 0.9, 1, 1.3, 1.5];

const QUARTER_HOUR = 15 * 60 * 1000;

function clockFrom(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** A cut-off clock time relative to now, so the demo always has one urgent and one passed. */
function relativeClock(now: Date, offsetMs: number, round: 'up' | 'down'): string {
  const shifted = now.getTime() + offsetMs;
  const rounded = round === 'up'
    ? Math.ceil(shifted / QUARTER_HOUR) * QUARTER_HOUR
    : Math.floor(shifted / QUARTER_HOUR) * QUARTER_HOUR;
  const date = new Date(rounded);
  if (isoDate(date) !== isoDate(now)) return round === 'up' ? '23:45' : '00:15';
  return clockFrom(date);
}

export function cutOffFor(supplier: SupplierSummary, deliveryDate: string): Date {
  const [hours, minutes] = supplier.cutOffTime.split(':').map(Number);
  const date = parseIsoDate(addDays(deliveryDate, -supplier.leadTimeDays));
  date.setHours(hours, minutes, 0, 0);
  return date;
}

export function deliversOn(supplier: SupplierSummary, date: string): boolean {
  const weekday = parseIsoDate(date).getDay();
  return supplier.deliveryDays.includes(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][weekday]);
}

/** The supplier's next delivery dates from today, with their cut-offs. */
export function deliveryOptions(supplier: SupplierSummary, today: string, count = 6) {
  const options: { date: string; cutOffAt: Date }[] = [];
  for (let offset = 0; options.length < count && offset < 28; offset += 1) {
    const date = addDays(today, offset);
    if (offset < supplier.leadTimeDays || !deliversOn(supplier, date)) continue;
    options.push({ date, cutOffAt: cutOffFor(supplier, date) });
  }
  return options;
}

/** First choice is the earliest delivery; if its cut-off has passed, move to the next. */
function pickDelivery(supplier: SupplierSummary, today: string, now: Date) {
  const options = deliveryOptions(supplier, today, 8);
  const first = options[0];
  const open = options.find((option) => option.cutOffAt.getTime() > now.getTime()) ?? first;
  return {
    deliveryDate: open.date,
    cutOffAt: open.cutOffAt,
    movedFrom: open.date !== first.date ? first.date : undefined,
  };
}

function expectedUse(today: string, through: string, daily: number, demand: DemandChange | null) {
  const days = [];
  for (let date = today; date <= through; date = addDays(date, 1)) {
    const usual = daily * WEEKDAY_SHAPE[parseIsoDate(date).getDay()];
    const quantity = demand && demand.date === date ? usual * (demand.percent / 100) : usual;
    days.push({ date, quantity: Math.round(quantity * 100) / 100, usual: Math.round(usual * 100) / 100 });
  }
  return days;
}

function lastFour(today: string, quantities: number[]) {
  return quantities.map((quantity, index) => ({ date: addDays(today, -7 * (quantities.length - index)), quantity }));
}

type LineSpec = Omit<BasketLine, 'id' | 'forecast' | 'lastOrders' | 'incoming' | 'overdue' | 'stockAsOf' | 'stockSource' | 'stockWeak' | 'lastUse' | 'dailyAverage'> & {
  daily: number;
  last: number[];
  incoming?: { inDays: number; quantity: number; orderedDaysAgo: number }[];
  overdue?: { daysAgo: number; quantity: number; orderedDaysAgo: number }[];
  stockWeak?: boolean;
  stockSource?: 'live' | 'stocktake';
  stockDaysOld?: number;
  startQuantity?: number;
};

export type FixtureLine = BasketLine & { startQuantity: number };

/** Spokes sell less, so they use less and order less, but never round a line to nothing. */
function scaleSpec(spec: LineSpec, scale: number): LineSpec {
  if (scale === 1) return spec;
  const round = (n: number) => Math.max(1, Math.round(n * scale));
  return {
    ...spec,
    daily: Math.round(spec.daily * scale * 100) / 100,
    onHand: spec.onHand === null ? null : Math.round(spec.onHand * scale),
    suggested: spec.suggested === 0 ? 0 : round(spec.suggested),
    startQuantity: spec.startQuantity === undefined ? undefined : round(spec.startQuantity),
    last: spec.last.map((q) => (q === 0 ? 0 : round(q))),
    rule: spec.rule ? { ...spec.rule, from: round(spec.rule.from), to: round(spec.rule.to) } : undefined,
  };
}

function stableJitter(seed: string, spread: number): number {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return 1 + (((Math.abs(h) % 1000) / 1000) * 2 - 1) * spread;
}

type LineCtx = {
  today: string;
  now: Date;
  coverEnd: string;
  deliveryDate: string;
  nextDelivery: string;
  demand: DemandChange | null;
  inputs: BasketInputs;
  spoke: boolean;
};

/**
 * Edify's suggestion: what the shop will use until the delivery after this
 * one, less what's on hand and already coming, plus half a day's safety
 * stock, rounded up to whole packs.
 */
function workOut(line: Pick<BasketLine, 'packSize' | 'forecast' | 'incoming' | 'onHand'>, daily: number, ctx: LineCtx) {
  const window = line.forecast.filter((d) => d.date < ctx.nextDelivery);
  const need = Math.round(window.reduce((sum, d) => sum + d.quantity, 0));
  const onHandGuessed = line.onHand === null;
  const onHand = line.onHand ?? Math.round(daily * 1.5);
  const coming = line.incoming.filter((d) => d.date < ctx.nextDelivery).reduce((sum, d) => sum + d.quantity, 0);
  const safety = Math.max(1, Math.round(daily * 0.5));
  const units = Math.max(0, need - onHand - coming + safety);
  const packs = Math.ceil(units / line.packSize);
  return { needUntil: ctx.nextDelivery, need, onHand, onHandGuessed, coming, safety, units, packs };
}

function buildLine(spec: LineSpec, ctx: LineCtx): FixtureLine {
  const { daily, last, incoming = [], overdue = [], stockDaysOld = 0, startQuantity, ...rest } = spec;
  const stockAsOf = new Date(ctx.now);
  if (stockDaysOld > 0) stockAsOf.setDate(stockAsOf.getDate() - stockDaysOld);
  else stockAsOf.setMinutes(stockAsOf.getMinutes() - 12);
  const item = pretProduct(spec.productId);
  const counted = ctx.inputs.counts?.[spec.productId];
  const arrivedAt = ctx.inputs.arrived?.[spec.productId];
  const lateQuantity = overdue.reduce((sum, d) => sum + d.quantity, 0);

  let onHand = spec.onHand;
  let stockWeak = spec.stockWeak ?? false;
  let stockSource: 'live' | 'stocktake' = spec.stockSource ?? 'live';
  let asOf = stockAsOf.toISOString();
  if (arrivedAt && onHand !== null) onHand += lateQuantity;
  if (counted) {
    onHand = counted.quantity;
    stockWeak = false;
    stockSource = 'stocktake';
    asOf = counted.at;
  }

  const base = {
    ...rest,
    onHand,
    id: `line-${spec.productId}`,
    stockWeak,
    stockSource,
    stockAsOf: asOf,
    forecast: expectedUse(ctx.today, ctx.coverEnd, daily, ctx.demand),
    lastOrders: lastFour(ctx.today, last),
    lastUse: [21, 14, 7].map((back) => {
      const date = addDays(ctx.today, -back);
      const usual = daily * WEEKDAY_SHAPE[parseIsoDate(date).getDay()];
      return { date, quantity: Math.max(0, Math.round(usual * stableJitter(`${spec.productId}|${date}`, 0.15))) };
    }),
    dailyAverage: daily,
    incoming: incoming.map((d) => ({ date: addDays(ctx.today, d.inDays), quantity: d.quantity, orderedOn: addDays(ctx.today, -d.orderedDaysAgo) })),
    overdue: arrivedAt ? [] : overdue.map((d) => ({ date: addDays(ctx.today, -d.daysAgo), quantity: d.quantity, orderedOn: addDays(ctx.today, -d.orderedDaysAgo) })),
    recipeUnit: item && item.recipeUnit !== 'g' && item.recipeUnit !== 'ml' && item.recipePerCount > 1 ? item.recipeUnit : undefined,
    recipePerCount: item?.recipePerCount,
    counted: counted ? { at: counted.at, by: counted.by } : undefined,
    arrived: arrivedAt ? { quantity: lateQuantity, at: arrivedAt } : undefined,
  };

  const fixed = spec.forMinimum || spec.addedByYou;
  const workings = fixed ? undefined : workOut(base, daily, ctx);
  let suggested = fixed ? spec.suggested : workings!.packs;
  const rule = spec.rule && workings ? { ...spec.rule, from: workings.packs, to: workings.packs + 1 } : undefined;
  if (rule) suggested = rule.to;

  const production =
    item?.kind === 'ingredient' && (!ctx.spoke || spec.productId === 'pret-mature-cheddar-slices' || spec.productId === 'pret-bread-fosters-bloomer')
      ? {
          where: ctx.spoke ? "Tomorrow's in-shop toasties" : "Tomorrow's Hub production plan",
          quantity: Math.max(1, Math.round(daily * WEEKDAY_SHAPE[parseIsoDate(addDays(ctx.today, 1)).getDay()] * (ctx.spoke ? 0.3 : 0.8))),
        }
      : undefined;

  return {
    ...base,
    suggested,
    rule,
    workings,
    production,
    startQuantity: fixed ? startQuantity ?? spec.suggested : suggested,
  };
}

const ALL_DAYS_BUT_SUNDAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function suppliersFor(now: Date): SupplierSummary[] {
  const suppliers: SupplierSummary[] = [
    {
      id: 'sup-bfl', name: 'BFL chilled', currency: 'GBP', minimum: 150,
      categories: ['Bread', 'Dairy', 'Fruit and veg', 'Meat', 'Fillings'], deliveryDays: ALL_DAYS_BUT_SUNDAY,
      cutOffTime: relativeClock(now, 2 * 60 * 60 * 1000, 'up'), leadTimeDays: 2,
    },
    {
      id: 'sup-bfl-ambient', name: 'BFL ambient and frozen', currency: 'GBP', minimum: 100,
      categories: ['Drinks', 'Snacks', 'Bakery', 'Packaging', 'Coffee bar'], deliveryDays: ['Mon', 'Wed', 'Fri'],
      cutOffTime: relativeClock(now, -60 * 60 * 1000, 'down'), leadTimeDays: 2,
    },
  ];
  if (isMultiCurrencyDemo) {
    suppliers.push({
      id: 'sup-secondcup-central', name: 'Second Cup Central Supply (Canada)', currency: 'CAD', minimum: 250,
      categories: ['Coffee', 'Syrups', 'Packaging'], deliveryDays: ['Mon'],
      cutOffTime: '17:00', leadTimeDays: 10,
    });
  }
  return suppliers;
}

const COUNT_UNIT_PLURAL: Record<string, string> = { each: 'units' };
const PACK_PLURAL: Record<string, string> = { box: 'boxes' };

/** Chilled lines go on the chilled drop; drinks, snacks, frozen and packaging on the other. */
function bflSupplierFor(item: PretCatalogueItem): string {
  if (item.area === 'Freezer' || item.area === 'Dry store' || item.area === 'Front counter') return 'sup-bfl-ambient';
  if (item.kind === 'drink') return 'sup-bfl-ambient';
  return 'sup-bfl';
}

function pretCatalogueProduct(item: PretCatalogueItem): CatalogueProduct {
  return {
    productId: item.id,
    supplierId: bflSupplierFor(item),
    name: item.name,
    orderUnit: item.packUnit,
    orderUnitPlural: PACK_PLURAL[item.packUnit] ?? `${item.packUnit}s`,
    packSize: item.packQty,
    stockUnit: COUNT_UNIT_PLURAL[item.countUnitPlural] ?? item.countUnitPlural,
    unitPrice: item.packCost,
  };
}

const CATALOGUE: CatalogueProduct[] = [
  ...PRET_CATALOGUE.map(pretCatalogueProduct),
  ...(isMultiCurrencyDemo
    ? ([
        { productId: 'espresso', supplierId: 'sup-secondcup-central', name: 'Espresso Forte Whole Bean', orderUnit: 'bag', orderUnitPlural: 'bags', packSize: 1, stockUnit: 'kg', unitPrice: 28 },
        { productId: 'sc-vanilla', supplierId: 'sup-secondcup-central', name: 'Second Cup Vanilla Syrup', orderUnit: 'bottle', orderUnitPlural: 'bottles', packSize: 1, stockUnit: 'l', unitPrice: 10.5 },
      ] satisfies CatalogueProduct[])
    : []),
];

/** Products a Spoke never orders: the Hub makes them and sends them over. */
const HUB_ONLY = new Set(PRET_CATALOGUE.filter((p) => !p.heldAtSpoke).map((p) => p.id));

function product(id: string) {
  const found = CATALOGUE.find((item) => item.productId === id);
  if (!found) throw new Error(`Unknown product ${id}`);
  return found;
}

export type FixtureOrder = Omit<BasketOrder, 'lines'> & { lines: FixtureLine[] };
export type Fixtures = Omit<BasketFixtures, 'orders'> & { orders: FixtureOrder[] };

export function buildFixtures(now: Date, site: BasketSite = DEFAULT_BASKET_SITE, inputs: BasketInputs = {}): Fixtures {
  const today = isoDate(now);
  const suppliers = suppliersFor(now);
  const demandChange: DemandChange = site.spoke
    ? { name: "King's Cross rail strike", date: addDays(today, 2), percent: 60 }
    : { name: 'Victoria Palace matinee', date: addDays(today, 2), percent: 150 };
  /** A Spoke sells about 60% of what the Hub shop does. */
  const scale = site.spoke ? 0.6 : 1;

  const order = (
    supplierId: string,
    specs: LineSpec[],
    extra: Partial<BasketOrder> = {},
  ): FixtureOrder => {
    const supplier = suppliers.find((s) => s.id === supplierId)!;
    const delivery = pickDelivery(supplier, today, now);
    const nextDelivery =
      deliveryOptions(supplier, today, 10).find((o) => o.date > delivery.deliveryDate)?.date ?? addDays(delivery.deliveryDate, 1);
    const ctx: LineCtx = {
      today, now, coverEnd: addDays(delivery.deliveryDate, 5), deliveryDate: delivery.deliveryDate, nextDelivery,
      demand: demandChange, inputs, spoke: site.spoke,
    };
    const lines = specs
      .filter((spec) => !(site.spoke && HUB_ONLY.has(spec.productId)))
      .map((spec) => scaleSpec(spec, scale));
    return {
      id: `ord-${supplierId}`,
      supplierId,
      supplierName: supplier.name,
      currency: supplier.currency,
      minimum: supplier.minimum,
      ...delivery,
      ...extra,
      lines: lines
        .map((spec) => buildLine(spec, ctx))
        .filter((line) => line.suggested > 0 || line.startsRemoved || line.addedByYou || line.forMinimum),
    };
  };

  const orders = [
    order('sup-bfl', [
      { ...product('pret-bread-fosters-bloomer'), suggested: 5, onHand: 34, daily: 14, last: [5, 5, 6, 5] },
      { ...product('pret-sourdough-bread-16mm'), suggested: 3, onHand: 9, daily: 7, last: [3, 2, 3, 3] },
      { ...product('pret-cucumbers'), suggested: 8, onHand: 21, daily: 7, last: [7, 8, 8, 7] },
      { ...product('pret-milk-semi-skimmed'), suggested: 5, onHand: 26, daily: 9, last: [4, 4, 5, 4], rule: { name: 'Extra milk before weekends', from: 4, to: 5, setBy: 'Priya Shah' } },
      { ...product('pret-coronation-mayo-chef-special-new-pack-size'), suggested: 1, onHand: 3, daily: 1.2, last: [1, 1, 2, 1], stockWeak: true, stockSource: 'stocktake', stockDaysOld: 9 },
      { ...product('pret-chicken-breast-uk-sliced'), suggested: 2, onHand: 4, daily: 3.5, last: [2, 2, 1, 2], overdue: [{ daysAgo: 1, quantity: 6, orderedDaysAgo: 4 }] },
      { ...product('pret-mature-cheddar-slices'), suggested: 1, onHand: 5, daily: 2.2, last: [1, 1, 1, 1], priceUp: 12 },
      { ...product('pret-avocado-hass'), suggested: 2, onHand: null, daily: 22, last: [2, 2, 3, 2] },
      { ...product('pret-wiltshire-ham-750g'), suggested: 1, onHand: 3, daily: 0.8, last: [1, 0, 1, 0], startsRemoved: true, recentRemovals: { removed: 2, of: 4 } },
      { ...product('pret-alt-milk-oat'), suggested: 0, startQuantity: 1, onHand: 4, daily: 1.4, last: [0, 1, 0, 0], addedByYou: true, lastChangedBy: 'Sam Okafor' },
    ], { dateEstimated: false }),
    order('sup-bfl-ambient', [
      { ...product('pret-coca-cola-330ml'), suggested: 2, onHand: 30, daily: 16, last: [2, 2, 2, 1] },
      { ...product('pret-crisps-salt'), suggested: 2, onHand: 20, daily: 12, last: [2, 1, 2, 2] },
      { ...product('pret-croissant-plain'), suggested: 2, onHand: 40, daily: 30, last: [2, 2, 2, 2], incoming: [{ inDays: 1, quantity: 36, orderedDaysAgo: 2 }] },
      { ...product('pret-organic-espresso-beans'), suggested: 1, onHand: 5, daily: 1.6, last: [1, 1, 1, 1] },
      { ...product('pret-12oz-cup-equity-high-street-franchise'), suggested: 1, onHand: 9, daily: 6, last: [1, 1, 0, 1], forMinimum: true },
    ]),
    ...(isMultiCurrencyDemo
      ? [order('sup-secondcup-central', [
          { ...product('espresso'), suggested: 6, onHand: 4, daily: 1.2, last: [6, 5, 6, 6] },
          { ...product('sc-vanilla'), suggested: 4, onHand: 2, daily: 0.5, last: [4, 4, 3, 4] },
        ], { dateEstimated: true })]
      : []),
  ];

  for (const o of orders) {
    const total = o.lines.reduce((sum, l) => sum + (l.startsRemoved ? 0 : l.startQuantity * l.unitPrice), 0);
    o.needsApproval = o.currency === 'GBP' && total > APPROVAL_LIMIT;
  }

  const amounts = [6420, 6180, 6590, 6310, 5980, 3120].map((a) => Math.round(a * scale));
  const changes = [1, -3, 38, 4, 2, -1];
  const forecast: ForecastTile[] = amounts.map((amount, index) => ({
    date: addDays(today, index),
    amount,
    change: changes[index],
  }));

  const workedOut = new Date(Math.floor(now.getTime() / (5 * 60 * 1000)) * 5 * 60 * 1000);
  const stockAt = new Date(now.getTime() - 12 * 60 * 1000);
  return {
    today,
    siteName: site.name,
    workedOutAt: formatTime(workedOut),
    stockAt: formatTime(stockAt),
    forecastSource: site.spoke
      ? `${site.name}'s forecast, confirmed by the shop manager at 12:48`
      : `${site.name}'s forecast and tomorrow's production plan, confirmed at 12:48`,
    orders,
    forecast,
    demandChange,
    catalogue: CATALOGUE,
    suppliers,
  };
}

export function newOrderFor(supplier: SupplierSummary, today: string, now: Date): BasketOrder {
  const options = deliveryOptions(supplier, today, 8);
  const open = options.find((option) => option.cutOffAt.getTime() > now.getTime());
  return {
    id: `ord-manual-${supplier.id}`,
    supplierId: supplier.id,
    supplierName: supplier.name,
    currency: supplier.currency,
    minimum: supplier.minimum,
    deliveryDate: open?.date ?? null,
    cutOffAt: open?.cutOffAt ?? null,
    dateEstimated: true,
    builtByYou: true,
    lines: [],
  };
}

export function lineFromProduct(item: CatalogueProduct, today: string, now: Date): BasketLine {
  const stockAsOf = new Date(now);
  return {
    id: `line-added-${item.productId}`,
    productId: item.productId,
    name: item.name,
    orderUnit: item.orderUnit,
    orderUnitPlural: item.orderUnitPlural,
    packSize: item.packSize,
    stockUnit: item.stockUnit,
    unitPrice: item.unitPrice,
    suggested: 0,
    onHand: null,
    stockWeak: false,
    stockSource: 'live',
    stockAsOf: stockAsOf.toISOString(),
    forecast: [],
    incoming: [],
    overdue: [],
    lastOrders: lastFour(today, [0, 0, 0, 0]),
    lastUse: [],
    dailyAverage: 0,
    addedByYou: true,
  };
}
