'use client';

import { usePretState } from './pretStore';
import { cashNow } from '@/components/Pret/cashClock';
import { whenDate } from './countStore';
import {
  BAG_KIND_LABEL,
  CASH_SHOPS,
  HISTORY_CHANGE,
  POS_EVENT_LABEL,
  TO_GBP,
  at,
  bagLabel,
  bagsFromClose,
  breakdown,
  cashSalesUpTo,
  cashShop,
  eventsTotal,
  hasDrawer,
  hm,
  hmLabel,
  historyCloses,
  historyCollections,
  lastCharityDay,
  money,
  posEvents,
  round2,
  shopRules,
  signedMoney,
  spotChecksThisWeek,
  tillEvents,
  tillPaidOuts,
  totalOf,
  weekStart,
  zReadLandsAt,
  type TillEvent,
  type Bag,
  type BagKind,
  type CashRules,
  type CashShop,
  type Coinage,
  type Collection,
  type DayClose,
  type ShopProfile,
  type Tender,
} from './cashFixtures';

/**
 * What shops and the Support Centre record about cash during a walkthrough.
 * Generated history lives in cashFixtures; this holds today's counts, closes,
 * collections, change orders, corrections, rule changes and Support Centre
 * requests. "Reset walkthrough" clears it.
 */

// ── Time ───────────────────────────────────────────────────────────

export function dayOf(when: string, now = cashNow()): number {
  const d = whenDate(when);
  const a = new Date(d.toDateString()).getTime();
  const b = new Date(now.toDateString()).getTime();
  return Math.round((a - b) / 86400000);
}

export function minuteOf(when: string): number {
  const d = whenDate(when);
  return d.getHours() * 60 + d.getMinutes();
}

export const timeOf = (when: string) => hmLabel(minuteOf(when));

export function nowMinute(now = cashNow()): number {
  return now.getHours() * 60 + now.getMinutes();
}

// ── Counts ─────────────────────────────────────────────────────────

/** Cash moved without a count: paid outs, tips in, till to till, change delivered. Pub set-up only. */
export type CashMovementKind = 'paid-out' | 'paid-in' | 'transfer' | 'change-in';

export type CashCountKind =
  | 'safe-float' | 'handover' | 'safe-close' | 'safe-check' | 'spot-check' | 'skim' | 'cash-out' | 'charity' | 'payback' | CashMovementKind;

export const COUNT_KIND_LABEL: Record<CashCountKind, string> = {
  'safe-float': 'Opening safe count',
  handover: 'Handover safe count',
  'safe-close': 'Closing safe count',
  'safe-check': 'Safe count',
  'spot-check': 'Spot check',
  skim: 'Skim',
  'cash-out': 'Till close',
  charity: 'Charity banking',
  payback: 'Change payback',
  'paid-out': 'Cash paid out',
  'paid-in': 'Cash paid in',
  transfer: 'Till to till',
  'change-in': 'Change received',
};

export const isSafeCount = (k: CashCountKind) => k === 'safe-float' || k === 'handover' || k === 'safe-close' || k === 'safe-check';
/** The safe is counted at least this often each day, and the day can't close until it has been. */
export const SAFE_COUNTS_PER_DAY = 2;
export const isMovement = (k: CashCountKind): k is CashMovementKind =>
  k === 'paid-out' || k === 'paid-in' || k === 'transfer' || k === 'change-in';
/** Counts that put a sealed bag in the safe on their own, outside the day's close. */
export const BANKING_KINDS: Partial<Record<CashCountKind, BagKind>> = { skim: 'skim', 'cash-out': 'takings', charity: 'charity', payback: 'payback' };

/** What a manager did about a safe that came up short. */
export type SafeAction = 'recounted' | 'wait-close' | 'from-till';

export const SAFE_ACTION_LABEL: Record<SafeAction, string> = {
  recounted: 'Recounted with another manager, still out',
  'wait-close': 'Waiting for close to check the tills',
  'from-till': 'Balanced the safe from a till',
};

export type CashCount = {
  id: string;
  siteId: string;
  when: string;
  kind: CashCountKind;
  /** The till counted, or where a movement came from. No till on a movement means the safe. */
  till?: string;
  /** Tills cashed out together as one count. */
  tills?: string[];
  /** Where a till-to-till transfer went. */
  toTill?: string;
  qty: Partial<Record<Coinage, Record<string, number>>>;
  /** A typed total, used when nobody counted note by note. */
  totals?: Partial<Record<Coinage, number>>;
  vouchers?: number;
  countedBy: string;
  checkedBy?: string;
  reason?: string;
  /** What a paid-out or paid-in was for. */
  category?: string;
  /** A photo of the receipt for a paid out, shrunk to fit local storage. */
  receiptPhoto?: string;
  /** Set when the count answers a Support Centre request. */
  requestId?: string;
  /** Pret: every cash action is signed off by the manager on duty with their password; the handover count is counted by both managers and signed by the outgoing one. */
  managerSigned?: boolean;
  /** Pret: who else was there for a count of a till. Named by the manager, not signed in. */
  witness?: string;
  /** Pret: the float counted in the till, kept apart from the takings. A skim leaves it in the till. */
  tillFloat?: number;
  /** Till close: float put back and the till slip filled in. */
  restocked?: boolean;
  /** The till event that started this count. */
  posEvent?: string;
  /** Skims, charity and paybacks go straight into their own bag with a paying-in slip. */
  bagNo?: string;
  slipNo?: string;
  /** Change received or paid back against a Loomis order. */
  orderId?: string;
  /** What the Loomis receipt says, for change received. */
  receipt?: number;
  safeAction?: SafeAction;
  fromTill?: string;
};

/**
 * Notes and coins win when both were entered; otherwise the typed total.
 * A till count's float is part of what was counted; a skim's float stays in
 * the till, so a skim is only what was taken out.
 */
export function countedOf(c: CashCount): Partial<Record<Tender, number>> {
  const out: Partial<Record<Tender, number>> = {};
  const coinages = new Set([...Object.keys(c.qty), ...Object.keys(c.totals ?? {})]) as Set<Coinage>;
  for (const k of coinages) {
    const byNote = round2(totalOf(c.qty[k], k));
    out[k] = byNote > 0 ? byNote : round2(c.totals?.[k] ?? 0);
  }
  if (c.tillFloat && c.kind !== 'skim') out.GBP = round2((out.GBP ?? 0) + c.tillFloat);
  if (c.vouchers) out.VOUCHER = c.vouchers;
  return out;
}

/** Sterling in the till when it was counted: for a skim, what was taken out plus the float left in. */
export const tillCountGbp = (c: CashCount) => round2((countedOf(c).GBP ?? 0) + (c.kind === 'skim' ? c.tillFloat ?? 0 : 0));

export const tillsOf = (c: CashCount): string[] => (c.tills?.length ? c.tills : c.till ? [c.till] : []);

/** "Till 2", "Till 1 and Till 3", "the safe", "Till 1 to Till 2". */
export function countPlace(c: CashCount): string {
  if (c.kind === 'transfer') return `${c.till} to ${c.toTill}`;
  const tills = tillsOf(c);
  if (!tills.length) return isMovement(c.kind) ? 'the safe' : '';
  return tills.length === 1 ? tills[0] : `${tills.slice(0, -1).join(', ')} and ${tills.at(-1)}`;
}

export function gbpValue(amounts: Partial<Record<Tender, number>> | undefined): number {
  if (!amounts) return 0;
  return round2((Object.keys(amounts) as Tender[]).reduce((s, t) => s + (amounts[t] ?? 0) * TO_GBP[t], 0));
}

// ── Rules ──────────────────────────────────────────────────────────

export type RuleChange = {
  id: string;
  /** A shop profile, or one shop's site id. */
  scope: ShopProfile | string;
  field: keyof CashRules;
  value: CashRules[keyof CashRules];
  effectiveFrom: string;
  by: string;
  when: string;
  note?: string;
};

const PROFILES: ShopProfile[] = ['airport', 'station', 'high-street'];
export const isProfileScope = (scope: string): scope is ShopProfile => (PROFILES as string[]).includes(scope);

export function rulesFor(siteId: string, changes: RuleChange[], now = cashNow()): CashRules {
  const shop = cashShop(siteId);
  const base: CashRules = shopRules(shop ?? CASH_SHOPS[0]);
  const live = changes
    .filter(c => (c.scope === siteId || c.scope === shop?.profile) && whenDate(c.effectiveFrom) <= now)
    .sort((a, b) => {
      const scopeOrder = Number(!isProfileScope(a.scope)) - Number(!isProfileScope(b.scope));
      return scopeOrder || whenDate(a.effectiveFrom).getTime() - whenDate(b.effectiveFrom).getTime();
    });
  for (const c of live) (base as Record<string, unknown>)[c.field] = c.value;
  return base;
}

// ── Expected cash ──────────────────────────────────────────────────

export type Expected = {
  amounts: Partial<Record<Tender, number>>;
  /** True while the till data hasn't reached the time of the count. */
  provisional: boolean;
  /** Time the till data runs to, for the count's day. */
  dataTo: string;
};

/** Till data runs this far behind. Counts are never blocked waiting for it. */
export function tillDataTo(shop: CashShop, now = cashNow()): number {
  return nowMinute(now) - shop.tillDataLagMin;
}

/**
 * Expected cash in a till at a minute of today: the float, plus cash sales
 * the till data has reported, less the till's own paid outs, skims and
 * cash-outs already taken out, and any cash paid in or moved between tills.
 * Paid outs come from the till, so a manager who forgets to explain one
 * doesn't create a false variance.
 */
export function expectedTill(
  shop: CashShop,
  till: string,
  minute: number,
  counts: CashCount[],
  rules: CashRules,
  now = cashNow(),
): Expected {
  const i = shop.tills.indexOf(till);
  const covered = Math.min(minute, tillDataTo(shop, now));
  const sales = cashSalesUpTo(shop, Math.max(0, i), 0, covered, rules.tenders);
  const paidOut = eventsTotal(tillPaidOuts(shop, 0, { till, upTo: covered }));
  const float = hasDrawer(shop, till) ? rules.tillFloat : 0;
  const amounts: Partial<Record<Tender, number>> = { ...sales, GBP: round2(float + (sales.GBP ?? 0) - paidOut) };
  const before = counts
    .filter(c => c.siteId === shop.siteId && dayOf(c.when, now) === 0 && minuteOf(c.when) < minute)
    .sort((a, b) => minuteOf(a.when) - minuteOf(b.when));
  for (const c of before) {
    const gbp = countedOf(c).GBP ?? 0;
    if (c.kind === 'cash-out' && tillsOf(c).includes(till)) {
      for (const t of Object.keys(amounts) as Tender[]) amounts[t] = t === 'GBP' ? float : 0;
    } else if ((c.kind === 'skim' || c.kind === 'transfer' || c.kind === 'paid-out') && c.till === till) {
      amounts.GBP = round2((amounts.GBP ?? 0) - gbp);
    } else if ((c.kind === 'paid-in' && c.till === till) || (c.kind === 'transfer' && c.toTill === till)) {
      amounts.GBP = round2((amounts.GBP ?? 0) + gbp);
    }
  }
  return { amounts, provisional: minute - covered > FRESH_ENOUGH_MIN, dataTo: hmLabel(covered) };
}

/** Expected cash across tills counted together, floats included. */
export function expectedTills(
  shop: CashShop,
  tills: string[],
  minute: number,
  counts: CashCount[],
  rules: CashRules,
  now = cashNow(),
): Expected {
  const each = tills.map(t => expectedTill(shop, t, minute, counts, rules, now));
  const amounts: Partial<Record<Tender, number>> = {};
  for (const e of each) {
    for (const t of Object.keys(e.amounts) as Tender[]) amounts[t] = round2((amounts[t] ?? 0) + (e.amounts[t] ?? 0));
  }
  return { amounts, provisional: each.some(e => e.provisional), dataTo: each[0]?.dataTo ?? '' };
}

/** Till data this close to the count is treated as current. */
const FRESH_ENOUGH_MIN = 10;

/**
 * Cash paid into or out of the safe today before a minute. Change Loomis
 * delivers raises the safe until its payback is banked.
 */
export function safeMovementsBefore(siteId: string, minute: number, counts: CashCount[], now = cashNow()): number {
  return round2(
    counts
      .filter(c => c.siteId === siteId && !c.till && (isMovement(c.kind) || c.kind === 'payback') && dayOf(c.when, now) === 0 && minuteOf(c.when) < minute)
      .reduce((s, c) => s + (c.kind === 'paid-out' || c.kind === 'payback' ? -1 : 1) * (countedOf(c).GBP ?? 0), 0),
  );
}

export function expectedForCount(count: CashCount, counts: CashCount[], rules: CashRules, now = cashNow()): Expected | null {
  const shop = cashShop(count.siteId);
  if (!shop || count.kind === 'skim' || count.kind === 'charity' || count.kind === 'payback' || isMovement(count.kind)) return null;
  if (isSafeCount(count.kind)) {
    const moved = safeMovementsBefore(count.siteId, minuteOf(count.when), counts, now);
    return { amounts: { GBP: round2(rules.safeFloat + moved) }, provisional: false, dataTo: '' };
  }
  const tills = tillsOf(count);
  if (!tills.length) return null;
  return expectedTills(shop, tills, minuteOf(count.when), counts, rules, now);
}

/** Pret: the cash the X-read says the till held when it was skimmed. Compare with `tillCountGbp`. */
export function skimExpected(count: CashCount, counts: CashCount[], rules: CashRules, now = cashNow()): Expected | null {
  const shop = cashShop(count.siteId);
  if (!shop || count.kind !== 'skim' || count.tillFloat === undefined || !count.till) return null;
  return expectedTills(shop, [count.till], minuteOf(count.when), counts, rules, now);
}

export type Tolerance = 'ok' | 'flag' | 'reason';

export function toleranceOf(variance: number, rules: CashRules): Tolerance {
  const v = Math.abs(round2(variance));
  if (v > rules.reasonAt) return 'reason';
  if (v > rules.flagAt) return 'flag';
  return 'ok';
}

export const TOLERANCE_LABEL: Record<Tolerance, string> = {
  ok: 'Within tolerance',
  flag: 'Flagged',
  reason: 'Comment needed',
};

export const TOLERANCE_PILL: Record<Tolerance, string> = { ok: 'neutral', flag: 'neutral', reason: 'warn' };

// ── Corrections ────────────────────────────────────────────────────

export type Correction = {
  id: string;
  recordId: string;
  field: string;
  label: string;
  from: string | number;
  to: string | number;
  reason: string;
  by: string;
  when: string;
  approvedBy?: string;
  /** A sealed bag swapped for a new one, or its number fixed. Always goes to Audit. */
  kind?: 'replaced-bag';
  passwordSigned?: boolean;
};

export function corrected<T extends string | number>(recordId: string, field: string, original: T, corrections: Correction[]): T {
  const last = corrections.filter(c => c.recordId === recordId && c.field === field).at(-1);
  return (last ? last.to : original) as T;
}

// ── Change orders and requests ─────────────────────────────────────

export const CHANGE_BAGS: { id: string; label: string; bagValue: number }[] = [
  { id: 'n5', label: '£5 notes, bundle of 20', bagValue: 100 },
  { id: 'c200', label: '£2 coins, bag', bagValue: 20 },
  { id: 'c100', label: '£1 coins, bag', bagValue: 20 },
  { id: 'c50', label: '50p coins, bag', bagValue: 10 },
  { id: 'c20', label: '20p coins, bag', bagValue: 10 },
  { id: 'c10', label: '10p coins, bag', bagValue: 5 },
  { id: 'c5', label: '5p coins, bag', bagValue: 5 },
  { id: 'c2', label: '2p coins, bag', bagValue: 1 },
  { id: 'c1', label: '1p coins, bag', bagValue: 1 },
];

export type ChangeOrder = {
  id: string;
  siteId: string;
  when: string;
  by: string;
  bags: Record<string, number>;
  deliverOn: string;
  note?: string;
  receivedAt?: string;
  receivedBy?: string;
  /** The order number in the Loomis portal. */
  loomisRef?: string;
  /** Seal numbers on the delivery, recorded when it arrives. */
  outerBag?: string;
  innerBag?: string;
};

export const changeOrderValue = (o: ChangeOrder) =>
  Object.entries(o.bags).reduce((s, [id, q]) => s + q * (CHANGE_BAGS.find(b => b.id === id)?.bagValue ?? 0), 0);

export type CashRequestKind = 'recount-safe' | 'spot-check' | 'extra-collection';

export const REQUEST_LABEL: Record<CashRequestKind, string> = {
  'recount-safe': 'Recount the safe',
  'spot-check': 'Extra spot check',
  'extra-collection': 'Extra collection booked',
};

export type CashRequest = {
  id: string;
  siteId: string;
  kind: CashRequestKind;
  note: string;
  by: string;
  when: string;
  /** For an extra collection, the day the collector comes. */
  forDay?: string;
};

// ── Seeds ──────────────────────────────────────────────────────────

/** The change a safe float holds, topped up with £20 and £10 notes. */
function safeQty(total: number): Record<string, number> {
  const mix: Record<string, number> = { c200: 25, c100: 40, c50: 40, c20: 50, c10: 50, c5: 40, c2: 50, c1: 50 };
  const rest = breakdown(round2(total - totalOf(mix)), 'GBP', 20);
  for (const [k, v] of Object.entries(rest)) mix[k] = (mix[k] ?? 0) + v;
  return mix;
}

function seedCounts(): CashCount[] {
  const out: CashCount[] = [];
  const safe = (siteId: string, time: string, kind: 'safe-float' | 'handover', off: number, countedBy: string, checkedBy?: string) =>
    out.push({
      id: `seed-${siteId}-${kind}-${time}`, siteId, when: at(0, time), kind, qty: { GBP: safeQty(round2(cashShop(siteId)!.safeFloat + off)) },
      countedBy, checkedBy, managerSigned: true,
    });
  /** A skim after an X-read: everything above the float comes out, so the till is back to its float. */
  const skim = (siteId: string, till: string, time: string, countedBy: string, witness: string, bagNo: string, slipNo: string) => {
    const shop = cashShop(siteId)!;
    const event = posEvents(shop).find(e => e.kind === 'x-read' && e.till === till && e.minute <= hm(time));
    const taken = cashSalesUpTo(shop, shop.tills.indexOf(till), 0, hm(time), ['GBP']).GBP ?? 0;
    out.push({
      id: `seed-${siteId}-skim-${till}-${time}`, siteId, when: at(0, time), kind: 'skim', till, qty: { GBP: breakdown(taken, 'GBP', 20) }, countedBy,
      managerSigned: true, witness, tillFloat: shopRules(shop).tillFloat, bagNo, slipNo,
      posEvent: event ? `${POS_EVENT_LABEL['x-read']} at ${hmLabel(event.minute)}` : undefined,
    });
  };
  /** A till count that lands `off` away from the expected cash, worked out from the seeded sales. */
  const spot = (siteId: string, till: string, time: string, off: number, countedBy: string, witness: string) => {
    const shop = cashShop(siteId)!;
    const rules = shopRules(shop);
    const i = shop.tills.indexOf(till);
    const sales = cashSalesUpTo(shop, i, 0, hm(time), rules.tenders);
    const skims = out.filter(c => c.siteId === siteId && c.till === till && c.kind === 'skim' && hm(c.when.slice(-5)) < hm(time));
    const skimmed = skims.reduce((s, c) => s + (countedOf(c).GBP ?? 0), 0);
    const gbp = round2(rules.tillFloat + (sales.GBP ?? 0) - skimmed + off);
    const qty: CashCount['qty'] = { GBP: breakdown(gbp, 'GBP', 20) };
    if (sales.EUR) qty.EUR = breakdown(sales.EUR, 'EUR', 20);
    if (sales.USD) qty.USD = breakdown(sales.USD, 'USD', 20);
    out.push({
      id: `seed-${siteId}-spot-${till}-${time}`, siteId, when: at(0, time), kind: 'spot-check', till, qty, vouchers: sales.VOUCHER, countedBy,
      managerSigned: true, witness,
    });
  };

  safe('fitzroy-kings-cross', '05:45', 'safe-float', -1.5, 'Priya Shah');
  spot('fitzroy-kings-cross', 'Till 2', '10:30', -0.4, 'Priya Shah', 'Ade Okoro');
  skim('fitzroy-kings-cross', 'Till 1', '11:30', 'Priya Shah', 'Lena Novak', '48812', '637204');

  safe('fitzroy-heathrow', '04:45', 'safe-float', 0, 'Marta Silva');
  spot('fitzroy-heathrow', 'Till 4', '07:30', -2.1, 'Marta Silva', 'Raj Patel');
  skim('fitzroy-heathrow', 'Till 1', '08:10', 'Marta Silva', 'Raj Patel', '45120', '628841');
  safe('fitzroy-heathrow', '08:30', 'handover', -0.8, 'Raj Patel', 'Chloe Dunn');
  skim('fitzroy-heathrow', 'Till 2', '12:05', 'Chloe Dunn', 'Kofi Mensah', '45133', '628902');
  safe('fitzroy-heathrow', '12:35', 'handover', 0, 'Chloe Dunn', 'Kofi Mensah');

  // Victoria Hub is the walkthrough's shop: the presenter does its opening safe count live.
  skim('fitzroy-espresso', 'Till 1', '09:40', 'Tom Bailey', 'Femi Adebayo', '47309', '655318');
  spot('fitzroy-espresso', 'Till 3', '10:20', 1.1, 'Grace Lin', 'Femi Adebayo');

  safe('fitzroy-islington', '07:10', 'safe-float', 0, 'Jo Evans');
  return out;
}

const SEED_COUNTS = seedCounts();
const SEED_CLOSES: DayClose[] = [];
const SEED_COLLECTIONS: Collection[] = [];
const SEED_CHANGE_ORDERS: ChangeOrder[] = [
  ...HISTORY_CHANGE.map((c, i) => ({
    id: `chg-hist-${i}`, siteId: c.siteId, when: at(c.orderedDay, '09:10'), by: cashShop(c.siteId)!.team[0], bags: c.bags,
    deliverOn: at(c.day, '10:00'), receivedAt: at(c.day, '10:20'), receivedBy: cashShop(c.siteId)!.team[0], loomisRef: `LMS-${88410 + i * 37}`,
  })),
];
const SEED_CORRECTIONS: Correction[] = [
  {
    id: 'corr-hub-1', recordId: 'close-fitzroy-espresso|-4', field: 'bagNo-0', label: 'Inner bag number',
    from: '', to: '', reason: 'Typed the number wrong. Corrected from the bag seal.', by: 'Tom Bailey', when: 'd-4@20:05',
    kind: 'replaced-bag', passwordSigned: true,
  },
];
const SEED_RULE_CHANGES: RuleChange[] = [
  {
    id: 'rule-1', scope: 'fitzroy-kings-cross', field: 'tillFloat', value: 120, effectiveFrom: 'd-10@00:00',
    by: 'Ruth Adeyemi', when: 'd-12@15:20', note: 'Up from £100. The station trade needs more change at the morning peak.',
  },
];
const SEED_REQUESTS: CashRequest[] = [];

// The seeded bag-number correction needs the real bag number from the history.
{
  const close = historyCloses(cashShop('fitzroy-espresso')!).find(c => c.id === 'close-fitzroy-espresso|-4');
  if (close) {
    SEED_CORRECTIONS[0].from = String(Number(close.banking[0].bagNo) + 10);
    SEED_CORRECTIONS[0].to = close.banking[0].bagNo;
  }
}

// ── Hooks ──────────────────────────────────────────────────────────

export const useCashCounts = () => usePretState<CashCount[]>('cash-counts', SEED_COUNTS);
export const useCashCloses = () => usePretState<DayClose[]>('cash-closes', SEED_CLOSES);
export const useCashCollections = () => usePretState<Collection[]>('cash-collections', SEED_COLLECTIONS);
export const useChangeOrders = () => usePretState<ChangeOrder[]>('cash-change-orders', SEED_CHANGE_ORDERS);
export const useCashCorrections = () => usePretState<Correction[]>('cash-corrections', SEED_CORRECTIONS);
export const useRuleChanges = () => usePretState<RuleChange[]>('cash-rule-changes', SEED_RULE_CHANGES);
export const useCashRequests = () => usePretState<CashRequest[]>('cash-requests', SEED_REQUESTS);

export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}

// ── Derived views ──────────────────────────────────────────────────

/** Counts for one shop today that have happened by now. */
export function todaysCounts(counts: CashCount[], siteId: string, now = cashNow()): CashCount[] {
  return counts
    .filter(c => c.siteId === siteId && dayOf(c.when, now) === 0 && whenDate(c.when) <= now)
    .sort((a, b) => whenDate(a.when).getTime() - whenDate(b.when).getTime());
}

/** History plus anything closed during the walkthrough, with the day worked out fresh. */
export function allCloses(siteId: string, stored: DayClose[], now = cashNow()): DayClose[] {
  const shop = cashShop(siteId);
  const past = shop ? historyCloses(shop) : [];
  const mine = stored.filter(c => c.siteId === siteId).map(c => ({ ...c, day: dayOf(c.when, now) }));
  return [...past, ...mine].sort((a, b) => a.day - b.day);
}

export function closeToday(siteId: string, stored: DayClose[], now = cashNow()): DayClose | undefined {
  return allCloses(siteId, stored, now).find(c => c.day === 0);
}

export function allCollections(siteId: string, stored: Collection[]): Collection[] {
  const shop = cashShop(siteId);
  const past = shop ? historyCollections(shop) : [];
  return [...past, ...stored.filter(c => c.siteId === siteId)].sort(
    (a, b) => whenDate(a.when).getTime() - whenDate(b.when).getTime(),
  );
}

/** Where a bag's number and slip are stored, so they can be replaced without losing the original. */
export type BagTarget = { recordId: string; bagField: string; slipField: string; bagNo: string; slipNo?: string; what: string; value: number };

export type BagView = Bag & {
  shownBagNo: string;
  shownSlipNo?: string;
  collectedBy?: Collection;
  target: BagTarget;
  /** The latest replacement, if the bag has been replaced. */
  replaced?: Correction;
};

export const lastReplacement = (recordId: string, bagField: string, corrections: Correction[]) =>
  corrections.filter(c => c.recordId === recordId && c.field === bagField && c.kind === 'replaced-bag').at(-1);

function bagView(b: Bag, recordId: string, bagField: string, slipField: string, corrections: Correction[], colls: Collection[]): BagView {
  const shownBagNo = bagLabel(corrected(recordId, bagField, b.bagNo, corrections));
  const shownSlipNo = b.slipNo === undefined ? undefined : corrected(recordId, slipField, b.slipNo, corrections);
  return {
    ...b,
    shownBagNo,
    shownSlipNo,
    collectedBy: colls.find(x => x.bagNos.includes(b.bagNo)),
    target: {
      recordId, bagField, slipField, bagNo: shownBagNo, slipNo: shownSlipNo, value: b.value,
      what: `${BAG_KIND_LABEL[b.kind]}${b.till ? `, ${b.till}` : ''}`,
    },
    replaced: lastReplacement(recordId, bagField, corrections),
  };
}

/** Skims, charity and change paybacks recorded during the walkthrough, each in its own bag. */
/** The float stays in the till, so a till close banks only what was counted above it. */
const floatLeftIn = (c?: CashCount) => (c?.kind === 'cash-out' ? c.tillFloat ?? 0 : 0);

export function bagsFromCounts(siteId: string, counts: CashCount[], now = cashNow()): Bag[] {
  return counts
    .filter(c => c.siteId === siteId && c.bagNo && BANKING_KINDS[c.kind] && whenDate(c.when) <= now)
    .map(c => ({
      bagNo: c.bagNo!, siteId, day: dayOf(c.when, now), kind: BANKING_KINDS[c.kind]!, banking: 1,
      value: round2((countedOf(c).GBP ?? 0) - floatLeftIn(c)), closeId: c.id, slipNo: c.slipNo, till: c.till,
    }));
}

export function allBags(
  siteId: string, closes: DayClose[], collections: Collection[], corrections: Correction[], now = cashNow(), counts: CashCount[] = [],
): BagView[] {
  const colls = allCollections(siteId, collections);
  const fromCloses = allCloses(siteId, closes, now).flatMap(c => {
    const bags = bagsFromClose(c);
    return bags.map(b => {
      const charity = b.kind === 'charity';
      const value = corrected(c.id, charity ? 'charityValue' : `bankValue-${b.banking - 1}`, b.value, corrections);
      return bagView({ ...b, value }, c.id, charity ? 'charityBagNo' : `bagNo-${b.banking - 1}`, charity ? 'charitySlip' : `slipNo-${b.banking - 1}`, corrections, colls);
    });
  });
  const fromCounts = bagsFromCounts(siteId, counts, now).map(b => {
    const float = floatLeftIn(counts.find(c => c.id === b.closeId));
    const value = b.kind === 'charity' ? b.value : round2(corrected(b.closeId, 'counted', b.value + float, corrections) - float);
    return bagView({ ...b, value }, b.closeId, 'bagNo', 'slipNo', corrections, colls);
  });
  return [...fromCloses, ...fromCounts].sort((a, b) => a.day - b.day);
}

export const bagGbp = (b: Bag) => round2(b.value + gbpValue(b.foreign));

export type Exposure = {
  total: number;
  safeFloat: number;
  bags: BagView[];
  bagsValue: number;
  skims: number;
  /** Cash paid into or out of the safe today, and change delivered. */
  movements: number;
  oldestDay?: number;
  limit: number;
};

export function exposureFor(
  siteId: string,
  data: { counts: CashCount[]; closes: DayClose[]; collections: Collection[]; corrections: Correction[]; rules: CashRules },
  now = cashNow(),
): Exposure {
  const bags = allBags(siteId, data.closes, data.collections, data.corrections, now, data.counts).filter(b => !b.collectedBy);
  const bagsValue = round2(bags.reduce((s, b) => s + bagGbp(b), 0));
  const closed = !!closeToday(siteId, data.closes, now);
  // Skims without a bag of their own wait in the safe for the close.
  const skims = closed
    ? 0
    : round2(todaysCounts(data.counts, siteId, now).filter(c => c.kind === 'skim' && !c.bagNo).reduce((s, c) => s + (countedOf(c).GBP ?? 0), 0));
  const movements = safeMovementsBefore(siteId, nowMinute(now) + 1, data.counts, now);
  return {
    total: round2(data.rules.safeFloat + bagsValue + skims + movements),
    safeFloat: data.rules.safeFloat,
    bags,
    bagsValue,
    skims,
    movements,
    oldestDay: bags.length ? Math.min(...bags.map(b => b.day)) : undefined,
    limit: data.rules.safeLimit,
  };
}

// ── The day's cash tasks ───────────────────────────────────────────

export type CashTaskStatus = 'done' | 'overdue' | 'due' | 'later';

export type CashTask = {
  id: string;
  label: string;
  detail?: string;
  status: CashTaskStatus;
  /** Minute of the day it's due by. */
  due: number;
  href: string;
  doneBy?: string;
  doneAt?: string;
  /** Required for close. Collections and Support Centre extras aren't. */
  required: boolean;
};

const DUE_WINDOW = 60;

function statusOf(done: boolean, due: number, now: number): CashTaskStatus {
  if (done) return 'done';
  if (now > due) return 'overdue';
  if (now >= due - DUE_WINDOW) return 'due';
  return 'later';
}

function countHref(kind: CashCountKind, till?: string, request?: string) {
  const q = new URLSearchParams({ kind });
  if (till) q.set('till', till);
  if (request) q.set('request', request);
  return `/cash/count?${q.toString()}`;
}

export function cashTasksFor(
  siteId: string,
  data: { counts: CashCount[]; closes: DayClose[]; collections: Collection[]; requests: CashRequest[]; rules: CashRules; changeOrders?: ChangeOrder[] },
  now = cashNow(),
): CashTask[] {
  const shop = cashShop(siteId);
  if (!shop) return [];
  const m = nowMinute(now);
  const today = todaysCounts(data.counts, siteId, now);
  const open = hm(shop.open);
  const close = hm(shop.close);
  const tasks: CashTask[] = [];
  const doneInfo = (c?: CashCount) => (c ? { doneBy: c.checkedBy ? `${c.countedBy} and ${c.checkedBy}` : c.countedBy, doneAt: timeOf(c.when) } : {});

  const safeCount = today.find(c => c.kind === 'safe-float');
  tasks.push({
    id: 'safe-float', label: 'Opening safe count', detail: 'Safe float before the first till opens',
    status: statusOf(!!safeCount, open + 30, m), due: open + 30, href: countHref('safe-float'), required: true, ...doneInfo(safeCount),
  });

  // At least twice a week, any day: due only once the days left run out.
  const spotsToday = today.filter(c => c.kind === 'spot-check');
  const spotsDone = spotChecksThisWeek(shop, now).length + spotsToday.length;
  const spotsNeeded = data.rules.spotChecksPerWeek;
  const daysLeft = 7 + weekStart(now);
  const lastSpot = spotsToday.at(-1);
  tasks.push({
    id: 'spot-week', label: `Spot checks this week: ${Math.min(spotsDone, spotsNeeded)} of ${spotsNeeded}`,
    detail: 'Any till, with an X-read. At least twice a week.',
    status: spotsDone >= spotsNeeded ? 'done' : spotsNeeded - spotsDone >= daysLeft ? statusOf(false, close, m) : 'later',
    due: close, href: countHref('spot-check'), required: false,
    ...(spotsDone >= spotsNeeded ? (lastSpot ? doneInfo(lastSpot) : { doneBy: 'Earlier this week', doneAt: 'This week' }) : {}),
  });

  const handovers = today.filter(c => c.kind === 'handover');
  shop.handovers.forEach((time, i) => {
    const due = hm(time) + 30;
    tasks.push({
      id: `handover-${i + 1}`, label: `Handover safe count at ${time}`, detail: 'Both managers count the safe. You sign it off with your password',
      status: statusOf(!!handovers[i], due, m), due, href: countHref('handover'), required: true, ...doneInfo(handovers[i]),
    });
  });

  // Each X-read run on a till starts a skim of that till.
  const skims = today.filter(c => c.kind === 'skim');
  const usedSkims = new Set<string>();
  for (const e of posEvents(shop).filter(x => x.kind === 'x-read' && x.minute <= m)) {
    const done = skims.find(c => c.till === e.till && minuteOf(c.when) >= e.minute && !usedSkims.has(c.id));
    if (done) usedSkims.add(done.id);
    tasks.push({
      id: `skim-${e.till}-${e.minute}`, label: `Skim ${e.till}`,
      detail: `${POS_EVENT_LABEL['x-read']} run on ${e.till} at ${hmLabel(e.minute)}. Count it with a witness and bank it.`,
      status: statusOf(!!done, e.minute + 30, m), due: e.minute + 30, href: countHref('skim', e.till), required: false, ...doneInfo(done),
    });
  }
  handovers.slice(shop.handovers.length).forEach((c, i) => {
    tasks.push({ id: `handover-extra-${i}`, label: 'Extra handover count', status: 'done', due: minuteOf(c.when), href: countHref('handover'), required: false, ...doneInfo(c) });
  });
  today.filter(c => c.kind === 'safe-check').forEach(c => {
    tasks.push({ id: `safe-check-${c.id}`, label: 'Safe count', detail: c.reason, status: 'done', due: minuteOf(c.when), href: countHref('safe-check'), required: false, ...doneInfo(c) });
  });

  for (const r of data.requests.filter(x => x.siteId === siteId && dayOf(x.when, now) === 0 && x.kind !== 'extra-collection')) {
    const answer = data.counts.find(c => c.requestId === r.id);
    const due = minuteOf(r.when) + 60;
    tasks.push({
      id: `request-${r.id}`, label: `${REQUEST_LABEL[r.kind]}, requested by Support Centre`, detail: r.note,
      status: statusOf(!!answer, due, m), due, href: countHref(r.kind === 'recount-safe' ? 'handover' : 'spot-check', undefined, r.id),
      required: false, ...doneInfo(answer),
    });
  }

  // Closing a till on Micros takes its last X-read and starts its close.
  const cashOuts = today.filter(c => c.kind === 'cash-out');
  for (const e of posEvents(shop).filter(x => x.kind === 'till-closed')) {
    const c = cashOuts.find(x => tillsOf(x).includes(e.till));
    const sent = e.minute <= m;
    const landed = zReadLandsAt(shop, e) <= m;
    const drawer = hasDrawer(shop, e.till);
    const strayCash = drawer ? 0 : cashSalesUpTo(shop, shop.tills.indexOf(e.till), 0, e.minute, ['GBP']).GBP ?? 0;
    tasks.push({
      id: `cash-out-${e.till}`, label: `Close ${e.till}`,
      detail: !sent ? 'Starts when the till is closed on Micros'
        : !landed ? `Waiting for the Z-read from Micros, sent ${hmLabel(e.minute)}. It takes 2 to 3 minutes.`
          : drawer ? `Z-read in at ${hmLabel(zReadLandsAt(shop, e))}. Count, reconcile, restock.`
            : strayCash ? `No cash drawer, but Micros shows ${money(strayCash)} taken as cash. Check it and confirm.` : 'No cash drawer. Confirm it with one tap.',
      status: c ? 'done' : sent ? statusOf(false, e.minute + 20, m) : 'later', due: e.minute + 20,
      href: countHref('cash-out', e.till), required: true, ...doneInfo(c),
    });
  }

  const closingSafe = today.find(c => c.kind === 'safe-close');
  tasks.push({
    id: 'safe-close', label: 'Closing safe count', detail: 'Once the tills are closed',
    status: statusOf(!!closingSafe, close + 30, m), due: close + 30, href: countHref('safe-close'), required: true, ...doneInfo(closingSafe),
  });

  for (const o of (data.changeOrders ?? []).filter(x => x.siteId === siteId && dayOf(x.deliverOn, now) <= 0)) {
    const received = data.counts.find(c => c.kind === 'change-in' && c.orderId === o.id);
    const paid = data.counts.find(c => c.kind === 'payback' && c.orderId === o.id);
    if (!received && !o.receivedAt && dayOf(o.deliverOn, now) === 0) {
      const due = minuteOf(o.deliverOn) + 60;
      tasks.push({
        id: `change-in-${o.id}`, label: 'Receive the Loomis change', detail: `${money(changeOrderValue(o))} due ${timeOf(o.deliverOn)}. Count it against the receipt.`,
        status: statusOf(false, due, m), due, href: '/cash/change', required: false,
      });
    }
    if (received && dayOf(received.when, now) === 0) {
      tasks.push({
        id: `payback-${o.id}`, label: 'Bank the change payback', detail: 'Notes for the coins, in their own bag with a slip',
        status: statusOf(!!paid, close, m), due: close, href: '/cash/change', required: false, ...doneInfo(paid),
      });
    }
  }

  const charity = data.counts.filter(c => c.siteId === siteId && c.kind === 'charity');
  const lastCharity = Math.max(lastCharityDay(siteId), ...charity.map(c => dayOf(c.when, now)));
  const charityToday = charity.find(c => dayOf(c.when, now) === 0);
  if (charityToday || lastCharity + data.rules.charityEveryDays <= 0) {
    tasks.push({
      id: 'charity', label: 'Charity banking', detail: `Every ${data.rules.charityEveryDays} days. Coin-only bag with its own slip.`,
      status: statusOf(!!charityToday, close, m), due: close, href: '/cash/charity', required: false, ...doneInfo(charityToday),
    });
  }

  const closed = closeToday(siteId, data.closes, now);
  tasks.push({
    id: 'close', label: 'Close the day', detail: 'Daily reconciliation and final sign-off',
    status: statusOf(!!closed, close + 45, m), due: close + 45, href: '/cash/close', required: false,
    ...(closed ? { doneBy: closed.by, doneAt: timeOf(closed.when) } : {}),
  });

  const extra = data.requests.find(x => x.siteId === siteId && x.kind === 'extra-collection' && x.forDay && dayOf(x.forDay, now) === 0);
  const collectionDay = data.rules.collectionDays.includes(now.getDay());
  if (collectionDay || extra) {
    const collected = data.collections.find(c => c.siteId === siteId && dayOf(c.when, now) === 0);
    tasks.push({
      id: 'collection', label: extra && !collectionDay ? 'Extra Loomis collection' : 'Hand bags to Loomis',
      detail: `Check every inner bag. Loomis due ${COLLECTION_WINDOW}`, status: statusOf(!!collected, hm('12:00'), m), due: hm('12:00'), href: '/cash/collection', required: false,
      ...(collected ? { doneBy: collected.handedOverBy, doneAt: timeOf(collected.when) } : {}),
    });
  }

  return tasks.sort((a, b) => a.due - b.due);
}

export const COLLECTION_WINDOW = '09:00 to 12:00';

// ── Till activity ──────────────────────────────────────────────────

/**
 * Till activity for a shop and day. Today stops where the till data stops,
 * and its skims and cash-outs are the counts the shop recorded.
 */
export function activityFor(shop: CashShop, day: number, counts: CashCount[], now = cashNow()): TillEvent[] {
  if (day < 0) return tillEvents(shop, day);
  const dataTo = tillDataTo(shop, now);
  const fromCounts: TillEvent[] = todaysCounts(counts, shop.siteId, now)
    .filter(c => (c.kind === 'skim' || c.kind === 'cash-out') && tillsOf(c).length)
    .map(c => ({
      id: c.id, siteId: shop.siteId, till: countPlace(c), day: 0, minute: minuteOf(c.when),
      type: c.kind as 'skim' | 'cash-out', value: countedOf(c).GBP ?? 0, login: c.countedBy,
    }));
  return [...tillEvents(shop, 0).filter(e => e.minute <= dataTo), ...fromCounts].sort((a, b) => a.minute - b.minute);
}

// ── Rule-based alerts ──────────────────────────────────────────────

export type CashAlert = { id: string; siteId: string; rule: string; detail: string; day: number; severity: 'warn' | 'bad' };

export const ALERT_RULES = {
  noSale: 'Five or more drawer opens without a sale at one till within an hour',
  refunds: () => `Refunds over ${money(40).replace('.00', '')} at a shop in a day`,
  variance: 'Day variance over the reason threshold at banking',
  bags: 'Bags in the safe for three days or more',
  streak: () => `Cash short by more than ${money(5).replace('.00', '')} three days or more in a row`,
} as const;

/** Smallest daily variance the pattern checks count, above day-to-day counting noise. */
const PATTERN_MIN = 5;

/** A day's variance that the next day's cancels out, such as a late sale arriving in the next day's till data. */
export function cancelsOut(closes: DayClose[], i: number): boolean {
  const a = closes[i];
  if (!a || Math.abs(a.variance) < PATTERN_MIN) return false;
  return [closes[i - 1], closes[i + 1]].some(b => b && Math.abs(b.day - a.day) === 1 && Math.abs(a.variance + b.variance) <= 1);
}

/** Runs of three or more days in a row where the cash came up short by more than £5. */
export function shortStreaks(closes: DayClose[]): DayClose[][] {
  const runs: DayClose[][] = [];
  let run: DayClose[] = [];
  for (const c of closes) {
    const continues = run.length && c.day === run[run.length - 1].day + 1;
    if (c.variance < -PATTERN_MIN && (continues || !run.length)) run.push(c);
    else {
      if (run.length >= 3) runs.push(run);
      run = c.variance < -PATTERN_MIN ? [c] : [];
    }
  }
  if (run.length >= 3) runs.push(run);
  return runs;
}

export function alertsFor(
  shop: CashShop,
  data: { counts: CashCount[]; closes: DayClose[]; collections: Collection[]; corrections: Correction[]; rules: CashRules },
  now = cashNow(),
  opts: { streaks?: boolean } = {},
): CashAlert[] {
  const out: CashAlert[] = [];
  for (let day = -6; day <= 0; day += 1) {
    const events = activityFor(shop, day, data.counts, now);
    for (const till of shop.tills) {
      const opens = events.filter(e => e.till === till && e.type === 'no-sale').map(e => e.minute);
      for (let i = 0; i + 4 < opens.length; i += 1) {
        if (opens[i + 4] - opens[i] <= 60) {
          const n = opens.filter(m => m >= opens[i] && m <= opens[i] + 60).length;
          out.push({
            id: `nosale-${shop.siteId}-${day}-${till}`, siteId: shop.siteId, rule: ALERT_RULES.noSale, day, severity: 'bad',
            detail: `${n} drawer opens without a sale at ${till} between ${hmLabel(opens[i])} and ${hmLabel(opens[i] + 60)}.`,
          });
          break;
        }
      }
    }
    const refunds = round2(events.filter(e => e.type === 'refund').reduce((s, e) => s + e.value, 0));
    if (refunds > 40) {
      out.push({ id: `refund-${shop.siteId}-${day}`, siteId: shop.siteId, rule: ALERT_RULES.refunds(), day, severity: 'warn', detail: `${money(refunds)} refunded across ${events.filter(e => e.type === 'refund').length} refunds.` });
    }
  }
  for (const c of allCloses(shop.siteId, data.closes, now).filter(x => x.day >= -6)) {
    if (Math.abs(c.variance) > data.rules.reasonAt) {
      out.push({
        id: `var-${c.id}`, siteId: shop.siteId, rule: ALERT_RULES.variance, day: c.day, severity: 'bad',
        detail: `Variance ${signedMoney(c.variance)}. ${c.varianceReason ? `Shop's reason: ${c.varianceReason}` : 'No reason given.'}`,
      });
    }
  }
  if (opts.streaks ?? true) {
    for (const run of shortStreaks(allCloses(shop.siteId, data.closes, now).filter(x => x.day >= -13))) {
      const last = run[run.length - 1];
      if (last.day < -6) continue;
      const total = round2(run.reduce((s, c) => s + c.variance, 0));
      out.push({
        id: `streak-${shop.siteId}-${last.day}`, siteId: shop.siteId, rule: ALERT_RULES.streak(), day: last.day, severity: 'warn',
        detail: `Short ${run.length} days running, ${money(-total)} in all. Each day was small, so none needed a reason on its own.`,
      });
    }
  }
  const exposure = exposureFor(shop.siteId, data, now);
  if (exposure.oldestDay !== undefined && exposure.oldestDay <= -3) {
    out.push({
      id: `bags-${shop.siteId}`, siteId: shop.siteId, rule: ALERT_RULES.bags, day: 0, severity: 'bad',
      detail: `${exposure.bags.length} bags worth ${money(exposure.bagsValue)} waiting; the oldest is ${-exposure.oldestDay} days old.`,
    });
  }
  return out.sort((a, b) => b.day - a.day);
}

export const TASK_STATUS_LABEL: Record<CashTaskStatus, string> = { done: 'Done', overdue: 'Overdue', due: 'Due now', later: 'Later' };
export const TASK_STATUS_PILL: Record<CashTaskStatus, string> = { done: 'neutral', overdue: 'warn', due: 'neutral', later: 'neutral' };

export function missingForClose(tasks: CashTask[]): CashTask[] {
  return tasks.filter(t => t.required && t.status !== 'done');
}

export { CASH_SHOPS };
