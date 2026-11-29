'use client';

import { useEffect, useState } from 'react';
import { readPretState, usePretState } from '@/components/Pret/pretStore';
import type { StockItem } from '../status';

/**
 * How fresh a live stock figure is. Tills send sales to Edify every 90
 * seconds; Edify rebuilds live stock levels every 5 minutes. A count or an
 * edit shows straight away, marked as updating, until the next update
 * takes it in.
 */

export const UPDATE_MINUTES = 5;
/** Two missed updates before the screen says it's behind. */
export const BEHIND_AFTER_MINUTES = 10;
/** No till sales for this long, while the shop trades, means the feed has stopped. */
export const STOPPED_AFTER_MINUTES = 30;

export type Tills = 'live' | 'behind' | 'stopped';

/** Demo only: which state the till feed and updates are in. */
export type LiveDemo = { tills: Tills; ranUpdateAt?: string };
const DEMO_SEED: LiveDemo = { tills: 'live' };

export function useLiveDemo() {
  return usePretState<LiveDemo>('live-stock-demo', DEMO_SEED);
}

export function readLiveDemo(): LiveDemo {
  return readPretState<LiveDemo>('live-stock-demo', DEMO_SEED);
}

export type Freshness = {
  tills: Tills;
  /** When Edify last rebuilt live stock. */
  stockAt: Date;
  /** The latest till sale in that update. */
  salesTo: Date;
  /** Null while updates are behind. */
  nextUpdate: Date | null;
  minutesOld: number;
};

const MINUTE = 60_000;

export function freshnessAt(now: Date, demo: LiveDemo): Freshness {
  const step = UPDATE_MINUTES * MINUTE;
  const slot = Math.floor(now.getTime() / step) * step;
  const ran = demo.ranUpdateAt ? Date.parse(demo.ranUpdateAt) : 0;
  const late = demo.tills === 'behind' ? slot - 25 * MINUTE : slot;
  const built = Math.max(late, ran <= now.getTime() ? ran : 0);
  const stockAt = new Date(built);
  const salesTo = demo.tills === 'stopped'
    ? new Date(Math.floor((now.getTime() - 155 * MINUTE) / MINUTE) * MINUTE)
    : new Date(Math.floor((built - MINUTE) / MINUTE) * MINUTE);
  return {
    tills: demo.tills,
    stockAt,
    salesTo,
    nextUpdate: demo.tills === 'behind' && built === late ? null : new Date(slot + step),
    minutesOld: Math.round((now.getTime() - built) / MINUTE),
  };
}

/** The clock, ticking so an "updating" figure settles without a reload. */
export function useNow(everyMs = 15_000): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = setInterval(tick, everyMs);
    return () => clearInterval(id);
  }, [everyMs]);
  return now;
}

export function useFreshness(now: Date | null): Freshness | null {
  const [demo] = useLiveDemo();
  if (!now) return null;
  const ran = demo.ranUpdateAt ? Date.parse(demo.ranUpdateAt) : 0;
  return freshnessAt(ran > now.getTime() ? new Date(ran) : now, demo);
}

// ─── Counts and edits ────────────────────────────────────────────────────────

export type LiveEdit = {
  siteId: string;
  itemId: string;
  /** What Edify had before. */
  from: number;
  to: number;
  at: string;
  by: string;
  kind: 'count' | 'edit' | 'credit';
  /** "Full count", "Spot count", for a count; the delivery and reason, for a credit. */
  source?: string;
};

const NO_EDITS: LiveEdit[] = [];

export function useLiveEdits() {
  return usePretState<LiveEdit[]>('live-stock-edits', NO_EDITS);
}

export function latestEdit(edits: LiveEdit[], siteId: string, itemId: string): LiveEdit | undefined {
  let latest: LiveEdit | undefined;
  for (const e of edits) {
    if (e.siteId !== siteId || e.itemId !== itemId) continue;
    if (!latest || e.at > latest.at) latest = e;
  }
  return latest;
}

/** Shown straight away, but not in a live stock update yet. */
export function isUpdating(edit: LiveEdit | undefined, fresh: Freshness): boolean {
  return !!edit && Date.parse(edit.at) > fresh.stockAt.getTime();
}

/** The site's items with counts and edits applied: what the person who made them expects to see. */
export function withLiveEdits(items: StockItem[], edits: LiveEdit[], siteId: string): StockItem[] {
  const mine = edits.filter((e) => e.siteId === siteId);
  if (mine.length === 0) return items;
  return items.map((item) => {
    const edit = latestEdit(mine, siteId, item.id);
    return edit ? { ...item, currentStock: edit.to } : item;
  });
}

// ─── Wording ─────────────────────────────────────────────────────────────────

export function hm(d: Date): string {
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

/** "by 14:00", or "when updates catch up". */
export function landsBy(fresh: Freshness): string {
  return fresh.nextUpdate ? `by ${hm(fresh.nextUpdate)}` : 'when updates catch up';
}
