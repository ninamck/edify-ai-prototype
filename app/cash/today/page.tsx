'use client';

import Link from 'next/link';
import { cashNow } from '@/components/Pret/cashClock';
import { Suspense, useState, type CSSProperties } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import * as ui from '@/components/Pret/supportCentreUi';
import { useCashShop } from '@/components/Pret/cash/useCashShop';
import {
  Corrected, CorrectionControl, CorrectionTrail, NoShop, Notice, Stat, VarianceText,
} from '@/components/Pret/cash/CashUi';
import { COLLECTION_COMPANY, WEEKDAY, dayPhrase, money, posEvents, round2, TENDER_LABEL, type Tender } from '@/components/Pret/cashFixtures';
import {
  COUNT_KIND_LABEL,
  REQUEST_LABEL,
  TASK_STATUS_LABEL,
  TASK_STATUS_PILL,
  cashTasksFor,
  corrected,
  countPlace,
  countedOf,
  dayOf,
  expectedForCount,
  exposureFor,
  isMovement,
  nowMinute,
  skimExpected,
  tillCountGbp,
  timeOf,
  tillDataTo,
  todaysCounts,
  toleranceOf,
  type CashTask,
} from '@/components/Pret/cashStore';
import { hmLabel } from '@/components/Pret/cashFixtures';
import { useDunkinCash, useOperatorCash, usePretProcess } from '@/components/Pret/cashOperators';
import { paidOutSummary, paidOutsFor, usePaidOutNotes } from '@/components/Pret/paidOuts';
import DunkinToday, { PaidOutStat } from '@/components/Pret/cash/DunkinToday';
import CashActions from '@/components/Pret/cash/CashActions';
import { useSetupValue } from '@/components/Pret/cashSetup';

const TASK_BTN: CSSProperties = {
  boxSizing: 'border-box', width: 156, minHeight: 44, padding: '0 12px', fontSize: 13, fontWeight: 700,
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', textDecoration: 'none', flexShrink: 0,
};

const SUBHEAD: CSSProperties = { margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: 0.4, textTransform: 'uppercase', color: 'var(--color-text-secondary)', fontFamily: 'var(--font-primary)' };

function TaskRow({ t, lead }: { t: CashTask; lead?: string }) {
  const done = t.status === 'done';
  const now = t.status === 'overdue' || t.status === 'due';
  return (
    <li style={{ ...ui.listRow, alignItems: 'center', flexWrap: 'wrap' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: '1 1 320px' }}>
        {now ? (
          <span style={{ ...ui.pill(TASK_STATUS_PILL[t.status]), minWidth: 84, textAlign: 'center' }}>{TASK_STATUS_LABEL[t.status]}</span>
        ) : (
          <span style={{ ...ui.muted, minWidth: 84, textAlign: 'center', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
            {done ? t.doneAt : lead ?? `By ${hmLabel(t.due)}`}
          </span>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <span style={{ fontWeight: 600, color: done ? 'var(--color-text-secondary)' : undefined }}>{t.label}</span>
          <span style={ui.muted}>
            {done ? t.doneBy : now ? `By ${hmLabel(t.due)}${t.detail ? `. ${t.detail}` : ''}` : t.detail}
          </span>
        </div>
      </div>
      {!done && (
        <Link href={t.href} style={{ ...(now ? { ...ui.primaryBtn, border: '1px solid transparent' } : ui.ghostBtn), ...TASK_BTN }}>
          {taskButton(t.id)}
        </Link>
      )}
    </li>
  );
}

function taskButton(id: string): string {
  if (id === 'close') return 'Close the day';
  if (id === 'collection') return 'Record collection';
  if (id === 'charity') return 'Bank it';
  if (id.startsWith('change-in-') || id.startsWith('payback-')) return 'Go to change';
  if (id.startsWith('skim-')) return 'Skim now';
  if (id.startsWith('cash-out-')) return 'Close till';
  return 'Count now';
}

export default function CashTodayPage() {
  return (
    <Suspense>
      <CashToday />
    </Suspense>
  );
}

function CashToday() {
  const cash = useCashShop();
  const params = useSearchParams();
  const operators = useOperatorCash();
  const dunkin = useDunkinCash();
  const pret = usePretProcess();
  const [notes] = usePaidOutNotes();
  const [showDone, setShowDone] = useState(false);
  const [todayView] = useSetupValue('today-view');
  const { shop, rules } = cash;
  if (!shop) return <NoShop />;
  if (dunkin) return <DunkinToday />;
  const paidOuts = paidOutSummary(paidOutsFor(shop, notes));

  const now = cashNow();
  const data = {
    counts: cash.counts, closes: cash.closes, collections: cash.collections, requests: cash.requests, rules, corrections: cash.corrections, changeOrders: cash.changeOrders,
  };
  const tasks = cashTasksFor(shop.siteId, data, now);
  const exposure = exposureFor(shop.siteId, data, now);
  const today = todaysCounts(cash.counts, shop.siteId, now);
  const lag = nowMinute(now) - Math.min(nowMinute(now), Math.max(0, tillDataTo(shop, now)));
  const saved = params.get('saved');
  const savedCount = saved ? cash.counts.find(c => c.id === saved) : undefined;
  const savedExpected = savedCount && (expectedForCount(savedCount, cash.counts, rules, now) ?? skimExpected(savedCount, cash.counts, rules, now))?.amounts.GBP;
  const savedTold = !!savedCount?.reason && savedExpected !== undefined && toleranceOf(tillCountGbp(savedCount) - savedExpected, rules) === 'reason';
  const closedNow = params.get('closed') === '1';
  const open = tasks.filter(t => t.status !== 'done');
  const nowTasks = tasks.filter(t => t.status === 'overdue' || t.status === 'due');
  const laterTasks = tasks.filter(t => t.status === 'later');
  const doneTasks = tasks.filter(t => t.status === 'done');
  // Until the first till is closed on Micros, the whole evening close is one row.
  const closeIds = (t: CashTask) => t.id.startsWith('cash-out-') || t.id === 'safe-close' || t.id === 'close';
  const tillCloses = tasks.filter(t => t.id.startsWith('cash-out-'));
  const firstEndOfDay = posEvents(shop).filter(e => e.kind === 'till-closed').map(e => e.minute).sort((a, b) => a - b)[0];
  const closeGroup = tillCloses.length > 0 && tillCloses.every(t => t.status === 'later') && firstEndOfDay !== undefined
    ? { from: firstEndOfDay, tills: tillCloses.length }
    : null;
  const laterShown = closeGroup ? laterTasks.filter(t => !closeIds(t)) : laterTasks;
  const laterRows = laterShown.length + (closeGroup ? 1 : 0);
  const requests = cash.requests.filter(r => r.siteId === shop.siteId && dayOf(r.when, now) >= -1);
  const nextCollection = (() => {
    for (let i = 0; i < 8; i += 1) {
      const d = new Date(now);
      d.setDate(d.getDate() + i);
      if (rules.collectionDays.includes(d.getDay())) return i === 0 ? 'today' : i === 1 ? 'tomorrow' : WEEKDAY[d.getDay()];
    }
    return 'not set';
  })();
  const safePct = exposure.total / exposure.limit;
  const safeCard = {
    value: `${money(exposure.total)} of ${money(exposure.limit)}`,
    sub: `Float ${money(exposure.safeFloat)}, bags ${money(exposure.bagsValue)}${exposure.skims ? `, skims ${money(exposure.skims)}` : ''}${exposure.movements ? `, ${pret ? 'Loomis change not paid back' : 'cash in and out'} ${money(exposure.movements)}` : ''}.${safePct > 1 ? ' Over the limit.' : safePct > 0.8 ? ' Near the limit.' : ''}`,
    warn: safePct > 0.8,
  };
  const bagsCard = {
    value: exposure.bags.length ? `${exposure.bags.length} bags waiting` : 'No bags waiting',
    sub: exposure.oldestDay !== undefined ? `Oldest ${-exposure.oldestDay} ${exposure.oldestDay === -1 ? 'day' : 'days'}.` : '',
    warn: exposure.oldestDay !== undefined && exposure.oldestDay <= -3,
  };
  const tillsCard = {
    value: `${shop.tills.length} ${shop.tills.length === 1 ? 'till' : 'tills'}`,
    sub: `Till data up to ${hmLabel(Math.max(0, tillDataTo(shop, now)))}, ${lag} minutes behind.${lag > 20 ? ' Expected cash updates when it arrives.' : ''}`,
    warn: lag > 20,
  };

  return (
    <div style={ui.page}>
      <div>
        <h1 style={ui.h1}>Cash today</h1>
      </div>

      {savedCount && (
        <Notice tone="good">
          Saved: {COUNT_KIND_LABEL[savedCount.kind]}{countPlace(savedCount) ? `, ${countPlace(savedCount)}` : ''} at {timeOf(savedCount.when)},{' '}
          {savedCount.managerSigned ? 'signed by' : 'counted by'} {savedCount.countedBy}
          {savedCount.checkedBy ? `${savedCount.managerSigned ? ', incoming manager ' : ' and checked by '}${savedCount.checkedBy}` : ''}
          {savedCount.witness ? `, witnessed by ${savedCount.witness}` : ''}.
          {savedCount.managerSigned && savedTold && ' Ops and Audit have been told.'}
        </Notice>
      )}
      {closedNow && <Notice tone="good">Day closed. Bags are in the safe for collection.</Notice>}
      {pret && safePct > 1 && (
        <Notice tone="warn">
          The safe holds {money(exposure.total)}, over its {money(exposure.limit)} limit. Edify has asked {COLLECTION_COMPANY} for an extra collection.
        </Notice>
      )}

      {requests.map(r => (
        <Notice key={r.id} tone="warn">
          <strong>{REQUEST_LABEL[r.kind]}</strong>, requested by {r.by} at {timeOf(r.when)}
          {r.forDay ? `, collector due ${dayPhrase(dayOf(r.forDay, now), now)}` : ''}. {r.note}
        </Notice>
      ))}

      {todayView === 'Actions' ? (
        <CashActions pret={pret} tills={tillsCard} safe={safeCard} bags={bagsCard} paidOutsToExplain={paidOuts.open.length} />
      ) : (
      <>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Stat label="Cash in the safe" value={safeCard.value} sub={safeCard.sub} tone={safeCard.warn ? 'warn' : 'neutral'} />
        <Stat
          label="Bags waiting for collection"
          value={exposure.bags.length ? `${exposure.bags.length} bags` : 'None'}
          sub={`${bagsCard.sub ? `${bagsCard.sub} ` : ''}Next collection ${nextCollection}.`}
          tone={bagsCard.warn ? 'warn' : 'neutral'}
        />
        <Stat label="Till data" value={`Up to ${hmLabel(Math.max(0, tillDataTo(shop, now)))}`} sub={lag > 20 ? `${lag} minutes behind. Expected cash updates when it arrives.` : `${lag} minutes behind.`} tone={tillsCard.warn ? 'warn' : 'neutral'} />
        {!pret && <PaidOutStat summary={paidOuts} />}
      </div>

      <section style={ui.card} aria-labelledby="tasks-h">
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <h2 id="tasks-h" style={ui.h2}>Tasks</h2>
          <span style={ui.muted}>
            {open.length ? `${nowTasks.length ? `${nowTasks.length} to do now` : 'Nothing to do now'}${laterRows ? `, ${laterRows} later today` : ''}` : 'All done'}
          </span>
        </div>

        <h3 style={SUBHEAD}>Now</h3>
        {nowTasks.length ? (
          <ul className="row-list" style={ui.rowList}>{nowTasks.map(t => <TaskRow key={t.id} t={t} />)}</ul>
        ) : <p style={ui.muted}>Nothing needs doing right now.</p>}

        {(laterTasks.length > 0) && (
          <>
            <h3 style={SUBHEAD}>Later today</h3>
            <ul className="row-list" style={ui.rowList}>
              {laterShown.map(t => <TaskRow key={t.id} t={t} />)}
              {closeGroup && (
                <TaskRow
                  t={{
                    id: 'close', status: 'later', due: closeGroup.from, href: '/cash/close', required: true,
                    label: 'Close the tills and the day',
                    detail: `As each till is closed on Micros: close ${closeGroup.tills === 1 ? 'the till' : `all ${closeGroup.tills} tills`}, count the safe, then close the day against the Z-read`,
                  }}
                  lead={`From ${hmLabel(closeGroup.from)}`}
                />
              )}
            </ul>
          </>
        )}

        {doneTasks.length > 0 && (
          <div>
            <button type="button" aria-expanded={showDone} onClick={() => setShowDone(v => !v)}
              style={{ ...SUBHEAD, background: 'none', border: 'none', padding: 0, minHeight: 44, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {showDone ? <ChevronDown size={16} aria-hidden /> : <ChevronRight size={16} aria-hidden />}
              Done ({doneTasks.length})
            </button>
            {showDone && <ul className="row-list" style={ui.rowList}>{doneTasks.map(t => <TaskRow key={t.id} t={t} />)}</ul>}
          </div>
        )}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link href="/cash/count?kind=handover" style={{ ...ui.ghostBtn, textDecoration: 'none' }}>{pret ? 'Handover safe count' : 'Handover count'}</Link>
          <Link href="/cash/count?kind=spot-check" style={{ ...ui.ghostBtn, textDecoration: 'none' }}>Spot check</Link>
          <Link href="/cash/count?kind=skim" style={{ ...ui.ghostBtn, textDecoration: 'none' }}>Skim</Link>
          {pret && (
            <>
              <Link href="/cash/count?kind=safe-check" style={{ ...ui.ghostBtn, textDecoration: 'none' }}>Took change from the safe</Link>
              <Link href="/cash/charity" style={{ ...ui.ghostBtn, textDecoration: 'none' }}>Charity banking</Link>
              <Link href="/cash/change" style={{ ...ui.ghostBtn, textDecoration: 'none' }}>Change</Link>
            </>
          )}
          {operators && (
            <>
              <Link href="/cash/count?kind=cash-out" style={{ ...ui.ghostBtn, textDecoration: 'none' }}>Early cash-out</Link>
              <Link href="/cash/movements" style={{ ...ui.ghostBtn, textDecoration: 'none' }}>Cash in or out</Link>
            </>
          )}
        </div>
      </section>
      </>
      )}

      <section style={ui.card} aria-labelledby="counts-h">
        <h2 id="counts-h" style={ui.h2}>Counts today</h2>
        {today.length === 0 ? (
          <p style={ui.muted}>No counts yet.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={ui.table}>
              <thead>
                <tr>
                  <th style={ui.th}>Time</th>
                  <th style={ui.th}>Count</th>
                  <th style={ui.thNum}>Counted</th>
                  <th style={ui.thNum}>Expected</th>
                  <th style={ui.th}>Variance</th>
                  <th style={ui.th}>Counted by</th>
                  <th style={ui.th}><span className="sr-only">Correct</span></th>
                </tr>
              </thead>
              <tbody>
                {today.map(c => {
                  const counted = countedOf(c);
                  const gbp = corrected(c.id, 'counted', counted.GBP ?? 0, cash.corrections);
                  const isCorr = gbp !== (counted.GBP ?? 0);
                  const exp = expectedForCount(c, cash.counts, rules, now) ?? skimExpected(c, cash.counts, rules, now);
                  const expGbp = exp?.amounts.GBP;
                  const floatLeft = c.kind === 'skim' ? c.tillFloat ?? 0 : 0;
                  const others = (Object.keys(counted) as Tender[]).filter(t => t !== 'GBP' && counted[t]);
                  return (
                    <tr key={c.id}>
                      <td style={ui.td}>{timeOf(c.when)}</td>
                      <td style={ui.td}>
                        {COUNT_KIND_LABEL[c.kind]}{countPlace(c) ? `, ${countPlace(c)}` : ''}
                        {c.category && <div style={ui.muted}>{c.category}</div>}
                        {c.reason && <div style={ui.muted}>{isMovement(c.kind) ? 'Note' : 'Reason'}: {c.reason}</div>}
                        <CorrectionTrail recordId={c.id} corrections={cash.corrections} />
                      </td>
                      <td style={ui.tdNum}>
                        <Corrected
                          show={c.kind === 'skim' ? `${money(gbp)} taken out` : c.kind === 'paid-out' ? `${money(gbp)} out` : c.kind === 'paid-in' || c.kind === 'change-in' ? `${money(gbp)} in` : money(gbp)}
                          isCorrected={isCorr}
                        />
                        {floatLeft > 0 && <div style={ui.muted}>Float {money(floatLeft)} left in</div>}
                        {others.map(t => (
                          <div key={t} style={ui.muted}>{TENDER_LABEL[t]} {money(counted[t] ?? 0, t)}</div>
                        ))}
                      </td>
                      <td style={ui.tdNum}>{expGbp === undefined ? '–' : money(expGbp)}</td>
                      <td style={ui.td}>
                        {expGbp === undefined ? (
                          <span style={ui.muted}>–</span>
                        ) : (
                          <VarianceText variance={round2(gbp + floatLeft - expGbp)} rules={rules} provisional={exp?.provisional} explained={!!c.reason} />
                        )}
                        {exp?.provisional && <div style={ui.muted}>Till data to {exp.dataTo}</div>}
                      </td>
                      <td style={ui.td}>
                        {c.countedBy}
                        {c.checkedBy && <div style={ui.muted}>{c.managerSigned ? 'Incoming manager:' : 'Checked by'} {c.checkedBy}</div>}
                        {c.witness && <div style={ui.muted}>Witness: {c.witness}</div>}
                      </td>
                      <td style={ui.td}>
                        <CorrectionControl
                          recordId={c.id}
                          field="counted"
                          label="Counted amount"
                          current={gbp}
                          kind="money"
                          people={shop.team}
                          me={cash.me.name}
                          onSave={corr => cash.setCorrections(prev => [...prev, corr])}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
