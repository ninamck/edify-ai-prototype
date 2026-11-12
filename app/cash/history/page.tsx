'use client';

import { Fragment, useState } from 'react';
import * as ui from '@/components/Pret/supportCentreUi';
import { useCashShop } from '@/components/Pret/cash/useCashShop';
import CloseSummary from '@/components/Pret/cash/CloseSummary';
import { NoShop, VarianceText, downloadCsv } from '@/components/Pret/cash/CashUi';
import { HISTORY_DAYS, cashShop, dayLabel, dayPhrase, historySafeCounts, money, round2 } from '@/components/Pret/cashFixtures';
import {
  COUNT_KIND_LABEL, allBags, allCloses, allCollections, corrected, countedOf, dayOf, expectedForCount,
  timeOf, todaysCounts, toleranceOf,
} from '@/components/Pret/cashStore';

type View = 'bankings' | 'collections' | 'variances' | 'safe';
const VIEWS: { id: View; label: string }[] = [
  { id: 'bankings', label: 'Bankings' },
  { id: 'collections', label: 'Collections' },
  { id: 'variances', label: 'Variances' },
  { id: 'safe', label: 'Safe counts' },
];

type VarRow = { key: string; day: number; time: string; what: string; expected: number; counted: number; by: string };

export default function CashHistoryPage() {
  const cash = useCashShop();
  const { shop, rules, me } = cash;
  const [view, setView] = useState<View>('bankings');
  const [mode, setMode] = useState<'day' | 'week'>('week');
  const [day, setDay] = useState(-1);
  const [week, setWeek] = useState(0);
  const [openClose, setOpenClose] = useState<string | null>(null);
  const [flaggedOnly, setFlaggedOnly] = useState(false);

  if (!shop) return <NoShop />;
  const now = new Date();
  const [lo, hi] = mode === 'day' ? [day, day] : [-6 - week * 7, -week * 7];
  const inRange = (d: number) => d >= lo && d <= hi;
  const periodLabel = mode === 'day' ? dayLabel(day, now) : `${dayLabel(lo, now)} to ${dayPhrase(hi, now)}`;

  const closes = allCloses(shop.siteId, cash.closes, now).filter(c => inRange(c.day)).reverse();
  const bags = allBags(shop.siteId, cash.closes, cash.collections, cash.corrections, now);
  const collections = allCollections(shop.siteId, cash.collections).filter(c => inRange(dayOf(c.when, now))).reverse();
  const today = todaysCounts(cash.counts, shop.siteId, now);

  const varRows: VarRow[] = [
    ...allCloses(shop.siteId, cash.closes, now).flatMap(c =>
      c.tills.map(t => ({ key: `${c.id}-${t.till}`, day: c.day, time: timeOf(c.when), what: `Cash-out, ${t.till}`, expected: t.expected, counted: t.counted, by: t.countedBy })),
    ),
    ...historySafeCounts(cashShop(shop.siteId)!).map(s => ({
      key: s.id, day: s.day, time: timeOf(s.when), what: COUNT_KIND_LABEL[s.kind], expected: s.expected, counted: s.counted, by: `${s.countedBy}, ${s.checkedBy}`,
    })),
    ...today.filter(c => c.kind !== 'skim' && c.kind !== 'cash-out').flatMap(c => {
      const exp = expectedForCount(c, cash.counts, rules, now);
      if (!exp || exp.provisional) return [];
      return [{
        key: c.id, day: 0, time: timeOf(c.when), what: `${COUNT_KIND_LABEL[c.kind]}${c.till ? `, ${c.till}` : ''}`,
        expected: exp.amounts.GBP ?? 0, counted: corrected(c.id, 'counted', countedOf(c).GBP ?? 0, cash.corrections),
        by: `${c.countedBy}${c.checkedBy ? `, ${c.checkedBy}` : ''}`,
      }];
    }),
  ]
    .filter(r => inRange(r.day))
    .sort((a, b) => b.day - a.day || b.time.localeCompare(a.time));
  const variances = varRows.filter(r => round2(r.counted - r.expected) !== 0 && (!flaggedOnly || toleranceOf(r.counted - r.expected, rules) !== 'ok'));
  const safeRows = varRows.filter(r => r.what === COUNT_KIND_LABEL['safe-float'] || r.what === COUNT_KIND_LABEL.handover);

  const exportCsv = () => {
    const head = ['Shop', shop.name, 'Period', periodLabel];
    if (view === 'bankings') {
      downloadCsv(`bankings-${shop.siteId}.csv`, [head, ['Date', 'Cash takings', 'Banked', 'Inner bags', 'Charity', 'Charity slip', 'Variance', 'Closed by', 'Checked by'],
        ...closes.map(c => {
          const b = bags.filter(x => x.closeId === c.id);
          return [dayLabel(c.day, now), c.takingsCash.toFixed(2), b.filter(x => x.kind === 'takings').reduce((s, x) => s + x.value, 0).toFixed(2),
            b.map(x => x.shownBagNo).join(' '), (b.find(x => x.kind === 'charity')?.value ?? 0).toFixed(2), c.charity?.slipNo ?? '', c.variance.toFixed(2), c.by, c.checkedBy ?? ''];
        })]);
    } else if (view === 'collections') {
      downloadCsv(`collections-${shop.siteId}.csv`, [head, ['When', 'Outer bag', 'Inner bags', 'Value', 'Collector', 'Company', 'Handed over by', 'Witnessed by'],
        ...collections.map(c => [c.when, c.outerBag, c.bagNos.join(' '), c.value.toFixed(2), c.collector, c.company, c.handedOverBy, c.witnessedBy ?? ''])]);
    } else {
      const rows = view === 'variances' ? variances : safeRows;
      downloadCsv(`${view}-${shop.siteId}.csv`, [head, ['Date', 'Time', 'Count', 'Expected', 'Counted', 'Variance', 'Counted by, checked by'],
        ...rows.map(r => [dayLabel(r.day, now), r.time, r.what, r.expected.toFixed(2), r.counted.toFixed(2), round2(r.counted - r.expected).toFixed(2), r.by])]);
    }
  };

  return (
    <div style={ui.page} className="cash-print-root">
      <div>
        <h1 style={ui.h1}>Cash history at {shop.name}</h1>
        <p style={ui.lede}>
          Bankings, collections, variances and safe counts for the last {HISTORY_DAYS} days. Shops see their own; the Support Centre sees every shop.
        </p>
      </div>

      <section className="no-print" style={{ ...ui.card, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end' }} aria-label="Filters">
        <div role="tablist" aria-label="What to show" style={{ display: 'flex', gap: 4 }}>
          {VIEWS.map(v => (
            <button key={v.id} type="button" role="tab" aria-selected={view === v.id} onClick={() => setView(v.id)}
              style={{ ...ui.ghostBtn, ...(view === v.id ? { background: 'var(--color-accent-active)', color: 'var(--color-text-on-active)', border: '1px solid var(--color-accent-active)' } : {}) }}>
              {v.label}
            </button>
          ))}
        </div>
        <label style={ui.field}>
          <span style={ui.fieldLabel}>Period</span>
          <select style={ui.input} value={mode} onChange={e => setMode(e.target.value as 'day' | 'week')}>
            <option value="day">A day</option>
            <option value="week">A week</option>
          </select>
        </label>
        {mode === 'day' ? (
          <label style={ui.field}>
            <span style={ui.fieldLabel}>Day</span>
            <select style={ui.input} value={day} onChange={e => setDay(Number(e.target.value))}>
              {Array.from({ length: HISTORY_DAYS }, (_, i) => -i).map(d => <option key={d} value={d}>{dayLabel(d, now)}</option>)}
            </select>
          </label>
        ) : (
          <label style={ui.field}>
            <span style={ui.fieldLabel}>Week</span>
            <select style={ui.input} value={week} onChange={e => setWeek(Number(e.target.value))}>
              <option value={0}>Last 7 days</option>
              <option value={1}>The 7 days before</option>
            </select>
          </label>
        )}
        <button type="button" style={ui.ghostBtn} onClick={exportCsv}>Export CSV</button>
        <button type="button" style={ui.ghostBtn} onClick={() => window.print()}>Print</button>
      </section>

      <p style={ui.muted}>{periodLabel}</p>

      <section style={ui.card}>
        {view === 'bankings' && (
          closes.length === 0 ? <p style={ui.muted}>No days closed in this period.</p> : (
            <div style={{ overflowX: 'auto' }}>
              <table style={ui.table}>
                <thead>
                  <tr>
                    <th style={ui.th}>Day</th>
                    <th style={ui.thNum}>Cash takings</th>
                    <th style={ui.thNum}>Banked</th>
                    <th style={ui.th}>Inner bags</th>
                    <th style={ui.thNum}>Charity</th>
                    <th style={ui.th}>Variance</th>
                    <th style={ui.th}>Closed by</th>
                    <th style={ui.th}><span className="sr-only">Details</span></th>
                  </tr>
                </thead>
                <tbody>
                  {closes.map(c => {
                    const b = bags.filter(x => x.closeId === c.id);
                    const banked = round2(b.filter(x => x.kind === 'takings').reduce((s, x) => s + x.value, 0));
                    const open = openClose === c.id;
                    return (
                      <Fragment key={c.id}>
                        <tr>
                          <td style={ui.td}>{dayLabel(c.day, now)}</td>
                          <td style={ui.tdNum}>{money(c.takingsCash)}</td>
                          <td style={ui.tdNum}>{money(banked)}</td>
                          <td style={ui.td}>
                            {b.map(x => (
                              <div key={x.bagNo}>
                                {x.shownBagNo}{x.kind === 'charity' ? ' (charity)' : ''}{' '}
                                <span style={ui.muted}>{x.collectedBy ? `collected ${dayPhrase(dayOf(x.collectedBy.when, now), now)}` : 'in the safe'}</span>
                              </div>
                            ))}
                          </td>
                          <td style={ui.tdNum}>{money(b.find(x => x.kind === 'charity')?.value ?? 0)}</td>
                          <td style={ui.td}>
                            <VarianceText variance={c.variance} rules={rules} />
                            {c.missing.length > 0 && <div style={{ marginTop: 4 }}><span style={ui.pill('warn')}>Closed with tasks open</span></div>}
                          </td>
                          <td style={ui.td}>{c.by}</td>
                          <td style={ui.td}>
                            <button type="button" className="no-print" style={ui.ghostBtn} aria-expanded={open} onClick={() => setOpenClose(open ? null : c.id)}>
                              {open ? 'Hide' : 'Details'}
                            </button>
                          </td>
                        </tr>
                        {open && (
                          <tr>
                            <td colSpan={8} style={{ ...ui.td, background: 'var(--color-bg-surface)' }}>
                              <CloseSummary close={c} corrections={cash.corrections} onCorrect={x => cash.setCorrections(prev => [...prev, x])} team={shop.team} me={me.name} rules={rules} />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}

        {view === 'collections' && (
          collections.length === 0 ? <p style={ui.muted}>No collections in this period.</p> : (
            <table style={ui.table}>
              <thead>
                <tr>
                  <th style={ui.th}>Day</th>
                  <th style={ui.th}>Outer bag</th>
                  <th style={ui.th}>Inner bags</th>
                  <th style={ui.thNum}>Value</th>
                  <th style={ui.th}>Collector</th>
                  <th style={ui.th}>Handed over by, witnessed by</th>
                </tr>
              </thead>
              <tbody>
                {collections.map(c => (
                  <tr key={c.id}>
                    <td style={ui.td}>{dayLabel(dayOf(c.when, now), now)} {timeOf(c.when)}</td>
                    <td style={ui.td}>{c.outerBag}</td>
                    <td style={ui.td}>{c.bagNos.map(n => bags.find(b => b.bagNo === n)?.shownBagNo ?? n).join(', ')}</td>
                    <td style={ui.tdNum}>{money(c.value)}</td>
                    <td style={ui.td}>{c.collector}, {c.company}</td>
                    <td style={ui.td}>{c.handedOverBy}{c.witnessedBy ? `, ${c.witnessedBy}` : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        )}

        {(view === 'variances' || view === 'safe') && (
          <>
            {view === 'variances' && (
              <label className="no-print" style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
                <input type="checkbox" checked={flaggedOnly} onChange={e => setFlaggedOnly(e.target.checked)} />
                Only show variances over {money(rules.flagAt)}
              </label>
            )}
            {(view === 'variances' ? variances : safeRows).length === 0 ? (
              <p style={ui.muted}>{view === 'variances' ? 'No variances in this period.' : 'No safe counts in this period.'}</p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={ui.table}>
                  <thead>
                    <tr>
                      <th style={ui.th}>Day</th>
                      <th style={ui.th}>Count</th>
                      <th style={ui.thNum}>Expected</th>
                      <th style={ui.thNum}>Counted</th>
                      <th style={ui.th}>Variance</th>
                      <th style={ui.th}>Counted by, checked by</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(view === 'variances' ? variances : safeRows).map(r => (
                      <tr key={r.key}>
                        <td style={ui.td}>{dayLabel(r.day, now)} {r.time}</td>
                        <td style={ui.td}>{r.what}</td>
                        <td style={ui.tdNum}>{money(r.expected)}</td>
                        <td style={ui.tdNum}>{money(r.counted)}</td>
                        <td style={ui.td}><VarianceText variance={round2(r.counted - r.expected)} rules={rules} /></td>
                        <td style={ui.td}>{r.by}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
