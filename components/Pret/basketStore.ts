'use client';

import { usePretState } from './pretStore';

export type QuickCount = { quantity: number; at: string; by: string };

export type BasketDraft = {
  savedAt: string;
  savedBy: string;
  overrides: Record<string, number>;
  removed: string[];
  stopped: string[];
  reasons: Record<string, { picked: string[]; other?: string }>;
  /** Edify's suggestion per line when the draft was saved, to say what moved since. */
  suggestions: Record<string, number>;
};

export type PlacedLine = {
  name: string;
  orderUnit: string;
  orderUnitPlural: string;
  quantity: number;
  edify: number | null;
  unitPrice: number;
  reason?: string;
};

export type PlacedOrder = {
  id: string;
  poNumber: string;
  siteId: string;
  siteName: string;
  supplierName: string;
  placedAt: string;
  placedBy: string;
  deliveryDate: string | null;
  total: number;
  status: 'Sent' | 'Awaiting approval';
  lines: PlacedLine[];
};

const NO_COUNTS: Record<string, QuickCount> = {};
const NO_ARRIVALS: Record<string, string> = {};
const NO_ORDERS: PlacedOrder[] = [];

/** Counts taken from an order with the quick count, by product. */
export function useQuickCounts(siteId: string) {
  return usePretState<Record<string, QuickCount>>(`basket-counts.${siteId}`, NO_COUNTS);
}

/** Late deliveries that have since arrived, by product, with when. */
export function useArrivals(siteId: string) {
  return usePretState<Record<string, string>>(`basket-arrived.${siteId}`, NO_ARRIVALS);
}

export function useBasketDraft(siteId: string) {
  return usePretState<BasketDraft | null>(`basket-draft.${siteId}`, null);
}

/** Orders sent from the basket, newest first, for every shop. */
export function usePlacedOrders() {
  return usePretState<PlacedOrder[]>('placed-orders', NO_ORDERS);
}

export function nextPoNumber(existing: PlacedOrder[], offset: number): string {
  return `PRT-${String(48210 + existing.length + offset).padStart(6, '0')}`;
}
