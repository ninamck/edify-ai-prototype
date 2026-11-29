import type { StockItem, StocktakeRecord } from '../status';
import type { Freshness, LiveEdit } from './liveStock';

/**
 * One item's movements over the last few weeks, built so they add up: each
 * count sets the level, then sales, deliveries and waste move it, ending at
 * the item's on hand now. The prototype has no movement log of its own, so
 * this stands in for live stock's movements table.
 */

export type EntryKind = 'count' | 'delivery' | 'sale' | 'waste' | 'edit' | 'credit';

export type Entry = {
  id: string;
  kind: EntryKind;
  at: Date;
  /** Signed change; for a count or edit, the change it made. */
  qty: number;
  /** On hand after it. */
  level: number;
  who?: string;
  cause?: string;
  /** Counts and edits not in a live stock update yet. */
  updating?: boolean;
};

export type Day = { date: string; label: string; level: number; kinds: EntryKind[] };

export type ItemHistory = {
  entries: Entry[];
  days: Day[];
  lastCount?: Entry;
  sinceCount: { sold: number; delivered: number; wasted: number; edited: number; credited: number };
  lastMoved?: Entry;
};

export const HISTORY_DAYS = 28;

const WASTE_CATEGORIES = new Set(['Produce', 'Dairy', 'Bakery', 'Prepared', 'Meat', 'Seafood']);
const WASTE_REASONS = ['End of day', 'Out of date', 'Damaged'];
/** Sun to Sat, relative to an average day. */
const WEEKDAY = [0.75, 1.05, 1.05, 1.05, 1.1, 1.15, 0.85];

function fraction(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return (Math.abs(h) % 1000) / 1000;
}

function round(n: number, unit: string): number {
  return unit === 'kg' || unit === 'L' ? Math.round(n * 10) / 10 : Math.round(n);
}

function isoDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function at(day: Date, h: number, m: number): Date {
  const d = new Date(day);
  d.setHours(h, m, 0, 0);
  return d;
}

export function itemHistory(
  item: StockItem,
  now: Date,
  fresh: Freshness,
  counts: StocktakeRecord[],
  edits: LiveEdit[],
  baseStock: number,
): ItemHistory {
  const unit = item.stockUnit;
  const daily = Math.max(0.2, item.salesVelocity7d ?? (item.parLevel ?? 6) / 3);
  const made = item.type === 'recipe' || item.type === 'sub-recipe';
  const wastes = WASTE_CATEGORIES.has(item.category);
  const raw: Omit<Entry, 'level'>[] = [];
  // Whole-unit items sell in fractions some days; carry them so slow lines still move.
  let owed = 0;

  for (let back = HISTORY_DAYS - 1; back >= 0; back -= 1) {
    const day = new Date(now);
    day.setDate(day.getDate() - back);
    const key = `${item.id}|${isoDay(day)}`;
    const time = at(day, 6, 10);
    if (time <= now) {
      // Sized on the way forward, from what's left when the delivery is due.
      raw.push({ id: `${key}|delivery`, kind: 'delivery', at: time, qty: 0, cause: made ? 'Made in the kitchen' : item.supplierName });
    }
    const usual = daily * WEEKDAY[day.getDay()] * (0.85 + fraction(`${key}|s`) * 0.3);
    const close = at(day, 20, 0);
    const salesEnd = back === 0 ? Math.min(fresh.salesTo.getTime(), close.getTime()) : close.getTime();
    const open = at(day, 6, 30).getTime();
    const share = Math.max(0, Math.min(1, (salesEnd - open) / (close.getTime() - open)));
    owed += usual * share;
    const sold = unit === 'kg' || unit === 'L' ? round(owed, unit) : Math.floor(owed);
    owed -= sold;
    if (sold > 0) {
      raw.push({
        id: `${key}|sale`, kind: 'sale', at: new Date(salesEnd),
        qty: -sold, cause: made ? 'Used in recipes' : 'Till sales',
      });
    }
    if (wastes && fraction(`${key}|w`) < 0.3) {
      const time = at(day, 19, 30);
      if (time <= now) {
        raw.push({
          id: `${key}|waste`, kind: 'waste', at: time,
          qty: -round(Math.max(unit === 'kg' || unit === 'L' ? 0.1 : 1, daily * 0.12), unit),
          cause: WASTE_REASONS[Math.floor(fraction(`${key}|r`) * WASTE_REASONS.length)],
        });
      }
    }
  }

  const windowStart = new Date(now);
  windowStart.setDate(windowStart.getDate() - (HISTORY_DAYS - 1));
  windowStart.setHours(0, 0, 0, 0);
  for (const record of counts) {
    const time = new Date(record.date);
    if (record.scope !== 'Full count' || time < windowStart || time > now) continue;
    const off = fraction(`${item.id}|${record.id}`);
    raw.push({
      id: `${item.id}|${record.id}`, kind: 'count', at: time,
      qty: off < 0.6 ? 0 : -round(Math.max(1, daily * 0.3 * off), unit),
      who: record.counterName, cause: record.scope,
    });
  }

  raw.sort((a, b) => a.at.getTime() - b.at.getTime());

  // Run forward as a shop would: a delivery tops up to par whenever stock is below it.
  const target = item.parLevel && item.parLevel > 0 ? item.parLevel : Math.max(1, daily * 2);
  const entries: Entry[] = [];
  let level = target;
  for (const e of raw) {
    let change = e.qty;
    if (e.kind === 'delivery') {
      if (level >= target * 0.9) continue;
      change = Math.max(1, Math.ceil((target * 1.2 - level) / (unit === 'kg' || unit === 'L' ? 0.5 : 1)) * (unit === 'kg' || unit === 'L' ? 0.5 : 1));
    } else if (change < 0) {
      change = -Math.min(-change, level);
      if (change === 0 && e.kind !== 'count') continue;
    }
    level = round(level + change, unit);
    entries.push({ ...e, qty: round(change, unit), level });
  }
  // End exactly at what live stock holds now: a shop that's short had a smaller or missed delivery lately.
  let excess = round(level - baseStock, unit);
  for (let i = entries.length - 1; i >= 0 && excess !== 0; i -= 1) {
    const e = entries[i];
    if (e.kind !== 'delivery') continue;
    const cut = excess > 0 ? Math.min(excess, e.qty) : excess;
    e.qty = round(e.qty - cut, unit);
    excess = round(excess - cut, unit);
  }
  let running = round(target - excess, unit);
  const kept = entries.filter((e) => e.kind !== 'delivery' || e.qty > 0);
  entries.length = 0;
  for (const e of kept) {
    running = round(running + e.qty, unit);
    entries.push({ ...e, level: Math.max(0, running) });
  }

  for (const edit of edits.filter((x) => x.itemId === item.id).sort((a, b) => a.at.localeCompare(b.at))) {
    const before = entries.length ? entries[entries.length - 1].level : baseStock;
    entries.push({
      id: `edit|${edit.at}`, kind: edit.kind, at: new Date(edit.at),
      qty: round(edit.to - before, unit), level: edit.to, who: edit.by,
      cause: edit.kind === 'edit' ? 'On hand update' : edit.source ?? (edit.kind === 'count' ? 'Count' : 'Credit'),
      updating: Date.parse(edit.at) > fresh.stockAt.getTime(),
    });
  }

  const days: Day[] = [];
  let carry = entries[0] ? entries[0].level - entries[0].qty : baseStock;
  for (let back = HISTORY_DAYS - 1; back >= 0; back -= 1) {
    const day = new Date(now);
    day.setDate(day.getDate() - back);
    const key = isoDay(day);
    const today = entries.filter((e) => isoDay(e.at) === key);
    if (today.length) carry = today[today.length - 1].level;
    days.push({
      date: key,
      label: day.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }),
      level: carry,
      kinds: [...new Set(today.map((e) => e.kind))],
    });
  }

  const lastCount = [...entries].reverse().find((e) => e.kind === 'count');
  const after = lastCount ? entries.filter((e) => e.at > lastCount.at) : [];
  const net = (kind: EntryKind) => round(after.filter((e) => e.kind === kind).reduce((s, e) => s + e.qty, 0), unit);
  const total = (kind: EntryKind) => Math.abs(net(kind));

  const newestFirst = [...entries].reverse();
  return {
    entries: newestFirst,
    days,
    lastCount,
    sinceCount: { sold: total('sale'), delivered: total('delivery'), wasted: total('waste'), edited: net('edit'), credited: total('credit') },
    lastMoved: newestFirst[0],
  };
}
