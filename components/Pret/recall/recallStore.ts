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
 * A recall, from the Support Centre to every site that stocks the item and
 * back: each site counts what it has, the units leave stock, and a Recall
 * credit goes to BFL under the recall reference. A recall is against a
 * supplier product, recipes, or both, named by batch code, use-by date, or
 * both, not against a delivery.
 */

export type RecallShop = {
  siteId: string;
  siteName: string;
  unit: string;
  /** Per stock unit. */
  price: number;
  found?: number;
  /** Recipes taken off the shelf, by name. */
  made?: Record<string, number>;
  /** Saved before each line had its own photo. */
  photo?: ClaimPhoto;
  /** The label photo for each line counted, by recall line key. */
  photos?: Record<string, ClaimPhoto>;
  doneBy?: string;
  doneAt?: string;
  /** One credit note per line claimed: what was on hand, then each finished product. */
  cnRefs?: string[];
  /** The value of everything claimed. */
  credited?: number;
  remindedAt?: string;
};

/** A recipe on the recall. `cost` is its full recipe cost, which BFL credits. `rangeId` is the range that sells it. */
export type MadeWith = { name: string; cost: number; rangeId?: string };

export type Recall = {
  id: string;
  /** Empty when the recall names only recipes. */
  productId: string;
  /** What the notice recalls: the supplier product, or the recipes when there's no product. */
  product: string;
  /** Empty when the notice names only a use-by date. */
  batch: string;
  /** yyyy-mm-dd. */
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
  /** Recipes made with, packed in or labelled with the supplier product. */
  madeWith?: MadeWith[];
  /** Packaging and label recalls only. */
  foodAction?: FoodAction;
  packagingAction?: PackagingAction;
  /** What the shop does, as sent. Missing on recalls saved before steps were editable. */
  steps?: string[];
  reminders?: { at: string; siteIds: string[] }[];
  shops: RecallShop[];
};

/** What a supplier product is, from Pret's catalogue: food or drink, packaging, or a printed label. */
export type ProductKind = 'food' | 'packaging' | 'label';
export function kindOf(productId: string): ProductKind {
  const kind = productId ? PRET_CATALOGUE.find((p) => p.id === productId)?.kind : undefined;
  return kind === 'packaging' || kind === 'label' ? kind : 'food';
}
/** How the recipes on a recall relate to its supplier product. */
export const usedWith = (kind: ProductKind) => (kind === 'packaging' ? 'packed in it' : kind === 'label' ? 'labelled with it' : 'made with it');

/** Packaging and label recalls: what happens to the food already in it, and to the recalled packaging itself. */
export type FoodAction = 'throw' | 'repack';
export type PackagingAction = 'throw' | 'collect';

/** Every recipe a recall can name, with its full recipe cost and the range that sells it. Invented for the demo. */
const RECIPE_COST: Record<string, [cost: number, rangeId?: string]> = {
  'Cheddar & Pickle Baguette': [1.42, 'range-core'],
  'Ham & Cheddar Toastie': [1.28, 'range-core'],
  'Cheddar & Tomato Croissant': [0.96, 'range-airport-commuter'],
  'Chicken & Rocket Wrap': [1.65, 'range-core'],
  'Mozzarella & Rocket Baguette': [1.58, 'range-core'],
  'Superfood Salad': [2.1, 'range-core'],
  'Coronation Chicken Baguette': [1.38, 'range-core'],
  'Coronation Chicken Wrap': [1.52, 'range-core'],
  'Chicken Caesar & Bacon Baguette': [1.74, 'range-core'],
  'Chicken & Avocado Salad': [2.2, 'range-core'],
  'Chicken Caesar Salad': [2.05, 'range-core'],
  'Avocado & Tomato Baguette': [1.35, 'range-core'],
  'Egg Mayo & Cress Baguette': [0.95, 'range-core'],
  'Egg & Spinach Protein Pot': [0.9, 'range-core'],
  'Halloumi & Red Pepper Flatbread': [1.6, 'range-core'],
  'Halloumi Salad Bowl': [2.1, 'range-core'],
  'Chicken & Pesto Flatbread': [1.7, 'range-core'],
  'Porchetta Warm Ciabatta': [2.0, 'range-core'],
  'Lamb Kofta Flatbread': [1.9, 'range-core'],
  'Salmon Poke Bowl': [2.6, 'range-core'],
  'Italian-Style Chicken & Basil Hot Wrap': [1.9, 'range-core'],
  'Falafel Hot Wrap': [1.5, 'range-core'],
  'Mexican Style Bean Hot Wrap': [1.4, 'range-core'],
  'Swedish Meatball Hot Wrap': [1.75, 'range-core'],
  'British Sausages, Beans & Egg Pot': [1.3, 'range-core'],
  'Roasted Mushrooms, Beans & Egg Pot': [1.1, 'range-core'],
  'Kale & Cauli Mac & Cheese': [1.6, 'range-core'],
  'Hog Roast Mac & Cheese': [1.9, 'range-core'],
  'Classic Cheese Toastie': [1.1, 'range-core'],
  'Tuna Melt Toastie': [1.3, 'range-core'],
  'Chicken Caesar & Bacon Warm Ciabatta': [1.8, 'range-core'],
  'Beef Birria & Jalapeño Warm Ciabatta': [2.1, 'range-core'],
  'Three Cheese & Tomato Warm Ciabatta': [1.4, 'range-core'],
};

const BAGUETTES = ['Cheddar & Pickle Baguette', 'Coronation Chicken Baguette', 'Chicken Caesar & Bacon Baguette', 'Avocado & Tomato Baguette', 'Egg Mayo & Cress Baguette', 'Mozzarella & Rocket Baguette'];
const HOT_WRAPS = ['Italian-Style Chicken & Basil Hot Wrap', 'Falafel Hot Wrap', 'Mexican Style Bean Hot Wrap', 'Swedish Meatball Hot Wrap'];

/**
 * The recipes made with, packed in or labelled with each supplier product.
 * Invented for the demo: the prototype has no map from Pret's BFL catalogue to
 * its recipes. The real build reads it from the recipes.
 */
const USED_IN: Record<string, string[]> = {
  'pret-mature-cheddar-slices': ['Cheddar & Pickle Baguette', 'Ham & Cheddar Toastie', 'Cheddar & Tomato Croissant'],
  'pret-rocket': ['Chicken & Rocket Wrap', 'Mozzarella & Rocket Baguette', 'Superfood Salad'],
  'pret-coronation-mayo-chef-special-new-pack-size': ['Coronation Chicken Baguette', 'Coronation Chicken Wrap'],
  'pret-chicken-breast-uk-sliced': ['Chicken Caesar & Bacon Baguette', 'Chicken & Rocket Wrap', 'Chicken & Avocado Salad'],
  'pret-chargrilled-chicken': ['Italian-Style Chicken & Basil Hot Wrap', 'Chicken Caesar Salad', 'Chicken & Pesto Flatbread'],
  'pret-avocado-hass': ['Chicken & Avocado Salad', 'Avocado & Tomato Baguette'],
  'pret-boiled-eggs': ['Egg Mayo & Cress Baguette', 'Egg & Spinach Protein Pot'],
  'pret-salad-cress': ['Egg Mayo & Cress Baguette'],
  'pret-halloumi': ['Halloumi & Red Pepper Flatbread', 'Halloumi Salad Bowl'],
  'pret-pesto': ['Mozzarella & Rocket Baguette', 'Chicken & Pesto Flatbread'],
  'pret-baguette-artisan': BAGUETTES,
  'pret-flatbread': ['Halloumi & Red Pepper Flatbread', 'Chicken & Pesto Flatbread', 'Lamb Kofta Flatbread'],
  'pret-porchetta': ['Porchetta Warm Ciabatta'],
  'pret-kofta': ['Lamb Kofta Flatbread'],
  'pret-gold-rst-salmon-2025': ['Salmon Poke Bowl'],
  'pret-hot-wrap-packaging': HOT_WRAPS,
  'pret-baguette-pouch-core': BAGUETTES,
  'pret-salad-wrap-pouch-core': ['Chicken & Rocket Wrap', 'Coronation Chicken Wrap'],
  'pret-salad-bowl-medium-core': ['Chicken Caesar Salad', 'Chicken & Avocado Salad', 'Superfood Salad', 'Halloumi Salad Bowl', 'Salmon Poke Bowl'],
  'pret-egg-pot-cup': ['Egg & Spinach Protein Pot', 'British Sausages, Beans & Egg Pot', 'Roasted Mushrooms, Beans & Egg Pot'],
  'pret-mac-cheese-base': ['Kale & Cauli Mac & Cheese', 'Hog Roast Mac & Cheese'],
  'pret-mac-cheese-lid': ['Kale & Cauli Mac & Cheese', 'Hog Roast Mac & Cheese'],
  'pret-hw-l-falafel': ['Falafel Hot Wrap'],
  'pret-hw-l-italian-style-chicken-basil': ['Italian-Style Chicken & Basil Hot Wrap'],
  'pret-hw-l-mexican-style-bean': ['Mexican Style Bean Hot Wrap'],
  'pret-hw-l-swedish-meatball': ['Swedish Meatball Hot Wrap'],
  'pret-egg-pot-l-british-sausages-beans-egg-protein': ['British Sausages, Beans & Egg Pot'],
  'pret-egg-pot-l-roasted-mushrooms-beans-egg-protein': ['Roasted Mushrooms, Beans & Egg Pot'],
  'pret-mac-cheese-l-kale-cauli': ['Kale & Cauli Mac & Cheese'],
  'pret-mac-cheese-l-hog-roast': ['Hog Roast Mac & Cheese'],
  'pret-toastie-l-classic-cheese': ['Classic Cheese Toastie'],
  'pret-toastie-l-ham-cheese-mustard': ['Ham & Cheddar Toastie'],
  'pret-toastie-l-tuna-melt': ['Tuna Melt Toastie'],
  'pret-warm-ciabatta-l-chicken-caesar-bacon': ['Chicken Caesar & Bacon Warm Ciabatta'],
  'pret-warm-ciabatta-l-beef-birria-jalapeno': ['Beef Birria & Jalapeño Warm Ciabatta'],
  'pret-warm-ciabatta-l-three-cheese-tomato': ['Three Cheese & Tomato Warm Ciabatta'],
};

/** Demo recall notices, to prefill the form when Leah picks one of these. */
const NOTICES: Record<string, { why: string; ref: string; batch?: string; useByInDays?: number; foodAction?: FoodAction; packagingAction?: PackagingAction }> = {
  'pret-mature-cheddar-slices': { why: 'BFL found pieces of plastic in one production run of the cheddar.', ref: 'RC-26-121', batch: 'CH-7731' },
  'pret-rocket': { why: 'BFL found a risk of listeria in rocket with this use-by date.', ref: 'RC-26-122', useByInDays: 2 },
  'pret-hot-wrap-packaging': { why: 'BFL says sleeves from batch HW-5520 can split when heated.', ref: 'RC-26-124', batch: 'HW-5520', foodAction: 'repack', packagingAction: 'collect' },
  'pret-hw-l-falafel': { why: 'BFL says labels from batch LB-0912 leave milk off the allergens.', ref: 'RC-26-125', batch: 'LB-0912', foodAction: 'throw', packagingAction: 'throw' },
};

const recipeOf = (name: string): MadeWith => ({ name, cost: RECIPE_COST[name]?.[0] ?? 0, rangeId: RECIPE_COST[name]?.[1] });
/** The recipes made with, packed in or labelled with a supplier product. */
export function madeWithOf(productId: string): MadeWith[] {
  return (USED_IN[productId] ?? []).map(recipeOf);
}
/** Every recipe a recall can name. */
export const RECIPES: MadeWith[] = Object.keys(RECIPE_COST).map(recipeOf);
/** The demo notice for a supplier product, to prefill the recall form. */
export function noticeOf(productId: string, now: Date) {
  const n = NOTICES[productId];
  if (!n) return undefined;
  const useBy = n.useByInDays === undefined ? undefined : localIso(new Date(now.getTime() + n.useByInDays * 86_400_000));
  return { why: n.why, ref: n.ref, batch: n.batch ?? '', useBy, foodAction: n.foodAction, packagingAction: n.packagingAction };
}
export const hasRecipes = (r: Recall) => (r.madeWith?.length ?? 0) > 0;

/** What the notice names when there's no supplier product: "Chicken & Rocket Wrap and 2 more". */
export const recipesName = (names: string[]) => (names.length > 2 ? `${names[0]} and ${names.length - 1} more` : names.join(' and '));

const dayMonth = (iso: string) => new Date(`${iso}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
/** What the notice names: "batch L2304", "use-by 23 Dec", or both. */
export const lotOf = (r: { batch: string; useBy?: string }) => [r.batch && `batch ${r.batch}`, r.useBy && `use-by ${dayMonth(r.useBy)}`].filter(Boolean).join(', ');
/** The same, after a count: "from batch L2304", "with use-by 23 Dec", or "from batch L2304 with use-by 23 Dec". */
export const fromLot = (r: { batch: string; useBy?: string }) => [r.batch && `from batch ${r.batch}`, r.useBy && `with use-by ${dayMonth(r.useBy)}`].filter(Boolean).join(' ');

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

/** A live recall of the same supplier product, batch and use-by date, so Leah doesn't send it twice. */
export function liveRecallOf(recalls: Recall[], productId: string, lot: { batch: string; useBy?: string }): Recall | undefined {
  if (!productId) return undefined;
  const code = lot.batch.trim().toLowerCase();
  return recalls.find((r) => isLive(r) && r.productId === productId && (r.useBy ?? '') === (lot.useBy ?? '') && r.batch.toLowerCase() === code);
}

/** A step the site follows. The count step can't be removed: the count takes the stock off and sends the credit to BFL. */
export type RecallStep = { text: string; count?: boolean };

/** The steps every recall starts with, written for this supplier product, lot and recipes. No product means the recall names only recipes. */
export function defaultRecallSteps(input: { productId: string; batch: string; useBy?: string; unit: string; madeWith?: string[]; foodAction?: FoodAction; packagingAction?: PackagingAction }): RecallStep[] {
  const batch = input.batch.trim();
  if (!input.useBy && input.productId === RECALL.productId && batch === RECALL.batch && !input.madeWith?.length) {
    return RECALL.steps.map((text, i) => ({ text, count: i === 1 || undefined }));
  }
  const kind = kindOf(input.productId);
  const one = input.unit.replace(/s$/, '');
  const from = input.useBy || batch ? fromLot({ batch, useBy: input.useBy }) : 'from this batch';
  const recipes = input.madeWith?.join(', ');
  const both = !!input.productId && !!recipes;
  const count = { text: both ? 'Count both and photograph each label' : recipes && input.madeWith!.length > 1 ? 'Count them and photograph each label' : 'Count them and photograph the label', count: true };
  if (kind === 'food') {
    return [
      ...(input.productId ? [{ text: `Take every ${one} ${from} out of use` }] : []),
      ...(recipes ? [{ text: input.productId ? `Take everything made with it off the shelf: ${recipes}` : `Take these off the shelf ${from}: ${recipes}` }] : []),
      count,
      { text: 'Throw them away once you’ve sent the count' },
    ];
  }
  const repack = input.foodAction === 'repack';
  const food = recipes && !repack;
  return [
    { text: `Stop using every ${one} ${from}` },
    ...(recipes ? [{ text: repack ? `${kind === 'label' ? 'Relabel' : 'Repack'} everything ${usedWith(kind)}: ${recipes}` : `Take everything ${usedWith(kind)} off the shelf: ${recipes}` }] : []),
    count,
    {
      text: input.packagingAction === 'collect'
        ? `Keep the ${input.unit} aside, marked Recalled, for BFL to collect${food ? ', and throw the food away' : ''}`
        : food ? 'Throw them away once you’ve sent the count' : `Throw the ${input.unit} away once you’ve sent the count`,
    },
  ];
}

/** The stock unit BFL delivers a product in, for writing the steps. */
export function unitOf(productId: string, now: Date): string {
  return recallCandidates(productId, now).find((c) => c.line)?.line?.stockUnit ?? PRET_CATALOGUE.find((p) => p.id === productId)?.countUnitPlural ?? 'units';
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
      madeWith: (recall.madeWith ?? []).map((m) => m.name),
      foodAction: recall.foodAction,
      packagingAction: recall.packagingAction,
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

export type ShopOption = { key: string; label: string; group: 'Ranges' | 'Sites'; siteIds: string[] };

/** Who a recall can go to: every site, a range, or one site. Ranges are the ones sold today. */
export function recallShopOptions(now: Date): ShopOption[] {
  const count = (n: number) => `${n} ${n === 1 ? 'site' : 'sites'}`;
  const ranges = new Map<string, string[]>();
  for (const s of PRET_SHOPS) {
    for (const r of tierOf(s.id, now).rangeIds) ranges.set(r, [...(ranges.get(r) ?? []), s.id]);
  }
  return [
    ...[...ranges].map(([id, siteIds]): ShopOption => ({ key: id, label: `${rangeName(id)} range, ${count(siteIds.length)}`, group: 'Ranges', siteIds })),
    { key: 'all', label: 'Every site', group: 'Sites', siteIds: PRET_SHOPS.map((s) => s.id) },
    ...PRET_SHOPS.map((s): ShopOption => ({ key: s.id, label: s.name, group: 'Sites', siteIds: [s.id] })),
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

/** BFL products the Support Centre can recall: everything on the Hub's deliveries, plus every packaging item and label in Pret's catalogue. */
export function bflProducts(now: Date): { productId: string; name: string; kind: ProductKind }[] {
  const hub = PRET_SHOPS[0];
  const seen = new Map<string, string>();
  for (const d of bflDeliveries({ id: hub.id, name: hub.name, spoke: false }, now)) {
    for (const l of d.lines) seen.set(l.productId, l.name);
  }
  for (const p of PRET_CATALOGUE) if ((p.kind === 'packaging' || p.kind === 'label') && !seen.has(p.id)) seen.set(p.id, p.name);
  return [...seen].map(([productId, name]) => ({ productId, name, kind: kindOf(productId) })).sort((a, b) => a.name.localeCompare(b.name));
}

/** What one stock unit of a product costs a shop: its last BFL price, else the catalogue's. */
function unitPrice(productId: string, line: DeliveryLine | null | undefined): number {
  return line ? unitPriceOf(line) : PRET_CATALOGUE.find((p) => p.id === productId)?.costPerCount ?? 0;
}

/** `productId` is empty when the recall names only recipes. `recipes` names the recipes to take off the shelf. */
export function raiseRecall(input: { productId: string; batch: string; useBy?: string; ref?: string; why: string; siteIds: string[]; blockOrdering: boolean; now?: Date; recipes?: string[]; steps?: string[]; foodAction?: FoodAction; packagingAction?: PackagingAction }): Recall {
  const now = input.now ?? new Date();
  const candidates = recallCandidates(input.productId, now).filter((c) => input.siteIds.includes(c.siteId));
  const anyLine = candidates.find((c) => c.line)?.line;
  const item = PRET_CATALOGUE.find((p) => p.id === input.productId);
  const madeWith = RECIPES.filter((m) => input.recipes?.includes(m.name));
  const packaging = kindOf(input.productId) !== 'food';
  const recall: Recall = {
    id: `recall-${now.getTime()}`,
    madeWith: madeWith.length ? madeWith : undefined,
    foodAction: packaging && madeWith.length ? input.foodAction ?? 'throw' : undefined,
    packagingAction: packaging ? input.packagingAction ?? 'throw' : undefined,
    productId: input.productId,
    product: input.productId ? anyLine?.name.replace(/\s*\(.*\)$/, '') ?? item?.name ?? input.productId : recipesName(madeWith.map((m) => m.name)),
    batch: input.batch.trim(),
    useBy: input.useBy || undefined,
    ref: input.ref?.trim() || undefined,
    why: input.why.trim(),
    raisedBy: SUPPORT_CENTRE.name,
    raisedAt: now.toISOString(),
    dueAt: new Date(now.getTime() + RECALL_DUE_MINUTES * 60_000).toISOString(),
    blockOrdering: !!input.productId && input.blockOrdering,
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

/** The demo's recall of a supplier product and its recipes (S22): the first one the site on screen had delivered. */
export function raiseDemoIngredientRecall(now = new Date(), alsoSiteId?: string): Recall | null {
  const ids = Object.keys(NOTICES).filter((id) => kindOf(id) === 'food');
  const productId = ids.find((id) => recallCandidates(id, now).some((c) => c.siteId === alsoSiteId && c.delivery)) ?? ids.find((id) => recallCandidates(id, now).some((c) => c.delivery));
  if (!productId) return null;
  const notice = noticeOf(productId, now)!;
  return raiseRecall({
    productId,
    ...notice,
    recipes: madeWithOf(productId).map((m) => m.name),
    siteIds: recallCandidates(productId, now).filter((c) => c.delivery || c.siteId === alsoSiteId).map((c) => c.siteId),
    blockOrdering: false,
    now,
  });
}

/** A line the site counted. `claim` is false for food repacked or relabelled, which stays on sale and isn't credited. */
type CreditLine = { key: string; name: string; qty: number; unit: string; price: number; claim: boolean };

/** Food on a packaging or label recall that's repacked or relabelled rather than thrown away. */
export const isRepack = (recall: Recall) => recall.foodAction === 'repack';

/** What a count claims: the supplier product on hand at the site's price, and each recipe thrown away at its full recipe cost. */
export function recallLines(recall: Recall, shop: RecallShop, found: number, made: Record<string, number> = {}): CreditLine[] {
  return [
    ...(found > 0 ? [{ key: 'on-hand', name: recall.product, qty: found, unit: shop.unit, price: shop.price, claim: true }] : []),
    ...(recall.madeWith ?? []).flatMap((m, i) => ((made[m.name] ?? 0) > 0 ? [{ key: `made-${i}`, name: m.name, qty: made[m.name], unit: 'items', price: m.cost, claim: !isRepack(recall) }] : [])),
  ];
}

export const linesValue = (lines: CreditLine[]) => Math.round(lines.filter((l) => l.claim).reduce((s, l) => s + l.qty * l.price, 0) * 100) / 100;

export function stockOf(siteId: string, productId: string, edits: LiveEdit[]) {
  const site = ESTATE_SITES.find((s) => s.siteId === siteId);
  if (!site || !productId) return undefined;
  return withLiveEdits(site.items, edits, siteId).find((i) => i.id.endsWith(productId));
}

/** A recipe in the site's live stock, by name. Most sites don't count made items, so usually none. */
function recipeStockOf(siteId: string, name: string, edits: LiveEdit[]) {
  const site = ESTATE_SITES.find((s) => s.siteId === siteId);
  if (!site) return undefined;
  return withLiveEdits(site.items, edits, siteId).find((i) => i.type === 'recipe' && i.name.toLowerCase() === name.toLowerCase());
}

export type RecallResult = { cnRef?: string; value: number; stockFrom?: number; stockTo?: number };

/** A site's recall check: everything taken away leaves live stock, and a Recall credit goes to BFL for each line, under the recall reference. */
export function submitRecallCheck(recallId: string, siteId: string, found: number, photos?: Record<string, ClaimPhoto>, made?: Record<string, number>): RecallResult {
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

  const edits = readPretState<LiveEdit[]>('live-stock-edits', []);
  const taken: LiveEdit[] = [];
  const takeOff = (item: ReturnType<typeof stockOf>, qty: number) => {
    if (!item || qty <= 0) return undefined;
    const to = Math.max(0, Math.round((item.currentStock - qty) * 100) / 100);
    taken.push({ siteId, itemId: item.id, from: item.currentStock, to, at, by, kind: 'credit', source: `BFL recall, ${lotOf(recall)}` });
    return { from: item.currentStock, to };
  };
  const onHand = takeOff(stockOf(siteId, recall.productId, edits), found);
  if (onHand) {
    result.stockFrom = onHand.from;
    result.stockTo = onHand.to;
  }
  if (!isRepack(recall)) for (const [name, n] of shelf) takeOff(recipeStockOf(siteId, name, edits), n);
  if (taken.length) writePretState<LiveEdit[]>('live-stock-edits', [...taken, ...edits]);

  const kind = kindOf(recall.productId);
  const credits = readPretState<DeliveryCredit[]>('delivery-credits', []);
  const added: DeliveryCredit[] = [];
  for (const l of lines.filter((x) => x.claim)) {
    const cnRef = nextCnRef([...added, ...credits]);
    added.push({
      id: `${recall.id}-${siteId}-${l.key}`,
      lineId: `${recall.id}-${l.key}`,
      reason: 'recall',
      qty: l.qty,
      price: l.price,
      detail: recall.batch || undefined,
      useBy: recall.useBy,
      photo: photos?.[l.key],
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
            : `${first} took ${l.qty} off the shelf, ${recall.productId ? `${usedWith(kind).replace(' it', ` ${recall.product}`)} ${lotOf(recall)}` : fromLot(recall)}. Claimed at the full recipe cost${kind === 'food' ? '' : `, to confirm with BFL for a ${kind} recall`}, logged as recall, not waste.`,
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
        : { ...r, shops: r.shops.map((s) => (s.siteId === siteId ? { ...s, found, made: shelf.length ? Object.fromEntries(shelf) : undefined, photos, doneBy: by, doneAt: at, cnRefs: added.length ? added.map((c) => c.cnRef!) : undefined, credited: result.value } : s)) },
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
