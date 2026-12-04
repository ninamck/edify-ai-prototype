'use client';

import { Fragment, useState } from 'react';
import { cashNow, useCashClock } from '@/components/Pret/cashClock';
import * as ui from '@/components/Pret/supportCentreUi';
import { CASH_OFFICE } from '@/components/Pret/people';
import { Notice, downloadCsv } from '@/components/Pret/cash/CashUi';
import { control } from '@/components/Pret/cash/DayRangePicker';
import { BAG_KIND_LABEL, CASH_SHOPS, dayDate, dayLabel, dayPhrase, money, signedMoney } from '@/components/Pret/cashFixtures';
import {
  dayOf, rulesFor, timeOf, useCashCloses, useCashCollections, useCashCorrections, useCashCounts, useChangeOrders, useRuleChanges,
} from '@/components/Pret/cashStore';
import {
  FINANCE_STEP_LABEL, MATCH_LABEL, changeCheckFor, matchRowsFor, nextSteps, useFinanceSteps, type MatchStatus,
} from '@/components/Pret/cashFinance';
import { useShopName } from '@/components/Pret/shopNames';

const NEEDS_WORK: MatchStatus[] = ['investigate', 'small', 'no-data'];
const PILL: Record<MatchStatus, 'warn' | 'neutral'> = {
  matched: 'neutral', investigate: 'warn', small: 'neutral', 'no-data': 'warn', 'in-transit': 'neutral', 'in-safe': 'neutral',
};

/** Finance (OTC): every shop's bankings matched to the bank, day by day. */
export default function CashFinancePage() {
  useCashClock();
  const [counts] = useCashCounts();
  const [closes] = useCashCloses();
  const [collections] = useCashCollections();
  const [corrections] = useCashCorrections();
  const [changeOrders] = useChangeOrders();
  const [ruleChanges] = useRuleChanges();
  const [steps, setSteps] = useFinanceSteps();
  const [showAll, setShowAll] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const nameOf = useShopName();
  const now = cashNow();

  const shops = CASH_SHOPS.map(shop => {
    const rules = rulesFor(shop.siteId, ruleChanges, now);
    const data = { counts, closes, collections, corrections, rules, changeOrders };
    return {
      shop: { ...shop, name: nameOf(shop.siteId, shop.name) }, rules,
      rows: matchRowsFor(shop, data, now), change: changeCheckFor(shop, data, now),
    };
  });
  const financeAt = shops[0]?.rules.financeAt ?? 50;
  const rows = shops.flatMap(s => s.rows.map(r => ({ ...r, shop: s.shop }))).sort((a, b) => b.day - a.day || a.shop.name.localeCompare(b.shop.name));
  const stepsFor = (id: string) => steps.filter(s => s.rowId === id);
  const resolved = (r: (typeof rows)[number]) => NEEDS_WORK.includes(r.status) && nextSteps(r.status, stepsFor(r.id).map(s => s.step)).length === 0;
  const toDo = rows.filter(r => NEEDS_WORK.includes(r.status) && !resolved(r));
  const shown = showAll ? rows : rows.filter(r => NEEDS_WORK.includes(r.status));
  const count = (s: MatchStatus) => rows.filter(r => r.status === s).length;

  const exportSummary = () =>
    downloadCsv(`banking-summary-${dayDate(0, now).toISOString().slice(0, 10)}.csv`, [
      ['Shop', 'Banking date', 'Bag', 'Type', 'Paying-in slip', 'Edify amount', 'Bank amount', 'In the bank', 'Status'],
      ...rows.flatMap(r => r.bags.map(b => [
        r.shop.name, dayDate(r.day, now).toLocaleDateString('en-GB'), b.shownBagNo, BAG_KIND_LABEL[b.kind], b.slipNo ?? '', b.value.toFixed(2),
        b.bank ? b.bank.amount.toFixed(2) : '', b.bank ? dayDate(b.bank.landedDay, now).toLocaleDateString('en-GB') : '', MATCH_LABEL[r.status],
      ])),
    ]);
  const exportBlackline = () =>
    downloadCsv(`blackline-import-${dayDate(0, now).toISOString().slice(0, 10)}.csv`, [
      ['Account', 'Transaction date', 'Reference', 'Amount', 'Location', 'Description'],
      ...rows.flatMap(r => r.bags.filter(b => b.bank).map(b => [
        'Cash in transit', dayDate(r.day, now).toLocaleDateString('en-GB'), b.slipNo ?? b.shownBagNo, b.value.toFixed(2), r.shop.siteId,
        `${BAG_KIND_LABEL[b.kind]} bag ${b.shownBagNo}`,
      ])),
    ]);

  return (
    <div style={ui.page}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <h1 style={ui.h1}>Bank matching</h1>
        <div role="group" aria-label="Filter and export" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <label style={{ ...control, gap: 8 }}>
            <input type="checkbox" checked={showAll} onChange={e => setShowAll(e.target.checked)} style={{ width: 16, height: 16, margin: 0, accentColor: 'var(--color-accent-active)' }} />
            Show matched days
          </label>
          <button type="button" style={control} onClick={exportSummary}>Banking Summary</button>
          <button type="button" style={control} onClick={exportBlackline}>Blackline import</button>
        </div>
      </div>

      {sent && <Notice tone="good">{sent}</Notice>}

      <dl style={{
        ...ui.card, padding: 0, margin: 0, overflow: 'hidden', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: 1, background: 'var(--color-border-subtle)',
      }}>
        {[
          { label: 'Days to follow up', value: String(toDo.length), note: 'Under the threshold, or not in NetSuite' },
          { label: 'Sent to Audit', value: String(count('investigate')), note: `${money(financeAt)} or more out at the bank` },
          { label: 'Not in NetSuite', value: String(count('no-data')), note: 'Raise an incident with the data team' },
          { label: 'Matched', value: String(count('matched')), note: `Shop days in the last 2 weeks` },
          { label: 'With Loomis or in the safe', value: String(count('in-transit') + count('in-safe')), note: 'Not due in the bank yet' },
        ].map(c => (
          <div key={c.label} style={{ background: '#ffffff', padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 4 }}>
            <dt style={{ ...ui.muted, fontSize: 13 }}>{c.label}</dt>
            <dd style={{ margin: 0, fontSize: 22, fontWeight: 700, lineHeight: 1.2 }}>{c.value}</dd>
            <dd style={{ ...ui.muted, margin: 0, fontSize: 12, lineHeight: 1.4 }}>{c.note}</dd>
          </div>
        ))}
      </dl>

      <section style={ui.card} aria-labelledby="days-h">
        <h2 id="days-h" style={ui.h2}>Shop bankings against the bank</h2>
        <p style={ui.muted}>
          A day {money(financeAt)} or more out goes to Audit automatically. Under {money(financeAt)}: the OTC manager decides. Charity bags aren&apos;t matched: the shop records the bagged total and the bank&apos;s count stands.
        </p>
        {shown.length === 0 ? <p style={ui.muted}>Nothing to follow up.</p> : (
          <div style={{ overflowX: 'auto' }}>
            <table style={ui.table}>
              <thead>
                <tr>
                  <th style={ui.th}>Banked</th>
                  <th style={ui.th}>Shop</th>
                  <th style={ui.thNum}>Edify</th>
                  <th style={ui.thNum}>Bank</th>
                  <th style={ui.th}>Status</th>
                  <th style={ui.th}>Next step</th>
                </tr>
              </thead>
              <tbody>
                {shown.map(r => {
                  const done = stepsFor(r.id);
                  const next = nextSteps(r.status, done.map(s => s.step));
                  const isOpen = open === r.id;
                  return (
                    <Fragment key={r.id}>
                      <tr>
                        <td style={ui.td}>{dayLabel(r.day, now)}</td>
                        <td style={ui.td}><strong>{r.shop.name}</strong></td>
                        <td style={ui.tdNum}>{money(r.edify)}</td>
                        <td style={ui.tdNum}>
                          {r.status === 'no-data' || r.status === 'in-safe' || r.status === 'in-transit' ? <span style={ui.muted}>–</span> : money(r.bank)}
                        </td>
                        <td style={ui.td}>
                          <span style={ui.pill(PILL[r.status])}>{MATCH_LABEL[r.status]}</span>
                          {(r.status === 'investigate' || r.status === 'small') && <div style={ui.muted}>{signedMoney(r.difference)} at the bank</div>}
                          {r.status === 'in-transit' && r.dueDay !== undefined && <div style={ui.muted}>Due {dayPhrase(r.dueDay, now)}</div>}
                        </td>
                        <td style={ui.td}>
                          {r.status === 'investigate' && <div style={{ fontSize: 13 }}>Audit has it. Nothing for Finance to do.</div>}
                          {done.map(s => (
                            <div key={s.step} style={{ fontSize: 13 }}>{FINANCE_STEP_LABEL[s.step]} <span style={ui.muted}>({s.by}, {timeOf(s.when)})</span></div>
                          ))}
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: done.length ? 4 : 0 }}>
                            {next.map(step => (
                              <button key={step} type="button" style={control} onClick={() => {
                                const ids = step === 'incident' ? rows.filter(x => x.siteId === r.siteId && x.status === 'no-data').map(x => x.id) : [r.id];
                                setSteps(prev => [...prev, ...ids.map(rowId => ({ rowId, step, by: CASH_OFFICE.name, when: now.toISOString() }))]);
                                setSent(`${r.shop.name}, ${dayPhrase(r.day, now)}: ${FINANCE_STEP_LABEL[step].toLowerCase()}.`);
                              }}>
                                {FINANCE_STEP_LABEL[step]}
                              </button>
                            ))}
                            <button type="button" style={{ ...control, border: 'none' }} aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.id)}>
                              {isOpen ? 'Hide bags' : `${r.bags.length} ${r.bags.length === 1 ? 'bag' : 'bags'}`}
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr>
                          <td colSpan={6} style={{ ...ui.td, background: 'var(--color-bg-surface)' }}>
                            <table style={ui.table}>
                              <thead>
                                <tr>
                                  <th style={ui.th}>Bag</th>
                                  <th style={ui.th}>Paying-in slip</th>
                                  <th style={ui.thNum}>Edify</th>
                                  <th style={ui.thNum}>Bank</th>
                                  <th style={ui.th}>Where</th>
                                </tr>
                              </thead>
                              <tbody>
                                {r.bags.map(b => (
                                  <tr key={b.bagNo}>
                                    <td style={ui.td}>{BAG_KIND_LABEL[b.kind]}{b.till ? `, ${b.till}` : ''}: {b.shownBagNo}</td>
                                    <td style={ui.td}>{b.slipNo ?? <span style={ui.muted}>None</span>}</td>
                                    <td style={ui.tdNum}>{money(b.value)}</td>
                                    <td style={ui.tdNum}>{b.bank ? money(b.bank.amount) : <span style={ui.muted}>–</span>}</td>
                                    <td style={ui.td}>
                                      {b.bank ? `In the bank ${dayPhrase(b.bank.landedDay, now)}` : b.collectedBy ? `With Loomis since ${dayPhrase(dayOf(b.collectedBy.when, now), now)}` : 'In the shop safe'}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section style={ui.card} aria-labelledby="change-h">
        <h2 id="change-h" style={ui.h2}>Loomis change debits this week</h2>
        <p style={ui.muted}>Loomis debits the change it delivers. Each shop&apos;s paybacks should cover it.</p>
        <table style={ui.table}>
          <thead>
            <tr>
              <th style={ui.th}>Shop</th>
              <th style={ui.thNum}>Debit</th>
              <th style={ui.thNum}>Paid back</th>
              <th style={ui.thNum}>Difference</th>
              <th style={ui.th}>Next step</th>
            </tr>
          </thead>
          <tbody>
            {shops.filter(s => s.change).map(({ shop, change }) => (
              <tr key={shop.siteId}>
                <td style={ui.td}><strong>{shop.name}</strong></td>
                <td style={ui.tdNum}>{money(change!.debit)}</td>
                <td style={ui.tdNum}>{money(change!.payback)}</td>
                <td style={ui.tdNum}>{change!.difference > 0 ? <span style={ui.pill(change!.difference > financeAt ? 'warn' : 'neutral')}>{money(change!.difference)}</span> : money(0)}</td>
                <td style={ui.td}>{change!.advice}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
