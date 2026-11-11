'use client';

import { useState } from 'react';
import type { StocktakeLine, StocktakeRecord } from '@/components/Stock/status';
import {
  COUNT_TASK_LABEL, fullCountDate, useCountPlan, whenDate, whenLabel,
  type CountTask, type SubmittedCount,
} from './countStore';
import { card, ghostBtn, h2, muted, pill, primaryBtn, table, td, tdNum, th, thNum } from './supportCentreUi';

function money(n: number): string {
  return `${n < 0 ? '−' : n > 0 ? '+' : ''}£${Math.abs(n).toFixed(2)}`;
}

function qty(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

/** Counts the shop has been asked to do, from Edify or the Support Centre. */
export function CountTasksPanel({ tasks, onStart }: { tasks: CountTask[]; onStart: (task: CountTask) => void }) {
  const open = tasks.filter((t) => t.status === 'open');
  const done = tasks.filter((t) => t.status === 'done');
  if (tasks.length === 0) return null;
  return (
    <section style={card} aria-labelledby="count-tasks">
      <div>
        <h2 id="count-tasks" style={h2}>Counts to do</h2>
        <p style={muted}>Raised by Edify when stock looks wrong, or sent by the Support Centre. Each one opens a count of just those lines.</p>
      </div>
      {open.length === 0 && <p style={muted}>Nothing to count right now.</p>}
      <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {open.map((t) => {
          const overdue = whenDate(t.dueAt).getTime() < Date.now();
          return (
            <li key={t.id} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', justifyContent: 'space-between', padding: '10px 12px', border: '1px solid var(--color-border-subtle)', borderRadius: 10 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span style={pill('neutral')}>{COUNT_TASK_LABEL[t.kind]}</span>
                  <strong style={{ fontSize: 14 }}>{t.title}</strong>
                  <span style={pill(overdue ? 'bad' : 'warn')}>{overdue ? 'Overdue' : 'Due'} {whenLabel(t.dueAt)}</span>
                </div>
                <p style={{ ...muted, marginTop: 4, fontSize: 13 }}>{t.why}</p>
                <p style={{ ...muted, marginTop: 2 }}>
                  {t.productIds.length} {t.productIds.length === 1 ? 'line' : 'lines'} · raised by {t.raisedBy} {whenLabel(t.raisedAt)}
                </p>
              </div>
              <button type="button" style={primaryBtn} onClick={() => onStart(t)}>Start count</button>
            </li>
          );
        })}
      </ul>
      {done.length > 0 && (
        <p style={muted}>
          Done: {done.map((t) => `${t.title} (${t.doneBy}, ${whenLabel(t.doneAt ?? t.dueAt)}${t.found ? `: ${t.found}` : ''})`).join(' · ')}
        </p>
      )}
    </section>
  );
}

function varianceRows(lines: StocktakeLine[]) {
  return lines
    .map((l) => {
      const diff = l.countedQty - l.theoreticalAtCount;
      return { line: l, diff, value: diff * (l.unitPrice ?? 0) };
    })
    .filter((r) => Math.abs(r.diff) >= 0.01)
    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
}

/** The latest count with its biggest variances, and the monthly sign-off. */
export function LatestCountPanel({
  records,
  submitted,
  onSignOff,
  onOpen,
}: {
  records: StocktakeRecord[];
  submitted: SubmittedCount[];
  onSignOff: (id: string) => void;
  onOpen: (id: string) => void;
}) {
  const [plan] = useCountPlan();
  const [showAll, setShowAll] = useState(false);
  const latest = records
    .filter((r) => (r.lines?.length ?? 0) > 0 && r.status !== 'in-progress')
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
  const monthly = submitted.find((r) => r.monthly && r.status === 'completed');
  const monthlyDue = fullCountDate(plan);

  return (
    <section style={card} aria-labelledby="latest-count">
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div>
          <h2 id="latest-count" style={h2}>Biggest differences from the last count</h2>
          {latest ? (
            <p style={muted} suppressHydrationWarning>
              {latest.scope}{latest.sectionName ? ` · ${latest.sectionName}` : ''} by {latest.counterName},{' '}
              {new Date(latest.date).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
              {' · '}{latest.variancesFound} of {latest.itemsCounted} lines off{latest.netVarianceValue !== undefined ? ` · ${money(latest.netVarianceValue)}` : ''}
            </p>
          ) : (
            <p style={muted}>No count with line detail yet.</p>
          )}
        </div>
        {latest?.status === 'needs-review' && (
          <button type="button" style={primaryBtn} onClick={() => onOpen(latest.id)}>Review it</button>
        )}
      </div>

      {latest && <VarianceTable lines={latest.lines ?? []} showAll={showAll} onToggle={() => setShowAll((v) => !v)} />}

      <div style={{ borderTop: '1px solid var(--color-border-subtle)', paddingTop: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        {monthly ? (
          monthly.signedOff ? (
            <p style={{ ...muted, fontSize: 13 }}>
              <span style={pill('good')}>Signed off</span> Monthly full count signed off by {monthly.signedOff.by},{' '}
              {new Date(monthly.signedOff.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}.
            </p>
          ) : (
            <>
              <p style={{ ...muted, fontSize: 13 }}>
                This month&apos;s full count is reviewed. Sign it off so the Support Centre can close the month.
              </p>
              <button type="button" style={primaryBtn} onClick={() => onSignOff(monthly.id)}>Sign off full count</button>
            </>
          )
        ) : (
          <p style={{ ...muted, fontSize: 13 }}>
            Monthly full count due {monthlyDue.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}, finished within {plan.windowHours} hours.
          </p>
        )}
      </div>
    </section>
  );
}

function VarianceTable({ lines, showAll, onToggle }: { lines: StocktakeLine[]; showAll: boolean; onToggle: () => void }) {
  const rows = varianceRows(lines);
  if (rows.length === 0) return <p style={muted}>Every line matched what Edify expected.</p>;
  const shown = rows.slice(0, showAll ? 40 : 10);
  return (
    <>
      <table style={table}>
        <thead>
          <tr>
            <th scope="col" style={th}>Product</th>
            <th scope="col" style={thNum}>Counted</th>
            <th scope="col" style={thNum}>Expected</th>
            <th scope="col" style={thNum}>Difference</th>
            <th scope="col" style={thNum}>Value</th>
          </tr>
        </thead>
        <tbody>
          {shown.map(({ line, diff, value }) => (
            <tr key={line.id}>
              <td style={td}>{line.itemName}</td>
              <td style={tdNum}>{qty(line.countedQty)} {line.stockUnit}</td>
              <td style={tdNum}>{qty(line.theoreticalAtCount)} {line.stockUnit}</td>
              <td style={{ ...tdNum, color: diff < 0 ? 'var(--color-error)' : 'var(--color-success)', fontWeight: 600 }}>
                {diff > 0 ? '+' : '−'}{qty(Math.abs(diff))}
              </td>
              <td style={tdNum}>{money(value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > 10 && (
        <button type="button" style={{ ...ghostBtn, alignSelf: 'flex-start' }} onClick={onToggle}>
          {showAll ? 'Show top 10' : `Show top ${Math.min(40, rows.length)}`}
        </button>
      )}
    </>
  );
}
