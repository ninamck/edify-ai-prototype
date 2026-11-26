import { Gauge, Truck } from 'lucide-react';
import { hm } from '@/components/Pret/dayplan/planner';
import type { KitchenNow, TvScreen } from './kitchenTvData';
import type { ZoneSize } from './tvDayparts';
import { C, T, LABEL, NUM, Panel, Status, Bar, n, type Tone } from './tvTheme';

/** Team figures only. Who is slow on what stays on the manager's productivity page. */
function pace(k: KitchenNow): { tone: Tone; text: string } {
  if (k.done === 0) return { tone: 'quiet', text: 'Not started' };
  if (k.total > 0 && k.done >= k.total) return { tone: 'good', text: 'All done' };
  if (k.onPlan) return { tone: 'good', text: 'On plan' };
  const m = Math.abs(k.minutesAhead);
  return k.minutesAhead > 0 ? { tone: 'good', text: `${m} min ahead` } : { tone: 'watch', text: `${m} min behind` };
}

export default function KitchenPace({ screen, size }: { screen: TvScreen; size: ZoneSize }) {
  const k = screen.kitchen;
  const p = pace(k);
  const uplh = k.uplhToday != null && k.done >= 5 ? k.uplhToday : null;
  const hub = k.nextHubRun ? `Hub run to ${k.nextHubRun.to} leaves ${k.nextHubRun.leaves}` : `Tomorrow's first Hub run leaves ${k.firstRunTomorrow}`;

  const headline = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
      <span style={{ ...NUM, fontSize: size === 'compact' ? T.title + 8 : T.num }}>
        {k.done}
        <span style={{ fontSize: size === 'compact' ? T.body : T.bodyL, color: C.muted, fontWeight: 700 }}> of {k.total}</span>
      </span>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span style={{ fontSize: T.label, fontWeight: 600, color: C.text2 }}>{k.finished ? 'batches done today' : 'batches done'}</span>
        <Status tone={p.tone}>{p.text}</Status>
      </div>
    </div>
  );

  if (size === 'compact') {
    const run = k.runs.find(r => r.done < r.total) ?? k.runs[k.runs.length - 1];
    const showRun = run && screen.part.rush && screen.alerts.length === 0;
    return (
      <Panel
        title="Kitchen"
        icon={<Gauge size={34} />}
        dense
        aside={<span style={{ fontSize: T.label, fontWeight: 600, color: C.text2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{hub}</span>}
        style={{ flex: 1 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 22, minWidth: 0 }}>
          <span style={{ ...NUM, fontSize: T.title + 8, flexShrink: 0 }}>
            {k.done}
            <span style={{ fontSize: T.body, color: C.muted }}> of {k.total}</span>
          </span>
          <span style={{ fontSize: T.label, fontWeight: 600, color: C.text2, whiteSpace: 'nowrap' }}>batches</span>
          <Status tone={p.tone}>{p.text}</Status>
        </div>
        {showRun && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: T.label, fontWeight: 700 }}>
              <span>
                {run.label} run <span style={{ color: C.muted, fontWeight: 600 }}>{hm(run.from)} to {hm(run.to)}</span>
              </span>
              <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                {run.done} of {run.total}
              </span>
            </div>
            <Bar value={run.done} total={run.total} colour={run.done === run.total ? C.green : C.text2} />
          </div>
        )}
      </Panel>
    );
  }

  return (
    <Panel
      title="Kitchen"
      icon={<Gauge size={34} />}
      aside={
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, fontSize: T.label, fontWeight: 600, color: C.text2, whiteSpace: 'nowrap' }}>
          <Truck size={30} aria-hidden /> {hub}
        </span>
      }
      style={{ flex: 1, borderColor: size === 'hero' ? C.green : C.border }}
    >
      {headline}
      <div style={{ display: 'grid', gridTemplateColumns: size === 'hero' ? '1fr 1fr' : '1fr', gap: 28, minHeight: 0 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {k.runs.map(r => (
            <div key={r.label} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: T.label, fontWeight: 700 }}>
                <span>
                  {r.label} run <span style={{ color: C.muted, fontWeight: 600 }}>{hm(r.from)} to {hm(r.to)}</span>
                </span>
                <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {r.done} of {r.total}
                </span>
              </div>
              <Bar value={r.done} total={r.total} colour={r.done === r.total ? C.green : C.text2} />
            </div>
          ))}
          {uplh != null && k.uplhAverage != null && (
            <div style={{ fontSize: T.label, fontWeight: 600, color: C.text2 }}>
              <span style={{ ...NUM, fontSize: T.bodyL, color: C.text }}>{uplh.toFixed(1)}</span> units per labour hour · four-week average {k.uplhAverage.toFixed(1)}
            </div>
          )}
          {k.finished && <div style={{ fontSize: T.label, fontWeight: 600, color: C.text2 }}>{n(k.unitsDone)} units made today</div>}
        </div>
        {size === 'hero' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
            {k.inProgress.length > 0 ? (
              <Group title="On the benches now" rows={k.inProgress.map(b => ({ left: b.name, right: `done ${b.endsAt}` }))} />
            ) : (
              k.upNext.length > 0 && <Group title="Up next" rows={k.upNext.map(b => ({ left: b.name, right: b.startsAt }))} />
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}

function Group({ title, rows }: { title: string; rows: { left: string; right: string }[] }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
      <div style={LABEL}>{title}</div>
      {rows.slice(0, 3).map(r => (
        <div key={r.left + r.right} style={{ display: 'flex', justifyContent: 'space-between', gap: 16, fontSize: T.label + 2, fontWeight: 600, borderBottom: `2px solid ${C.border}`, paddingBottom: 6 }}>
          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.left}</span>
          <span style={{ color: C.text2, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{r.right}</span>
        </div>
      ))}
    </div>
  );
}
