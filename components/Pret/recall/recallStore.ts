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
import { ESTATE_SITES } from '@/components/Stock/fixtures';
import { withLiveEdits, type LiveEdit } from '@/components/Stock/live/liveStock';

/**
 * A BFL recall, from the Support Centre to every shop that received the
 * batch and back: each shop counts what it has, the units leave stock, and a
 * Recall credit goes to BFL against the delivery that brought the batch in.
 */

export type RecallShop = {
  siteId: string;
  siteName: string;
  /** The newest BFL delivery with the product on it. Null for a shop Leah added by hand. */
  deliveryId: string | null;
  grnNumber: string | null;
  deliveredAt: string | null;
  lineId: string | null;
  /** Stock units delivered. */
  received: number;
  unit: string;
  /** Per stock unit. */
  price: number;
  found?: number;
  photo?: ClaimPhoto;
  doneBy?: string;
  doneAt?: string;
  cnRef?: string;
};

export type Recall = {
  id: string;
  productId: string;
  product: string;
  batch: string;
  why: string;
  raisedBy: string;
  raisedAt: string;
  dueAt: string;
  blockOrdering: boolean;
  liftedAt?: string;
  liftedBy?: string;
  shops: RecallShop[];
};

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

/** A live recall of the same batch, so Leah doesn't send it twice. */
export function liveRecallOf(recalls: Recall[], productId: string, batch: string): Recall | undefined {
  const code = batch.trim().toLowerCase();
  return recalls.find((r) => isLive(r) && r.productId === productId && r.batch.toLowerCase() === code);
}

/** What the shop reads and does. The demo's own recall keeps its written steps and what the Hub makes with it. */
export function briefOf(recall: Recall): RecallBrief {
  if (recall.productId === RECALL.productId && recall.batch === RECALL.batch) {
    return { product: recall.product, batch: recall.batch, steps: RECALL.steps, madeInto: RECALL.madeInto };
  }
  const one = recall.shops[0]?.unit.replace(/s$/, '') ?? 'item';
  return {
    product: recall.product,
    batch: recall.batch,
    steps: [`Take every ${one} from batch ${recall.batch} out of use`, 'Count them and photograph a batch label', 'Label them DO NOT USE and put them in the returns cage'],
  };
}

/** Products nobody may order while a recall stands. */
export function useRecallBlocks(): Map<string, Recall> {
  const [recalls] = useRecalls();
  return useMemo(() => new Map(recalls.filter((r) => isLive(r) && r.blockOrdering).map((r) => [r.productId, r])), [recalls]);
}

const PRET_SHOPS = ACTIVE_SITES.filter((s) => s.type !== 'ALL');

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

export function raiseRecall(input: { productId: string; batch: string; why: string; siteIds: string[]; blockOrdering: boolean; now?: Date }): Recall {
  const now = input.now ?? new Date();
  const candidates = recallCandidates(input.productId, now).filter((c) => input.siteIds.includes(c.siteId));
  const anyLine = candidates.find((c) => c.line)?.line;
  const recall: Recall = {
    id: `recall-${now.getTime()}`,
    productId: input.productId,
    product: anyLine?.name.replace(/\s*\(.*\)$/, '') ?? input.productId,
    batch: input.batch.trim(),
    why: input.why.trim(),
    raisedBy: SUPPORT_CENTRE.name,
    raisedAt: now.toISOString(),
    dueAt: new Date(now.getTime() + RECALL_DUE_MINUTES * 60_000).toISOString(),
    blockOrdering: input.blockOrdering,
    shops: candidates.map((c) => ({
      siteId: c.siteId,
      siteName: c.siteName,
      deliveryId: c.delivery?.id ?? null,
      grnNumber: c.delivery?.grnNumber ?? null,
      deliveredAt: c.delivery?.acceptedAt ?? null,
      lineId: c.line?.id ?? null,
      received: c.line ? c.line.received * c.line.packSize : 0,
      unit: c.line?.stockUnit ?? anyLine?.stockUnit ?? 'units',
      price: c.line ? unitPriceOf(c.line) : anyLine ? unitPriceOf(anyLine) : 0,
    })),
  };
  writePretState(KEY, [recall, ...readPretState<Recall[]>(KEY, NO_RECALLS)]);
  return recall;
}

/** The demo's recall, sent to every shop BFL delivered the batch to, and to the shop on screen. */
export function raiseDemoRecall(now = new Date(), alsoSiteId?: string): Recall {
  return raiseRecall({
    productId: RECALL.productId,
    batch: RECALL.batch,
    why: RECALL.why,
    siteIds: recallCandidates(RECALL.productId, now).filter((c) => c.delivery || c.siteId === alsoSiteId).map((c) => c.siteId),
    blockOrdering: true,
    now,
  });
}

export function stockOf(siteId: string, productId: string, edits: LiveEdit[]) {
  const site = ESTATE_SITES.find((s) => s.siteId === siteId);
  if (!site) return undefined;
  return withLiveEdits(site.items, edits, siteId).find((i) => i.id.endsWith(productId));
}

export type RecallResult = { cnRef?: string; value: number; stockFrom?: number; stockTo?: number };

/** A shop's recall check: what it found leaves stock, and a Recall credit goes straight to BFL. */
export function submitRecallCheck(recallId: string, siteId: string, found: number, photo?: ClaimPhoto): RecallResult {
  const recalls = readPretState<Recall[]>(KEY, NO_RECALLS);
  const recall = recalls.find((r) => r.id === recallId);
  const shop = recall?.shops.find((s) => s.siteId === siteId);
  if (!recall || !shop) return { value: 0 };
  const at = new Date().toISOString();
  const by = personFor(siteId).name;
  const result: RecallResult = { value: 0 };

  if (found > 0) {
    const edits = readPretState<LiveEdit[]>('live-stock-edits', []);
    const item = stockOf(siteId, recall.productId, edits);
    if (item) {
      result.stockFrom = item.currentStock;
      result.stockTo = Math.max(0, Math.round((item.currentStock - found) * 100) / 100);
      writePretState<LiveEdit[]>('live-stock-edits', [
        { siteId, itemId: item.id, from: result.stockFrom, to: result.stockTo, at, by, kind: 'credit', source: `BFL recall, batch ${recall.batch}` },
        ...edits,
      ]);
    }
    if (shop.deliveryId && shop.lineId && shop.grnNumber) {
      const credits = readPretState<DeliveryCredit[]>('delivery-credits', []);
      result.cnRef = nextCnRef(credits);
      result.value = Math.round(found * shop.price * 100) / 100;
      const credit: DeliveryCredit = {
        id: `${recall.id}-${siteId}`,
        lineId: shop.lineId,
        reason: 'recall',
        qty: found,
        price: shop.price,
        detail: recall.batch,
        photo,
        deliveryId: shop.deliveryId,
        grnNumber: shop.grnNumber,
        siteId,
        lineName: recall.product,
        unit: shop.unit,
        by,
        byRole: personFor(siteId).role,
        at,
        status: 'sent',
        cnRef: result.cnRef,
      };
      writePretState('delivery-credits', [credit, ...credits]);
    }
  }

  writePretState(
    KEY,
    recalls.map((r) =>
      r.id !== recallId
        ? r
        : { ...r, shops: r.shops.map((s) => (s.siteId === siteId ? { ...s, found, photo, doneBy: by, doneAt: at, cnRef: result.cnRef } : s)) },
    ),
  );
  return result;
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
