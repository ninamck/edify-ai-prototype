'use client';

import { cashNow } from '@/components/Pret/cashClock';
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import * as ui from '@/components/Pret/supportCentreUi';
import { useCashShop } from '@/components/Pret/cash/useCashShop';
import {
  Corrected, CorrectionControl, CorrectionTrail, NoShop, Notice, VarianceText,
} from '@/components/Pret/cash/CashUi';
import { COLLECTION_COMPANY, WEEKDAY, dayDate, dayLabel, dayPhrase, money, round2, TENDER_LABEL, type Tender } from '@/components/Pret/cashFixtures';
import {
  COUNT_KIND_LABEL,
  REQUEST_LABEL,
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
  tillsOf,
  todaysCounts,
  toleranceOf,
} from '@/components/Pret/cashStore';
import { hm, hmLabel } from '@/components/Pret/cashFixtures';
import { dunkinCashDue, useCashAudience, useDunkinCash, usePretProcess } from '@/components/Pret/cashOperators';
import { paidOutSummary, paidOutsFor, usePaidOutNotes } from '@/components/Pret/paidOuts';
import { SAFE_AT_OPENING, useSetupList, useSetupValue, useShopBanking } from '@/components/Pret/cashSetup';
import CashActions from '@/components/Pret/cash/CashActions';
import { useCloseProgress } from '@/components/Pret/cash/CloseFlow';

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
  const [audience] = useCashAudience();
  const dunkin = useDunkinCash();
  const pret = usePretProcess();
  const [notes] = usePaidOutNotes();
  const [paidOutsOn] = useSetupValue('paid-outs');
  const [change] = useSetupValue('change-in');
  const [charity] = useSetupValue('charity');
  const { collectorFor } = useShopBanking();
  const safeCounts = useSetupList('safe-counts');
  const progress = useCloseProgress();
  const { shop, rules } = cash;
  if (!shop || !progress) return <NoShop />;
  const collector = collectorFor(shop.siteId);
  const actionSetup = { paidOuts: paidOutsOn === 'on', safeCounts, change: change === 'on', charity: charity === 'on', collector };
  const paidOuts = paidOutSummary(paidOutsFor(shop, notes));

  const now = cashNow();
  const data = {
    counts: cash.counts, closes: cash.closes, collections: cash.collections, requests: cash.requests, rules, corrections: cash.corrections, changeOrders: cash.changeOrders,
  };
  const exposure = exposureFor(shop.siteId, data, now);
  const today = todaysCounts(cash.counts, shop.siteId, now);
  const lag = nowMinute(now) - Math.min(nowMinute(now), Math.max(0, tillDataTo(shop, now)));
  const saved = params.get('saved');
  const savedCount = saved ? cash.counts.find(c => c.id === saved) : undefined;
  const savedExpected = savedCount && (expectedForCount(savedCount, cash.counts, rules, now) ?? skimExpected(savedCount, cash.counts, rules, now))?.amounts.GBP;
  const savedTold = !!savedCount?.reason && savedExpected !== undefined && toleranceOf(tillCountGbp(savedCount) - savedExpected, rules) === 'reason';
  const closedNow = params.get('closed') === '1';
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
  const { waitingValue, last, sinceLast, late: depositLate, missedDay } = progress.deposit;
  const dataTo = Math.max(0, tillDataTo(shop, now));
  const safeCard = dunkin ? {
    value: `${money(round2(exposure.safeFloat + waitingValue))} of ${money(exposure.limit)}`,
    sub: `Float ${money(exposure.safeFloat)}, deposit waiting ${money(waitingValue)}.`,
    warn: (exposure.safeFloat + waitingValue) / exposure.limit > 0.8,
  } : {
    value: `${money(exposure.total)} of ${money(exposure.limit)}`,
    sub: `Float ${money(exposure.safeFloat)}, bags ${money(exposure.bagsValue)}${exposure.skims ? `, skims ${money(exposure.skims)}` : ''}${exposure.movements ? `, ${pret ? 'Loomis change not paid back' : 'cash in and out'} ${money(exposure.movements)}` : ''}.${safePct > 1 ? ' Over the limit.' : safePct > 0.8 ? ' Near the limit.' : ''}`,
    warn: safePct > 0.8,
  };
  const bagsCard = dunkin
    ? {
      value: waitingValue > 0 ? `${money(waitingValue)} to deposit` : 'Nothing to deposit',
      sub: `${last ? `Last deposit ${dayLabel(-(sinceLast ?? 0), now)}, ${money(last.value)}. ` : ''}Deposit days ${rules.collectionDays.map(d => WEEKDAY[d]).join(', ')}.`,
      warn: depositLate,
    }
    : {
      value: exposure.bags.length ? `${exposure.bags.length} bags waiting` : 'No bags waiting',
      sub: `${exposure.oldestDay !== undefined ? `Oldest ${-exposure.oldestDay} ${exposure.oldestDay === -1 ? 'day' : 'days'}. ` : ''}${collector ? 'Next collection' : 'Next bank day'} ${nextCollection}.`,
      warn: exposure.oldestDay !== undefined && exposure.oldestDay <= -3,
    };
  const minute = nowMinute(now);
  const opensAt = hm(shop.open);
  const openingDue = safeCounts.includes(SAFE_AT_OPENING) && minute >= opensAt - 60 && minute < opensAt + 90
    && !today.some(c => c.kind === 'safe-float');
  const afterClose = minute >= hm(shop.close);
  const drawerTills = shop.tills.filter(t => !shop.noDrawer?.includes(t));
  const tillsCounted = new Set(today.filter(c => c.kind === 'cash-out').flatMap(tillsOf));
  const tillsLeft = progress.close ? 0 : drawerTills.filter(t => !tillsCounted.has(t)).length;
  const oneTill = shop.tills.length === 1;
  const zRead = `Closed at ${shop.close}, ${oneTill ? 'Z-read' : 'Z-reads'} in.`;
  const tillData = `Till data up to ${hmLabel(dataTo)}, ${lag} minutes behind.${lag > 20 ? ' Expected cash updates when it arrives.' : ''}`;
  const tillsCard = dunkin
    ? afterClose
      ? { value: `${money(dunkinCashDue(shop, progress.todays, hm(shop.close)).due)} cash due`, sub: zRead, warn: false }
      : { value: `${money(dunkinCashDue(shop, progress.todays, dataTo).due)} cash due`, sub: `So far today. ${tillData}`, warn: lag > 20 }
    : afterClose
      ? {
        value: oneTill ? 'Till closed' : 'Tills closed',
        sub: audience === 'pub' ? zRead : `${zRead} ${drawerTills.length - tillsLeft} of ${drawerTills.length} counted.`,
        warn: false,
      }
      : { value: `${shop.tills.length} ${oneTill ? 'till' : 'tills'}`, sub: tillData, warn: lag > 20 };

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
      {closedNow && <Notice tone="good">Day closed. Bags are in the safe {collector ? 'for collection' : 'until they go to the bank'}.</Notice>}
      {dunkin && depositLate && (
        <Notice tone="warn">
          <strong>No bank deposit for {sinceLast} days.</strong> {missedDay !== undefined ? `${WEEKDAY[dayDate(missedDay, now).getDay()]}'s deposit was missed and ` : ''}
          {money(waitingValue)} is waiting. {shop.team[0]} got a reminder on their phone at 09:00.
        </Notice>
      )}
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

      <CashActions audience={audience} tills={tillsCard} safe={safeCard} bags={bagsCard} setup={actionSetup} paidOutsToExplain={paidOuts.open.length}
        openingDue={openingDue} tillsLeft={afterClose ? tillsLeft : undefined} />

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
