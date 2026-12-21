'use client';

import { useMemo } from 'react';
import { ACTIVE_SITES } from '@/components/ActiveSite/ActiveSiteContext';
import { RECALL, type RecallBrief } from '@/components/Pret/dayplan/planner';
import { SUPPORT_CENTRE, personFor } from '@/components/Pret/people';
import { readPretState, usePretState, writePretState } from '@/components/Pret/pretStore';
import type { ClaimPhoto } from '@/components/Receiving/claims';
import {
  bflDeliveries,
  nextCnRef,
  unitPriceOf,
  type BflDelivery,
  type DeliveryCredit,
  type DeliveryLine,
} from '@/components/Receiving/pret/bflDeliveries';
import { PRET_CATALOGUE } from '@/components/Pret/pretCatalogue';
import { ESTATE_SITES } from '@/components/Stock/fixtures';
import { PRET_RANGES, getSite, tierForSiteOnDate, type Tier } from '@/components/Production/fixtures';
import { withLiveEdits, type LiveEdit } from '@/components/Stock/live/liveStock';

/**
 * A recall, from the Support Centre to every shop that stocks the item and
 * back: each shop counts what it has, the units leave stock, and a Recall
 * credit goes to BFL under the recall reference. A recall is against the
 * item, named by batch code or use-by date, not against a delivery.
 */

export type RecallShop = {
  siteId: string;
  siteName: string;
  unit: string;
  /** Per stock unit. */
  price: number;
  found?: number;
  /** Ingredient recall: finished products taken off the shelf, by name. */
  made?: Record<string, number>;
  photo?: ClaimPhoto;
  doneBy?: string;
  doneAt?: string;
  /** One credit note per line claimed: what was on hand, then each finished product. */
  cnRefs?: string[];
  /** The value of everything claimed. */
  credited?: number;
  remindedAt?: string;
};

/** A finished product made with a recalled ingredient. `per` is how much goes into one, in the ingredient's stock unit; `use` says it in recipe units. `cost` is its full recipe cost, which BFL credits. `rangeId` is the range that sells it. */
export type MadeWith = { name: string; per: number; use?: string; cost: number; rangeId?: string };

export type Recall = {
  id: string;
  /** Missing on recalls saved before ingredient recalls: those were products. */
  kind?: 'product' | 'ingredient';
  productId: string;
  product: string;
  /** Empty when the recall names a use-by date instead. */
  batch: string;
  /** yyyy-mm-dd, when the notice names a use-by date rather than a batch. */
  useBy?: string;
  /** The reference on the recall notice. Every credit carries it, which is what makes BFL's credit pre-approved. */
  ref?: string;
  why: string;
  raisedBy: string;
  raisedAt: string;
  dueAt: string;
  blockOrdering: boolean;
  liftedAt?: string;
  liftedBy?: string;
  madeWith?: MadeWith[];
  /** What the shop does, as sent. Missing on recalls saved before steps were editable. */
  steps?: string[];
  reminders?: { at: string; siteIds: string[] }[];
  shops: RecallShop[];
};

/**
 * What the shops make with each ingredient Pret might recall, in recipe units
 * per finished product (3 slices, 15g). A stand-in for recipes: the prototype
 * has no recipe-to-ingredient map.
 */
const MADE_WITH: Record<string, { why: string; ref: string; batch?: string; useByInDays?: number; uses: MadeWith[] }> = {
  'pret-mature-cheddar-slices': {
    why: 'BFL found pieces of plastic in one production run of the cheddar.',
    ref: 'RC-26-121',
    batch: 'CH-7731',
    uses: [
      { name: 'Cheddar & Pickle Baguette', per: 3, cost: 1.42, rangeId: 'range-core' },
      { name: 'Ham & Cheddar Toastie', per: 2, cost: 1.28, rangeId: 'range-core' },
      { name: 'Cheddar & Tomato Croissant', per: 1, cost: 0.96, rangeId: 'range-airport-commuter' },
    ],
  },
  'pret-rocket': {
    why: 'BFL found a risk of listeria in rocket with this use-by date.',
    ref: 'RC-26-122',
    useByInDays: 2,
    uses: [
      { name: 'Chicken & Rocket Wrap', per: 15, cost: 1.65, rangeId: 'range-core' },
      { name: 'Mozzarella & Rocket Baguette', per: 10, cost: 1.58, rangeId: 'range-core' },
      { name: 'Superfood Salad', per: 25, cost: 2.1, rangeId: 'range-core' },
    ],
  },
};

export function madeWithOf(productId: string): MadeWith[] | undefined {
  const uses = MADE_WITH[productId]?.uses;
  const item = PRET_CATALOGUE.find((p) => p.id === productId);
  if (!uses || !item) return uses;
  const unit = item.recipeUnit === 'g' ? 'g' : ` ${item.recipeUnit}`;
  return uses.map((m) => ({
    name: m.name,
    per: m.per / item.recipePerCount,
    use: `${m.per}${unit}${unit === 'g' || m.per === 1 ? '' : 's'}`,
    cost: m.cost,
    rangeId: m.rangeId,
  }));
}
/** The demo notice for an ingredient, to prefill the recall form. */
export function ingredientNoticeOf(productId: string, now: Date) {
  const n = MADE_WITH[productId];
  if (!n) return undefined;
  const useBy = n.useByInDays === undefined ? undefined : localIso(new Date(now.getTime() + n.useByInDays * 86_400_000));
  return { why: n.why, ref: n.ref, batch: n.batch ?? '', useBy };
}
export const isIngredientRecall = (r: Recall) => r.kind === 'ingredient';

const dayMonth = (iso: string) => new Date(`${iso}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
/** What the notice names: "batch L2304" or "use-by 23 Dec". */
export const lotOf = (r: { batch: string; useBy?: string }) => (r.useBy ? `use-by ${dayMonth(r.useBy)}` : `batch ${r.batch}`);
/** The same, after a count: "from batch L2304" or "with use-by 23 Dec". */
export const fromLot = (r: { batch: string; useBy?: string }) => (r.useBy ? `with use-by ${dayMonth(r.useBy)}` : `from batch ${r.batch}`);

/** Shops have half an hour, as the day plan's recall always has. */
export const RECALL_DUE_MINUTES = 30;

const KEY = 'recalls';
const NO_RECALLS: Recall[] = [];

export function useRecalls() {
  return usePretState<Recall[]>(KEY, NO_RECALLS);
}

export const isLive = (r: Recall) => !r.liftedAt;

/** Every live recall a shop has to act on, the one due first at the top. */
export function recallsFor(recalls: Recall[], siteId: string): Recall[] {
  return recalls
    .filter((r) => isLive(r) && r.shops.some((s) => s.siteId === siteId))
    .sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt));
}

/** A live recall of the same batch or use-by date, so Leah doesn't send it twice. */
export function liveRecallOf(recalls: Recall[], productId: string, lot: { batch: string; useBy?: string }): Recall | undefined {
  const code = lot.batch.trim().toLowerCase();
  return recalls.find((r) => isLive(r) && r.productId === productId && (lot.useBy ? r.useBy === lot.useBy : !r.useBy && r.batch.toLowerCase() === code));
}

/** A step the shop follows. The count step can't be removed: the count takes the stock off and sends the credit to BFL. */
export type RecallStep = { text: string; count?: boolean };

/** The steps every recall starts with, written for this product, batch or use-by date, and shelf list. */
export function defaultRecallSteps(input: { productId: string; batch: string; useBy?: string; unit: string; madeWith?: string[] }): RecallStep[] {
  const batch = input.batch.trim();
  if (!input.useBy && input.productId === RECALL.productId && batch === RECALL.batch) {
    return RECALL.steps.map((text, i) => ({ text, count: i === 1 || undefined }));
  }
  const one = input.unit.replace(/s$/, '');
  const from = input.useBy || batch ? fromLot({ batch, useBy: input.useBy }) : 'from this batch';
  return [
    { text: `Take every ${one} ${from} out of use` },
    ...(input.madeWith?.length ? [{ text: `Take everything made with it off the shelf: ${input.madeWith.join(', ')}` }] : []),
    { text: input.madeWith?.length ? 'Count both and photograph the label' : 'Count them and photograph the label', count: true },
    { text: 'Throw them away once you’ve sent the count' },
  ];
}

/** The stock unit BFL delivers a product in, for writing the steps. */
export function unitOf(productId: string, now: Date): string {
  return recallCandidates(productId, now).find((c) => c.line)?.line?.stockUnit ?? 'units';
}

/** What the shop reads and does: the steps sent with the recall, or the defaults for recalls saved before steps were editable. */
export function briefOf(recall: Recall): RecallBrief {
  const madeInto = !recall.useBy && recall.productId === RECALL.productId && recall.batch === RECALL.batch ? RECALL.madeInto : undefined;
  const steps = recall.steps?.length
    ? recall.steps
    : defaultRecallSteps({
      productId: recall.productId,
      batch: recall.batch,
      useBy: recall.useBy,
      unit: recall.shops[0]?.unit ?? 'items',
      madeWith: isIngredientRecall(recall) ? (recall.madeWith ?? []).map((m) => m.name) : undefined,
    }).map((s) => s.text);
  return { product: recall.product, lot: lotOf(recall), steps, madeInto };
}

/** Products this shop may not order while a recall it's on stands. */
export function useRecallBlocks(siteId: string): Map<string, Recall> {
  const [recalls] = useRecalls();
  return useMemo(
    () => new Map(recalls.filter((r) => isLive(r) && r.blockOrdering && r.shops.some((s) => s.siteId === siteId)).map((r) => [r.productId, r])),
    [recalls, siteId],
  );
}

const PRET_SHOPS = ACTIVE_SITES.filter((s) => s.type !== 'ALL');

/** The production site each Pret shop runs as, which holds its tier and ranges. */
const PRODUCTION_SITE: Record<string, string> = {
  'fitzroy-espresso': 'hub-central',
  'fitzroy-kings-cross': 'site-spoke-south',
  'fitzroy-heathrow': 'site-hybrid-airport',
  'fitzroy-gatwick': 'site-hybrid-hub-gatwick',
  'fitzroy-islington': 'site-standalone-north',
};

const localIso = (d: Date) => d.toLocaleDateString('en-CA');

/** A shop's tier today and the ranges it sells under it. */
function tierOf(siteId: string, now: Date): { tier?: Tier; rangeIds: string[] } {
  const prodId = PRODUCTION_SITE[siteId];
  const tier = prodId ? tierForSiteOnDate(prodId, localIso(now)) : undefined;
  const format = prodId ? getSite(prodId)?.formatId : undefined;
  const rangeIds = (tier?.rangeIds ?? []).filter((id) => {
    const range = PRET_RANGES.find((r) => r.id === id);
    return range && (!range.formatFilter || (format && range.formatFilter.includes(format)));
  });
  return { tier, rangeIds };
}

/** Ranges sold today by any of these shops. */
export function rangesOf(siteIds: string[], now: Date): Set<string> {
  return new Set(siteIds.flatMap((id) => tierOf(id, now).rangeIds));
}

export const rangeName = (id?: string) => PRET_RANGES.find((r) => r.id === id)?.name ?? 'Other';

export type ShopOption = { key: string; label: string; group: 'Ranges' | 'Shops'; siteIds: string[] };

/** Who a recall can go to: every shop, a range, or one shop. Ranges are the ones sold today. */
export function recallShopOptions(now: Date): ShopOption[] {
  const count = (n: number) => `${n} ${n === 1 ? 'shop' : 'shops'}`;
  const ranges = new Map<string, string[]>();
  for (const s of PRET_SHOPS) {
    for (const r of tierOf(s.id, now).rangeIds) ranges.set(r, [...(ranges.get(r) ?? []), s.id]);
  }
  return [
    ...[...ranges].map(([id, siteIds]): ShopOption => ({ key: id, label: `${rangeName(id)} range, ${count(siteIds.length)}`, group: 'Ranges', siteIds })),
    { key: 'all', label: 'Every shop', group: 'Shops', siteIds: PRET_SHOPS.map((s) => s.id) },
    ...PRET_SHOPS.map((s): ShopOption => ({ key: s.id, label: s.name, group: 'Shops', siteIds: [s.id] })),
  ];
}

export type RecallCandidate = { siteId: string; siteName: string; delivery: BflDelivery | null; line: DeliveryLine | null };

/** Every Pret shop, with the newest BFL delivery that brought the product in, if any. */
export function recallCandidates(productId: string, now: Date): RecallCandidate[] {
  return PRET_SHOPS.map((s) => {
    const deliveries = bflDeliveries({ id: s.id, name: s.name, spoke: s.type === 'SPOKE' }, now);
    for (const d of deliveries) {
      const line = d.lines.find((l) => l.productId === productId);
      if (line) return { siteId: s.id, siteName: s.name, delivery: d, line };
    }
    return { siteId: s.id, siteName: s.name, delivery: null, line: null };
  });
}

/** BFL products the Support Centre can recall: everything on the Hub's deliveries. */
export function bflProducts(now: Date): { productId: string; name: string }[] {
  const hub = PRET_SHOPS[0];
  const seen = new Map<string, string>();
  for (const d of bflDeliveries({ id: hub.id, name: hub.name, spoke: false }, now)) {
    for (const l of d.lines) seen.set(l.productId, l.name);
  }
  return [...seen].map(([productId, name]) => ({ productId, name })).sort((a, b) => a.name.localeCompare(b.name));
}

/** What one stock unit of a product costs a shop: its last BFL price, else the catalogue's. */
function unitPrice(productId: string, line: DeliveryLine | null | undefined): number {
  return line ? unitPriceOf(line) : PRET_CATALOGUE.find((p) => p.id === productId)?.costPerCount ?? 0;
}

/** `madeWith` names the finished products to take off the shelf; left out, it's everything made with the ingredient. */
export function raiseRecall(input: { productId: string; batch: string; useBy?: string; ref?: string; why: string; siteIds: string[]; blockOrdering: boolean; now?: Date; kind?: Recall['kind']; madeWith?: string[]; steps?: string[] }): Recall {
  const now = input.now ?? new Date();
  const candidates = recallCandidates(input.productId, now).filter((c) => input.siteIds.includes(c.siteId));
  const anyLine = candidates.find((c) => c.line)?.line;
  const item = PRET_CATALOGUE.find((p) => p.id === input.productId);
  const ingredient = input.kind === 'ingredient';
  const recall: Recall = {
    id: `recall-${now.getTime()}`,
    kind: ingredient ? 'ingredient' : 'product',
    madeWith: ingredient ? (madeWithOf(input.productId) ?? []).filter((m) => !input.madeWith || input.madeWith.includes(m.name)) : undefined,
    productId: input.productId,
    product: anyLine?.name.replace(/\s*\(.*\)$/, '') ?? item?.name ?? input.productId,
    batch: input.useBy ? '' : input.batch.trim(),
    useBy: input.useBy || undefined,
    ref: input.ref?.trim() || undefined,
    why: input.why.trim(),
    raisedBy: SUPPORT_CENTRE.name,
    raisedAt: now.toISOString(),
    dueAt: new Date(now.getTime() + RECALL_DUE_MINUTES * 60_000).toISOString(),
    blockOrdering: input.blockOrdering,
    steps: input.steps,
    shops: candidates.map((c) => ({
      siteId: c.siteId,
      siteName: c.siteName,
      unit: c.line?.stockUnit ?? anyLine?.stockUnit ?? item?.countUnitPlural ?? 'units',
      price: unitPrice(input.productId, c.line ?? anyLine),
    })),
  };
  writePretState(KEY, [recall, ...readPretState<Recall[]>(KEY, NO_RECALLS)]);
  return recall;
}

/** The demo's recall, sent to every shop that stocks it, and to the shop on screen. */
export function raiseDemoRecall(now = new Date(), alsoSiteId?: string): Recall {
  return raiseRecall({
    productId: RECALL.productId,
    batch: RECALL.batch,
    ref: RECALL.ref,
    why: RECALL.why,
    siteIds: recallCandidates(RECALL.productId, now).filter((c) => c.delivery || c.siteId === alsoSiteId).map((c) => c.siteId),
    blockOrdering: false,
    now,
  });
}

/** Ingredients the Support Centre can recall with what's made from them: the ones on the shops' deliveries. */
export function ingredientOptions(now: Date): { productId: string; name: string }[] {
  const products = bflProducts(now);
  return Object.keys(MADE_WITH).flatMap((id) => {
    const p = products.find((x) => x.productId === id);
    return p ? [p] : [];
  });
}

/** The demo's ingredient recall (S22): the first recallable ingredient the shop on screen had delivered. */
export function raiseDemoIngredientRecall(now = new Date(), alsoSiteId?: string): Recall | null {
  const ids = Object.keys(MADE_WITH);
  const productId = ids.find((id) => recallCandidates(id, now).some((c) => c.siteId === alsoSiteId && c.delivery)) ?? ids.find((id) => recallCandidates(id, now).some((c) => c.delivery));
  if (!productId) return null;
  const notice = ingredientNoticeOf(productId, now)!;
  return raiseRecall({
    kind: 'ingredient',
    productId,
    ...notice,
    siteIds: recallCandidates(productId, now).filter((c) => c.delivery || c.siteId === alsoSiteId).map((c) => c.siteId),
    blockOrdering: false,
    now,
  });
}

type CreditLine = { key: string; name: string; qty: number; unit: string; price: number };

/** What a count claims: what's on hand at the shop's price, and each finished product at its full recipe cost. */
export function recallLines(recall: Recall, shop: RecallShop, found: number, made: Record<string, number> = {}): CreditLine[] {
  return [
    ...(found > 0 ? [{ key: 'on-hand', name: recall.product, qty: found, unit: shop.unit, price: shop.price }] : []),
    ...(recall.madeWith ?? []).flatMap((m, i) => ((made[m.name] ?? 0) > 0 ? [{ key: `made-${i}`, name: m.name, qty: made[m.name], unit: 'items', price: m.cost }] : [])),
  ];
}

export const linesValue = (lines: CreditLine[]) => Math.round(lines.reduce((s, l) => s + l.qty * l.price, 0) * 100) / 100;

export function stockOf(siteId: string, productId: string, edits: LiveEdit[]) {
  const site = ESTATE_SITES.find((s) => s.siteId === siteId);
  if (!site) return undefined;
  return withLiveEdits(site.items, edits, siteId).find((i) => i.id.endsWith(productId));
}

export type RecallResult = { cnRef?: string; value: number; stockFrom?: number; stockTo?: number };

/** A shop's recall check: what it found leaves stock, and a Recall credit goes straight to BFL for each line, under the recall reference. */
export function submitRecallCheck(recallId: string, siteId: string, found: number, photo?: ClaimPhoto, made?: Record<string, number>): RecallResult {
  const recalls = readPretState<Recall[]>(KEY, NO_RECALLS);
  const recall = recalls.find((r) => r.id === recallId);
  const shop = recall?.shops.find((s) => s.siteId === siteId);
  if (!recall || !shop) return { value: 0 };
  const at = new Date().toISOString();
  const by = personFor(siteId).name;
  const first = by.split(' ')[0];
  const shelf = Object.entries(made ?? {}).filter(([, n]) => n > 0);
  const lines = recallLines(recall, shop, found, made);
  const result: RecallResult = { value: linesValue(lines) };

  if (found > 0) {
    const edits = readPretState<LiveEdit[]>('live-stock-edits', []);
    const item = stockOf(siteId, recall.productId, edits);
    if (item) {
      result.stockFrom = item.currentStock;
      result.stockTo = Math.max(0, Math.round((item.currentStock - found) * 100) / 100);
      writePretState<LiveEdit[]>('live-stock-edits', [
        { siteId, itemId: item.id, from: result.stockFrom, to: result.stockTo, at, by, kind: 'credit', source: `BFL recall, ${lotOf(recall)}` },
        ...edits,
      ]);
    }
  }

  const credits = readPretState<DeliveryCredit[]>('delivery-credits', []);
  const added: DeliveryCredit[] = [];
  for (const l of lines) {
    const cnRef = nextCnRef([...added, ...credits]);
    added.push({
      id: `${recall.id}-${siteId}-${l.key}`,
      lineId: `${recall.id}-${l.key}`,
      reason: 'recall',
      qty: l.qty,
      price: l.price,
      detail: recall.batch || undefined,
      useBy: recall.useBy,
      photo,
      deliveryId: '',
      grnNumber: '',
      recallRef: recall.ref,
      siteId,
      lineName: l.name,
      unit: l.unit,
      by,
      byRole: personFor(siteId).role,
      at,
      status: 'sent',
      route: 'recall',
      code: 'V',
      cnRef,
      events: [
        {
          at,
          by,
          text: l.key === 'on-hand'
            ? `${first} counted ${found} ${fromLot(recall)}.`
            : `${first} took ${l.qty} off the shelf, made with ${recall.product} ${lotOf(recall)}. Claimed at the full recipe cost, logged as recall, not waste.`,
        },
        { at, by: 'BFL', text: `Sent to BFL as a recall credit, code V${recall.ref ? `, recall ${recall.ref}` : ''}. No approval needed.`, status: 'sent' },
      ],
    });
  }
  if (added.length) writePretState('delivery-credits', [...added, ...credits]);
  result.cnRef = added[0]?.cnRef;

  writePretState(
    KEY,
    recalls.map((r) =>
      r.id !== recallId
        ? r
        : { ...r, shops: r.shops.map((s) => (s.siteId === siteId ? { ...s, found, made: shelf.length ? Object.fromEntries(shelf) : undefined, photo, doneBy: by, doneAt: at, cnRefs: added.length ? added.map((c) => c.cnRef!) : undefined, credited: result.value } : s)) },
    ),
  );
  return result;
}

/** Chase shops that haven't sent their count. */
export function remindShops(recallId: string, siteIds: string[]) {
  const at = new Date().toISOString();
  const ids = new Set(siteIds);
  writePretState(
    KEY,
    readPretState<Recall[]>(KEY, NO_RECALLS).map((r) => (r.id !== recallId ? r : {
      ...r,
      reminders: [...(r.reminders ?? []), { at, siteIds }],
      shops: r.shops.map((s) => (ids.has(s.siteId) ? { ...s, remindedAt: at } : s)),
    })),
  );
}

const DEMO_AREAS = ['Bank', 'Liverpool Street', 'Moorgate', 'Holborn', 'Victoria', 'Waterloo', 'London Bridge', 'Canary Wharf', 'Oxford Circus', 'Tottenham Court Road', 'Euston', 'Paddington', 'Marylebone', 'Baker Street', 'Bond Street', 'Piccadilly', 'Leicester Square', 'Covent Garden', 'Strand', 'Fleet Street', 'Farringdon', 'Old Street', 'Angel', 'Camden', 'Kentish Town', 'Hampstead', 'Notting Hill', 'Kensington', 'Chelsea', 'Fulham', 'Hammersmith', 'Clapham', 'Brixton', 'Balham', 'Wimbledon', 'Richmond', 'Putney', 'Greenwich', 'Stratford', 'Shoreditch', 'Hackney', 'Dalston', 'Highbury', 'Finsbury Park', 'Ealing', 'Chiswick', 'Croydon', 'Bromley', 'Kingston', 'Watford', 'Reading', 'Oxford', 'Cambridge', 'Brighton', 'Guildford'];
const DEMO_KINDS = ['', ' Station', ' High Street', ' Square', ' Road', ' Market', ' Circus', ' Park', ' Wharf'];
const DEMO_PEOPLE = ['Tom', 'Grace', 'Priya', 'Jo', 'Marta', 'Sam', 'Aisha', 'Luca', 'Ben', 'Chloe'];

/** Demo only: a recall that went to 500 shops 40 minutes ago, most of them done, the rest late. */
export function raiseDemoEstateRecall(now = new Date()) {
  const raised = new Date(now.getTime() - 40 * 60_000);
  const real = recallCandidates(RECALL.productId, now).map((c): RecallShop => ({
    siteId: c.siteId,
    siteName: c.siteName,
    unit: c.line?.stockUnit ?? 'tubs',
    price: unitPrice(RECALL.productId, c.line),
  }));
  const made = DEMO_AREAS.flatMap((area) => DEMO_KINDS.map((kind) => `Pret ${area}${kind}`)).slice(0, 500 - real.length);
  const shops = made.map((siteName, i): RecallShop => {
    const done = i % 10 < 7;
    const found = (i * 7) % 5;
    return {
      siteId: `demo-${i}`,
      siteName,
      unit: 'tubs',
      price: 4.02,
      ...(done ? {
        found,
        doneBy: DEMO_PEOPLE[i % DEMO_PEOPLE.length],
        doneAt: new Date(raised.getTime() + ((i * 13) % 30) * 60_000).toISOString(),
        cnRefs: found ? [`CN-${1000 + i}`] : undefined,
        credited: Math.round(found * 4.02 * 100) / 100,
      } : {}),
    };
  });
  const recall: Recall = {
    id: `recall-${now.getTime()}`,
    kind: 'product',
    productId: RECALL.productId,
    product: RECALL.product,
    batch: 'L2311',
    ref: 'RC-26-119',
    why: RECALL.why.replace('L2304', 'L2311'),
    raisedBy: SUPPORT_CENTRE.name,
    raisedAt: raised.toISOString(),
    dueAt: new Date(raised.getTime() + RECALL_DUE_MINUTES * 60_000).toISOString(),
    blockOrdering: false,
    shops: [...real, ...shops],
  };
  writePretState(KEY, [recall, ...readPretState<Recall[]>(KEY, NO_RECALLS)]);
}

export function liftRecall(recallId: string) {
  writePretState(
    KEY,
    readPretState<Recall[]>(KEY, NO_RECALLS).map((r) => (r.id === recallId ? { ...r, liftedAt: new Date().toISOString(), liftedBy: SUPPORT_CENTRE.name } : r)),
  );
}

/** Takes the demo back to before any recall: the recalls, their credits and their stock changes. */
export function clearRecalls() {
  const ids = new Set(readPretState<Recall[]>(KEY, NO_RECALLS).map((r) => r.id));
  if (ids.size === 0) return;
  writePretState(KEY, NO_RECALLS);
  writePretState(
    'delivery-credits',
    readPretState<DeliveryCredit[]>('delivery-credits', []).filter((c) => ![...ids].some((id) => c.id.startsWith(id))),
  );
  writePretState(
    'live-stock-edits',
    readPretState<LiveEdit[]>('live-stock-edits', []).filter((e) => !e.source?.startsWith('BFL recall')),
  );
}

export type ShopState = 'done' | 'late' | 'waiting';

export function shopState(recall: Recall, shop: RecallShop, now: Date): ShopState {
  if (shop.doneAt) return 'done';
  return now.getTime() > Date.parse(recall.dueAt) ? 'late' : 'waiting';
}
