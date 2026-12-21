/**
 * NetSuite journals: the rules. Waste entries and transfers are generated
 * per shop per day from a fixed seed, journals are built from them, and
 * every status falls out of the rules below. Nothing here hard-codes a
 * status or a count.
 */

import {
  ACCOUNT_INACTIVE_SINCE, ACTIVITY_DATES, BUSINESS_DATE, DEPT_BY_NUMBER, DEPT_INACTIVE_SINCE, EMPTY_EDITS, KNOWN,
  LINE_BY_ID, NETSUITE_OUTAGES, RECALL_SHOPS, REJECTS_SHOPS, SEED_MAPPINGS, SEED_SETTINGS, SEED_SYNCS, SHOPS,
  SHOP_BY_ID, UNAPPROVED_SHOPS, WAVE_BY_ID, activeAt, addDays, addMinutes, compactDate, hash, int, rng, split,
  type JournalTypeKey, type Mappings, type Rng, type Settings, type Shop, type ShopEdits, type Slot, type WasteTarget,
} from './nsFixtures';

// ── Edify activity ─────────────────────────────────────────────────

export type WasteEntry = { id: string; shopId: string; date: string; reasonId: string; item: string; quantity: number; value: number; at: string };
/** `food` and `packaging` are what was sent. `rejected` is what the receiving shop turned away, which never posts. */
export type Transfer = {
  id: string; fromId: string; toId: string; date: string; food: number; packaging: number; accepted: boolean;
  rejected?: { food: number; packaging: number; why: string };
};
export const receivedFood = (t: Transfer) => t.food - (t.rejected?.food ?? 0);
export const receivedPackaging = (t: Transfer) => t.packaging - (t.rejected?.packaging ?? 0);

type DayActivity = {
  entries: Map<string, WasteEntry[]>;
  sent: Map<string, Transfer[]>;
  closedAt: Map<string, string | null>;
  entryById: Map<string, WasteEntry>;
  transferById: Map<string, Transfer>;
};

const ITEMS = [
  'Ham and cheese baguette', 'Egg mayo sandwich', 'Chicken caesar wrap', 'Tuna salad', 'Falafel wrap', 'Butter croissant',
  'Almond croissant', 'Pain au chocolat', 'Blueberry muffin', 'Fruit pot', 'Bircher pot', 'Porridge pot', 'Banana', 'Brownie',
  'Chocolate cookie', 'Soup of the day', 'Mac and cheese pot', 'Bottled water', 'Orange juice', 'Semi-skimmed milk', 'Oat milk',
  'Espresso beans', 'Avocado', 'Cherry tomatoes', 'Baby spinach', 'Salmon and egg pot', 'Hummus pot',
];

const BASE_REASONS: [string, number][] = [
  ['out-of-date', 40], ['till-waste', 18], ['team-meal', 18], ['promo-giveaway', 10], ['production-error', 14],
];

function pickReason(r: Rng) {
  const total = BASE_REASONS.reduce((s, [, w]) => s + w, 0);
  let x = r() * total;
  for (const [id, w] of BASE_REASONS) {
    x -= w;
    if (x < 0) return id;
  }
  return 'out-of-date';
}

const recordingShops = (date: string) => SHOPS.filter(s => s.goLive && s.goLive <= date);

function entriesFor(shop: Shop, date: string): WasteEntry[] {
  const r = rng(`waste|${shop.number}|${date}`);
  const reasons: string[] = [];
  const values: number[] = [];
  const isBusinessDate = date === BUSINESS_DATE;

  if (isBusinessDate && shop.number === KNOWN.example) {
    // Shop waste £86.20 across 14 entries: 9 out of date and 5 till waste.
    reasons.push(...Array(9).fill('out-of-date'), ...Array(5).fill('till-waste'));
    values.push(...split(8620, 14, r));
    const rest: [string, number, number][] = [['team-meal', 2450, 6], ['promo-giveaway', 1200, 3], ['production-error', 3175, 7]];
    for (const [id, total, k] of rest) {
      reasons.push(...Array(k).fill(id));
      values.push(...split(total, k, r));
    }
  } else {
    const n = int(r, 20, 45);
    const specials: string[] = [];
    if (r() < 0.15) specials.push('head-office');
    const hasRejects = isBusinessDate ? REJECTS_SHOPS.has(shop.number) : r() < 0.25;
    if (hasRejects) specials.push(...Array(int(r, 1, 2)).fill('failed-qc'));
    const recallCount = isBusinessDate && RECALL_SHOPS.has(shop.number) ? (shop.number === KNOWN.recallOutBy ? 2 : int(r, 1, 3)) : 0;
    const rest = Array.from({ length: n - specials.length - recallCount }, () => pickReason(r));
    const total = int(r, 8000, 20500);
    reasons.push(...specials, ...rest);
    values.push(...split(total, specials.length + rest.length, r));
    if (recallCount) {
      const recallTotal = shop.number === KNOWN.recallOutBy ? 1240 : int(r, 900, 2600);
      reasons.push(...Array(recallCount).fill('recall'));
      values.push(...split(recallTotal, recallCount, r));
    }
  }

  return reasons.map((reasonId, i) => ({
    id: `w-${shop.number}-${compactDate(date)}-${i + 1}`,
    shopId: shop.id,
    date,
    reasonId,
    item: ITEMS[int(r, 0, ITEMS.length - 1)],
    quantity: int(r, 1, 6),
    value: values[i],
    at: `${date}T${String(int(r, 7, 20)).padStart(2, '0')}:${String(int(r, 0, 59)).padStart(2, '0')}`,
  }));
}

function closedAtFor(shop: Shop, date: string): string | null {
  if (date === BUSINESS_DATE && shop.number === KNOWN.stillToClose) return null;
  if (date === BUSINESS_DATE && shop.number === KNOWN.noResponse) return `${date}T23:41`;
  const r = rng(`close|${shop.number}|${date}`);
  return addMinutes(`${date}T21:30`, int(r, 0, 105));
}

const activityCache = new Map<string, DayActivity>();

export function activityFor(date: string): DayActivity {
  const hit = activityCache.get(date);
  if (hit) return hit;
  const shops = recordingShops(date);
  const entries = new Map<string, WasteEntry[]>();
  const sent = new Map<string, Transfer[]>();
  const closedAt = new Map<string, string | null>();
  for (const s of shops) {
    entries.set(s.id, entriesFor(s, date));
    closedAt.set(s.id, closedAtFor(s, date));
  }

  const addTransfer = (t: Omit<Transfer, 'id' | 'date'>) => {
    const full: Transfer = { ...t, date, id: `t-${SHOP_BY_ID.get(t.fromId)!.number}-${SHOP_BY_ID.get(t.toId)!.number}-${compactDate(date)}` };
    sent.set(t.fromId, [...(sent.get(t.fromId) ?? []), full]);
  };
  const isBusinessDate = date === BUSINESS_DATE;
  for (const s of shops) {
    if (isBusinessDate && s.number === KNOWN.example) {
      addTransfer({
        fromId: s.id, toId: `shop-${KNOWN.exampleReceiver}`, food: 4800, packaging: 0, accepted: true,
        rejected: { food: 620, packaging: 0, why: 'Damaged in transit' },
      });
      continue;
    }
    if (isBusinessDate && s.number === KNOWN.transferSender) {
      addTransfer({ fromId: s.id, toId: `shop-${KNOWN.transferReceiver}`, food: 3640, packaging: 0, accepted: false });
      continue;
    }
    const r = rng(`transfer|${s.number}|${date}`);
    if (r() >= 0.2) continue;
    const others = shops.filter(o => o.id !== s.id);
    const to = others[int(r, 0, others.length - 1)];
    addTransfer({ fromId: s.id, toId: to.id, food: int(r, 1200, 4200), packaging: r() < 0.5 ? int(r, 150, 900) : 0, accepted: true });
  }

  const entryById = new Map<string, WasteEntry>();
  for (const list of entries.values()) for (const e of list) entryById.set(e.id, e);
  const transferById = new Map<string, Transfer>();
  for (const list of sent.values()) for (const t of list) transferById.set(t.id, t);
  const day = { entries, sent, closedAt, entryById, transferById };
  activityCache.set(date, day);
  return day;
}

const dateFromId = (id: string) => {
  const m = id.match(/-(\d{4})(\d{2})(\d{2})(?:-|$)/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
};
export const entryById = (id: string) => {
  const d = dateFromId(id);
  return d ? activityFor(d).entryById.get(id) : undefined;
};
export const transferById = (id: string) => {
  const d = dateFromId(id);
  return d ? activityFor(d).transferById.get(id) : undefined;
};

/** What a shop received from other shops on a day (the receiving side). */
export function transfersTo(shopId: string, date: string): Transfer[] {
  return [...activityFor(date).sent.values()].flat().filter(t => t.toId === shopId);
}

// ── Reference data as Edify sees it ────────────────────────────────

const lastSyncBefore = (syncs: string[], at: string) => syncs.filter(s => s <= at).at(-1) ?? null;

/** Accounts as of the last sync. Departments as NetSuite holds them at `at`, because Edify checks them just before every send. */
export function edifyView(syncs: string[], at: string) {
  const s = lastSyncBefore(syncs, at);
  return {
    accountActive: (code: string) => (s ? activeAt(ACCOUNT_INACTIVE_SINCE[code], s) : true),
    deptExists: (num: string) => DEPT_BY_NUMBER.has(num),
    deptActive: (num: string) => DEPT_BY_NUMBER.has(num) && activeAt(DEPT_INACTIVE_SINCE[num], at),
  };
}
export type EdifyView = ReturnType<typeof edifyView>;

// ── Shop to department matching ────────────────────────────────────

export type ShopProblem = 'none' | 'no-department' | 'inactive' | 'duplicate';

export type ShopMatch = {
  shop: Shop;
  number: string;
  department: string | null;
  matchType: 'automatic' | 'manual';
  problem: ShopProblem;
  subsidiaryId: string | null;
  duplicateOf?: Shop;
};

export function matchShops(edits: ShopEdits, mappings: Mappings, view: EdifyView): Map<string, ShopMatch> {
  const numberOf = (s: Shop) => edits.numbers[s.id] ?? s.number;
  const byNumber = new Map<string, Shop[]>();
  for (const s of SHOPS) byNumber.set(numberOf(s), [...(byNumber.get(numberOf(s)) ?? []), s]);
  const out = new Map<string, ShopMatch>();
  for (const shop of SHOPS) {
    const number = numberOf(shop);
    const subsidiaryId = mappings.countries.find(c => c.country === shop.country)?.subsidiaryId ?? null;
    const manual = edits.departments[shop.id];
    const sharing = (byNumber.get(number) ?? []).filter(o => o.id !== shop.id);
    const older = sharing.find(o => o.addedOn < shop.addedOn);
    let match: ShopMatch;
    if (manual) {
      match = { shop, number, department: manual, matchType: 'manual', problem: view.deptActive(manual) ? 'none' : 'inactive', subsidiaryId };
    } else if (older) {
      match = { shop, number, department: null, matchType: 'automatic', problem: 'duplicate', subsidiaryId, duplicateOf: older };
    } else if (!view.deptExists(number)) {
      match = { shop, number, department: null, matchType: 'automatic', problem: 'no-department', subsidiaryId };
    } else {
      match = { shop, number, department: number, matchType: 'automatic', problem: view.deptActive(number) ? 'none' : 'inactive', subsidiaryId };
    }
    out.set(shop.id, match);
  }
  return out;
}

// ── Cut-over ───────────────────────────────────────────────────────

export const isCutOver = (shop: Shop) => !!shop.goLive && shop.goLive <= BUSINESS_DATE;

/**
 * The date Edify posts from for a shop, or null when StarKIS keeps posting.
 * Shops already live have cut over for good: their sent journals can't move.
 */
export function postingFrom(shop: Shop, settings: Settings, edits: ShopEdits): string | null {
  if (isCutOver(shop)) return shop.goLive;
  if (edits.postingFrom[shop.id]) return edits.postingFrom[shop.id];
  if (settings.cutover === 'wave') return shop.waveId ? WAVE_BY_ID.get(shop.waveId)?.cutover ?? null : null;
  return shop.goLive;
}

// ── Journals ───────────────────────────────────────────────────────

export type JournalStatus = 'to-close' | 'held' | 'failed' | 'awaiting' | 'posted';

export const STATUS_LABEL: Record<JournalStatus, string> = {
  'to-close': 'Still to close',
  held: 'Held',
  failed: 'Failed',
  awaiting: 'Awaiting approval',
  posted: 'Posted',
};

export type JournalLine = {
  lineId: string;
  memo: string;
  department: string | null;
  slot: Slot;
  account: string | null;
  debit: number;
  credit: number;
  sources: string[];
  sourceKind: 'waste' | 'transfer' | 'balancing';
};

export type Attempt = { at: string; outcome: 'accepted' | 'rejected' | 'no-response' | 'not-sent'; message: string; tries?: number };

export type Journal = {
  reference: string;
  shopId: string;
  subsidiaryId: string | null;
  type: JournalTypeKey;
  /** Business date the values belong to. */
  date: string;
  /** Business date the journal is listed under in Journal activity. */
  listedOn: string;
  status: JournalStatus;
  lines: JournalLine[];
  debits: number;
  credits: number;
  causeId: string | null;
  /** Entries whose value has no line, so the journal can't balance. */
  unbalancedBy: string[];
  closedAt: string | null;
  sentAt: string | null;
  nsId: string | null;
  acceptedAt: string | null;
  approvedAt: string | null;
  adjusts: string | null;
  adjustReason: string | null;
  attempts: Attempt[];
  taxCode: string;
};

export const referenceFor = (type: JournalTypeKey, shopNumber: string, date: string) =>
  `EDF-${type.toUpperCase()}-${shopNumber}-${compactDate(date)}`;

export type BuildContext = {
  mappings: Mappings;
  matches: Map<string, ShopMatch>;
  view: EdifyView;
  accepts: Record<string, string>;
};

const TARGET_LINE: Record<Exclude<WasteTarget, 'head-office' | 'other'>, string> = {
  'shop-waste': 'shop-waste',
  'staff-food': 'staff-food',
  'promo-waste': 'promo-waste',
  'kitchen-waste': 'kitchen-waste',
  rejects: 'rejects',
};

export function accountFor(mappings: Mappings, slot: Slot, subsidiaryId: string | null): string | null {
  const m = mappings.accounts[slot];
  return m.overrides.find(o => o.subsidiaryId === subsidiaryId)?.code ?? m.code;
}

function buildLines(shop: Shop, date: string, ctx: BuildContext) {
  const day = activityFor(date);
  const entries = day.entries.get(shop.id) ?? [];
  const sent = day.sent.get(shop.id) ?? [];
  const match = ctx.matches.get(shop.id);
  const subsidiaryId = match?.subsidiaryId ?? null;
  const ownDept = match?.department ?? null;
  const deptOf = (id: string) => ctx.matches.get(id)?.department ?? null;
  const lines: JournalLine[] = [];

  const add = (lineId: string, department: string | null, amount: number, sources: string[], sourceKind: JournalLine['sourceKind']) => {
    if (amount === 0) return;
    const def = LINE_BY_ID.get(lineId)!;
    lines.push({
      lineId, memo: def.name, department, slot: def.slot, account: accountFor(ctx.mappings, def.slot, subsidiaryId),
      debit: def.side === 'debit' ? amount : 0, credit: def.side === 'credit' ? amount : 0, sources, sourceKind,
    });
  };
  const sum = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((s, x) => s + f(x), 0);

  const food = sent.filter(t => receivedFood(t) > 0);
  add('food-send', ownDept, sum(food, receivedFood), food.map(t => t.id), 'transfer');
  for (const t of food) add('food-recv', deptOf(t.toId), receivedFood(t), [t.id], 'transfer');
  const pack = sent.filter(t => receivedPackaging(t) > 0);
  add('pack-send', ownDept, sum(pack, receivedPackaging), pack.map(t => t.id), 'transfer');
  for (const t of pack) add('pack-recv', deptOf(t.toId), receivedPackaging(t), [t.id], 'transfer');

  const targetOf = (e: WasteEntry) => ctx.mappings.reasons[e.reasonId] ?? null;
  for (const [target, lineId] of Object.entries(TARGET_LINE)) {
    const xs = entries.filter(e => targetOf(e) === target);
    add(lineId, ownDept, sum(xs, e => e.value), xs.map(e => e.id), 'waste');
  }
  // Total waste balances everything the shop wasted that isn't charged elsewhere,
  // including entries whose reason has no line yet. Those leave it out of balance.
  const ownWaste = entries.filter(e => targetOf(e) !== 'head-office' && targetOf(e) !== 'other');
  add('total-waste', ownDept, sum(ownWaste, e => e.value), ownWaste.map(e => e.id), 'balancing');
  const ho = entries.filter(e => targetOf(e) === 'head-office');
  add('ho-send', ownDept, sum(ho, e => e.value), ho.map(e => e.id), 'waste');
  add('ho-recv', ctx.mappings.headOfficeDept, sum(ho, e => e.value), ho.map(e => e.id), 'waste');
  const other = entries.filter(e => targetOf(e) === 'other');
  add('other-send', ownDept, sum(other, e => e.value), other.map(e => e.id), 'waste');
  add('other-recv', ctx.mappings.headOfficeDept, sum(other, e => e.value), other.map(e => e.id), 'waste');

  const unbalancedBy = entries.filter(e => targetOf(e) === null).map(e => e.id);
  return { lines, subsidiaryId, sent, unbalancedBy };
}

const totals = (lines: JournalLine[]) => ({
  debits: lines.reduce((s, l) => s + l.debit, 0),
  credits: lines.reduce((s, l) => s + l.credit, 0),
});

/** Edify's checks before it sends. Returns the cause that holds the journal, or null. */
function holdCause(j: Pick<Journal, 'shopId' | 'lines' | 'subsidiaryId' | 'debits' | 'credits'>, sent: Transfer[], unbalancedBy: string[], ctx: BuildContext): string | null {
  if (sent.some(t => !t.accepted && !ctx.accepts[t.id])) return 'held:transfer-unaccepted';
  const subOf = (id: string) => ctx.matches.get(id)?.subsidiaryId ?? null;
  if (sent.some(t => subOf(t.fromId) !== subOf(t.toId))) return 'held:transfer-cross-sub';
  if (unbalancedBy.length) {
    const entry = entryById(unbalancedBy[0]);
    return `held:reason-unmapped:${entry?.reasonId ?? 'unknown'}`;
  }
  if (j.debits !== j.credits) return 'held:unbalanced';
  if (!j.subsidiaryId) return 'held:no-subsidiary';
  const shopsInvolved = [j.shopId, ...sent.map(t => t.toId)];
  for (const id of shopsInvolved) {
    if (ctx.matches.get(id)?.problem !== 'none') return `held:department:${id}`;
  }
  if (j.lines.some(l => l.department === ctx.mappings.headOfficeDept) && !ctx.view.deptActive(ctx.mappings.headOfficeDept)) {
    return 'held:department:head-office';
  }
  const unmapped = j.lines.find(l => !l.account);
  if (unmapped) return `held:account-unmapped:${unmapped.slot}`;
  const inactive = j.lines.find(l => l.account && !ctx.view.accountActive(l.account));
  if (inactive) return `held:account-inactive:${inactive.slot}:${inactive.account}`;
  return null;
}

export const nsJournalId = (reference: string) => `JE${String(100000 + (hash(reference) % 900000))}`;

/** NetSuite's side of a send. */
function send(j: Journal, at: string, arrival: Settings['arrival']): Journal {
  const sentAt = at;
  if (NETSUITE_OUTAGES.some(o => at >= o.from && at <= o.to)) {
    return {
      ...j, status: 'failed', causeId: 'failed:no-response', sentAt,
      attempts: [...j.attempts, { at, outcome: 'no-response', tries: 3, message: 'NetSuite did not respond after 3 tries.' }],
    };
  }
  const inactive = j.lines.find(l => l.account && !activeAt(ACCOUNT_INACTIVE_SINCE[l.account], at));
  if (inactive) {
    return {
      ...j, status: 'failed', causeId: `failed:account-inactive:${inactive.slot}:${inactive.account}`, sentAt,
      attempts: [...j.attempts, { at, outcome: 'rejected', message: `Invalid account reference: account ${inactive.account} is inactive.` }],
    };
  }
  const badDept = j.lines.find(l => l.department && !activeAt(DEPT_INACTIVE_SINCE[l.department], at));
  if (badDept) {
    return {
      ...j, status: 'failed', causeId: `failed:department-inactive:${badDept.department}`, sentAt,
      attempts: [...j.attempts, { at, outcome: 'rejected', message: `Invalid department reference: department ${badDept.department} is inactive.` }],
    };
  }
  const nsId = nsJournalId(j.reference);
  const posted = arrival === 'approved';
  return {
    ...j, status: posted ? 'posted' : 'awaiting', causeId: null, sentAt, nsId, acceptedAt: at, approvedAt: posted ? at : null,
    attempts: [...j.attempts, { at, outcome: 'accepted', message: `Accepted as journal ${nsId}${posted ? ', approved on arrival' : ', pending approval'}.` }],
  };
}

/** Rebuilds an unsent journal from current mappings, runs Edify's checks and sends it if they pass. */
export function evaluate(j: Journal, ctx: BuildContext, at: string, arrival: Settings['arrival'], taxCode: string): Journal {
  if (j.adjusts) return evaluateAdjusting(j, ctx, at, arrival);
  const shop = SHOP_BY_ID.get(j.shopId)!;
  const built = buildLines(shop, j.date, ctx);
  const t = totals(built.lines);
  const next: Journal = { ...j, lines: built.lines, subsidiaryId: built.subsidiaryId, ...t, unbalancedBy: built.unbalancedBy, taxCode };
  const cause = holdCause(next, built.sent, built.unbalancedBy, ctx);
  if (cause) {
    // A journal NetSuite already rejected stays failed when Edify's own check still blocks the same thing.
    if (j.status === 'failed' && cause.startsWith('held:account-inactive:')) {
      return {
        ...next, status: 'failed', causeId: cause.replace('held:', 'failed:'),
        attempts: [...j.attempts, { at, outcome: 'not-sent', message: `Not sent: account ${cause.split(':')[3]} is inactive in the latest NetSuite sync.` }],
      };
    }
    return { ...next, status: 'held', causeId: cause };
  }
  return send(next, at, arrival);
}

function evaluateAdjusting(j: Journal, ctx: BuildContext, at: string, arrival: Settings['arrival']): Journal {
  const lines = j.lines.map(l => ({ ...l, account: accountFor(ctx.mappings, l.slot, j.subsidiaryId) }));
  const next = { ...j, lines, ...totals(lines) };
  const unmapped = lines.find(l => !l.account);
  if (unmapped) return { ...next, status: 'held', causeId: `held:account-unmapped:${unmapped.slot}` };
  const inactive = lines.find(l => l.account && !ctx.view.accountActive(l.account));
  if (inactive) return { ...next, status: 'held', causeId: `held:account-inactive:${inactive.slot}:${inactive.account}` };
  return send(next, at, arrival);
}

// ── Seed journals: what happened up to this morning ────────────────

let seedMatchCache: Map<string, ShopMatch> | null = null;
const seedMatches = () => (seedMatchCache ??= matchShops(EMPTY_EDITS, SEED_MAPPINGS, edifyView(SEED_SYNCS, `${BUSINESS_DATE}T12:00`)));

function seedApproval(shop: Shop, listedOn: string, reference: string): string | null {
  if (listedOn === BUSINESS_DATE && UNAPPROVED_SHOPS.has(shop.number)) return null;
  const r = rng(`approve|${reference}`);
  const start = listedOn === BUSINESS_DATE ? `${addDays(listedOn, 1)}T06:15` : `${addDays(listedOn, 1)}T06:30`;
  return addMinutes(start, int(r, 0, listedOn === BUSINESS_DATE ? 170 : 150));
}

function blankJournal(shop: Shop, date: string, closedAt: string | null): Journal {
  return {
    reference: referenceFor('stocktrf', shop.number, date), shopId: shop.id, subsidiaryId: seedMatches().get(shop.id)?.subsidiaryId ?? null,
    type: 'stocktrf', date, listedOn: date, status: 'to-close', lines: [], debits: 0, credits: 0, causeId: null, unbalancedBy: [],
    closedAt, sentAt: null, nsId: null, acceptedAt: null, approvedAt: null, adjusts: null, adjustReason: null, attempts: [],
    taxCode: SEED_SETTINGS.taxCode,
  };
}

const seedCache = new Map<string, Journal[]>();

/** Every Edify shop's journal for a date, as it stood this morning with the seed mappings. */
export function seedJournals(date: string): Journal[] {
  const hit = seedCache.get(date);
  if (hit) return hit;
  const day = activityFor(date);
  const out = recordingShops(date).map(shop => {
    const closedAt = day.closedAt.get(shop.id) ?? null;
    const j = blankJournal(shop, date, closedAt);
    if (!closedAt) return j;
    const ctx: BuildContext = { mappings: SEED_MAPPINGS, matches: seedMatches(), view: edifyView(SEED_SYNCS, closedAt), accepts: {} };
    const sent = evaluate(j, ctx, closedAt, SEED_SETTINGS.arrival, SEED_SETTINGS.taxCode);
    if (sent.status !== 'awaiting') return sent;
    const approvedAt = seedApproval(shop, date, sent.reference);
    return approvedAt ? { ...sent, status: 'posted' as const, approvedAt } : sent;
  });
  seedCache.set(date, out);
  return out;
}

/** The edit behind the seed adjusting journal. */
export type EntryEdit = { entryId: string; before: number; after: number; editedAt: string };

let seedAdjustCache: { journal: Journal; edit: EntryEdit } | null = null;

/** Shop 0102: a 2 June waste entry was edited after its journal was sent. */
export function seedAdjustment(): { journal: Journal; edit: EntryEdit } {
  if (seedAdjustCache) return seedAdjustCache;
  const shop = SHOP_BY_ID.get(`shop-${KNOWN.adjusted}`)!;
  const original = addDays(BUSINESS_DATE, -1);
  const entry = (activityFor(original).entries.get(shop.id) ?? []).find(e => SEED_MAPPINGS.reasons[e.reasonId] === 'shop-waste')!;
  const value = 1820;
  const base = referenceFor('stocktrf', shop.number, original);
  const sub = seedMatches().get(shop.id)?.subsidiaryId ?? null;
  const line = (lineId: string, debit: number, credit: number): JournalLine => {
    const def = LINE_BY_ID.get(lineId)!;
    return { lineId, memo: def.name, department: shop.number, slot: def.slot, account: accountFor(SEED_MAPPINGS, def.slot, sub), debit, credit, sources: [entry.id], sourceKind: 'waste' };
  };
  const lines = [line('shop-waste', value, 0), line('total-waste', 0, value)];
  const sentAt = `${BUSINESS_DATE}T22:10`;
  const draft: Journal = {
    ...blankJournal(shop, original, sentAt), reference: `${base}-A1`, listedOn: BUSINESS_DATE, lines, ...totals(lines),
    adjusts: base, adjustReason: 'A waste entry was edited after sending',
  };
  const ctx: BuildContext = { mappings: SEED_MAPPINGS, matches: seedMatches(), view: edifyView(SEED_SYNCS, sentAt), accepts: {} };
  const sent = evaluate(draft, ctx, sentAt, SEED_SETTINGS.arrival, SEED_SETTINGS.taxCode);
  const journal = sent.status === 'awaiting' ? { ...sent, status: 'posted' as const, approvedAt: `${addDays(BUSINESS_DATE, 1)}T07:40` } : sent;
  seedAdjustCache = { journal, edit: { entryId: entry.id, before: entry.value, after: entry.value + value, editedAt: `${BUSINESS_DATE}T14:22` } };
  return seedAdjustCache;
}

/** Lines for a new adjusting journal: the chosen waste line, balanced by Total waste. */
export function adjustingLines(original: Journal, lineId: string, amount: number, mappings: Mappings): JournalLine[] {
  const shop = SHOP_BY_ID.get(original.shopId)!;
  const dept = original.lines.find(l => l.lineId === 'total-waste')?.department ?? shop.number;
  const make = (id: string, debit: number, credit: number): JournalLine => {
    const def = LINE_BY_ID.get(id)!;
    return { lineId: id, memo: def.name, department: dept, slot: def.slot, account: accountFor(mappings, def.slot, original.subsidiaryId), debit, credit, sources: [], sourceKind: 'waste' };
  };
  return amount >= 0
    ? [make(lineId, amount, 0), make('total-waste', 0, amount)]
    : [make(lineId, 0, -amount), make('total-waste', -amount, 0)];
}

export const ADJUSTABLE_LINES = ['shop-waste', 'staff-food', 'promo-waste', 'kitchen-waste', 'rejects'];

export { ACTIVITY_DATES };
