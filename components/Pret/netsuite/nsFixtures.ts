/**
 * NetSuite journals: fixed reference data for a 500-shop sample estate.
 * All sample data: no real Pret shop names, account codes or entities.
 *
 * The demo moment is the morning of Friday 4 June 2027, looking at
 * business date Thursday 3 June 2027.
 */

// ── Clock and dates ────────────────────────────────────────────────

export const BUSINESS_DATE = '2027-06-03';
export const DEMO_NOW = '2027-06-04T09:10';
export const HISTORY_DAYS = 14;

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const utc = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  const [hh, mm] = iso.length > 10 ? iso.slice(11, 16).split(':').map(Number) : [0, 0];
  return new Date(Date.UTC(y, m - 1, d, hh, mm));
};
const stampOf = (d: Date) => d.toISOString().slice(0, 16);

export const addDays = (iso: string, n: number) => new Date(utc(iso).getTime() + n * 86_400_000).toISOString().slice(0, 10);
export const addMinutes = (stamp: string, n: number) => stampOf(new Date(utc(stamp).getTime() + n * 60_000));
export const compactDate = (iso: string) => iso.slice(0, 10).replace(/-/g, '');
export const timeOf = (stamp: string) => stamp.slice(11, 16);

export function longDate(iso: string) {
  const d = utc(iso);
  return `${DAY_NAMES[d.getUTCDay()]} ${d.getUTCDate()} ${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
export function dayMonth(iso: string) {
  const d = utc(iso);
  return `${d.getUTCDate()} ${MONTH_NAMES[d.getUTCMonth()]}`;
}
export function weekdayDayMonth(iso: string) {
  const d = utc(iso);
  return `${DAY_NAMES[d.getUTCDay()]} ${d.getUTCDate()} ${MONTH_NAMES[d.getUTCMonth()]}`;
}
/** "23:41 on Thursday 3 June" */
export const stampLabel = (stamp: string) => `${timeOf(stamp)} on ${weekdayDayMonth(stamp)}`;

/** Business dates with journals, newest first. */
export const ACTIVITY_DATES: string[] = Array.from({ length: HISTORY_DAYS + 1 }, (_, i) => addDays(BUSINESS_DATE, -i));

const LOADED_AT = typeof performance !== 'undefined' ? performance.now() : 0;
/** The demo clock: 09:10 on 4 June, moving forward in real time while the app is open. */
export function demoNow(): string {
  const elapsed = typeof performance !== 'undefined' ? performance.now() - LOADED_AT : 0;
  return stampOf(new Date(utc(DEMO_NOW).getTime() + elapsed));
}

// ── Money (pence) ──────────────────────────────────────────────────

export const money = (pence: number) =>
  (pence / 100).toLocaleString('en-GB', { style: 'currency', currency: 'GBP' });

// ── Deterministic randomness ───────────────────────────────────────

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export type Rng = () => number;

export function rng(seed: string): Rng {
  let a = hash(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const int = (r: Rng, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));

export function shuffle<T>(items: T[], r: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Splits a total in pence into `k` positive parts that sum exactly. */
export function split(total: number, k: number, r: Rng): number[] {
  if (k <= 1) return [total];
  const w = Array.from({ length: k }, () => 0.4 + r());
  const sum = w.reduce((s, x) => s + x, 0);
  const parts = w.map(x => Math.max(1, Math.floor((total * x) / sum)));
  const diff = total - parts.reduce((s, x) => s + x, 0);
  const biggest = parts.indexOf(Math.max(...parts));
  parts[biggest] += diff;
  return parts;
}

const pad4 = (n: number) => String(n).padStart(4, '0');

// ── Shops and rollout waves ────────────────────────────────────────

export type Shop = {
  id: string;
  name: string;
  /** Pret shop number, 4 digits. */
  number: string;
  country: string;
  goLive: string | null;
  waveId: string | null;
  /** When the shop record was created in Edify. Decides which record of a duplicate is the problem. */
  addedOn: string;
};

export type Wave = { id: string; name: string; cutover: string; shopIds: string[] };

const shopId = (n: number) => `shop-${pad4(n)}`;

function buildEstate(): { shops: Shop[]; waves: Wave[] } {
  const r = rng('netsuite-waves');
  const shops: Shop[] = [];
  const waves: Wave[] = [];
  const byNumber = new Map<number, Shop>();
  for (let n = 1; n <= 499; n += 1) {
    const s: Shop = { id: shopId(n), name: `Shop ${pad4(n)}`, number: pad4(n), country: 'GB', goLive: null, waveId: null, addedOn: '2019-01-01' };
    shops.push(s);
    byNumber.set(n, s);
  }

  // 210 live shops in 21 waves of 10, one wave a week from Monday 4 January 2027.
  const live = shuffle(Array.from({ length: 210 }, (_, i) => i + 11), r);
  for (let k = 1; k <= 21; k += 1) {
    const weekStart = addDays('2027-01-04', 7 * (k - 1));
    const members = live.slice((k - 1) * 10, k * 10).sort((a, b) => a - b);
    const wave: Wave = { id: `wave-${k}`, name: `Wave ${k}`, cutover: addDays(weekStart, 7), shopIds: members.map(shopId) };
    for (const n of members) {
      const s = byNumber.get(n)!;
      s.waveId = wave.id;
      s.goLive = addDays(weekStart, int(r, 0, 3));
    }
    waves.push(wave);
  }

  const upcoming: [number, string, number[]][] = [
    [22, '2027-06-07', Array.from({ length: 10 }, (_, i) => 221 + i)],
    [23, '2027-06-14', [...Array.from({ length: 9 }, (_, i) => 231 + i), 388]],
  ];
  for (const [k, date, members] of upcoming) {
    const wave: Wave = { id: `wave-${k}`, name: `Wave ${k}`, cutover: date, shopIds: members.map(shopId) };
    for (const n of members) {
      const s = byNumber.get(n)!;
      s.waveId = wave.id;
      s.goLive = date;
    }
    waves.push(wave);
  }

  // A new site set up with a shop number that is already in use.
  shops.push({ id: 'shop-0077-new', name: 'Shop 0077 (new site)', number: '0077', country: 'GB', goLive: null, waveId: null, addedOn: '2027-05-20' });
  return { shops, waves };
}

const ESTATE = buildEstate();
export const SHOPS: Shop[] = ESTATE.shops;
export const WAVES: Wave[] = ESTATE.waves;
export const SHOP_BY_ID = new Map(SHOPS.map(s => [s.id, s]));
export const WAVE_BY_ID = new Map(WAVES.map(w => [w.id, w]));
export const shopByNumber = (n: string) => SHOPS.find(s => s.number === n && s.addedOn === '2019-01-01');

// ── NetSuite reference lists (as NetSuite holds them) ──────────────

export type Department = { number: string; name: string };
export const HEAD_OFFICE_DEPT = '9000';

export const DEPARTMENTS: Department[] = [
  ...Array.from({ length: 499 }, (_, i) => pad4(i + 1))
    .filter(n => n !== '0412')
    .map(n => ({ number: n, name: `Shop ${n}` })),
  { number: HEAD_OFFICE_DEPT, name: 'Head office' },
];
export const DEPT_BY_NUMBER = new Map(DEPARTMENTS.map(d => [d.number, d]));

/** When each department went inactive in NetSuite. Edify checks departments just before every send, so it sees this straight away. */
export const DEPT_INACTIVE_SINCE: Record<string, string> = { '0388': '2026-11-02T10:00' };

export type Account = { code: string; name: string };

export const ACCOUNTS: Account[] = [
  { code: '10100', name: 'Cash at bank' },
  { code: '11000', name: 'Trade debtors' },
  { code: '12000', name: 'Prepayments' },
  { code: '14000', name: 'Shop stock' },
  { code: '14100', name: 'Central production stock' },
  { code: '20100', name: 'Trade creditors' },
  { code: '21000', name: 'Accruals' },
  { code: '22000', name: 'VAT control' },
  { code: '40100', name: 'Food sales' },
  { code: '40200', name: 'Drink sales' },
  { code: '40900', name: 'Discounts given' },
  { code: '50100', name: 'Food purchases' },
  { code: '50200', name: 'Packaging purchases' },
  { code: '50300', name: 'Drink purchases' },
  { code: '50400', name: 'Delivery charges' },
  { code: '51000', name: 'Total waste' },
  { code: '51100', name: 'Shop waste' },
  { code: '51200', name: 'Team food' },
  { code: '51300', name: 'Promotions' },
  { code: '51400', name: 'Kitchen waste' },
  { code: '51500', name: 'Rejects' },
  { code: '51510', name: 'Quality rejects' },
  { code: '51700', name: 'Charity donations' },
  { code: '51900', name: 'Stock write-offs' },
  { code: '52000', name: 'Theoretical cost total' },
  { code: '52100', name: 'Theoretical food cost' },
  { code: '52200', name: 'Theoretical packaging cost' },
  { code: '60100', name: 'Wages' },
  { code: '61000', name: 'Rent and rates' },
  { code: '62000', name: 'Utilities' },
  { code: '63000', name: 'Repairs and maintenance' },
  { code: '64000', name: 'Marketing' },
  { code: '65000', name: 'Card fees' },
  { code: '66000', name: 'Cash over and short' },
  { code: '70000', name: 'Support Centre costs' },
];
export const ACCOUNT_BY_CODE = new Map(ACCOUNTS.map(a => [a.code, a]));
export const accountLabel = (code: string) => `${code} · ${ACCOUNT_BY_CODE.get(code)?.name ?? 'Unknown account'}`;

/** Finance deactivated Rejects in NetSuite on the evening of 3 June. Edify only learns about accounts at its next sync. */
export const ACCOUNT_INACTIVE_SINCE: Record<string, string> = { '51500': '2027-06-03T18:00' };

export type Subsidiary = { id: string; name: string };
export const SUBSIDIARIES: Subsidiary[] = [{ id: 'uk', name: '[UK SUBSIDIARY]' }];
export const SUBSIDIARY_BY_ID = new Map(SUBSIDIARIES.map(s => [s.id, s]));

/** NetSuite was unreachable in this window, so sends inside it got no reply. */
export const NETSUITE_OUTAGES: { from: string; to: string }[] = [{ from: '2027-06-03T23:40', to: '2027-06-03T23:45' }];

export const activeAt = (inactiveSince: string | undefined, at: string) => !(inactiveSince && inactiveSince <= at);

/** Edify syncs every reference list at 06:02 each morning. */
export const SEED_SYNCS: string[] = Array.from({ length: HISTORY_DAYS + 10 }, (_, i) => `${addDays('2027-06-04', -i)}T06:02`).sort();

export type ReferenceList = 'departments' | 'accounts' | 'subsidiaries' | 'calendar';

// ── Journals ───────────────────────────────────────────────────────

export type JournalTypeKey = 'stocktrf' | 'tcofp' | 'clsk' | 'cash' | 'purchases' | 'pettycash';

export type JournalType = {
  key: JournalTypeKey;
  name: string;
  nsType: string;
  frequency: string;
  trigger: string;
  on: boolean;
  blockedBy: string | null;
  /** Pret has documented the lines, so frequency and trigger can be edited. */
  defined: boolean;
  /** What the journal carries, when the name alone doesn't say. */
  note?: string;
};

export const JOURNAL_TYPES: JournalType[] = [
  { key: 'stocktrf', name: 'Stock transfers and waste', nsType: 'STOCKTRF', frequency: 'Daily', trigger: 'Shop closes the day', on: true, blockedBy: null, defined: true },
  { key: 'tcofp', name: 'TCOFP (theoretical cost of food and packaging)', nsType: 'SHOPTCOFP', frequency: 'Daily', trigger: 'Shop closes the day', on: false, blockedBy: "Finance to sign off the calculation, including discounts. Pret checking today's hard-coded logic.", defined: true },
  { key: 'clsk', name: 'Opening and closing stock', nsType: 'SHOPCLSK', frequency: 'Weekly', trigger: 'Stock count completed', on: false, blockedBy: 'NetSuite team to add a transaction type that tells opening from closing', defined: true, note: 'Two totals each week, opening and closing, posted separately. Never the difference between them.' },
  { key: 'cash', name: 'Cash sales and vouchers', nsType: '[NOT YET DOCUMENTED]', frequency: 'Daily', trigger: 'Shop closes the day', on: false, blockedBy: 'Pret to confirm the float and the level of detail', defined: false, note: "Every till sale for the day, tax included, as one cash sale cleared to zero by each banking stream, such as Amex." },
  { key: 'purchases', name: 'Shop purchases', nsType: '[NOT YET DOCUMENTED]', frequency: 'Daily', trigger: '[TO CONFIRM]', on: false, blockedBy: 'Pret to confirm whether it posts orders placed or deliveries received', defined: false },
  { key: 'pettycash', name: 'Petty cash', nsType: '[NOT YET DOCUMENTED]', frequency: 'Not used in the UK', trigger: 'n/a', on: false, blockedBy: 'Pret to decide whether it is needed', defined: false },
];
export const JOURNAL_TYPE_BY_KEY = new Map(JOURNAL_TYPES.map(t => [t.key, t]));
export const FREQUENCY_OPTIONS = ['Daily', 'Weekly'];
export const TRIGGER_OPTIONS = ['Shop closes the day', 'Stock count completed'];

export type Slot =
  | 'food' | 'packaging' | 'totalWaste' | 'shopWaste' | 'teamFood' | 'promotions' | 'kitchenWaste'
  | 'rejects' | 'other' | 'tcFood' | 'tcPack' | 'tcTotal' | 'shopStock';

export const SLOT_LABEL: Record<Slot, string> = {
  food: 'Food purchases',
  packaging: 'Packaging purchases',
  totalWaste: 'Total waste',
  shopWaste: 'Shop waste',
  teamFood: 'Team food',
  promotions: 'Promotions',
  kitchenWaste: 'Kitchen waste',
  rejects: 'Rejects',
  other: 'Other',
  tcFood: 'Theoretical food cost',
  tcPack: 'Theoretical packaging cost',
  tcTotal: 'Theoretical cost total',
  shopStock: 'Shop stock',
};

export type DeptRule = 'shop' | 'sending' | 'receiving' | 'head-office' | 'receiving-or-dept';

export const DEPT_RULE_LABEL: Record<DeptRule, string> = {
  shop: 'Shop',
  sending: 'Sending shop',
  receiving: 'Receiving shop',
  'head-office': 'Head office department',
  'receiving-or-dept': 'Receiving shop or department',
};

export type LineDef = {
  id: string;
  journal: JournalTypeKey;
  name: string;
  side: 'debit' | 'credit';
  slot: Slot;
  dept: DeptRule;
  source: string;
};

export const LINE_DEFS: LineDef[] = [
  { id: 'food-send', journal: 'stocktrf', name: 'Food transfer: sending', side: 'credit', slot: 'food', dept: 'sending', source: 'Cost of food sent to another shop' },
  { id: 'food-recv', journal: 'stocktrf', name: 'Food transfer: receiving', side: 'debit', slot: 'food', dept: 'receiving', source: 'Same value' },
  { id: 'pack-send', journal: 'stocktrf', name: 'Packaging transfer: sending', side: 'credit', slot: 'packaging', dept: 'sending', source: 'Cost of packaging sent to another shop' },
  { id: 'pack-recv', journal: 'stocktrf', name: 'Packaging transfer: receiving', side: 'debit', slot: 'packaging', dept: 'receiving', source: 'Same value' },
  { id: 'shop-waste', journal: 'stocktrf', name: 'Shop waste', side: 'debit', slot: 'shopWaste', dept: 'shop', source: 'Waste entries mapped to Shop waste' },
  { id: 'staff-food', journal: 'stocktrf', name: 'Staff food', side: 'debit', slot: 'teamFood', dept: 'shop', source: 'Waste entries mapped to Staff food' },
  { id: 'promo-waste', journal: 'stocktrf', name: 'Promo waste', side: 'debit', slot: 'promotions', dept: 'shop', source: 'Waste entries mapped to Promo waste' },
  { id: 'kitchen-waste', journal: 'stocktrf', name: 'Kitchen waste', side: 'debit', slot: 'kitchenWaste', dept: 'shop', source: 'Waste entries mapped to Kitchen waste' },
  { id: 'rejects', journal: 'stocktrf', name: 'Rejects', side: 'debit', slot: 'rejects', dept: 'shop', source: 'Waste entries mapped to Rejects' },
  { id: 'total-waste', journal: 'stocktrf', name: 'Total waste', side: 'credit', slot: 'totalWaste', dept: 'shop', source: 'Balancing line' },
  { id: 'ho-send', journal: 'stocktrf', name: 'Head office waste: sending', side: 'credit', slot: 'food', dept: 'shop', source: 'Waste charged to the Support Centre' },
  { id: 'ho-recv', journal: 'stocktrf', name: 'Head office waste: receiving', side: 'debit', slot: 'food', dept: 'head-office', source: 'Same value' },
  { id: 'other-send', journal: 'stocktrf', name: 'Other waste: sending', side: 'credit', slot: 'other', dept: 'shop', source: '[PRET TO DEFINE]' },
  { id: 'other-recv', journal: 'stocktrf', name: 'Other waste: receiving', side: 'debit', slot: 'other', dept: 'receiving-or-dept', source: 'Same value' },
  { id: 'tcof', journal: 'tcofp', name: 'TCOF', side: 'debit', slot: 'tcFood', dept: 'shop', source: 'Theoretical food cost' },
  { id: 'tcop', journal: 'tcofp', name: 'TCOP', side: 'debit', slot: 'tcPack', dept: 'shop', source: 'Theoretical packaging cost' },
  { id: 'tc-total', journal: 'tcofp', name: 'Total', side: 'credit', slot: 'tcTotal', dept: 'shop', source: 'Total = TCOF + TCOP' },
  { id: 'clsk-stock', journal: 'clsk', name: 'Stock', side: 'debit', slot: 'shopStock', dept: 'shop', source: 'Stock = Food + Packaging' },
  { id: 'clsk-food', journal: 'clsk', name: 'Food', side: 'credit', slot: 'food', dept: 'shop', source: 'Food stock counted, as one total' },
  { id: 'clsk-pack', journal: 'clsk', name: 'Packaging', side: 'credit', slot: 'packaging', dept: 'shop', source: 'Packaging stock counted, as one total' },
];
export const LINE_BY_ID = new Map(LINE_DEFS.map(l => [l.id, l]));

// ── Edify data to journal lines ────────────────────────────────────

/** The journal line a waste reason posts to. Head office and Other post as a sending and receiving pair. */
export type WasteTarget = 'shop-waste' | 'staff-food' | 'promo-waste' | 'kitchen-waste' | 'rejects' | 'head-office' | 'other';

export const WASTE_TARGET_LABEL: Record<WasteTarget, string> = {
  'shop-waste': 'Shop waste',
  'staff-food': 'Staff food',
  'promo-waste': 'Promo waste',
  'kitchen-waste': 'Kitchen waste',
  rejects: 'Rejects',
  'head-office': 'Head office waste',
  other: 'Other waste',
};

export type WasteReason = { id: string; name: string; note?: string };

export const WASTE_REASONS: WasteReason[] = [
  { id: 'out-of-date', name: 'Out of date' },
  { id: 'till-waste', name: 'Till waste' },
  { id: 'team-meal', name: 'Team meal' },
  { id: 'promo-giveaway', name: 'Promotion giveaway' },
  { id: 'production-error', name: 'Production error' },
  { id: 'failed-qc', name: 'Failed quality check' },
  { id: 'head-office', name: 'Charged to head office' },
  { id: 'recall', name: 'Product recall', note: "Pret's journal has no recall line. Pret to confirm where recalls post." },
];
export const REASON_BY_ID = new Map(WASTE_REASONS.map(r => [r.id, r]));

export type PostsAs = 'food' | 'packaging' | 'leave-out' | 'not-set';
export const POSTS_AS_LABEL: Record<PostsAs, string> = { food: 'Food', packaging: 'Packaging', 'leave-out': 'Leave out', 'not-set': 'Not set' };

export type StockCategory = { id: string; name: string; items: number; note?: string };
export const STOCK_CATEGORIES: StockCategory[] = [
  { id: 'bakery', name: 'Bakery', items: 84 },
  { id: 'chilled', name: 'Chilled and dairy', items: 212 },
  { id: 'dry', name: 'Dry goods', items: 167 },
  { id: 'drinks', name: 'Drinks', items: 96 },
  { id: 'packaging', name: 'Cups, lids and wraps', items: 58 },
  { id: 'cleaning', name: 'Cleaning and consumables', items: 41, note: 'Neither food nor packaging. Pret to confirm: leave out of journals, or add a line.' },
];

// ── Mappings, settings and edits (seed values) ─────────────────────

export type AccountMapping = { code: string | null; overrides: { subsidiaryId: string; code: string }[] };

export type Mappings = {
  accounts: Record<Slot, AccountMapping>;
  reasons: Record<string, WasteTarget | null>;
  categories: Record<string, PostsAs>;
  countries: { country: string; subsidiaryId: string; note?: string }[];
  headOfficeDept: string;
};

const acct = (code: string | null): AccountMapping => ({ code, overrides: [] });

export const SEED_MAPPINGS: Mappings = {
  accounts: {
    food: acct('50100'),
    packaging: acct('50200'),
    totalWaste: acct('51000'),
    shopWaste: acct('51100'),
    teamFood: acct('51200'),
    promotions: acct('51300'),
    kitchenWaste: acct('51400'),
    rejects: acct('51500'),
    other: acct(null),
    tcFood: acct('52100'),
    tcPack: acct('52200'),
    tcTotal: acct('52000'),
    shopStock: acct('14000'),
  },
  reasons: {
    'out-of-date': 'shop-waste',
    'till-waste': 'shop-waste',
    'team-meal': 'staff-food',
    'promo-giveaway': 'promo-waste',
    'production-error': 'kitchen-waste',
    'failed-qc': 'rejects',
    'head-office': 'head-office',
    recall: null,
  },
  categories: { bakery: 'food', chilled: 'food', dry: 'food', drinks: 'food', packaging: 'packaging', cleaning: 'not-set' },
  countries: [{ country: 'GB', subsidiaryId: 'uk', note: 'Pret to confirm all UK shops share one entity' }],
  headOfficeDept: HEAD_OFFICE_DEPT,
};

export type Settings = {
  route: 'direct' | 'snowflake';
  environment: 'sandbox' | 'production';
  taxCode: string;
  countryCode: string;
  arrival: 'pending' | 'approved';
  cutover: 'go-live' | 'wave';
  journalTypes: Record<JournalTypeKey, { on: boolean; frequency: string; trigger: string }>;
};

export const SEED_SETTINGS: Settings = {
  route: 'direct',
  environment: 'sandbox',
  taxCode: 'UNDEF',
  countryCode: 'GB',
  arrival: 'pending',
  cutover: 'go-live',
  journalTypes: Object.fromEntries(
    JOURNAL_TYPES.map(t => [t.key, { on: t.on, frequency: t.frequency, trigger: t.trigger }]),
  ) as Settings['journalTypes'],
};

export const PLACEHOLDERS = {
  accountId: '[PRET ACCOUNT ID]',
  alertEmail: '[FINANCE ALERT EMAIL]',
  retention: '[RETENTION PERIOD TO AGREE]',
  calendarSource: '[SOURCE TO AGREE]',
  week: '[WK]',
  period: '[P]',
  overrideNote: '[PRET FINANCE TO CONFIRM whether any subsidiary needs one]',
};

export type ShopEdits = {
  /** Corrected shop numbers. */
  numbers: Record<string, string>;
  /** Departments chosen by hand. */
  departments: Record<string, string>;
  /** Per-shop exceptions to the date Edify posts from. */
  postingFrom: Record<string, string>;
};

export const EMPTY_EDITS: ShopEdits = { numbers: {}, departments: {}, postingFrom: {} };

// ── Who the demo data singles out ──────────────────────────────────

export const KNOWN = {
  example: '0101',
  exampleReceiver: '0102',
  recallOutBy: '0103',
  noResponse: '0156',
  stillToClose: '0164',
  transferSender: '0214',
  transferReceiver: '0215',
  adjusted: '0102',
};

export const RECALL_SHOPS = new Set(['0103', '0127', '0189']);

const SINGLED_OUT = new Set([...Object.values(KNOWN), ...RECALL_SHOPS]);
const liveNumbers = SHOPS.filter(s => s.goLive && s.goLive <= BUSINESS_DATE).map(s => s.number);
const candidates = shuffle(liveNumbers.filter(n => !SINGLED_OUT.has(n)), rng('netsuite-outcomes'));

/** Shops that recorded a Failed quality check entry on the business date. */
export const REJECTS_SHOPS = new Set(candidates.slice(0, 18));
/** Shops whose journal NetSuite has accepted but nobody has approved yet. */
export const UNAPPROVED_SHOPS = new Set(candidates.slice(18, 30));
