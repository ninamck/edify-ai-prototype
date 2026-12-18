/**
 * Demo cash data for the Pret walkthrough. Every figure is made up and
 * generated from a fixed seed, so the server and the browser agree and
 * each walkthrough shows the same numbers. Days are offsets from today
 * (0 today, -1 yesterday) so the history always ends yesterday.
 */

import { cashNow } from './cashClock';
import { readPretState } from './pretStore';

// ── Money ──────────────────────────────────────────────────────────

export type Tender = 'GBP' | 'EUR' | 'USD' | 'VOUCHER';
export type Coinage = Exclude<Tender, 'VOUCHER'>;
export type Denom = { id: string; label: string; value: number };

const denoms = (rows: [string, string, number][]): Denom[] => rows.map(([id, label, value]) => ({ id, label, value }));

export const DENOMS: Record<Coinage, Denom[]> = {
  GBP: denoms([
    ['n50', '£50', 50], ['n20', '£20', 20], ['n10', '£10', 10], ['n5', '£5', 5],
    ['c200', '£2', 2], ['c100', '£1', 1], ['c50', '50p', 0.5], ['c20', '20p', 0.2],
    ['c10', '10p', 0.1], ['c5', '5p', 0.05], ['c2', '2p', 0.02], ['c1', '1p', 0.01],
  ]),
  EUR: denoms([
    ['n50', '€50', 50], ['n20', '€20', 20], ['n10', '€10', 10], ['n5', '€5', 5],
    ['c200', '€2', 2], ['c100', '€1', 1], ['c50', '50c', 0.5], ['c20', '20c', 0.2], ['c10', '10c', 0.1],
  ]),
  USD: denoms([
    ['n20', '$20', 20], ['n10', '$10', 10], ['n5', '$5', 5], ['n1', '$1', 1],
    ['c25', '25¢', 0.25], ['c10', '10¢', 0.1], ['c5', '5¢', 0.05], ['c1', '1¢', 0.01],
  ]),
};

export const TENDER_LABEL: Record<Tender, string> = { GBP: 'Sterling', EUR: 'Euro', USD: 'US dollar', VOUCHER: 'Vouchers' };
const SYMBOL: Record<Tender, string> = { GBP: '£', EUR: '€', USD: '$', VOUCHER: '£' };
/** Demo rates for adding foreign cash into a sterling total. */
export const TO_GBP: Record<Tender, number> = { GBP: 1, EUR: 0.86, USD: 0.79, VOUCHER: 1 };

export const round2 = (v: number) => Math.round(v * 100) / 100;

/** The demo's figures are sterling; the Dunkin set-up shows the same numbers in dollars. */
export type HomeCurrency = 'GBP' | 'USD';
let home: HomeCurrency = 'GBP';

/** Set while rendering, by the screens that know the cash set-up, before any amounts render. */
export function setHomeCurrency(c: HomeCurrency) {
  home = c;
}

export const homeCurrency = () => home;

export function money(value: number, tender: Tender = 'GBP'): string {
  const v = round2(value);
  const body = Math.abs(v).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const symbol = tender === 'GBP' || tender === 'VOUCHER' ? SYMBOL[home] : SYMBOL[tender];
  return `${v < 0 ? '−' : ''}${symbol}${body}`;
}

export function signedMoney(value: number, tender: Tender = 'GBP'): string {
  const v = round2(value);
  return v > 0 ? `+${money(v, tender)}` : money(v, tender);
}

/** Splits an amount into notes and coins, largest first, with no note above `largest`. */
export function breakdown(total: number, coinage: Coinage = 'GBP', largest = Infinity): Record<string, number> {
  let pence = Math.round(total * 100);
  const out: Record<string, number> = {};
  for (const d of DENOMS[coinage]) {
    if (d.value > largest) continue;
    const p = Math.round(d.value * 100);
    const n = Math.floor(pence / p);
    if (n > 0) {
      out[d.id] = n;
      pence -= n * p;
    }
  }
  return out;
}

export function totalOf(qty: Record<string, number> | undefined, coinage: Coinage = 'GBP'): number {
  if (!qty) return 0;
  return round2(DENOMS[coinage].reduce((sum, d) => sum + (qty[d.id] ?? 0) * d.value, 0));
}

// ── Time ───────────────────────────────────────────────────────────

export function hm(s: string): number {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + m;
}

export function hmLabel(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export const at = (day: number, time: string) => `d${day}@${time}`;

export function dayDate(day: number, now = cashNow()): Date {
  const d = new Date(now);
  d.setDate(d.getDate() + day);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function dayLabel(day: number, now = cashNow()): string {
  if (day === 0) return 'Today';
  if (day === -1) return 'Yesterday';
  if (day === 1) return 'Tomorrow';
  return dayDate(day, now).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

/** For the middle of a sentence: "today", "yesterday", "Tue 10 Nov". */
export function dayPhrase(day: number, now = cashNow()): string {
  return Math.abs(day) <= 1 ? dayLabel(day, now).toLowerCase() : dayLabel(day, now);
}

export const HISTORY_DAYS = 14;

// ── Seeded randomness ──────────────────────────────────────────────

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function rng(seed: string) {
  let a = hash(seed);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── Shops and rules ────────────────────────────────────────────────

export type ShopProfile = 'airport' | 'station' | 'high-street';
export const PROFILE_LABEL: Record<ShopProfile, string> = { airport: 'Airport', station: 'Station', 'high-street': 'High street' };

export type CashShop = {
  siteId: string;
  name: string;
  profile: ShopProfile;
  tills: string[];
  /** Tills set up on Micros with no cash drawer. They take card only and hold no float. */
  noDrawer?: string[];
  open: string;
  close: string;
  /** Shift changes on the rota. Each one needs a handover count of the safe. */
  handovers: string[];
  /** How far behind the till data runs, in minutes. */
  tillDataLagMin: number;
  /** Who can count or check. Every name is a manager on duty for some shifts. */
  team: string[];
  cashPerTill: number;
  /** Set per shop by its trade, not by shop type. */
  tillFloat: number;
  safeFloat: number;
};

const tills = (n: number) => Array.from({ length: n }, (_, i) => `Till ${i + 1}`);

export const CASH_SHOPS: CashShop[] = [
  {
    siteId: 'fitzroy-kings-cross', name: "King's Cross", profile: 'station', tills: tills(3),
    open: '05:30', close: '21:00', handovers: ['13:30'], tillDataLagMin: 47,
    team: ['Priya Shah', 'Ade Okoro', 'Lena Novak'], cashPerTill: 340, tillFloat: 120, safeFloat: 450,
  },
  {
    siteId: 'fitzroy-heathrow', name: 'Heathrow T5', profile: 'airport', tills: tills(5), noDrawer: ['Till 5'],
    open: '04:30', close: '22:00', handovers: ['08:30', '12:30', '16:30', '20:30'], tillDataLagMin: 4,
    team: ['Marta Silva', 'Raj Patel', 'Chloe Dunn', 'Kofi Mensah'], cashPerTill: 410, tillFloat: 150, safeFloat: 600,
  },
  {
    siteId: 'fitzroy-espresso', name: 'Pret Victoria Hub', profile: 'high-street', tills: tills(4), noDrawer: ['Till 4'],
    open: '06:30', close: '19:00', handovers: ['14:30'], tillDataLagMin: 6,
    team: ['Tom Bailey', 'Grace Lin', 'Femi Adebayo'], cashPerTill: 260, tillFloat: 150, safeFloat: 400,
  },
  {
    siteId: 'fitzroy-islington', name: 'Islington', profile: 'high-street', tills: tills(2),
    open: '07:00', close: '18:00', handovers: [], tillDataLagMin: 9,
    team: ['Jo Evans', 'Casey Park', 'Sam Hill'], cashPerTill: 180, tillFloat: 80, safeFloat: 300,
  },
];

/** Dunkin's stores run one till each. */
const ONE_TILL_SHOPS: CashShop[] = CASH_SHOPS.map(s => ({ ...s, tills: tills(1), noDrawer: undefined }));
let oneTill = false;

/** Set while rendering, alongside the currency, by the screens that know the cash set-up. */
export function setOneTill(on: boolean) {
  oneTill = on;
}

export function cashShop(siteId: string): CashShop | undefined {
  return (oneTill ? ONE_TILL_SHOPS : CASH_SHOPS).find(s => s.siteId === siteId);
}

export const hasDrawer = (shop: CashShop, till: string) => !shop.noDrawer?.includes(till);
/** Tills that hold cash: the ones a manager can skim or spot check. */
export const drawerTills = (shop: CashShop) => shop.tills.filter(t => hasDrawer(shop, t));

export type IncompleteClose = 'block' | 'flag';

export type CashRules = {
  tillFloat: number;
  safeFloat: number;
  /** Most cash the safe may hold. Over it, Edify asks Loomis for an extra collection. */
  safeLimit: number;
  spotChecksPerWeek: number;
  /** Variance that shows as flagged. */
  flagAt: number;
  /** Variance that needs a comment before saving. Ops and Audit are told. */
  reasonAt: number;
  /** A shop's banking this far out from the bank in a day goes to Audit automatically. */
  financeAt: number;
  /** Two managers count and sign the handover safe count. Other counts take the manager on duty. */
  dualConfirm: boolean;
  incompleteClose: IncompleteClose;
  /** 0 Sunday to 6 Saturday. */
  collectionDays: number[];
  maxOuterBag: number;
  tenders: Tender[];
  charityEveryDays: number;
  /** Latest time to order change in the Loomis portal for the next delivery. */
  changeCutOff: string;
};

/** From the 2 December workshop: a comment over £15 (the October maps say £10), Audit over £50 at the bank, £7,000 most in a safe. */
const PRET_PROCESS = {
  spotChecksPerWeek: 2, flagAt: 10, reasonAt: 15, financeAt: 50, dualConfirm: true, incompleteClose: 'flag' as const,
  charityEveryDays: 14, changeCutOff: '11:00', safeLimit: 7000,
};

/** Defaults by shop type, each one changeable per type or per shop. Floats come from the shop, see shopRules. */
export const PROFILE_RULES: Record<ShopProfile, CashRules> = {
  airport: {
    ...PRET_PROCESS, tillFloat: 150, safeFloat: 600, collectionDays: [1, 3, 5], maxOuterBag: 7000,
    tenders: ['GBP', 'EUR', 'USD', 'VOUCHER'],
  },
  station: {
    ...PRET_PROCESS, tillFloat: 150, safeFloat: 400, collectionDays: [2, 5], maxOuterBag: 5000,
    tenders: ['GBP'],
  },
  'high-street': {
    ...PRET_PROCESS, tillFloat: 150, safeFloat: 400, collectionDays: [2, 5], maxOuterBag: 5000,
    tenders: ['GBP'],
  },
};

export function shopRules(shop: CashShop): CashRules {
  return { ...PROFILE_RULES[shop.profile], tillFloat: shop.tillFloat, safeFloat: shop.safeFloat };
}

export const RULE_LABEL: Record<keyof CashRules, string> = {
  tillFloat: 'Till float',
  safeFloat: 'Safe float',
  safeLimit: 'Safe limit, extra collection requested over',
  spotChecksPerWeek: 'Spot checks a week, at least',
  flagAt: 'Flag variance over',
  reasonAt: 'Comment needed, Ops and Audit told, over',
  financeAt: 'Sent to Audit when the bank is out by',
  dualConfirm: 'Both managers count at a handover',
  incompleteClose: 'Closing with sections incomplete',
  collectionDays: 'Loomis days',
  maxOuterBag: 'Most value in one outer bag',
  tenders: 'Tenders taken',
  charityEveryDays: 'Charity banking',
  changeCutOff: 'Order change in Loomis by',
};

export const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function ruleValueLabel(field: keyof CashRules, value: CashRules[keyof CashRules]): string {
  if (field === 'dualConfirm') return value ? 'On' : 'Off';
  if (field === 'incompleteClose') return value === 'block' ? 'Blocked' : 'Allowed, reported to Audit';
  if (field === 'collectionDays') return (value as number[]).map(d => WEEKDAY[d]).join(', ');
  if (field === 'tenders') return (value as Tender[]).map(t => TENDER_LABEL[t]).join(', ');
  if (field === 'spotChecksPerWeek') return String(value);
  if (field === 'charityEveryDays') return `Every ${value} days`;
  if (field === 'changeCutOff') return `${value} the day before`;
  return money(value as number);
}

// ── Cash sales from the till ───────────────────────────────────────

/** Share of the day's trade by hour of day. */
function hourWeight(h: number): number {
  if (h >= 7 && h < 9) return 1.7;
  if (h >= 12 && h < 14) return 2;
  if (h >= 9 && h < 12) return 1;
  if (h >= 14 && h < 17) return 0.8;
  return 0.5;
}

function tradedShare(shop: CashShop, minute: number): number {
  const open = hm(shop.open);
  const close = hm(shop.close);
  const until = Math.max(open, Math.min(close, minute));
  let done = 0;
  let total = 0;
  for (let m = open; m < close; m += 15) {
    const w = hourWeight(Math.floor(m / 60));
    total += w;
    if (m < until) done += w * Math.min(1, (until - m) / 15);
  }
  return total === 0 ? 0 : done / total;
}

function dayFactor(shop: CashShop, day: number, till: number): number {
  return 0.85 + rng(`${shop.siteId}|${day}|${till}|sales`)() * 0.3;
}

const FOREIGN_PER_TILL: Partial<Record<Tender, number>> = { EUR: 22, USD: 14, VOUCHER: 8 };

const tradeAt = (shop: CashShop, tillIndex: number, day: number, minute: number) =>
  shop.cashPerTill * (1.2 - 0.1 * tillIndex) * dayFactor(shop, day, tillIndex) * tradedShare(shop, minute);

/** A cash sale recorded today on a till with no drawer: the card button pressed as cash. */
export const DRAWERLESS_CASH: Record<string, { till: string; time: string; value: number; login: string }> = {
  'fitzroy-espresso': { till: 'Till 4', time: '11:42', value: 4.2, login: 'Femi Adebayo' },
};

/** Cash a till has taken by a minute of the day, net of voids and refunds. */
export function cashSalesUpTo(shop: CashShop, tillIndex: number, day: number, minute: number, tenders: Tender[]): Partial<Record<Tender, number>> {
  const till = shop.tills[tillIndex];
  if (till && !hasDrawer(shop, till)) {
    const slip = DRAWERLESS_CASH[shop.siteId];
    return { GBP: day === 0 && slip?.till === till && minute >= hm(slip.time) ? slip.value : 0 };
  }
  const share = tradedShare(shop, minute);
  const f = dayFactor(shop, day, tillIndex);
  const out: Partial<Record<Tender, number>> = { GBP: round2(tradeAt(shop, tillIndex, day, minute)) };
  for (const t of tenders) {
    if (t === 'GBP') continue;
    // Tills give change in the coins the shop holds, so foreign cash lands on the smallest coin.
    const step = t in DENOMS ? Math.min(...DENOMS[t as Coinage].map(d => d.value)) : 0.01;
    out[t] = round2(Math.round(((FOREIGN_PER_TILL[t] ?? 0) * f * share) / step) * step);
  }
  return out;
}

export function cardSalesForDay(shop: CashShop, day: number, cashTotal: number): number {
  return round2(cashTotal * (11 + rng(`${shop.siteId}|${day}|card`)() * 3));
}

/** Tenders the till records that never reach the drawer, for the till reconciliation. */
export type OtherTender = 'card' | 'pret-card' | 'deliveries' | 'icoupon' | 'vouchers';

export const OTHER_TENDER_LABEL: Record<OtherTender, string> = {
  card: 'Credit and debit card',
  'pret-card': 'Pret card',
  deliveries: 'Deliveries',
  icoupon: 'iCoupon',
  vouchers: 'Vouchers',
};

export function otherTenders(shop: CashShop, tillIndex: number, day: number, minute: number): Record<OtherTender, number> {
  const cash = round2(tradeAt(shop, tillIndex, day, minute));
  const r = rng(`${shop.siteId}|${day}|${tillIndex}|tenders`);
  return {
    card: round2(cash * (9 + r() * 3)),
    'pret-card': round2(cash * (0.3 + r() * 0.2)),
    deliveries: round2(cash * (0.6 + r() * 0.5)),
    icoupon: round2(cash * (0.02 + r() * 0.03)),
    vouchers: round2(cash * (0.01 + r() * 0.02)),
  };
}

// ── Events the till sends ──────────────────────────────────────────

/**
 * What Micros sends. An X-read on a till starts a skim of it. Closing a till
 * takes its last X-read and starts the till close. One Z-read, once the shop
 * shuts, sends every till's total for the day.
 */
export type PosEventKind = 'x-read' | 'till-closed' | 'z-read';
export type PosEvent = { till: string; minute: number; kind: PosEventKind };

export const POS_EVENT_LABEL: Record<PosEventKind, string> = { 'x-read': 'X-read', 'till-closed': 'Closed on Micros', 'z-read': 'Z-read' };

const X_READS: Record<string, [string, string][]> = {
  'fitzroy-kings-cross': [['Till 1', '11:25'], ['Till 2', '15:10']],
  'fitzroy-heathrow': [['Till 1', '08:05'], ['Till 2', '12:00'], ['Till 3', '15:40']],
  'fitzroy-espresso': [['Till 1', '09:35'], ['Till 2', '13:50']],
  'fitzroy-islington': [['Till 1', '13:15']],
};

/** Today's till events, in time order. */
export function posEvents(shop: CashShop): PosEvent[] {
  const reads = (X_READS[shop.siteId] ?? []).map(([till, time]): PosEvent => ({ till, minute: hm(time), kind: 'x-read' }));
  const closed = shop.tills.map((till, i): PosEvent => ({ till, minute: zReadAt(shop) - (shop.tills.length - i) * 4 + 2, kind: 'till-closed' }));
  return [...reads, ...closed, { till: '', minute: zReadAt(shop), kind: 'z-read' as const }].sort((a, b) => a.minute - b.minute);
}

/** The Z-read runs a couple of minutes after the last till is closed. */
export const zReadAt = (shop: CashShop) => hm(shop.close) + shop.tills.length * 4;

/** A closed till's figures take 2 to 3 minutes to reach Edify. */
export const zReadLandsAt = (shop: CashShop, e: PosEvent) => e.minute + 2 + (shop.tills.indexOf(e.till) % 2);

// ── Till activity ──────────────────────────────────────────────────

export type TillEventType =
  | 'sale' | 'delivery'
  | 'no-sale' | 'void' | 'refund' | 'discount-staff' | 'discount-customer' | 'joy' | 'paid-out' | 'skim' | 'cash-out' | 'cancel';

export const TILL_EVENT_LABEL: Record<TillEventType, string> = {
  sale: 'Sale',
  delivery: 'Delivery order',
  'no-sale': 'Drawer opened, no sale',
  void: 'Item void',
  refund: 'Refund',
  'discount-staff': 'Staff discount',
  'discount-customer': 'Customer discount',
  joy: 'Joy of Pret',
  'paid-out': 'Paid out',
  skim: 'Skim',
  'cash-out': 'Till close',
  cancel: 'Cancelled order',
};

export type TillEvent = {
  id: string;
  siteId: string;
  till: string;
  day: number;
  minute: number;
  type: TillEventType;
  value: number;
  item?: string;
  /** How a sale was paid: Cash, Card, Pret card, or the delivery partner. */
  paidBy?: string;
  /** The login on the till. Tills are shared, so this is often not who served. */
  login: string;
};

const ITEMS = [
  'Flat white', 'Filter coffee', 'Croissant', 'Chicken caesar baguette', 'Tuna mayo sandwich',
  'Very berry croissant', 'Hot chocolate', 'Mango smoothie', 'Egg and spinach pot', 'Brownie',
];

const EVENT_MIX: [TillEventType, number, number, number, number][] = [
  // type, min per day, max per day, min value, max value
  ['no-sale', 3, 7, 0, 0],
  ['void', 4, 9, 1.5, 7],
  ['refund', 1, 3, 2, 8],
  ['discount-staff', 10, 18, 0.8, 3.2],
  ['discount-customer', 2, 5, 1, 4],
  ['joy', 14, 26, 1.6, 4.4],
  ['cancel', 2, 5, 2, 9],
];

const eventCache = new Map<string, TillEvent[]>();

/** Tills pay out where Set-up has paid outs on. Pret and Turtle Bay start with them off. */
export function tillsPayOut(): boolean {
  const stored = readPretState<string>('cash-audience', 'pret');
  const audience = stored === 'operators' ? 'pub' : stored;
  const set = readPretState<Record<string, Record<string, string> | undefined>>('cash-setup-overrides', {})[audience]?.['paid-outs'];
  return set ? set === 'on' : audience === 'pub' || audience === 'dunkin';
}

/**
 * Till activity for one shop and day. Today's skims and cash-outs come from
 * the counts the shop records, so this only generates them for past days.
 */
export function tillEvents(shop: CashShop, day: number): TillEvent[] {
  const key = `${shop.siteId}|${day}`;
  const payOuts = tillsPayOut();
  const cached = eventCache.get(`${key}|${payOuts}`);
  if (cached) return cached;
  const r = rng(`${key}|events`);
  const open = hm(shop.open);
  const close = hm(shop.close);
  const out: TillEvent[] = [];
  const pick = <T,>(arr: T[]) => arr[Math.floor(r() * arr.length)];
  let n = 0;
  const push = (e: Omit<TillEvent, 'id' | 'siteId' | 'day'>) => {
    n += 1;
    out.push({ id: `${key}|${n}`, siteId: shop.siteId, day, ...e });
  };
  for (const [type, lo, hi, vlo, vhi] of EVENT_MIX) {
    const count = lo + Math.floor(r() * (hi - lo + 1)) + (shop.tills.length > 3 ? 3 : 0);
    for (let i = 0; i < count; i += 1) {
      push({
        till: pick(shop.tills),
        minute: open + 10 + Math.floor(r() * (close - open - 40)),
        type,
        value: type === 'no-sale' ? 0 : round2(vlo + r() * (vhi - vlo)),
        item: type === 'no-sale' || type.startsWith('discount') ? undefined : pick(ITEMS),
        login: pick(shop.team),
      });
    }
  }
  // Paid outs keyed on the till, on their own random stream so the other events stay put.
  const rp = rng(`${key}|paid-outs`);
  const paidOuts = payOuts ? 1 + Math.floor(rp() * 3) + (shop.tills.length > 3 ? 1 : 0) : 0;
  for (let i = 0; i < paidOuts; i += 1) {
    push({
      till: shop.tills[Math.floor(rp() * shop.tills.length)],
      minute: open + 30 + Math.floor(rp() * (close - open - 90)),
      type: 'paid-out',
      value: round2(3.5 + rp() * 21),
      login: shop.team[Math.floor(rp() * shop.team.length)],
    });
  }
  // Heathrow, today: a burst of no-sale drawer opens on till 3, for the alert rule.
  if (shop.siteId === 'fitzroy-heathrow' && day === 0) {
    for (const m of [425, 433, 438, 446, 455, 468]) {
      push({ till: 'Till 3', minute: m, type: 'no-sale', value: 0, login: 'Kofi Mensah' });
    }
  }
  // Islington, yesterday: more refunds than usual, for the alert rule.
  if (shop.siteId === 'fitzroy-islington' && day === -1) {
    for (const [m, v] of [[612, 8.4], [655, 9.95], [701, 7.6], [744, 11.2], [790, 8.85]] as const) {
      push({ till: 'Till 2', minute: m, type: 'refund', value: v, item: pick(ITEMS), login: 'Sam Hill' });
    }
  }
  if (day < 0) {
    shop.tills.forEach((till, i) => {
      const sales = cashSalesUpTo(shop, i, day, close, ['GBP']).GBP ?? 0;
      const paid = round2(out.filter(e => e.type === 'paid-out' && e.till === till).reduce((s, e) => s + e.value, 0));
      if (sales > 250) push({ till, minute: hm('13:45') + i * 7, type: 'skim', value: 200, login: shop.team[0] });
      push({ till, minute: close + 5 + i * 4, type: 'cash-out', value: round2(sales - paid - (sales > 250 ? 200 : 0)), login: shop.team[0] });
    });
  }
  out.sort((a, b) => a.minute - b.minute);
  eventCache.set(`${key}|${payOuts}`, out);
  return out;
}

const SALE_TENDERS: [OtherTender | 'cash', string, number][] = [
  // tender, paid by, average ticket
  ['cash', 'Cash', 5.2],
  ['card', 'Card', 6.4],
  ['pret-card', 'Pret card', 5.8],
  ['icoupon', 'iCoupon', 4],
  ['vouchers', 'Voucher', 5],
  ['deliveries', 'Delivery', 14.5],
];
const DELIVERY_PARTNERS = ['Deliveroo', 'Uber Eats'];
const salesCache = new Map<string, TillEvent[]>();

/**
 * Every sale and delivery order for one shop and day, in time order. Each till's
 * totals by tender match the figures its till close reconciles against.
 * Foreign cash isn't included.
 */
export function tillSales(shop: CashShop, day: number): TillEvent[] {
  const key = `${shop.siteId}|${day}`;
  const cached = salesCache.get(key);
  if (cached) return cached;
  const r = rng(`${key}|sales`);
  const open = hm(shop.open);
  const close = hm(shop.close);
  const slots: { m: number; upTo: number }[] = [];
  let weight = 0;
  for (let m = open; m < close; m += 15) {
    weight += hourWeight(Math.floor(m / 60));
    slots.push({ m, upTo: weight });
  }
  const minute = () => {
    const x = r() * weight;
    const slot = slots.find(s => s.upTo >= x) ?? slots[slots.length - 1];
    return Math.min(close - 1, slot.m + Math.floor(r() * 15));
  };
  const pick = <T,>(arr: T[]) => arr[Math.floor(r() * arr.length)];
  const basket = (value: number) => {
    const n = Math.min(5, Math.max(1, Math.round(value / 3.5)));
    const names = Array.from({ length: Math.min(n, 2) }, () => pick(ITEMS));
    return n > 2 ? `${names.join(', ')} and ${n - 2} more` : names.join(', ');
  };
  const out: TillEvent[] = [];
  shop.tills.forEach((till, i) => {
    const drawer = hasDrawer(shop, till);
    const totals: Record<OtherTender | 'cash', number> = {
      cash: drawer ? cashSalesUpTo(shop, i, day, close, ['GBP']).GBP ?? 0 : 0,
      ...otherTenders(shop, i, day, close),
    };
    const slip = DRAWERLESS_CASH[shop.siteId];
    if (!drawer && day === 0 && slip?.till === till) {
      out.push({
        id: `${key}|s${i}-cash-slip`, siteId: shop.siteId, till, day, minute: hm(slip.time),
        type: 'sale', value: slip.value, item: 'Flat white, Croissant', paidBy: 'Cash', login: slip.login,
      });
    }
    for (const [tender, paidBy, avg] of SALE_TENDERS) {
      const total = totals[tender];
      if (total <= 0) continue;
      const n = Math.max(1, Math.round(total / avg));
      const weights = Array.from({ length: n }, () => 0.4 + r() * 1.2);
      const scale = total / weights.reduce((s, w) => s + w, 0);
      let left = total;
      weights.forEach((w, k) => {
        const value = k === n - 1 ? round2(left) : round2(w * scale);
        left = round2(left - value);
        const delivery = tender === 'deliveries';
        out.push({
          id: `${key}|s${i}-${tender}-${k}`, siteId: shop.siteId, till, day, minute: minute(),
          type: delivery ? 'delivery' : 'sale', value, item: basket(value),
          paidBy: delivery ? pick(DELIVERY_PARTNERS) : paidBy, login: pick(shop.team),
        });
      });
    }
  });
  out.sort((a, b) => a.minute - b.minute);
  salesCache.set(key, out);
  return out;
}

/** Paid outs the till recorded for a day, optionally for one till and up to a minute. */
export function tillPaidOuts(shop: CashShop, day: number, opts: { till?: string; upTo?: number } = {}): TillEvent[] {
  return tillEvents(shop, day).filter(
    e => e.type === 'paid-out' && (!opts.till || e.till === opts.till) && (opts.upTo === undefined || e.minute <= opts.upTo),
  );
}

export const eventsTotal = (events: TillEvent[]) => round2(events.reduce((s, e) => s + e.value, 0));

/** Cash put in the drawer that wasn't a sale. Only the Dunkin set-up uses these, so they sit outside tillEvents. */
export type PaidIn = { id: string; till: string; day: number; minute: number; value: number; reason: string; login: string };

const PAID_IN_REASONS = ['Catering order paid in cash', 'Change back from a paid out'];

export function tillPaidIns(shop: CashShop, day: number, opts: { upTo?: number } = {}): PaidIn[] {
  const r = rng(`${shop.siteId}|${day}|paid-ins`);
  const open = hm(shop.open);
  const out: PaidIn[] =
    shop.siteId === 'fitzroy-espresso' && day === 0
      ? [{ id: `${shop.siteId}|${day}|in1`, till: shop.tills[0], day, minute: hm('07:20'), value: 38.5, reason: PAID_IN_REASONS[0], login: shop.team[0] }]
      : r() < 0.35
        ? [{
          id: `${shop.siteId}|${day}|in1`, till: shop.tills[Math.floor(r() * shop.tills.length)], day,
          minute: open + 60 + Math.floor(r() * (hm(shop.close) - open - 120)), value: round2(5 + r() * 40),
          reason: PAID_IN_REASONS[Math.floor(r() * PAID_IN_REASONS.length)], login: shop.team[Math.floor(r() * shop.team.length)],
        }]
        : [];
  return out.filter(p => opts.upTo === undefined || p.minute <= opts.upTo);
}

// ── History: closes, bags, collections, safe counts ────────────────

export type BagKind = 'takings' | 'skim' | 'charity' | 'payback';

export const BAG_KIND_LABEL: Record<BagKind, string> = { takings: 'Takings', skim: 'Skim', charity: 'Charity', payback: 'Change payback' };

export type BankingLine = {
  bagNo: string;
  value: number;
  foreign?: Partial<Record<Tender, number>>;
  /** Paying-in slip number. Every Pret banking has one. */
  slipNo?: string;
  /** Takings when left out. */
  kind?: BagKind;
  till?: string;
};
export type CharityLine = { value: number; slipNo: string; bagNo: string };

export type DayClose = {
  id: string;
  siteId: string;
  day: number;
  when: string;
  by: string;
  checkedBy?: string;
  tills: { till: string; expected: number; counted: number; countedBy: string }[];
  takingsCash: number;
  takingsCard: number;
  joyItems: number;
  joyValue: number;
  waste: number;
  voids: number;
  discounts: number;
  variance: number;
  varianceReason?: string;
  /** Tasks or reconciliation sections still open when the day closed, and why. Pret reports these to Audit. */
  missing: string[];
  missingReason?: string;
  managerSigned?: boolean;
  banking: BankingLine[];
  charity?: CharityLine;
  /** Other operators: what the team declared for each payment type. */
  declarations?: DeclaredLine[];
  /** Other operators: open tabs carried to tomorrow, and yesterday's paid today. */
  tabsCarried?: number;
  tabsBrought?: number;
};

export type DeclaredLine = { id: string; label: string; expected: number; declared: number; auto?: boolean };

/** Bag numbers are optional outside Pret; a deposit without one still needs a key. */
export const noBagNumber = (closeId: string) => `none-${closeId}`;
export const bagLabel = (bagNo: string) => (bagNo.startsWith('none-') ? 'No bag number' : bagNo);

function bagNumber(siteId: string, day: number, kind: string): string {
  return String(40000 + (hash(`${siteId}|${day}|${kind}`) % 9000) + Math.max(0, day + 20) * 3);
}

function slipNumber(siteId: string, day: number, kind: string): string {
  return String(610000 + (hash(`${siteId}|${day}|${kind}|slip`) % 89000));
}

/** Each shop's charity box goes to the bank every two weeks; this is the last time, as a day offset. */
const LAST_CHARITY_DAY: Record<string, number> = {
  'fitzroy-kings-cross': -6, 'fitzroy-heathrow': -9, 'fitzroy-espresso': -14, 'fitzroy-islington': -3,
};

export const lastCharityDay = (siteId: string) => LAST_CHARITY_DAY[siteId] ?? -14;

/** Demo value of a fortnight's charity box, the same figure the shop records and the bank counts. */
export const charityBoxValue = (bagNo: string) => round2(14 + (Number(bagNo) % 23));
export const CHARITY_NAME = 'Pret Foundation';

/** Change Loomis delivered in the last fortnight, and the notes the shop banked back for it. */
export const HISTORY_CHANGE: { siteId: string; orderedDay: number; day: number; bags: Record<string, number>; value: number; payback: number }[] = [
  { siteId: 'fitzroy-kings-cross', orderedDay: -6, day: -3, bags: { c100: 3, c50: 2, c20: 2, c10: 2 }, value: 110, payback: 110 },
  { siteId: 'fitzroy-heathrow', orderedDay: -7, day: -5, bags: { n5: 1, c200: 2, c100: 2, c50: 2 }, value: 200, payback: 140 },
  { siteId: 'fitzroy-espresso', orderedDay: -6, day: -4, bags: { c100: 2, c50: 1, c20: 1 }, value: 60, payback: 45 },
];

export function summariseEvents(events: TillEvent[]) {
  const of = (t: TillEventType) => events.filter(e => e.type === t);
  const sum = (es: TillEvent[]) => round2(es.reduce((s, e) => s + e.value, 0));
  return {
    joyItems: of('joy').length,
    joyValue: sum(of('joy')),
    voids: sum(of('void')),
    discounts: sum([...of('discount-staff'), ...of('discount-customer')]),
  };
}

export function wasteForDay(shop: CashShop, day: number): number {
  return round2(28 + rng(`${shop.siteId}|${day}|waste`)() * 60);
}

const SPECIAL_VARIANCE: Record<string, { variance: number; reason?: string }> = {
  'fitzroy-espresso|-6': { variance: -27.4, reason: 'Till 1 short. A £20 note was likely taken as a £10. Recounted with Grace, same result.' },
  'fitzroy-heathrow|-2': { variance: 21.6, reason: 'Euro change given in sterling at Till 1 during the morning rush.' },
  // A late cash sale that lands in the next day's till data: over one day, short the next.
  'fitzroy-kings-cross|-5': { variance: 16.4, reason: 'A customer paid in cash after Till 1 had closed on the till system.' },
  'fitzroy-kings-cross|-4': { variance: -16.4, reason: "Yesterday's late cash sale came through on today's till data." },
  // Small shortfalls three days running: none needs a reason, together they're worth a look.
  'fitzroy-islington|-4': { variance: -6.2 },
  'fitzroy-islington|-3': { variance: -8.4 },
  'fitzroy-islington|-2': { variance: -7.1 },
};

const MISSING: Record<string, { missing: string[]; reason: string }> = {
  'fitzroy-islington|-1': { missing: ['Closing safe count'], reason: 'Two people off sick and the safe count was missed. Reported to Audit; counted first thing this morning.' },
};

const closeCache = new Map<string, DayClose[]>();

export function historyCloses(shop: CashShop): DayClose[] {
  const cacheKey = `${shop.siteId}|${tillsPayOut()}`;
  const cached = closeCache.get(cacheKey);
  if (cached) return cached;
  const rules = shopRules(shop);
  const out: DayClose[] = [];
  for (let day = -(HISTORY_DAYS - 1); day <= -1; day += 1) {
    const r = rng(`${shop.siteId}|${day}|close`);
    const key = `${shop.siteId}|${day}`;
    const special = SPECIAL_VARIANCE[key];
    let varianceLeft = special ? special.variance : round2((r() - 0.5) * 6);
    const sales = shop.tills.map((_, i) => cashSalesUpTo(shop, i, day, hm(shop.close), ['GBP']).GBP ?? 0);
    const tillRows = shop.tills.map((till, i) => {
      const expected = round2(sales[i] - eventsTotal(tillPaidOuts(shop, day, { till })));
      const v = i === 0 ? varianceLeft : 0;
      varianceLeft -= v;
      return { till, expected, counted: round2(expected + v), countedBy: shop.team[(day + 20) % shop.team.length] };
    });
    const takingsCash = round2(sales.reduce((s, v) => s + v, 0));
    const toBank = round2(tillRows.reduce((s, t) => s + t.counted, 0));
    const variance = round2(tillRows.reduce((s, t) => s + t.counted - t.expected, 0));
    const foreign: Partial<Record<Tender, number>> = {};
    for (const t of rules.tenders) {
      if (t === 'GBP') continue;
      foreign[t] = round2(shop.tills.reduce((s, _, i) => s + (cashSalesUpTo(shop, i, day, hm(shop.close), [t])[t] ?? 0), 0));
    }
    const s = summariseEvents(tillEvents(shop, day));
    const missing = MISSING[key];
    const skims = tillEvents(shop, day).filter(e => e.type === 'skim');
    const change = HISTORY_CHANGE.find(c => c.siteId === shop.siteId && c.day === day);
    const charityDay = (lastCharityDay(shop.siteId) - day) % rules.charityEveryDays === 0;
    const line = (kind: BagKind, value: number, tag: string = kind, till?: string): BankingLine => ({
      bagNo: bagNumber(shop.siteId, day, tag), slipNo: slipNumber(shop.siteId, day, tag), value, kind, ...(till ? { till } : {}),
    });
    out.push({
      id: `close-${key}`,
      siteId: shop.siteId,
      day,
      when: at(day, hmLabel(hm(shop.close) + 35)),
      by: shop.team[(day + 21) % shop.team.length],
      checkedBy: shop.team[(day + 22) % shop.team.length],
      tills: tillRows,
      takingsCash,
      takingsCard: cardSalesForDay(shop, day, takingsCash),
      ...s,
      waste: wasteForDay(shop, day),
      variance,
      varianceReason: special?.reason,
      missing: missing?.missing ?? [],
      missingReason: missing?.reason,
      banking: [
        { ...line('takings', round2(toBank - eventsTotal(skims))), foreign: Object.keys(foreign).length ? foreign : undefined },
        ...skims.map(e => line('skim', e.value, `skim-${e.till}`, e.till)),
        ...(change ? [line('payback', change.payback)] : []),
      ],
      charity: charityDay
        ? { value: charityBoxValue(bagNumber(shop.siteId, day, 'charity')), slipNo: slipNumber(shop.siteId, day, 'charity'), bagNo: bagNumber(shop.siteId, day, 'charity') }
        : undefined,
    });
  }
  closeCache.set(cacheKey, out);
  return out;
}

export type Bag = {
  bagNo: string;
  siteId: string;
  day: number;
  kind: BagKind;
  /** Position in the close's banking lines, from 1. */
  banking: number;
  value: number;
  foreign?: Partial<Record<Tender, number>>;
  /** The close or count the bag came from. */
  closeId: string;
  slipNo?: string;
  till?: string;
};

export function bagsFromClose(close: DayClose): Bag[] {
  const bags: Bag[] = close.banking.map((b, i) => ({
    bagNo: b.bagNo, siteId: close.siteId, day: close.day, kind: b.kind ?? 'takings', banking: i + 1,
    value: b.value, foreign: b.foreign, closeId: close.id, slipNo: b.slipNo, till: b.till,
  }));
  if (close.charity) {
    bags.push({
      bagNo: close.charity.bagNo, siteId: close.siteId, day: close.day, kind: 'charity', banking: 1,
      value: close.charity.value, closeId: close.id, slipNo: close.charity.slipNo,
    });
  }
  return bags;
}

export type Collection = {
  id: string;
  siteId: string;
  when: string;
  company: string;
  collector: string;
  outerBag: string;
  bagNos: string[];
  value: number;
  handedOverBy: string;
  witnessedBy?: string;
  extra?: boolean;
  /** Other operators: a manager taking the cash to the bank rather than a collector calling. */
  method?: 'collector' | 'bank-run';
  /** Usually the date, site and paying-in slip or collection reference. */
  reference?: string;
  bankName?: string;
  comment?: string;
  /** Photo of the paying-in slip, shrunk to a thumbnail. */
  slip?: string;
  /** History only: a slip photo is on file. */
  slipOnFile?: boolean;
  /** Pret: each inner bag's number and total checked at dispatch. A bag that doesn't match still goes. */
  bagChecks?: BagCheck[];
  /** Signed off by the manager on duty. */
  managerSigned?: boolean;
};

export type BagCheck = { bagNo: string; matches: boolean; note?: string; photo?: string; photoOnFile?: boolean };

/** Victoria's last collection: one bag's written total didn't match, so Audit had it. */
const BAG_MISMATCH: Record<string, string> = {
  'fitzroy-espresso': 'Total written on the bag is £20 less than the banking record. Photo sent to Audit; the bag went with Loomis.',
};

/** Islington's last deposit carries King's Cross's slip, the mix-up Kyle catches by hand. */
const SAME_SLIP_AS: Record<string, string> = { 'fitzroy-islington': 'fitzroy-kings-cross' };

export function slipReference(siteId: string, day: number): string {
  const d = dayDate(day);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `PIS ${dd}.${mm}.${String(d.getFullYear()).slice(-2)} - ${4000000 + (hash(`${siteId}|${day}|slip`) % 999999)}`;
}

export const COLLECTION_COMPANY = 'Loomis (demo)';
const COLLECTORS = ['D. Hughes', 'K. Owusu', 'M. Brennan', 'S. Ali'];

/** Heathrow's most recent collection day before today didn't happen, whatever weekday the demo runs on. */
const MISSES_LAST_COLLECTION = new Set(['fitzroy-heathrow']);

/** The most recent collection day before today, as a day offset. */
export function lastCollectionDay(rules: CashRules, now = cashNow()): number | undefined {
  for (let day = -1; day >= -7; day -= 1) if (rules.collectionDays.includes(dayDate(day, now).getDay())) return day;
  return undefined;
}

const collectionCache = new Map<string, Collection[]>();

export function historyCollections(shop: CashShop): Collection[] {
  const cacheKey = `${shop.siteId}|${tillsPayOut()}`;
  const cached = collectionCache.get(cacheKey);
  if (cached) return cached;
  const rules = shopRules(shop);
  const bags = historyCloses(shop).flatMap(bagsFromClose);
  const out: Collection[] = [];
  let taken = new Set<string>();
  const missed = MISSES_LAST_COLLECTION.has(shop.siteId) ? lastCollectionDay(rules) : undefined;
  for (let day = -(HISTORY_DAYS - 2); day <= -1; day += 1) {
    if (!rules.collectionDays.includes(dayDate(day).getDay())) continue;
    if (day === missed) continue;
    const due = bags.filter(b => b.day < day && !taken.has(b.bagNo));
    if (!due.length) continue;
    taken = new Set([...taken, ...due.map(b => b.bagNo)]);
    out.push({
      id: `coll-${shop.siteId}|${day}`,
      siteId: shop.siteId,
      when: at(day, '10:20'),
      company: COLLECTION_COMPANY,
      collector: COLLECTORS[(day + 20) % COLLECTORS.length],
      outerBag: `OB-${String(7000 + (hash(`${shop.siteId}|${day}|outer`) % 2000))}`,
      bagNos: due.map(b => b.bagNo),
      value: round2(due.reduce((s, b) => s + b.value, 0)),
      handedOverBy: shop.team[0],
      reference: slipReference(shop.siteId, day),
      slipOnFile: true,
      bagChecks: due.map(b => ({ bagNo: b.bagNo, matches: true })),
      managerSigned: true,
    });
  }
  const last = out.at(-1);
  const mismatch = BAG_MISMATCH[shop.siteId];
  if (mismatch && last?.bagChecks?.length) {
    last.bagChecks[0] = { ...last.bagChecks[0], matches: false, note: mismatch, photoOnFile: true };
  }
  const twin = SAME_SLIP_AS[shop.siteId];
  if (twin && last) {
    const day = Number(last.id.split('|')[1]);
    const theirs = historyCollections(cashShop(twin)!).find(c => c.id === `coll-${twin}|${day}`);
    if (theirs) last.reference = theirs.reference;
  }
  collectionCache.set(cacheKey, out);
  return out;
}

export type SafeCountKind = 'safe-float' | 'handover' | 'safe-close';

export type PastSafeCount = {
  id: string; siteId: string; day: number; when: string; kind: SafeCountKind; expected: number; counted: number;
  countedBy: string;
  /** The second manager, on a handover count only. */
  checkedBy?: string;
  reason?: string;
};

/** Victoria two days ago: the handover count came up £20 short and was balanced from a till at close. */
const SAFE_SHORT: Record<string, { off: number; reason: string }> = {
  'fitzroy-espresso|-2|1': { off: -20, reason: 'Recounted, still £20 short. Balanced the safe from Till 2 at close. Audit told.' },
};

export function historySafeCounts(shop: CashShop): PastSafeCount[] {
  const rules = shopRules(shop);
  const out: PastSafeCount[] = [];
  for (let day = -(HISTORY_DAYS - 1); day <= -1; day += 1) {
    const r = rng(`${shop.siteId}|${day}|safe`);
    const slots: [SafeCountKind, string][] = [
      ['safe-float', hmLabel(hm(shop.open) + 15)],
      ...shop.handovers.map(t => ['handover', t] as [SafeCountKind, string]),
      ['safe-close', hmLabel(hm(shop.close) + 25)],
    ];
    slots.forEach(([kind, time], i) => {
      const special = SAFE_SHORT[`${shop.siteId}|${day}|${i}`];
      const off = special ? special.off : r() < 0.75 ? 0 : round2((r() - 0.5) * 4);
      out.push({
        id: `safe-${shop.siteId}|${day}|${i}`,
        siteId: shop.siteId,
        day,
        when: at(day, time),
        kind,
        expected: rules.safeFloat,
        counted: round2(rules.safeFloat + off),
        countedBy: shop.team[(i + day + 20) % shop.team.length],
        checkedBy: kind === 'handover' ? shop.team[(i + day + 21) % shop.team.length] : undefined,
        reason: special?.reason,
      });
    });
  }
  return out;
}

// ── Spot checks this week ──────────────────────────────────────────

/** Days back to Monday: 0 on a Monday, -6 on a Sunday. */
export const weekStart = (now = cashNow()) => -((now.getDay() + 6) % 7);

/** Weekdays (0 Monday) each shop did a spot check on, before today. */
const SPOT_WEEKDAYS: Record<string, number[]> = {
  'fitzroy-kings-cross': [0], 'fitzroy-heathrow': [0, 1], 'fitzroy-espresso': [1], 'fitzroy-islington': [],
};

export type PastSpotCheck = { id: string; siteId: string; day: number; when: string; till: string; countedBy: string };

/** Spot checks earlier this week. Today's are the counts the shop records. */
export function spotChecksThisWeek(shop: CashShop, now = cashNow()): PastSpotCheck[] {
  const start = weekStart(now);
  return (SPOT_WEEKDAYS[shop.siteId] ?? [])
    .map(wd => start + wd)
    .filter(day => day < 0)
    .map((day, i) => ({
      id: `spot-${shop.siteId}|${day}`, siteId: shop.siteId, day, when: at(day, '11:15'),
      till: shop.tills[(i + 1) % shop.tills.length], countedBy: shop.team[(i + 1) % shop.team.length],
    }));
}
