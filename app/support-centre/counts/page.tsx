'use client';

import { useState } from 'react';
import { ESTATE_SITES } from '@/components/Stock/fixtures';
import {
  COUNT_TASK_LABEL, fullCountDate, useCountPlan, useCountTasks, useSubmittedCounts, whenDate, whenLabel,
  type CountTask,
} from '@/components/Pret/countStore';
import SendCountCard from '@/components/Pret/SendCountCard';
import * as ui from '@/components/Pret/supportCentreUi';

function money(n: number): string {
  return `${n < 0 ? '−' : n > 0 ? '+' : ''}£${Math.abs(n).toFixed(2)}`;
}

function state(t: CountTask): 'done' | 'overdue' | 'open' {
  if (t.status === 'done') return 'done';
  return whenDate(t.dueAt).getTime() < Date.now() ? 'overdue' : 'open';
}

export default function CountTrackerPage() {
  const [tasks] = useCountTasks();
  const [submitted] = useSubmittedCounts();
  const [plan] = useCountPlan();
  const [shop, setShop] = useState<string | null>(null);
  const monthlyDue = fullCountDate(plan);

  const rows = ESTATE_SITES.map((site) => {
    const mine = tasks.filter((t) => t.siteId === site.siteId);
    const records = [...submitted.filter((r) => r.siteId === site.siteId), ...site.stocktakeHistory]
      .filter((r) => r.status !== 'in-progress')
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    const last = records[0];
    const monthly = submitted.find((r) => r.siteId === site.siteId && r.monthly);
    const monthlyState = !monthly
      ? 'Not done yet'
      : monthly.signedOff
        ? `Signed off by ${monthly.signedOff.by}`
        : monthly.status === 'needs-review'
          ? 'Counted, needs review'
          : 'Reviewed, not signed off';
    return {
      site,
      done: mine.filter((t) => state(t) === 'done').length,
      open: mine.filter((t) => state(t) === 'open').length,
      overdue: mine.filter((t) => state(t) === 'overdue').length,
      last,
      monthlyState,
      monthlyTone: !monthly ? 'neutral' : monthly.signedOff ? 'good' : 'warn',
      tasks: mine,
    };
  });

  const selected = rows.find((r) => r.site.siteId === shop);
  const totals = rows.reduce((t, r) => ({ open: t.open + r.open, overdue: t.overdue + r.overdue, done: t.done + r.done }), { open: 0, overdue: 0, done: 0 });

  return (
    <div style={ui.page}>
      <header>
        <h1 style={ui.h1}>Count tracker</h1>
        <p style={ui.lede}>
          Every shop&apos;s counts: what&apos;s done, what&apos;s late and what each count found. {totals.overdue} overdue, {totals.open} still to do
          and {totals.done} done across {rows.length} shops. Monthly full count due{' '}
          {monthlyDue.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}.
        </p>
      </header>

      <section style={ui.card} aria-label="Shops">
        <table style={ui.table}>
          <thead>
            <tr>
              <th scope="col" style={ui.th}>Shop</th>
              <th scope="col" style={ui.thNum}>Done</th>
              <th scope="col" style={ui.thNum}>To do</th>
              <th scope="col" style={ui.thNum}>Overdue</th>
              <th scope="col" style={ui.th}>Last count found</th>
              <th scope="col" style={ui.th}>Monthly full count</th>
              <th scope="col" style={ui.th}><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.site.siteId}>
                <td style={ui.td}><strong>{r.site.siteName}</strong></td>
                <td style={ui.tdNum}>{r.done}</td>
                <td style={ui.tdNum}>{r.open}</td>
                <td style={{ ...ui.tdNum, color: r.overdue ? 'var(--color-error)' : undefined, fontWeight: r.overdue ? 700 : 400 }}>{r.overdue}</td>
                <td style={ui.td}>
                  {r.last ? (
                    <>
                      {r.last.variancesFound} of {r.last.itemsCounted} lines off
                      {r.last.netVarianceValue !== undefined ? `, ${money(r.last.netVarianceValue)}` : ''}
                      <div style={ui.muted}>
                        {r.last.scope}{r.last.sectionName ? ` · ${r.last.sectionName}` : ''} by {r.last.counterName},{' '}
                        {new Date(r.last.date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}
                        {r.last.status === 'needs-review' ? ' · needs review' : ''}
                      </div>
                    </>
                  ) : 'No counts yet'}
                </td>
                <td style={ui.td}><span style={ui.pill(r.monthlyTone)}>{r.monthlyState}</span></td>
                <td style={ui.td}>
                  <button type="button" style={ui.ghostBtn} aria-expanded={shop === r.site.siteId} onClick={() => setShop(shop === r.site.siteId ? null : r.site.siteId)}>
                    {shop === r.site.siteId ? 'Hide counts' : 'See counts'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {selected && (
        <section style={ui.card} aria-labelledby="shop-counts">
          <h2 id="shop-counts" style={ui.h2}>{selected.site.siteName}: counts asked for</h2>
          {selected.tasks.length === 0 ? (
            <p style={ui.muted}>Nothing asked of this shop yet.</p>
          ) : (
            <ul className="row-list" style={ui.rowList}>
              {selected.tasks.map((t) => {
                const st = state(t);
                return (
                  <li key={t.id} style={{ ...ui.listRow, alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                        <span style={ui.pill('neutral')}>{COUNT_TASK_LABEL[t.kind]}</span>
                        <strong>{t.title}</strong>
                      </div>
                      <div style={{ ...ui.muted, marginTop: 2 }}>
                        From {t.raisedBy} · due {whenLabel(t.dueAt)} · {t.productIds.length} lines
                      </div>
                      {t.found && <div style={{ fontSize: 13, marginTop: 2 }}>Found: {t.found}</div>}
                    </div>
                    <span style={ui.pill(st === 'done' ? 'good' : st === 'overdue' ? 'bad' : 'warn')}>
                      {st === 'done' ? `Done by ${t.doneBy} ${whenLabel(t.doneAt ?? t.dueAt)}` : st === 'overdue' ? 'Overdue' : 'To do'}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <SendCountCard />
    </div>
  );
}
