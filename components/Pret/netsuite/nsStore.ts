'use client';

import { useMemo } from 'react';
import { readPretState, usePretState, writePretState } from '../pretStore';
import {
  ACCOUNT_BY_CODE, ACTIVITY_DATES, BUSINESS_DATE, JOURNAL_TYPES, LINE_DEFS, REASON_BY_ID, SEED_MAPPINGS, SEED_SETTINGS,
  SEED_SYNCS, SHOPS, SHOP_BY_ID, SLOT_LABEL, STOCK_CATEGORIES, SUBSIDIARIES, WASTE_REASONS, accountLabel, demoNow,
  money, stampLabel, timeOf, type LineDef, type Mappings, type Settings, type ShopEdits, type Slot, type WasteTarget,
  EMPTY_EDITS,
} from './nsFixtures';
import {
  adjustingLines, edifyView, evaluate, matchShops, postingFrom, seedAdjustment, seedJournals, transferById,
  type BuildContext, type Journal, type ShopMatch,
} from './nsEngine';

/**
 * NetSuite integration state. Edits save the same way as the rest of the
 * Pret walkthrough (localStorage, cleared by "Reset walkthrough"). Journals
 * that change after this morning are stored whole, because a sent journal
 * never changes again.
 */

const KEYS = {
  settings: 'ns-settings',
  mappings: 'ns-mappings',
  edits: 'ns-shop-edits',
  syncs: 'ns-syncs',
  journals: 'ns-journals',
  adjustments: 'ns-adjustments',
  accepts: 'ns-transfer-accepts',
} as const;

const NO_SYNCS: string[] = [];
const NO_JOURNALS: Record<string, Journal> = {};
const NO_ADJUSTMENTS: Journal[] = [];
const NO_ACCEPTS: Record<string, string> = {};

export type NsState = {
  settings: Settings;
  mappings: Mappings;
  edits: ShopEdits;
  syncs: string[];
  journals: Record<string, Journal>;
  adjustments: Journal[];
  accepts: Record<string, string>;
};

function readState(): NsState {
  return {
    settings: readPretState(KEYS.settings, SEED_SETTINGS),
    mappings: readPretState(KEYS.mappings, SEED_MAPPINGS),
    edits: readPretState(KEYS.edits, EMPTY_EDITS),
    syncs: readPretState(KEYS.syncs, NO_SYNCS),
    journals: readPretState(KEYS.journals, NO_JOURNALS),
    adjustments: readPretState(KEYS.adjustments, NO_ADJUSTMENTS),
    accepts: readPretState(KEYS.accepts, NO_ACCEPTS),
  };
}

// ── The model every screen reads ───────────────────────────────────

export type FixType =
  | { type: 'map-account'; slot: Slot }
  | { type: 'map-reason'; reasonId: string }
  | { type: 'open-transfer'; transferIds: string[] }
  | { type: 'retry' }
  | { type: 'set-department'; shopId: string | null }
  | { type: 'open-journal' };

export type Cause = {
  id: string;
  kind: 'held' | 'failed';
  title: string;
  explanation: string;
  note?: string;
  fix: FixType;
  journals: Journal[];
};

export type LineIssue = { line: LineDef; problem: 'no-account' | 'inactive'; code: string | null };

function describeCause(id: string, journals: Journal[], ctx: BuildContext): Omit<Cause, 'journals'> {
  const [kind, what, a, b] = id.split(':') as ['held' | 'failed', string, string | undefined, string | undefined];
  const n = journals.length;
  const shopName = (shopId: string) => SHOP_BY_ID.get(shopId)?.name ?? shopId;
  switch (what) {
    case 'account-inactive': {
      const slot = a as Slot;
      return {
        id, kind, title: `Account ${accountLabel(b!)} is inactive in NetSuite`,
        explanation: kind === 'failed'
          ? 'Rejected by NetSuite. Finance deactivated the account.'
          : "Not sent. Edify's last sync shows the account inactive.",
        fix: { type: 'map-account', slot },
      };
    }
    case 'no-response': {
      const last = journals[0]?.attempts.filter(x => x.outcome === 'no-response').at(-1);
      return {
        id, kind, title: 'NetSuite did not respond',
        explanation: last
          ? `No reply after ${last.tries ?? 1} tries at ${timeOf(last.at)}. Safe to retry: nothing reached NetSuite.`
          : 'No reply. Safe to retry: nothing reached NetSuite.',
        fix: { type: 'retry' },
      };
    }
    case 'department-inactive':
      return { id, kind, title: `Department ${a} is inactive in NetSuite`, explanation: 'Rejected by NetSuite. Ask Finance to reactivate it, then retry.', fix: { type: 'retry' } };
    case 'reason-unmapped': {
      const reason = REASON_BY_ID.get(a!);
      return {
        id, kind, title: `Waste reason ${reason?.name ?? a} has no journal line`,
        explanation: `Out of balance by the value of ${n === 1 ? 'its' : 'their'} ${reason?.name ?? a} entries.`,
        note: reason?.note,
        fix: { type: 'map-reason', reasonId: a! },
      };
    }
    case 'transfer-unaccepted': {
      const pending = journals.flatMap(j => j.lines.filter(l => l.sourceKind === 'transfer').flatMap(l => l.sources))
        .filter((tid, i, all) => all.indexOf(tid) === i)
        .map(tid => transferById(tid))
        .filter(t => t && !t.accepted && !ctx.accepts[t.id]);
      const first = pending[0];
      return {
        id, kind, title: "Transfer sides don't match",
        explanation: first && pending.length === 1
          ? `${shopName(first.toId)} hasn't accepted ${money(first.food + first.packaging)} from ${shopName(first.fromId)}.`
          : `${pending.length} transfers not yet accepted by the receiving shop.`,
        fix: { type: 'open-transfer', transferIds: pending.map(t => t!.id) },
      };
    }
    case 'transfer-cross-sub':
      return { id, kind, title: 'Transfer crosses subsidiaries', explanation: "The shops are in different subsidiaries, so it can't go on a normal journal.", fix: { type: 'open-journal' } };
    case 'department':
      return {
        id, kind, title: a === 'head-office' ? 'The head office department is inactive' : `${shopName(a!)} has no active department`,
        explanation: 'Not sent. Every line needs an active department.',
        fix: { type: 'set-department', shopId: a === 'head-office' ? null : a! },
      };
    case 'account-unmapped':
      return { id, kind, title: `Line ${SLOT_LABEL[a as Slot]} has no account`, explanation: '', fix: { type: 'map-account', slot: a as Slot } };
    case 'no-subsidiary':
      return { id, kind, title: 'Shop has no subsidiary', explanation: "Its country isn't mapped to a subsidiary.", fix: { type: 'open-journal' } };
    default:
      return { id, kind, title: "Journal doesn't balance", explanation: 'Debits and credits differ.', fix: { type: 'open-journal' } };
  }
}

const LATEST = '9999-12-31T23:59';

export function deriveModel(state: NsState) {
  const syncs = [...SEED_SYNCS, ...state.syncs].sort();
  const lastSync = syncs.at(-1)!;
  const view = edifyView(syncs, LATEST);
  const matches = matchShops(state.edits, state.mappings, view);
  const ctx: BuildContext = { mappings: state.mappings, matches, view, accepts: state.accepts };
  const posting = new Map(SHOPS.map(s => [s.id, postingFrom(s, state.settings, state.edits)]));

  const byDate = new Map<string, Journal[]>();
  const adjustmentsAll = [seedAdjustment().journal, ...state.adjustments];
  for (const date of ACTIVITY_DATES) {
    const base = seedJournals(date)
      .filter(j => { const p = posting.get(j.shopId); return !!p && p <= date; })
      .map(j => state.journals[j.reference] ?? j);
    const adj = adjustmentsAll.filter(a => a.listedOn === date).map(a => state.journals[a.reference] ?? a);
    byDate.set(date, [...base, ...adj]);
  }
  const journalsFor = (date: string) => byDate.get(date) ?? [];
  const allJournals = ACTIVITY_DATES.flatMap(journalsFor);
  const findJournal = (reference: string) => allJournals.find(j => j.reference === reference);

  const causesOf = (journals: Journal[]): Cause[] => {
    const groups = new Map<string, Journal[]>();
    for (const j of journals) {
      if ((j.status === 'held' || j.status === 'failed') && j.causeId) groups.set(j.causeId, [...(groups.get(j.causeId) ?? []), j]);
    }
    return [...groups.entries()]
      .map(([id, js]) => ({ ...describeCause(id, js, ctx), journals: js }))
      .sort((x, y) => y.journals.length - x.journals.length);
  };
  const causesFor = (date: string) => causesOf(journalsFor(date));
  const allCauses = causesOf(allJournals);

  // Mappings
  const shopMatches = SHOPS.map(s => matches.get(s.id)!);
  const shopsNeedingAttention = shopMatches.filter(m => m.problem !== 'none');
  const accountActive = (code: string) => view.accountActive(code);
  const lineIssues = LINE_DEFS.flatMap((line): LineIssue[] => {
    const code = state.mappings.accounts[line.slot].code;
    if (!code) return [{ line, problem: 'no-account', code: null }];
    if (!accountActive(code)) return [{ line, problem: 'inactive', code }];
    return [];
  });
  const reasonsUnmapped = WASTE_REASONS.filter(r => !state.mappings.reasons[r.id]);
  const categoriesUnset = STOCK_CATEGORIES.filter(c => state.mappings.categories[c.id] === 'not-set');
  const mappingAttention = shopsNeedingAttention.length + lineIssues.length + reasonsUnmapped.length + categoriesUnset.length;

  const readiness = {
    shops: { done: shopMatches.length - shopsNeedingAttention.length, total: shopMatches.length },
    lines: { done: LINE_DEFS.length - lineIssues.length, total: LINE_DEFS.length },
    reasons: { done: WASTE_REASONS.length - reasonsUnmapped.length, total: WASTE_REASONS.length },
    categories: { done: STOCK_CATEGORIES.length - categoriesUnset.length, total: STOCK_CATEGORIES.length },
  };

  const mappedCodes = new Set(Object.values(state.mappings.accounts).flatMap(m => [m.code, ...m.overrides.map(o => o.code)]).filter((c): c is string => !!c));
  const inactiveInUse = [...mappedCodes].filter(c => ACCOUNT_BY_CODE.has(c) && !accountActive(c));
  const deptInactive = shopMatches.filter(m => m.problem === 'inactive').length;
  const deptMissing = shopMatches.filter(m => m.problem === 'no-department').length;
  const referenceLists = [
    {
      id: 'departments', name: 'Departments', lastSynced: 'Checked just before every send',
      status: deptInactive || deptMissing ? `${deptInactive} inactive, ${deptMissing} missing` : 'All shops matched',
      ok: !deptInactive && !deptMissing,
    },
    {
      id: 'accounts', name: 'Chart of accounts', lastSynced: stampLabel(lastSync),
      status: inactiveInUse.length ? `${inactiveInUse.length} inactive in use` : 'All accounts in use are active',
      ok: inactiveInUse.length === 0,
    },
    { id: 'subsidiaries', name: 'Subsidiaries', lastSynced: stampLabel(lastSync), status: `${SUBSIDIARIES.length} ${SUBSIDIARIES.length === 1 ? 'subsidiary' : 'subsidiaries'}`, ok: true },
    { id: 'calendar', name: 'Financial calendar (week and period)', lastSynced: 'Not synced', status: '[SOURCE TO AGREE]', ok: false },
  ];

  const accepted = allJournals.map(j => j.acceptedAt).filter((x): x is string => !!x).sort();
  const lastAccepted = accepted.at(-1) ?? null;

  return {
    state, ctx, view, matches, shopMatches, posting, lastSync,
    journalsFor, findJournal, causesFor, allCauses,
    shopsNeedingAttention, lineIssues, reasonsUnmapped, categoriesUnset, mappingAttention, readiness,
    referenceLists, inactiveInUse, lastAccepted, accountActive,
  };
}

export type NsModel = ReturnType<typeof deriveModel>;

export function useNetSuite(): NsModel {
  const [settings] = usePretState(KEYS.settings, SEED_SETTINGS);
  const [mappings] = usePretState(KEYS.mappings, SEED_MAPPINGS);
  const [edits] = usePretState(KEYS.edits, EMPTY_EDITS);
  const [syncs] = usePretState(KEYS.syncs, NO_SYNCS);
  const [journals] = usePretState(KEYS.journals, NO_JOURNALS);
  const [adjustments] = usePretState(KEYS.adjustments, NO_ADJUSTMENTS);
  const [accepts] = usePretState(KEYS.accepts, NO_ACCEPTS);
  return useMemo(
    () => deriveModel({ settings, mappings, edits, syncs, journals, adjustments, accepts }),
    [settings, mappings, edits, syncs, journals, adjustments, accepts],
  );
}

// ── Actions ────────────────────────────────────────────────────────

function writeJournals(updated: Journal[]) {
  if (!updated.length) return;
  const current = readPretState(KEYS.journals, NO_JOURNALS);
  writePretState(KEYS.journals, { ...current, ...Object.fromEntries(updated.map(j => [j.reference, j])) });
}

/** Every held journal re-checked against current mappings, without saving. Ones that now pass would be sent. */
function releasable(): Journal[] {
  const model = deriveModel(readState());
  const { settings } = model.state;
  const now = demoNow();
  return ACTIVITY_DATES.flatMap(model.journalsFor)
    .filter(j => j.status === 'held')
    .map(j => ({ before: j, after: evaluate(j, model.ctx, now, settings.arrival, settings.taxCode) }))
    .filter(({ before, after }) => before.status !== after.status || before.causeId !== after.causeId || before.debits !== after.debits || before.credits !== after.credits)
    .map(x => x.after);
}

function releaseHeld() {
  const changed = releasable();
  writeJournals(changed);
  return changed;
}

export function updateSettings(patch: Partial<Settings>) {
  writePretState(KEYS.settings, { ...readPretState(KEYS.settings, SEED_SETTINGS), ...patch });
}

// ── Undo window ────────────────────────────────────────────────────
// A mapping change saves at once, but the held journals it releases only go
// to NetSuite when the window closes. A sent journal can never be changed,
// so this window is the only point where Undo can still stop a wrong posting.

export const UNDO_WINDOW_MS = 10_000;
const TOAST_MS = 6_000;

export type NsToast = {
  id: number;
  message: string;
  /** Journals that send when the window closes. */
  sending: number;
  undoable: boolean;
  deadline: number;
  paused: boolean;
  left: number;
};

let toast: NsToast | null = null;
let pending: { restore: () => void } | null = null;
let announced = true;
let nextToastId = 1;
let clock: { at: number; left: number; handle: ReturnType<typeof setTimeout> | null; done: () => void } | null = null;
const toastListeners = new Set<() => void>();
const emitToast = () => { for (const l of toastListeners) l(); };

export const subscribeToast = (listener: () => void) => {
  toastListeners.add(listener);
  return () => { toastListeners.delete(listener); };
};
export const getToast = () => toast;

function stopClock() {
  if (clock?.handle) clearTimeout(clock.handle);
  clock = null;
}

function showToast(next: Pick<NsToast, 'message' | 'sending' | 'undoable'>, lifetime: number, done: () => void) {
  stopClock();
  clock = { at: Date.now(), left: lifetime, handle: setTimeout(done, lifetime), done };
  toast = { ...next, id: nextToastId++, deadline: Date.now() + lifetime, paused: false, left: lifetime };
  emitToast();
}

function hideToast() {
  stopClock();
  toast = null;
  announced = true;
  emitToast();
}

/** Holds the countdown while the pointer or keyboard focus is on the toast. */
export function pauseToast() {
  if (!clock?.handle || !toast) return;
  clearTimeout(clock.handle);
  clock.left -= Date.now() - clock.at;
  clock.handle = null;
  toast = { ...toast, paused: true, left: clock.left };
  emitToast();
}

export function resumeToast() {
  if (!clock || clock.handle || !toast) return;
  clock.at = Date.now();
  clock.handle = setTimeout(clock.done, clock.left);
  toast = { ...toast, paused: false, deadline: Date.now() + clock.left };
  emitToast();
}

const sentSummary = (sent: Journal[]) => {
  const by = (s: Journal['status']) => sent.filter(j => j.status === s).length;
  return [
    by('awaiting') && `${by('awaiting')} awaiting approval`,
    by('posted') && `${by('posted')} posted`,
    by('failed') && `${by('failed')} failed`,
  ].filter(Boolean).join(', ');
};

function closeWindow() {
  const sent = releaseHeld().filter(j => j.status !== 'held');
  pending = null;
  if (!sent.length) return hideToast();
  announced = true;
  showToast({ message: `${sent.length} ${sent.length === 1 ? 'journal' : 'journals'} sent to NetSuite: ${sentSummary(sent)}.`, sending: 0, undoable: false }, TOAST_MS, hideToast);
}

/** Sends whatever the open window is holding now. Explicit sends (Retry, Sync, accepting a transfer) call this first. */
export function settlePending() {
  if (!pending) return;
  releaseHeld();
  pending = null;
  hideToast();
}

/** Run when the NetSuite views load: a window cut short by a reload still sends. */
export function sendIfNoWindow() {
  if (!pending) releaseHeld();
}

export function undoChange() {
  if (!pending || !toast) return;
  const sending = toast.sending;
  pending.restore();
  pending = null;
  announced = true;
  showToast({ message: sending ? 'Undone. Nothing was sent to NetSuite.' : 'Undone.', sending: 0, undoable: false }, TOAST_MS, hideToast);
}

/** Shows a confirmation. Right after a change, it becomes the message on that change's Undo toast. */
export function announce(message: string) {
  if (toast && !announced) {
    announced = true;
    toast = { ...toast, message };
    emitToast();
    return;
  }
  showToast({ message, sending: 0, undoable: false }, TOAST_MS, hideToast);
}

function changeWithUndo<T>(key: string, seed: T, patch: (v: T) => T): Journal[] {
  settlePending();
  const before = readPretState(key, seed);
  writePretState(key, patch(before));
  const preview = releasable();
  pending = { restore: () => writePretState(key, before) };
  announced = false;
  showToast({ message: 'Change saved.', sending: preview.filter(j => j.status !== 'held').length, undoable: true }, UNDO_WINDOW_MS, closeWindow);
  return preview;
}

function updateMappings(patch: (m: Mappings) => Mappings) {
  return changeWithUndo(KEYS.mappings, SEED_MAPPINGS, patch);
}

export const setDefaultAccount = (slot: Slot, code: string | null) =>
  updateMappings(m => ({ ...m, accounts: { ...m.accounts, [slot]: { ...m.accounts[slot], code } } }));

export const addOverride = (slot: Slot, subsidiaryId: string, code: string) =>
  updateMappings(m => ({
    ...m,
    accounts: { ...m.accounts, [slot]: { ...m.accounts[slot], overrides: [...m.accounts[slot].overrides.filter(o => o.subsidiaryId !== subsidiaryId), { subsidiaryId, code }] } },
  }));

export const removeOverride = (slot: Slot, subsidiaryId: string) =>
  updateMappings(m => ({
    ...m,
    accounts: { ...m.accounts, [slot]: { ...m.accounts[slot], overrides: m.accounts[slot].overrides.filter(o => o.subsidiaryId !== subsidiaryId) } },
  }));

export const setReasonTarget = (reasonId: string, target: WasteTarget | null) =>
  updateMappings(m => ({ ...m, reasons: { ...m.reasons, [reasonId]: target } }));

export const setCategory = (categoryId: string, postsAs: Mappings['categories'][string]) =>
  updateMappings(m => ({ ...m, categories: { ...m.categories, [categoryId]: postsAs } }));

export const addCountry = (country: string, subsidiaryId: string) =>
  updateMappings(m => ({ ...m, countries: [...m.countries.filter(c => c.country !== country), { country, subsidiaryId }] }));

export const setHeadOfficeDept = (dept: string) => updateMappings(m => ({ ...m, headOfficeDept: dept }));

function updateEdits(patch: (e: ShopEdits) => ShopEdits) {
  return changeWithUndo(KEYS.edits, EMPTY_EDITS, patch);
}

export const setShopDepartment = (shopId: string, dept: string) =>
  updateEdits(e => ({ ...e, departments: { ...e.departments, [shopId]: dept } }));

export const setShopNumber = (shopId: string, number: string) =>
  updateEdits(e => ({ ...e, numbers: { ...e.numbers, [shopId]: number } }));

export const setPostingFrom = (shopId: string, date: string | null) =>
  updateEdits(e => {
    const postingFrom = { ...e.postingFrom };
    if (date) postingFrom[shopId] = date;
    else delete postingFrom[shopId];
    return { ...e, postingFrom };
  });

/** Pulls the reference lists from NetSuite again. */
export function syncNow(): string {
  settlePending();
  const at = demoNow();
  writePretState(KEYS.syncs, [...readPretState(KEYS.syncs, NO_SYNCS), at]);
  releaseHeld();
  return at;
}

/** Demo only: stands in for the receiving shop accepting a transfer on its own device. */
export function acceptTransfer(transferId: string) {
  settlePending();
  writePretState(KEYS.accepts, { ...readPretState(KEYS.accepts, NO_ACCEPTS), [transferId]: demoNow() });
  return releaseHeld();
}

/** Sends failed journals again with today's mappings. The same reference means NetSuite can't duplicate them. */
export function retryJournals(references: string[]): Journal[] {
  settlePending();
  const model = deriveModel(readState());
  const { settings } = model.state;
  const now = demoNow();
  const results = references
    .map(ref => model.findJournal(ref))
    .filter((j): j is Journal => !!j && j.status === 'failed')
    .map(j => evaluate(j, model.ctx, now, settings.arrival, settings.taxCode));
  writeJournals(results);
  return results;
}

export function postAdjustingJournal(originalRef: string, lineId: string, amountPence: number, reason: string): Journal | null {
  settlePending();
  const model = deriveModel(readState());
  const original = model.findJournal(originalRef);
  if (!original || original.adjusts || amountPence === 0) return null;
  const { settings, mappings, adjustments } = model.state;
  const existing = [seedAdjustment().journal, ...adjustments].filter(a => a.adjusts === original.reference).length;
  const lines = adjustingLines(original, lineId, amountPence, mappings);
  const draft: Journal = {
    ...original,
    reference: `${original.reference}-A${existing + 1}`,
    listedOn: BUSINESS_DATE,
    status: 'held',
    lines,
    debits: lines.reduce((s, l) => s + l.debit, 0),
    credits: lines.reduce((s, l) => s + l.credit, 0),
    causeId: null,
    unbalancedBy: [],
    closedAt: null,
    sentAt: null,
    nsId: null,
    acceptedAt: null,
    approvedAt: null,
    adjusts: original.reference,
    adjustReason: reason,
    attempts: [],
    taxCode: settings.taxCode,
  };
  const sent = evaluate(draft, model.ctx, demoNow(), settings.arrival, settings.taxCode);
  writePretState(KEYS.adjustments, [...adjustments, sent]);
  return sent;
}

// ── Shared lookups for screens ─────────────────────────────────────

export const journalTypeName = (key: string) => JOURNAL_TYPES.find(t => t.key === key)?.name ?? key;

export function problemLabel(m: ShopMatch): string {
  switch (m.problem) {
    case 'no-department': return `No department ${m.number} in NetSuite`;
    case 'inactive': return `Department ${m.department ?? m.number} is inactive in NetSuite`;
    case 'duplicate': return `Shop number ${m.number} is already used by ${m.duplicateOf?.name ?? 'another shop'}`;
    default: return 'Matched';
  }
}
