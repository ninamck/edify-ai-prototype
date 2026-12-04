'use client';

import { usePretState } from './pretStore';
import { cashNow } from '@/components/Pret/cashClock';
import { historySafeCounts, money, round2, signedMoney, type CashRules, type CashShop, type Collection, type DayClose } from './cashFixtures';
import {
  SAFE_ACTION_LABEL, allBags, allCloses, allCollections, corrected, countPlace, countedOf, dayOf, expectedForCount, isSafeCount,
  shortStreaks, skimExpected, tillCountGbp, timeOf, todaysCounts, COUNT_KIND_LABEL, type CashCount, type Correction,
} from './cashStore';
import { matchRowsFor } from './cashFinance';

/**
 * What reaches Pret's Audit team without anyone emailing: shortages over
 * the comment threshold, safe counts out, bags that didn't match at
 * dispatch, bags replaced after sealing, change that differed from the Loomis receipt, closes reported
 * incomplete, bankings £50 or more out at the bank, and patterns of small
 * shortages.
 */

export type AuditKind = 'till' | 'safe' | 'bag' | 'replaced' | 'change' | 'close' | 'bank' | 'pattern';

export const AUDIT_KIND_LABEL: Record<AuditKind, string> = {
  till: 'Till', safe: 'Safe', bag: 'Bag at dispatch', replaced: 'Bag replaced', change: 'Loomis change', close: 'Close reported', bank: 'Bank matching', pattern: 'Pattern',
};

export type AuditItem = {
  id: string;
  siteId: string;
  day: number;
  kind: AuditKind;
  title: string;
  /** The shop's own comment, or what was recorded. */
  detail?: string;
  amount?: number;
  by?: string;
};

export type AuditActionId = 'check-floats' | 'coach' | 'investigate' | 'no-action';

export const AUDIT_ACTION_LABEL: Record<AuditActionId, string> = {
  'check-floats': 'Ask the shop to check the safe and till floats',
  coach: 'No pattern: coach the shop',
  investigate: 'Pattern: investigation pack to the area Ops Manager and GM',
  'no-action': 'Explained: no further action',
};

export type AuditAction = { itemId: string; action: AuditActionId; note?: string; by: string; when: string };

export const useAuditActions = () => usePretState<AuditAction[]>('cash-audit-actions', []);

const WINDOW = -6;

export function auditItemsFor(
  shop: CashShop,
  data: { counts: CashCount[]; closes: DayClose[]; collections: Collection[]; corrections: Correction[]; rules: CashRules },
  now = cashNow(),
): AuditItem[] {
  const { rules } = data;
  const out: AuditItem[] = [];
  const over = (v: number) => Math.abs(round2(v)) > rules.reasonAt;
  const word = (v: number) => (v < 0 ? 'short' : 'over');

  const closes = allCloses(shop.siteId, data.closes, now).filter(c => c.day >= WINDOW && c.day < 0);
  for (const c of closes) {
    for (const t of c.tills) {
      const v = round2(t.counted - t.expected);
      if (over(v)) {
        out.push({
          id: `till-${c.id}-${t.till}`, siteId: shop.siteId, day: c.day, kind: 'till', amount: v, by: t.countedBy,
          title: `${t.till} ${word(v)} ${money(Math.abs(v))} at close`, detail: c.varianceReason,
        });
      }
    }
    if (c.missing.length) {
      out.push({
        id: `close-${c.id}`, siteId: shop.siteId, day: c.day, kind: 'close', by: c.by,
        title: `Closed with ${c.missing.join(', ').toLowerCase()} incomplete`, detail: c.missingReason,
      });
    }
  }

  for (const s of historySafeCounts(shop).filter(x => x.day >= WINDOW)) {
    const v = round2(s.counted - s.expected);
    if (over(v)) {
      out.push({
        id: `safe-${s.id}`, siteId: shop.siteId, day: s.day, kind: 'safe', amount: v, by: [s.countedBy, s.checkedBy].filter(Boolean).join(' and '),
        title: `${COUNT_KIND_LABEL[s.kind]} at ${timeOf(s.when)} ${word(v)} ${money(Math.abs(v))}`, detail: s.reason,
      });
    }
  }

  for (const c of todaysCounts(data.counts, shop.siteId, now)) {
    if (c.kind === 'change-in' && c.receipt !== undefined) {
      const v = round2((countedOf(c).GBP ?? 0) - c.receipt);
      if (v !== 0) {
        out.push({
          id: `change-${c.id}`, siteId: shop.siteId, day: 0, kind: 'change', amount: v, by: c.countedBy,
          title: `Change counted ${money(Math.abs(v))} ${v < 0 ? 'less' : 'more'} than the Loomis receipt`, detail: c.reason,
        });
      }
      continue;
    }
    const exp = expectedForCount(c, data.counts, rules, now) ?? skimExpected(c, data.counts, rules, now);
    if (!exp || exp.provisional) continue;
    const floatLeft = round2(tillCountGbp(c) - (countedOf(c).GBP ?? 0));
    const v = round2(corrected(c.id, 'counted', countedOf(c).GBP ?? 0, data.corrections) + floatLeft - (exp.amounts.GBP ?? 0));
    if (!over(v)) continue;
    const safe = isSafeCount(c.kind);
    out.push({
      id: `count-${c.id}`, siteId: shop.siteId, day: 0, kind: safe ? 'safe' : 'till', amount: v,
      by: [c.countedBy, c.checkedBy].filter(Boolean).join(' and '),
      title: `${COUNT_KIND_LABEL[c.kind]}${countPlace(c) ? `, ${countPlace(c)}` : ''} at ${timeOf(c.when)} ${word(v)} ${money(Math.abs(v))}`,
      detail: [c.reason, c.safeAction && `${SAFE_ACTION_LABEL[c.safeAction]}${c.fromTill ? `, ${c.fromTill}` : ''}.`].filter(Boolean).join(' '),
    });
  }

  for (const coll of allCollections(shop.siteId, data.collections).filter(x => dayOf(x.when, now) >= WINDOW)) {
    for (const check of coll.bagChecks ?? []) {
      if (check.matches) continue;
      out.push({
        id: `bag-${coll.id}-${check.bagNo}`, siteId: shop.siteId, day: dayOf(coll.when, now), kind: 'bag', by: coll.handedOverBy,
        title: `Bag ${check.bagNo} did not match at dispatch`, detail: check.note,
      });
    }
  }

  for (const b of allBags(shop.siteId, data.closes, data.collections, data.corrections, now, data.counts)) {
    const r = b.replaced;
    if (!r || dayOf(r.when, now) < WINDOW) continue;
    out.push({
      id: `replaced-${r.id}`, siteId: shop.siteId, day: dayOf(r.when, now), kind: 'replaced', amount: b.value, by: r.by,
      title: `Bag ${r.from} replaced with ${r.to}, ${b.target.what.toLowerCase()}`,
      detail: `${r.reason}${r.passwordSigned ? ' Signed with password.' : ''}`,
    });
  }

  for (const row of matchRowsFor(shop, data, now).filter(r => r.status === 'investigate' && r.day >= WINDOW)) {
    out.push({
      id: `bank-${row.id}`, siteId: shop.siteId, day: row.day, kind: 'bank', amount: row.difference,
      title: `Banking ${word(row.difference)} ${money(Math.abs(row.difference))} at the bank`,
      detail: `Banked ${money(row.edify)}, the bank received ${money(row.bank)}. ${money(rules.financeAt)} or more out, so it came here from bank matching automatically.`,
    });
  }

  for (const run of shortStreaks(allCloses(shop.siteId, data.closes, now).filter(x => x.day >= -13))) {
    const last = run[run.length - 1];
    if (last.day < WINDOW) continue;
    const total = round2(run.reduce((s, c) => s + c.variance, 0));
    out.push({
      id: `pattern-${shop.siteId}-${last.day}`, siteId: shop.siteId, day: last.day, kind: 'pattern', amount: total,
      title: `Short ${run.length} days running, ${money(-total)} in all`,
      detail: `${run.map(c => signedMoney(c.variance)).join(', ')}. Each day was under ${money(rules.reasonAt)}, so none needed a comment on its own.`,
    });
  }

  return out.sort((a, b) => b.day - a.day);
}

/** Audit's rule of thumb: three or more items at a shop in a week, or a run of shortages, is a pattern. */
export function hasPattern(items: AuditItem[]): boolean {
  return items.some(i => i.kind === 'pattern') || items.filter(i => i.kind === 'till' || i.kind === 'safe').length >= 3;
}
