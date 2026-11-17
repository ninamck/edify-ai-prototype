'use client';

import type { ReactNode } from 'react';
import { STATUS_COLOUR, useNarrow } from '@/components/Pret/briefing/BriefingKit';
import { firstName, teamAt } from '@/components/Pret/tasks/teams';
import { DAY, hm, toMin, type Plan, type PlanItem } from './planner';

const ink = 'var(--color-text-primary)';
const muted = 'var(--color-text-secondary)';
const bad = 'var(--color-error)';
const changed = 'var(--color-accent-mid)';

function dotColour(i: PlanItem): string {
  if (i.state === 'done') return 'var(--color-border-subtle)';
  if (i.state === 'late' || i.urgent) return bad;
  if (i.marks.length) return changed;
  return ink;
}

/** The shop's whole day on one strip: rushes, the plan, deliveries and who's on. */
export default function DayStrip({ plan, now, siteId, me }: { plan: Plan; now: number; siteId: string; me?: string }) {
  const narrow = useNarrow();
  const from = Math.floor(plan.open / 60) * 60;
  const to = Math.ceil(plan.close / 60) * 60;
  const x = (m: number) => `${((Math.min(Math.max(m, from), to) - from) / (to - from)) * 100}%`;
  const step = narrow ? 240 : 120;
  const ticks: number[] = [];
  for (let m = Math.ceil(from / step) * step; m <= to; m += step) ticks.push(m);

  const tasks = plan.items.filter(i => i.kind !== 'delivery' && i.at < DAY);
  const drops = plan.items.filter(i => i.kind === 'delivery');
  const people = teamAt(siteId)
    .filter(m => m.shift)
    .map(m => ({ name: m.name === me ? 'You' : firstName(m.name), mine: m.name === me, from: toMin(m.shift!.slice(0, 5)), to: toMin(m.shift!.slice(6)) }))
    .sort((a, b) => Number(b.mine) - Number(a.mine) || a.from - b.from);

  const summary = [
    `The day from ${hm(plan.open)} to ${hm(plan.close)}.`,
    ...plan.rushes.map(r => `${r.label} ${hm(r.from)} to ${hm(r.to)}.`),
    plan.shift ? `Your shift ${hm(plan.shift[0])} to ${hm(plan.shift[1])}.` : '',
    `${tasks.filter(t => t.state === 'done').length} of ${tasks.length} things done. It's ${hm(now)}.`,
  ].join(' ');

  const labelCol = 64;
  const row = (label: string, height: number, content: ReactNode, strong?: boolean) => (
    <div style={{ display: 'grid', gridTemplateColumns: `${labelCol}px 1fr`, gap: 10, alignItems: 'center', minHeight: height }}>
      <span style={{ fontSize: 12, fontWeight: strong ? 600 : 500, color: strong ? ink : muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span>
      <div style={{ position: 'relative', height }}>{content}</div>
    </div>
  );

  return (
    <div role="img" aria-label={summary}>
      <div aria-hidden style={{ position: 'relative' }}>
        <div style={{ position: 'absolute', left: labelCol + 10, right: 0, top: 0, bottom: 20, pointerEvents: 'none' }}>
          {plan.rushes.map(r => (
            <span key={r.label} style={{ position: 'absolute', left: x(r.from), width: `calc(${x(r.to)} - ${x(r.from)})`, top: 0, bottom: 0, background: 'var(--color-bg-hover)', borderRadius: 6 }} />
          ))}
          {ticks.map(t => <span key={t} style={{ position: 'absolute', left: x(t), top: 18, bottom: 0, width: 1, background: 'rgba(0,28,53,0.06)' }} />)}
          <span style={{ position: 'absolute', left: x(now), top: 14, bottom: -4, width: 2, marginLeft: -1, background: ink, borderRadius: 1, zIndex: 2 }} />
        </div>

        {row('', 18, plan.rushes.map(r => (
          <span key={r.label} style={{ position: 'absolute', left: x(r.from), width: `calc(${x(r.to)} - ${x(r.from)})`, top: 2, textAlign: 'center', fontSize: 11.5, fontWeight: 600, color: muted, whiteSpace: 'nowrap' }}>
            {narrow ? r.label.replace(' rush', '') : r.label}
          </span>
        )))}

        {row('Plan', 22, tasks.map(i => (
          <span
            key={i.id}
            title={`${hm(i.at)} ${i.title}`}
            style={{ position: 'absolute', left: x(i.at), top: 6, width: 10, height: 10, marginLeft: -5, borderRadius: '50%', background: dotColour(i), border: '2px solid #fff', boxSizing: 'content-box', zIndex: 1 }}
          />
        )), true)}

        {drops.length > 0 && row('Deliveries', 18, drops.map(i => (
          <span
            key={i.id}
            title={i.title}
            style={{ position: 'absolute', left: x(i.at), top: 4, width: 10, height: 10, marginLeft: -5, borderRadius: 2.5, background: STATUS_COLOUR[i.delivery ?? 'due'], border: i.delivery === 'due' ? '1.5px solid var(--color-border)' : 'none', boxSizing: 'border-box' }}
          />
        )))}

        <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {people.map(p => (
            <div key={p.name}>
              {row(p.name, 14, (
                <span style={{ position: 'absolute', left: x(p.from), width: `calc(${x(p.to)} - ${x(p.from)})`, top: 3, height: 8, borderRadius: 4, background: p.mine ? ink : 'var(--color-border-subtle)' }} />
              ), p.mine)}
            </div>
          ))}
        </div>

        {row('', 20, (
          <>
            {ticks.map(t => (
              <span key={t} style={{ position: 'absolute', left: x(t), top: 6, transform: 'translateX(-50%)', fontSize: 11.5, color: muted, fontVariantNumeric: 'tabular-nums' }}>{hm(t)}</span>
            ))}
          </>
        ))}
      </div>
      <div aria-hidden style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px', marginTop: 10, fontSize: 12, color: muted }}>
        {[['To do', ink], ['Changed by Edify', changed], ['Late', bad], ['Done', 'var(--color-border-subtle)']].map(([label, c]) => (
          <span key={label} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 9, height: 9, borderRadius: '50%', background: c }} />
            {label}
          </span>
        ))}
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 14, height: 9, borderRadius: 3, background: 'var(--color-bg-hover)', border: '1px solid var(--color-border-subtle)' }} />
          Busiest times
        </span>
      </div>
    </div>
  );
}
