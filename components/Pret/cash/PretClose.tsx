'use client';

import Link from 'next/link';
import { cashNow } from '@/components/Pret/cashClock';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import * as ui from '../supportCentreUi';
import { useCashShop } from './useCashShop';
import { Notice, SignOff, VarianceText, usePasswordSignOff, type Signature } from './CashUi';
import {
  BAG_KIND_LABEL, POS_EVENT_LABEL, breakdown, cardSalesForDay, cashSalesUpTo, hasDrawer, hm, hmLabel, money, posEvents, round2, signedMoney, summariseEvents,
  tillEvents, wasteForDay, zReadAt, type BankingLine, type DayClose,
} from '../cashFixtures';
import {
  SAFE_COUNTS_PER_DAY, allBags, cashTasksFor, corrected, countedOf, expectedForCount, expectedTills, isSafeCount, minuteOf, newId, nowMinute,
  safeMovementsBefore, tillDataTo, tillsOf, todaysCounts, toleranceOf, type CashCount,
} from '../cashStore';

type Line = { bagNo: string; slipNo: string; value: string };
type Section = { id: string; label: string; done: boolean; detail: string; fix?: { href: string; text: string } };

/** Pret's Daily Reconciliation: every section checked, then the manager on duty signs the day off. */
export default function PretClose() {
  const cash = useCashShop();
  const router = useRouter();
  const { shop, rules } = cash;
  const [lines, setLines] = useState<Line[]>([{ bagNo: '', slipNo: '', value: '' }]);
  const sign: Signature = { name: cash.me.name };
  const [auditNote, setAuditNote] = useState('');
  const [tried, setTried] = useState(false);
  const [mocked, setMocked] = useState<string | null>(null);
  const { ask, dialog } = usePasswordSignOff();
  if (!shop) return null;

  const now = cashNow();
  const m = Math.max(0, tillDataTo(shop, now));
  const dataTo = Math.min(hm(shop.close), m);
  const today = todaysCounts(cash.counts, shop.siteId, now);
  const tasks = cashTasksFor(shop.siteId, { ...cash, rules }, now);

  const tillCloses = today.filter(c => c.kind === 'cash-out').map(c => {
    const exp = expectedForCount(c, cash.counts, rules, now);
    const counted = corrected(c.id, 'counted', countedOf(c).GBP ?? 0, cash.corrections);
    return { count: c, till: tillsOf(c).join(', '), counted, expected: exp?.amounts.GBP ?? 0, provisional: !!exp?.provisional };
  });
  const notClosed = shop.tills.filter(t => !tillCloses.some(r => tillsOf(r.count).includes(t)));
  const variance = round2(tillCloses.reduce((s, t) => s + t.counted - t.expected, 0));
  const floatOf = (c: (typeof tillCloses)[number]['count']) => c.tillFloat ?? rules.tillFloat * tillsOf(c).length;
  const bankTotal = round2(tillCloses.reduce((s, t) => s + Math.max(0, t.counted - floatOf(t.count)), 0));
  const unbagged = tillCloses.filter(t => !t.count.bagNo && t.counted - floatOf(t.count) > 0);
  const looseTotal = round2(unbagged.reduce((s, t) => s + Math.max(0, t.counted - floatOf(t.count)), 0));
  const looseLines = unbagged.length ? lines : [];
  const bankExpected = round2(tillCloses.reduce((s, t) => s + Math.max(0, t.expected - rules.tillFloat * tillsOf(t.count).length), 0));
  const skims = today.filter(c => c.kind === 'skim');
  const skimsOpen = tasks.filter(t => t.id.startsWith('skim-') && t.status !== 'done');
  const safeOpen = tasks.filter(t => (t.id === 'safe-float' || t.id === 'safe-close' || t.id.startsWith('handover-')) && t.status !== 'done');
  const safeCounts = today.filter(c => isSafeCount(c.kind)).length;
  const changeOpen = tasks.filter(t => (t.id.startsWith('change-in-') || t.id.startsWith('payback-')) && t.status !== 'done');
  const charityTask = tasks.find(t => t.id === 'charity');

  const lineValues = lines.map((l, i) =>
    i === lines.length - 1 ? round2(looseTotal - lines.slice(0, -1).reduce((s, x) => s + (Number(x.value) || 0), 0)) : Number(l.value) || 0,
  );
  const bankingDone = !unbagged.length || (lines.every(l => /^\d{5,}$/.test(l.bagNo) && /^\d{4,}$/.test(l.slipNo)) && lineValues.every(v => v >= 0));

  const todaysBags = allBags(shop.siteId, cash.closes, cash.collections, cash.corrections, now, cash.counts).filter(b => b.day === 0);
  const numbers = [...todaysBags.map(b => b.bagNo), ...looseLines.map(l => l.bagNo).filter(Boolean)];
  const slips = [...todaysBags.map(b => b.slipNo ?? ''), ...looseLines.map(l => l.slipNo)].filter(Boolean);
  const dupes = numbers.filter((n, i) => numbers.indexOf(n) !== i);
  const dupeSlips = slips.filter((n, i) => slips.indexOf(n) !== i);
  const bagCount = todaysBags.length + looseLines.filter(l => l.bagNo).length;
  const takingsBags = tillCloses.filter(t => t.count.bagNo).length + looseLines.length;

  const takingsCash = round2(shop.tills.reduce((s, _, i) => s + (cashSalesUpTo(shop, i, 0, dataTo, ['GBP']).GBP ?? 0), 0));
  const takingsCard = cardSalesForDay(shop, 0, takingsCash);
  const events = tillEvents(shop, 0).filter(e => e.minute <= dataTo);
  const summary = summariseEvents(events);
  const cancels = events.filter(e => e.type === 'cancel');
  const waste = wasteForDay(shop, 0);
  const lastTillClosed = posEvents(shop).filter(e => e.kind === 'till-closed').at(-1);

  // One Z-read after the last till closes gives every till's cash for the day; skims and till takings should add up to it.
  const zAt = zReadAt(shop);
  const zDone = nowMinute(now) >= zAt;
  const zCash = round2(shop.tills.reduce((s, _, i) => s + (cashSalesUpTo(shop, i, 0, hm(shop.close), ['GBP']).GBP ?? 0), 0));
  const skimmed = round2(skims.reduce((s, c) => s + (countedOf(c).GBP ?? 0), 0));
  const takenOut = round2(skimmed + bankTotal);
  const zDiff = round2(takenOut - zCash);

  const sections: Section[] = [
    {
      id: 'z-read', label: 'Z-read', done: zDone,
      detail: zDone
        ? `${POS_EVENT_LABEL['z-read']} at ${hmLabel(zAt)}: cash ${money(zCash)}, card ${money(cardSalesForDay(shop, 0, zCash))}. Skims and till takings come to ${money(takenOut)}${zDiff ? `, ${signedMoney(zDiff)} against it` : ', matching it'}.`
        : `Runs once, after every till is closed on Micros, at about ${hmLabel(zAt)}. It sends each till's total for the day.`,
    },
    {
      id: 'tills', label: 'Tills', done: notClosed.length === 0,
      detail: notClosed.length
        ? `${notClosed.join(', ')} not closed yet.${lastTillClosed && lastTillClosed.minute > m ? ` The last till closes on Micros at ${hmLabel(lastTillClosed.minute)}.` : ''}`
        : `All ${shop.tills.length} closed on Micros, counted and reconciled against their X-reads.`,
      fix: notClosed.length ? { href: `/cash/count?kind=cash-out&till=${encodeURIComponent(notClosed[0])}`, text: `Close ${notClosed[0]}` } : undefined,
    },
    {
      id: 'skims', label: 'Skims', done: skimsOpen.length === 0 && skims.every(s => s.bagNo && s.slipNo),
      detail: skimsOpen.length
        ? `${skimsOpen.map(t => t.label).join(', ')} still to do.`
        : skims.length ? `${skims.length} ${skims.length === 1 ? 'skim' : 'skims'}, ${money(skims.reduce((s, c) => s + (countedOf(c).GBP ?? 0), 0))}, each in its own bag with a slip.` : 'No skims today.',
      fix: skimsOpen[0] ? { href: skimsOpen[0].href, text: skimsOpen[0].label } : undefined,
    },
    {
      id: 'safe', label: 'Safe counts', done: safeOpen.length === 0 && safeCounts >= SAFE_COUNTS_PER_DAY,
      detail: `${safeCounts} ${safeCounts === 1 ? 'count' : 'counts'} today, at least ${SAFE_COUNTS_PER_DAY} needed to close.${safeOpen.length ? ` ${safeOpen.map(t => t.label).join(', ')} not done.` : ''}`,
      fix: safeOpen[0] ? { href: safeOpen[0].href, text: safeOpen[0].label } : safeCounts < SAFE_COUNTS_PER_DAY ? { href: '/cash/count?kind=safe-close', text: 'Count the safe' } : undefined,
    },
    {
      id: 'change', label: 'Change', done: changeOpen.length === 0,
      detail: changeOpen.length ? `${changeOpen.map(t => t.label).join(', ')}.` : 'Nothing outstanding.',
      fix: changeOpen.length ? { href: '/cash/change', text: 'Go to change' } : undefined,
    },
    {
      id: 'bankings', label: 'Bankings', done: bankingDone,
      detail: bankingDone ? `${money(bankTotal)} in ${takingsBags} ${takingsBags === 1 ? 'bag' : 'bags'}, with slips.` : 'Enter the inner bag and paying-in slip numbers below.',
    },
    {
      id: 'numbers', label: 'Bag and slip numbers', done: dupes.length === 0 && dupeSlips.length === 0,
      detail: dupes.length || dupeSlips.length
        ? `Used twice today: ${[...new Set([...dupes, ...dupeSlips])].join(', ')}.`
        : bagCount === 1 ? 'One bag today.' : `${bagCount} bags today, every number different.`,
    },
  ];
  const incomplete = sections.filter(s => !s.done);

  const problems: string[] = [];
  if (!tillCloses.length) problems.push('Close at least one till first.');
  if (safeCounts < SAFE_COUNTS_PER_DAY) problems.push(`Count the safe at least ${SAFE_COUNTS_PER_DAY} times before closing the day. ${safeCounts} done today.`);
  if (!bankingDone) problems.push('Every bag needs an inner bag number and a paying-in slip number.');
  if (lineValues.some(v => v < 0)) problems.push('Bag values are more than the cash to bank.');
  if (incomplete.length && auditNote.trim().length < 4) problems.push('Say what is missing and why. It goes to Audit.');
  const save = () => {
    setTried(true);
    if (problems.length) return;
    ask({ action: 'Close the day', signers: [sign.name], onSigned: commit });
  };

  /** Demo only: records every outstanding safe count, skim and till close at the expected cash. */
  const mockCounts = () => {
    const at = (minsAgo: number) => new Date(now.getTime() - minsAgo * 60000).toISOString();
    const witness = shop.team.find(p => p !== sign.name) ?? '';
    const added: CashCount[] = [];
    const all = () => [...cash.counts, ...added];
    const base = { siteId: shop.siteId, countedBy: sign.name, managerSigned: true };
    const floatOfTill = (till: string) => (hasDrawer(shop, till) ? rules.tillFloat : 0);
    const bagNo = () => String(70000 + Math.floor(Math.random() * 20000));
    const slipNo = () => String(5000 + Math.floor(Math.random() * 4000));

    const safeCount = (kind: CashCount['kind'], checkedBy?: string) => {
      const when = at(3);
      const expectedSafe = round2(rules.safeFloat + safeMovementsBefore(shop.siteId, minuteOf(when), all(), now));
      added.push({ ...base, id: newId('count'), when, kind, qty: { GBP: breakdown(expectedSafe, 'GBP', 20) }, checkedBy });
    };
    for (const t of safeOpen) safeCount(t.id === 'safe-float' ? 'safe-float' : t.id === 'safe-close' ? 'safe-close' : 'handover', t.id.startsWith('handover-') ? witness : undefined);
    while (safeCounts + added.length < SAFE_COUNTS_PER_DAY) safeCount('safe-check');

    for (const e of posEvents(shop).filter(x => x.kind === 'x-read' && skimsOpen.some(t => t.id === `skim-${x.till}-${x.minute}`))) {
      const float = floatOfTill(e.till);
      const taken = round2((expectedTills(shop, [e.till], e.minute, all(), rules, now).amounts.GBP ?? 0) - float);
      added.push({
        ...base, id: newId('count'), when: at(2), kind: 'skim', till: e.till, qty: { GBP: breakdown(Math.max(0, taken), 'GBP', 20) }, witness,
        tillFloat: float, bagNo: bagNo(), slipNo: slipNo(), posEvent: `${POS_EVENT_LABEL['x-read']} at ${hmLabel(e.minute)}`,
      });
    }

    for (const till of notClosed) {
      const float = floatOfTill(till);
      const when = at(0);
      if (!float) {
        const stray = cashSalesUpTo(shop, shop.tills.indexOf(till), 0, minuteOf(when), ['GBP']).GBP ?? 0;
        added.push({ ...base, id: newId('count'), when, kind: 'cash-out', till, qty: {}, tillFloat: 0, reason: stray ? 'Card pressed as cash.' : undefined });
        continue;
      }
      const exp = expectedTills(shop, [till], minuteOf(when), all(), rules, now).amounts;
      const qty: CashCount['qty'] = { GBP: breakdown(Math.max(0, round2((exp.GBP ?? 0) - float)), 'GBP', 20) };
      if (exp.EUR) qty.EUR = breakdown(exp.EUR, 'EUR', 20);
      if (exp.USD) qty.USD = breakdown(exp.USD, 'USD', 20);
      added.push({ ...base, id: newId('count'), when, kind: 'cash-out', till, qty, vouchers: exp.VOUCHER || undefined, witness, tillFloat: float, restocked: true, bagNo: bagNo(), slipNo: slipNo() });
    }

    cash.setCounts(prev => [...prev, ...added]);
    setMocked(added.length ? `Demo: added ${added.length} ${added.length === 1 ? 'count' : 'counts'} at the expected cash.` : 'Demo: every count was already done.');
  };

  const commit = () => {
    const id = newId('close');
    const banking: BankingLine[] = looseLines.map((l, i) => ({ bagNo: l.bagNo, slipNo: l.slipNo, value: lineValues[i], kind: 'takings' }));
    const record: DayClose = {
      id,
      siteId: shop.siteId,
      day: 0,
      when: now.toISOString(),
      by: sign.name,
      tills: tillCloses.map(t => ({ till: t.till, expected: t.expected, counted: t.counted, countedBy: t.count.countedBy })),
      takingsCash,
      takingsCard,
      ...summary,
      waste,
      variance,
      varianceReason: tillCloses.map(t => t.count.reason).filter(Boolean).join(' ') || undefined,
      missing: incomplete.map(s => s.label),
      missingReason: incomplete.length ? auditNote.trim() : undefined,
      banking,
      managerSigned: true,
    };
    cash.setCloses(prev => [...prev, record]);
    router.push('/cash/today?closed=1');
  };

  return (
    <div style={ui.page}>
      <div>
        <Link href="/cash/today" style={{ ...ui.muted, textDecoration: 'none' }}>← Cash today</Link>
        <h1 style={{ ...ui.h1, marginTop: 6 }}>Close the day</h1>
      </div>

      <section style={ui.card} aria-labelledby="recon-h">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'baseline' }}>
          <h2 id="recon-h" style={ui.h2}>Daily reconciliation</h2>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span style={ui.muted}>{sections.length - incomplete.length} of {sections.length} sections complete</span>
            <button type="button" style={ui.textBtn} onClick={mockCounts}>Demo: do all counts</button>
          </span>
        </div>
        {mocked && <Notice tone="good">{mocked}</Notice>}
        <ul className="row-list" style={ui.rowList}>
          {sections.map(s => (
            <li key={s.id} style={{ ...ui.listRow, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flex: '1 1 320px', minWidth: 0 }}>
                <span style={{ ...(s.done ? { ...ui.muted, fontWeight: 600 } : ui.pill('warn')), minWidth: 84, textAlign: 'center' }}>{s.done ? 'Complete' : 'Incomplete'}</span>
                <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                  <span style={{ fontWeight: 600 }}>{s.label}</span>
                  <span style={ui.muted}>{s.detail}</span>
                </span>
              </div>
              {s.fix && <Link href={s.fix.href} style={{ ...ui.ghostBtn, textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}>{s.fix.text}</Link>}
            </li>
          ))}
        </ul>
        {charityTask && charityTask.status !== 'done' && (
          <p style={ui.muted}>
            Charity banking is due. <Link href="/cash/charity" style={{ color: 'var(--color-accent-active)', fontWeight: 700 }}>Bank the charity box</Link>
          </p>
        )}
      </section>

      <section style={ui.card} aria-labelledby="tills-h">
        <h2 id="tills-h" style={ui.h2}>Tills</h2>
        <div style={{ overflowX: 'auto' }} tabIndex={0} role="region" aria-labelledby="tills-h">
          <table style={ui.table}>
            <thead>
              <tr>
                <th style={ui.th}>Till</th>
                <th style={ui.thNum}>Expected</th>
                <th style={ui.thNum}>Counted</th>
                <th style={ui.th}>Variance</th>
                <th style={ui.th}>Closed by</th>
              </tr>
            </thead>
            <tbody>
              {tillCloses.map(t => (
                <tr key={t.count.id}>
                  <td style={ui.td}>
                    {t.till}
                    <div style={ui.muted}>{hasDrawer(shop, t.till) ? 'Closed' : 'No cash drawer'}, {timeLabel(t.count.when)}</div>
                  </td>
                  <td style={ui.tdNum}>{money(t.expected)}</td>
                  <td style={ui.tdNum}>{money(t.counted)}</td>
                  <td style={ui.td}>
                    <VarianceText variance={round2(t.counted - t.expected)} rules={rules} provisional={t.provisional} explained={!!t.count.reason} />
                    {t.count.reason && <div style={ui.muted}>{t.count.reason}</div>}
                  </td>
                  <td style={ui.td}>{t.count.countedBy}</td>
                </tr>
              ))}
              {notClosed.map(till => (
                <tr key={till}>
                  <td style={ui.td}>{till}</td>
                  <td style={ui.td} colSpan={4}>
                    <span style={ui.pill('warn')}>Not closed</span>{' '}
                    <Link href={`/cash/count?kind=cash-out&till=${encodeURIComponent(till)}`} style={{ color: 'var(--color-accent-active)', fontWeight: 700 }}>Close {till}</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {tillCloses.length > 0 && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={ui.fieldLabel}>Day variance</span>
            <VarianceText variance={variance} rules={rules}
              explained={tillCloses.every(t => !!t.count.reason || toleranceOf(round2(t.counted - t.expected), rules) !== 'reason')} />
          </div>
        )}
      </section>

      <section style={ui.card} aria-labelledby="numbers-h">
        <h2 id="numbers-h" style={ui.h2}>The day in numbers</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
          <Figure label="Cash takings" value={money(takingsCash)} />
          <Figure label="Card takings" value={money(takingsCard)} />
          <Figure label="Joy of Pret" value={`${summary.joyItems} items, ${money(summary.joyValue)}`} />
          <Figure label="Waste" value={money(waste)} />
          <Figure label="Cancelled orders" value={`${cancels.length}, ${money(cancels.reduce((s, e) => s + e.value, 0))}`} />
          <Figure label="Item voids" value={money(summary.voids)} />
          <Figure label="Discounts" value={money(summary.discounts)} />
        </div>
      </section>

      <section style={ui.card} aria-labelledby="bank-h">
        <h2 id="bank-h" style={ui.h2}>Bankings</h2>
        <p style={ui.muted}>
          To bank: {money(bankTotal)} from the till closes{bankExpected !== bankTotal ? `, expected ${money(bankExpected)}` : ''}. Skims went in their own bags.
        </p>
        {todaysBags.length > 0 && (
          <ul className="row-list" style={ui.rowList}>
            {todaysBags.map(b => (
              <li key={b.bagNo} style={ui.listRow}>
                <span>{BAG_KIND_LABEL[b.kind]}{b.till ? `, ${b.till}` : ''}: bag {b.shownBagNo}{b.slipNo ? `, slip ${b.slipNo}` : ''}</span>
                <span style={{ fontVariantNumeric: 'tabular-nums' }}>{money(b.value)}</span>
              </li>
            ))}
          </ul>
        )}
        {looseLines.map((l, i) => (
          <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <label style={{ ...ui.field, flex: '1 1 160px' }}>
              <span style={ui.fieldLabel}>Takings bag {i + 1}, inner bag number</span>
              <input style={ui.input} inputMode="numeric" value={l.bagNo} placeholder="From the bag seal"
                onChange={e => setLines(prev => prev.map((x, j) => (j === i ? { ...x, bagNo: e.target.value.replace(/\D/g, '') } : x)))} />
            </label>
            <label style={{ ...ui.field, flex: '1 1 160px' }}>
              <span style={ui.fieldLabel}>Paying-in slip number</span>
              <input style={ui.input} inputMode="numeric" value={l.slipNo}
                onChange={e => setLines(prev => prev.map((x, j) => (j === i ? { ...x, slipNo: e.target.value.replace(/\D/g, '') } : x)))} />
            </label>
            <label style={{ ...ui.field, flex: '1 1 140px' }}>
              <span style={ui.fieldLabel}>Value</span>
              {i === lines.length - 1 ? (
                <span style={{ ...ui.input, display: 'flex', alignItems: 'center', background: 'var(--color-bg-surface)' }} aria-live="polite">
                  {money(lineValues[i])}{lines.length > 1 ? ' (remainder)' : ''}
                </span>
              ) : (
                <input style={ui.input} inputMode="decimal" value={l.value}
                  onChange={e => setLines(prev => prev.map((x, j) => (j === i ? { ...x, value: e.target.value.replace(/[^\d.]/g, '') } : x)))} />
              )}
            </label>
            {lines.length > 1 && (
              <button type="button" style={ui.ghostBtn} onClick={() => setLines(prev => prev.filter((_, j) => j !== i))}>Remove bag {i + 1}</button>
            )}
          </div>
        ))}
        {unbagged.length > 0 && lines.length < 2 && (
          <button type="button" style={{ ...ui.ghostBtn, alignSelf: 'flex-start' }}
            onClick={() => setLines(prev => [{ ...prev[0], value: String(round2(looseTotal / 2)) }, { bagNo: '', slipNo: '', value: '' }])}>
            Add a second bag
          </button>
        )}
      </section>

      <section style={ui.card} aria-labelledby="sign-h">
        <h2 id="sign-h" style={ui.h2}>Final sign-off</h2>
        {safeCounts < SAFE_COUNTS_PER_DAY && (
          <Notice tone="warn">
            The day can&apos;t close until the safe has been counted at least {SAFE_COUNTS_PER_DAY} times. {safeCounts} done today.{' '}
            <Link href="/cash/count?kind=safe-close" style={{ color: 'inherit', fontWeight: 700 }}>Count the safe</Link>
          </Notice>
        )}
        {incomplete.length > 0 && (
          <>
            <Notice tone="warn">
              {incomplete.length} {incomplete.length === 1 ? 'section is' : 'sections are'} incomplete: {incomplete.map(s => s.label).join(', ')}.
              Fix {incomplete.length === 1 ? 'it' : 'them'} above, or report to Audit and close.
            </Notice>
            <label style={ui.field}>
              <span style={ui.fieldLabel}>What is missing and why (goes to Audit)</span>
              <textarea style={{ ...ui.input, minHeight: 64 }} value={auditNote} onChange={e => setAuditNote(e.target.value)} />
            </label>
          </>
        )}
        <SignOff name={sign.name} />
        {tried && problems.length > 0 && (
          <div role="alert" style={{ color: 'var(--color-error)', fontSize: 13, lineHeight: 1.5 }}>
            {problems.map(p => <div key={p}>{p}</div>)}
          </div>
        )}
        <button type="button" style={{ ...ui.primaryBtn, alignSelf: 'flex-start' }} onClick={save}>
          {incomplete.length ? 'Report to Audit and close' : 'Authorise and close the day'}
        </button>
      </section>
      {dialog}
    </div>
  );
}

const timeLabel = (when: string) => hmLabel(minuteOf(when));

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, padding: '8px 10px', border: '1px solid var(--color-border-subtle)', borderRadius: 8 }}>
      <span style={ui.fieldLabel}>{label}</span>
      <span style={{ fontSize: 15, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{value}</span>
    </div>
  );
}
