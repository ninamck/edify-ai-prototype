'use client';

import { usePretState } from './pretStore';
import { cashNow } from '@/components/Pret/cashClock';
import { HISTORY_DAYS, round2, type CashRules, type CashShop, type Collection, type DayClose } from './cashFixtures';
import { allBags, allCollections, changeOrderValue, dayOf, type BagView, type CashCount, type ChangeOrder, type Correction } from './cashStore';

/**
 * Finance's daily check (OTC): each shop's bankings for a day against what
 * reached the bank, as NetSuite and Blackline see it. The bank side is
 * simulated: a bag lands the day after Loomis collects it.
 */

export type BankLine = { bagNo: string; amount: number; landedDay: number };

export type MatchStatus = 'matched' | 'investigate' | 'small' | 'no-data' | 'in-transit' | 'in-safe';

export const MATCH_LABEL: Record<MatchStatus, string> = {
  matched: 'Matched',
  investigate: 'Contact the shop',
  small: 'Under the threshold',
  'no-data': 'Not in NetSuite',
  'in-transit': 'With Loomis',
  'in-safe': 'In the shop safe',
};

export type MatchRow = {
  id: string;
  siteId: string;
  /** The day the shop banked it. */
  day: number;
  bags: (BagView & { bank?: BankLine })[];
  edify: number;
  bank: number;
  difference: number;
  status: MatchStatus;
  /** Day the money is due in the bank, for bags with Loomis. */
  dueDay?: number;
};

/** King's Cross: one takings bag lands £60 short. Victoria: the bag that didn't match at dispatch lands £20 short. */
const BANK_SHORT: Record<string, { pick: 'latest-takings' | 'mismatch'; short: number }> = {
  'fitzroy-kings-cross': { pick: 'latest-takings', short: 60 },
  'fitzroy-espresso': { pick: 'mismatch', short: 20 },
};
/** Islington: the latest collection never reached NetSuite. */
const NO_DATA = new Set(['fitzroy-islington']);
const noDataCollections = new Set<string>();

function bankLines(shop: CashShop, bags: BagView[], collections: Collection[], now: Date): Map<string, BankLine> {
  const out = new Map<string, BankLine>();
  const collected = bags.filter(b => b.collectedBy);
  for (const b of collected) {
    const landedDay = dayOf(b.collectedBy!.when, now) + 1;
    if (landedDay > 0) continue;
    // Charity is recorded as £1; the bank counts the coins.
    const amount = b.kind === 'charity' ? round2(14 + (Number(b.bagNo) % 23)) : b.value;
    out.set(b.bagNo, { bagNo: b.bagNo, amount, landedDay });
  }
  const short = BANK_SHORT[shop.siteId];
  if (short) {
    const mismatch = collections.flatMap(c => c.bagChecks ?? []).find(c => !c.matches)?.bagNo;
    const target = short.pick === 'mismatch' ? mismatch : collected.filter(b => b.kind === 'takings' && out.has(b.bagNo)).at(-1)?.bagNo;
    const line = target ? out.get(target) : undefined;
    if (line) line.amount = round2(line.amount - short.short);
  }
  if (NO_DATA.has(shop.siteId)) {
    const lastColl = collections.filter(c => c.bagNos.some(n => out.has(n))).at(-1);
    for (const n of lastColl?.bagNos ?? []) out.delete(n);
    if (lastColl) noDataCollections.add(lastColl.id);
  }
  return out;
}

export function matchRowsFor(
  shop: CashShop,
  data: { counts: CashCount[]; closes: DayClose[]; collections: Collection[]; corrections: Correction[]; rules: CashRules },
  now = cashNow(),
): MatchRow[] {
  const bags = allBags(shop.siteId, data.closes, data.collections, data.corrections, now, data.counts).filter(b => b.day > -HISTORY_DAYS);
  const bank = bankLines(shop, bags, allCollections(shop.siteId, data.collections), now);
  const days = [...new Set(bags.map(b => b.day))].sort((a, b) => b - a);
  return days.map(day => {
    const dayBags = bags.filter(b => b.day === day).map(b => ({ ...b, bank: bank.get(b.bagNo) }));
    const matchable = dayBags.filter(b => b.kind !== 'charity');
    const edify = round2(matchable.reduce((s, b) => s + b.value, 0));
    const landed = matchable.filter(b => b.bank);
    const bankTotal = round2(landed.reduce((s, b) => s + (b.bank?.amount ?? 0), 0));
    const difference = round2(bankTotal - round2(landed.reduce((s, b) => s + b.value, 0)));
    const lostInData = matchable.some(b => b.collectedBy && noDataCollections.has(b.collectedBy.id));
    const withLoomis = matchable.filter(b => b.collectedBy && !b.bank && !noDataCollections.has(b.collectedBy.id));
    let status: MatchStatus;
    if (lostInData) status = 'no-data';
    else if (Math.abs(difference) >= data.rules.financeAt) status = 'investigate';
    else if (Math.abs(difference) >= 0.01) status = 'small';
    else if (matchable.some(b => !b.collectedBy)) status = 'in-safe';
    else if (withLoomis.length) status = 'in-transit';
    else status = 'matched';
    const dueDay = withLoomis.length ? Math.max(...withLoomis.map(b => dayOf(b.collectedBy!.when, now) + 1)) : undefined;
    return { id: `${shop.siteId}|${day}`, siteId: shop.siteId, day, bags: dayBags, edify, bank: bankTotal, difference, status, dueDay };
  });
}

// ── Next steps, from Pret's OTC map ────────────────────────────────

export type FinanceStepId = 'contacted' | 'report-matches' | 'asked-float' | 'found' | 'internal-audit' | 'otc-manager' | 'incident';

export const FINANCE_STEP_LABEL: Record<FinanceStepId, string> = {
  contacted: 'Contacted the shop, pulled the till report and banking slip',
  'report-matches': 'Till report matches the banking: OTC manager told',
  'asked-float': 'No match: shop asked to count the float',
  found: 'Found: the shop banks it in the next banking',
  'internal-audit': 'Not found: passed to internal audit',
  'otc-manager': 'Passed to the OTC manager, no further action',
  incident: 'Incident raised with the data team',
};

export function nextSteps(status: MatchStatus, done: FinanceStepId[]): FinanceStepId[] {
  const last = done.at(-1);
  if (status === 'investigate') {
    if (!last) return ['contacted'];
    if (last === 'contacted') return ['report-matches', 'asked-float'];
    if (last === 'asked-float') return ['found', 'internal-audit'];
    return [];
  }
  if (status === 'small') return last ? [] : ['otc-manager'];
  if (status === 'no-data') return last ? [] : ['incident'];
  return [];
}

export type FinanceStep = { rowId: string; step: FinanceStepId; by: string; when: string };

export const useFinanceSteps = () => usePretState<FinanceStep[]>('cash-finance-steps', []);

// ── Weekly change check ────────────────────────────────────────────

export type ChangeCheck = { siteId: string; debit: number; payback: number; difference: number; advice: string };

/** Loomis debits the change it delivers; the shop's paybacks should add up to the same over the week. */
export function changeCheckFor(
  shop: CashShop,
  data: { counts: CashCount[]; closes: DayClose[]; collections: Collection[]; corrections: Correction[]; rules: CashRules; changeOrders: ChangeOrder[] },
  now = cashNow(),
): ChangeCheck | null {
  const delivered = data.changeOrders.filter(o => o.siteId === shop.siteId && o.receivedAt && dayOf(o.receivedAt, now) >= -6 && dayOf(o.receivedAt, now) < 0);
  if (!delivered.length) return null;
  const debit = round2(delivered.reduce((s, o) => s + changeOrderValue(o), 0));
  const payback = round2(
    allBags(shop.siteId, data.closes, data.collections, data.corrections, now, data.counts)
      .filter(b => b.kind === 'payback' && b.day >= -6 && b.day < 0)
      .reduce((s, b) => s + b.value, 0),
  );
  const difference = round2(debit - payback);
  const advice = difference <= 0
    ? 'Paybacks cover the debit.'
    : difference > data.rules.financeAt
      ? 'Over the threshold: check for forged notes. If there are none, the shop banks the difference as a payback.'
      : 'Under the threshold: post it as a missed banking in NetSuite.';
  return { siteId: shop.siteId, debit, payback, difference, advice };
}
