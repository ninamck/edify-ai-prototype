'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import * as ui from '@/components/Pret/supportCentreUi';
import { CASH_OFFICE } from '@/components/Pret/people';
import CloseSummary from '@/components/Pret/cash/CloseSummary';
import { Notice, Stat, VarianceText, downloadCsv } from '@/components/Pret/cash/CashUi';
import {
  CASH_SHOPS, PROFILE_LABEL, at, dayLabel, dayPhrase, hmLabel, money, round2, type CashShop, type ShopProfile,
} from '@/components/Pret/cashFixtures';
import {
  COUNT_KIND_LABEL, REQUEST_LABEL, TASK_STATUS_LABEL, TASK_STATUS_PILL, alertsFor, allCloses, cashTasksFor, corrected,
  countedOf, dayOf, expectedForCount, exposureFor, newId, nowMinute, rulesFor, tillDataTo, timeOf, todaysCounts,
  toleranceOf, useCashCloses, useCashCollections, useCashCorrections, useCashCounts, useCashRequests, useRuleChanges,
  type CashRequest, type CashRequestKind,
} from '@/components/Pret/cashStore';

const STALE_AFTER = 20;

export default function SupportCentreCashPage() {
  return (
    <Suspense>
      <CashOverview />
    </Suspense>
  );
}

function CashOverview() {
  const router = useRouter();
  const params = useSearchParams();
  const [counts] = useCashCounts();
  const [closes] = useCashCloses();
  const [collections] = useCashCollections();
  const [corrections] = useCashCorrections();
  const [ruleChanges] = useRuleChanges();
  const [requests, setRequests] = useCashRequests();
  const [profile, setProfile] = useState<'all' | ShopProfile>('all');
  const [attentionOnly, setAttentionOnly] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const now = new Date();
  const selected = params.get('shop');

  const rows = CASH_SHOPS.map(shop => {
    const rules = rulesFor(shop.siteId, ruleChanges, now);
    const data = { counts, closes, collections, corrections, requests, rules };
    const tasks = cashTasksFor(shop.siteId, data, now);
    const exposure = exposureFor(shop.siteId, data, now);
    const alerts = alertsFor(shop, data, now);
    const overdue = tasks.filter(t => t.status === 'overdue');
    const handoversDue = tasks.filter(t => t.id.startsWith('handover-') && !t.id.includes('extra') && t.due <= nowMinute(now));
    const handoversDone = handoversDue.filter(t => t.status === 'done');
    const lag = shop.tillDataLagMin;
    const week = allCloses(shop.siteId, closes, now).filter(c => c.day >= -6);
    const material = week.filter(c => toleranceOf(c.variance, rules) === 'reason');
    const flags = [
      exposure.total > exposure.limit && 'Safe over limit',
      exposure.oldestDay !== undefined && exposure.oldestDay <= -3 && 'Bags waiting 3+ days',
      overdue.length > 0 && `${overdue.length} overdue`,
      handoversDone.length < handoversDue.length && 'Handover missing',
      lag > STALE_AFTER && 'Till data late',
      material.length > 0 && 'Large variance',
    ].filter(Boolean) as string[];
    return { shop, rules, tasks, exposure, alerts, overdue, handoversDue, handoversDone, lag, week, material, flags };
  });

  const visible = rows.filter(r => (profile === 'all' || r.shop.profile === profile) && (!attentionOnly || r.flags.length));
  const totalSafe = round2(rows.reduce((s, r) => s + r.exposure.total, 0));
  const bagsWaiting = rows.reduce((s, r) => s + r.exposure.bags.length, 0);
  const allAlerts = rows.flatMap(r => r.alerts.map(a => ({ ...a, shop: r.shop })));
  const drill = rows.find(r => r.shop.siteId === selected);

  const raise = (shop: CashShop, kind: CashRequestKind, note: string) => {
    const req: CashRequest = {
      id: newId('req'), siteId: shop.siteId, kind, note, by: CASH_OFFICE.name, when: now.toISOString(),
      forDay: kind === 'extra-collection' ? at(1, '09:00') : undefined,
    };
    setRequests(prev => [...prev, req]);
    setSent(`${REQUEST_LABEL[kind]} sent to ${shop.name}. It shows on the shop's cash tasks and day plan.`);
  };

  const exportCsv = () =>
    downloadCsv('estate-cash.csv', [
      ['Shop', 'Profile', 'Cash in safe', 'Safe limit', 'Bags waiting', 'Oldest bag (days)', 'Overdue tasks', 'Till data lag (min)', 'Large variances (7 days)', 'Needs attention'],
      ...visible.map(r => [r.shop.name, PROFILE_LABEL[r.shop.profile], r.exposure.total.toFixed(2), r.exposure.limit.toFixed(2), r.exposure.bags.length,
        r.exposure.oldestDay === undefined ? '' : -r.exposure.oldestDay, r.overdue.map(t => t.label).join('; '), r.lag, r.material.length, r.flags.join('; ')]),
    ]);

  return (
    <div style={ui.page}>
      <div>
        <h1 style={ui.h1}>Cash across the estate</h1>
        <p style={ui.lede}>
          Where cash is building up, which counts are late and where the numbers don&apos;t add up. Open a shop to see its day, ask for a recount or book an extra collection.
          Playing {CASH_OFFICE.name}, {CASH_OFFICE.role.toLowerCase()}.
        </p>
      </div>

      {sent && <Notice tone="good">{sent}</Notice>}

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Stat label="Cash in safes" value={money(totalSafe)} sub={`${rows.filter(r => r.exposure.total > r.exposure.limit).length} shops over their limit`} tone={rows.some(r => r.exposure.total > r.exposure.limit) ? 'bad' : 'neutral'} />
        <Stat label="Bags waiting for collection" value={String(bagsWaiting)} sub={`Oldest ${Math.max(0, ...rows.map(r => -(r.exposure.oldestDay ?? 0)))} days`} />
        <Stat label="Shops needing attention" value={`${rows.filter(r => r.flags.length).length} of ${rows.length}`} tone={rows.some(r => r.flags.length) ? 'warn' : 'good'} />
        <Stat label="Alerts this week" value={String(allAlerts.length)} sub="From fixed rules, not analysis" />
      </div>

      <section style={{ ...ui.card, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end' }} aria-label="Filters">
        <label style={ui.field}>
          <span style={ui.fieldLabel}>Shop type</span>
          <select style={ui.input} value={profile} onChange={e => setProfile(e.target.value as 'all' | ShopProfile)}>
            <option value="all">All shops</option>
            {(Object.keys(PROFILE_LABEL) as ShopProfile[]).map(p => <option key={p} value={p}>{PROFILE_LABEL[p]}</option>)}
          </select>
        </label>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, minHeight: 36 }}>
          <input type="checkbox" checked={attentionOnly} onChange={e => setAttentionOnly(e.target.checked)} />
          Only shops needing attention
        </label>
        <button type="button" style={ui.ghostBtn} onClick={exportCsv}>Export CSV</button>
      </section>

      <section style={ui.card}>
        <div style={{ overflowX: 'auto' }}>
          <table style={ui.table}>
            <thead>
              <tr>
                <th style={ui.th}>Shop</th>
                <th style={ui.thNum}>Cash in safe</th>
                <th style={ui.th}>Bags waiting</th>
                <th style={ui.th}>Counts today</th>
                <th style={ui.th}>Handovers</th>
                <th style={ui.th}>Till data</th>
                <th style={ui.th}>Variance, last 7 days</th>
                <th style={ui.th}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {visible.map(r => {
                const pct = r.exposure.total / r.exposure.limit;
                return (
                  <tr key={r.shop.siteId} style={selected === r.shop.siteId ? { background: 'var(--color-bg-hover)' } : undefined}>
                    <td style={ui.td}>
                      <strong>{r.shop.name}</strong>
                      <div style={ui.muted}>{PROFILE_LABEL[r.shop.profile]}, {r.shop.tills.length} tills</div>
                      {r.flags.length > 0 && <div style={{ ...ui.muted, color: 'var(--color-error)', marginTop: 2 }}>{r.flags.join(', ')}</div>}
                    </td>
                    <td style={ui.tdNum}>
                      {money(r.exposure.total)}
                      <div><span style={ui.pill(pct > 1 ? 'bad' : pct > 0.8 ? 'warn' : 'good')}>{pct > 1 ? 'Over' : pct > 0.8 ? 'Near' : 'Under'} {money(r.exposure.limit)}</span></div>
                    </td>
                    <td style={ui.td}>
                      {r.exposure.bags.length}
                      {r.exposure.oldestDay !== undefined && (
                        <div><span style={ui.pill(r.exposure.oldestDay <= -3 ? 'bad' : 'neutral')}>Oldest {-r.exposure.oldestDay} days</span></div>
                      )}
                    </td>
                    <td style={ui.td}>
                      {r.overdue.length ? <span style={ui.pill('bad')}>{r.overdue.length} overdue</span> : <span style={ui.pill('good')}>On time</span>}
                      {r.overdue.length > 0 && <div style={ui.muted}>{r.overdue.map(t => t.label).join(', ')}</div>}
                    </td>
                    <td style={ui.td}>
                      {r.handoversDue.length === 0 ? <span style={ui.muted}>None due yet</span> : (
                        <span style={ui.pill(r.handoversDone.length < r.handoversDue.length ? 'bad' : 'good')}>
                          {r.handoversDone.length} of {r.handoversDue.length} done
                        </span>
                      )}
                    </td>
                    <td style={ui.td}>
                      <span style={ui.pill(r.lag > STALE_AFTER ? 'warn' : 'good')}>{r.lag > STALE_AFTER ? `${r.lag} min late` : 'Up to date'}</span>
                      <div style={ui.muted}>To {hmLabel(Math.max(0, tillDataTo(r.shop, now)))}</div>
                    </td>
                    <td style={ui.td}>
                      {r.material.length ? (
                        <span style={ui.pill('bad')}>{r.material.length} over {money(r.rules.reasonAt)}</span>
                      ) : (
                        <span style={ui.pill('good')}>None over {money(r.rules.reasonAt)}</span>
                      )}
                      <div style={ui.muted}>Net {money(round2(r.week.reduce((s, c) => s + c.variance, 0)))}</div>
                    </td>
                    <td style={{ ...ui.td, whiteSpace: 'nowrap' }}>
                      <button type="button" style={ui.ghostBtn} aria-expanded={selected === r.shop.siteId}
                        onClick={() => router.push(selected === r.shop.siteId ? '/support-centre/cash' : `/support-centre/cash?shop=${r.shop.siteId}`)}>
                        {selected === r.shop.siteId ? 'Hide day' : 'Open day'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {drill && <ShopDay row={drill} counts={counts} closes={closes} corrections={corrections} requests={requests} raise={raise} />}

      <section style={ui.card} aria-labelledby="alerts-h">
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <h2 id="alerts-h" style={ui.h2}>Alerts</h2>
          <span style={ui.pill('neutral')}>CAS-020: Should, after the UK trial</span>
        </div>
        <p style={ui.muted}>
          Each alert comes from a fixed rule, listed with it. Edify flags the pattern; it doesn&apos;t judge intent. Pret&apos;s cash office decides whether to investigate.
        </p>
        {allAlerts.length === 0 ? <p style={ui.muted}>No alerts this week.</p> : (
          <ul className="row-list" style={ui.rowList}>
            {allAlerts.map(a => (
              <li key={a.id} style={{ ...ui.listRow, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: '1 1 360px' }}>
                  <span><strong>{a.shop.name}</strong>, {dayPhrase(a.day, now)}: {a.detail}</span>
                  <span style={ui.muted}>Rule: {a.rule}</span>
                </div>
                <span style={ui.pill(a.severity)}>{a.severity === 'bad' ? 'Look today' : 'Worth a look'}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

type Row = {
  shop: CashShop;
  rules: ReturnType<typeof rulesFor>;
  tasks: ReturnType<typeof cashTasksFor>;
  exposure: ReturnType<typeof exposureFor>;
  alerts: ReturnType<typeof alertsFor>;
};

function ShopDay({
  row, counts, closes, corrections, requests, raise,
}: {
  row: Row;
  counts: ReturnType<typeof useCashCounts>[0];
  closes: ReturnType<typeof useCashCloses>[0];
  corrections: ReturnType<typeof useCashCorrections>[0];
  requests: CashRequest[];
  raise: (shop: CashShop, kind: CashRequestKind, note: string) => void;
}) {
  const { shop, rules, tasks, exposure } = row;
  const now = new Date();
  const [note, setNote] = useState('');
  const today = todaysCounts(counts, shop.siteId, now);
  const lastClose = allCloses(shop.siteId, closes, now).at(-1);
  const open = requests.filter(r => r.siteId === shop.siteId && dayOf(r.when, now) === 0);
  const extraBooked = requests.some(r => r.siteId === shop.siteId && r.kind === 'extra-collection' && r.forDay && dayOf(r.forDay, now) >= 0);

  return (
    <section style={{ ...ui.card, border: '1px solid var(--color-border)' }} aria-labelledby="day-h">
      <h2 id="day-h" style={ui.h2}>{shop.name} today</h2>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <label style={{ ...ui.field, flex: '1 1 320px' }}>
          <span style={ui.fieldLabel}>Note for the shop</span>
          <input style={ui.input} value={note} onChange={e => setNote(e.target.value)} placeholder="What you want them to check" />
        </label>
        <button type="button" style={ui.primaryBtn} onClick={() => { raise(shop, 'recount-safe', note.trim() || 'Please recount the safe with a second person.'); setNote(''); }}>
          Ask for a safe recount
        </button>
        <button type="button" style={ui.ghostBtn} onClick={() => { raise(shop, 'spot-check', note.trim() || 'Please spot check a till.'); setNote(''); }}>
          Ask for a spot check
        </button>
        <button type="button" style={ui.ghostBtn} disabled={extraBooked}
          onClick={() => raise(shop, 'extra-collection', `${exposure.bags.length} bags worth ${money(exposure.bagsValue)} waiting. Collector booked for tomorrow morning.`)}>
          {extraBooked ? 'Extra collection booked' : 'Book an extra collection for tomorrow'}
        </button>
      </div>
      {open.length > 0 && (
        <p style={ui.muted}>Sent today: {open.map(r => `${REQUEST_LABEL[r.kind]} at ${timeOf(r.when)}`).join(', ')}.</p>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 style={{ ...ui.h2, fontSize: 14 }}>Cash tasks</h3>
          <ul className="row-list" style={ui.rowList}>
            {tasks.map(t => (
              <li key={t.id} style={ui.listRow}>
                <span>
                  {t.label}
                  <span style={{ ...ui.muted, display: 'block' }}>{t.status === 'done' ? `${t.doneAt}, ${t.doneBy}` : `By ${hmLabel(t.due)}`}</span>
                </span>
                <span style={ui.pill(TASK_STATUS_PILL[t.status])}>{TASK_STATUS_LABEL[t.status]}</span>
              </li>
            ))}
          </ul>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 style={{ ...ui.h2, fontSize: 14 }}>Counts so far</h3>
          {today.length === 0 ? <p style={ui.muted}>Nothing counted yet.</p> : (
            <table style={ui.table}>
              <thead>
                <tr>
                  <th style={ui.th}>Time</th>
                  <th style={ui.th}>Count</th>
                  <th style={ui.thNum}>Counted</th>
                  <th style={ui.th}>Variance</th>
                </tr>
              </thead>
              <tbody>
                {today.map(c => {
                  const gbp = corrected(c.id, 'counted', countedOf(c).GBP ?? 0, corrections);
                  const exp = expectedForCount(c, counts, rules, now);
                  return (
                    <tr key={c.id}>
                      <td style={ui.td}>{timeOf(c.when)}</td>
                      <td style={ui.td}>
                        {COUNT_KIND_LABEL[c.kind]}{c.till ? `, ${c.till}` : ''}
                        <div style={ui.muted}>{c.countedBy}{c.checkedBy ? `, ${c.checkedBy}` : ''}</div>
                      </td>
                      <td style={ui.tdNum}>{money(gbp)}</td>
                      <td style={ui.td}>
                        {exp ? <VarianceText variance={round2(gbp - (exp.amounts.GBP ?? 0))} rules={rules} provisional={exp.provisional} /> : <span style={ui.muted}>Skim</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          <h3 style={{ ...ui.h2, fontSize: 14, marginTop: 8 }}>Bags in the safe</h3>
          {exposure.bags.length === 0 ? <p style={ui.muted}>None.</p> : (
            <ul className="row-list" style={ui.rowList}>
              {exposure.bags.map(b => (
                <li key={b.bagNo} style={ui.listRow}>
                  <span>{b.shownBagNo} {b.kind === 'charity' ? '(charity)' : ''} <span style={ui.muted}>banked {dayPhrase(b.day, now)}</span></span>
                  <span style={{ fontVariantNumeric: 'tabular-nums' }}>{money(b.value)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {lastClose && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 style={{ ...ui.h2, fontSize: 14 }}>Last close: {dayLabel(lastClose.day, now)}</h3>
          <CloseSummary close={lastClose} corrections={corrections} team={shop.team} me={CASH_OFFICE.name} rules={rules} />
        </div>
      )}
    </section>
  );
}
