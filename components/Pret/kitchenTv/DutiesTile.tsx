import { Check, Sparkles } from 'lucide-react';
import { hm } from '@/components/Pret/dayplan/planner';
import { BENCH_CLEAN_MINUTES, SHOW_BENCH_CHIPS, dutyRows, type Duty, type TvScreen } from './kitchenTvData';
import { C, LABEL, BIG, Disc, IconDisc, Pill, Track, RADIUS } from './tvTheme';
import RecallTakeover from './RecallTakeover';

const STEADY_NAME_FITS = 26;

function timeText(d: Duty) {
  if (d.status === 'overdue') return `${d.overBy} min over`;
  if (d.status === 'done') return `Done ${hm(d.doneAt ?? d.at)}`;
  return `Due ${hm(d.at)}`;
}

function Row({ d, size, short }: { d: Duty; size: number; short: boolean }) {
  const over = d.status === 'overdue';
  const done = d.status === 'done';
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 18,
        padding: over ? '10px 20px' : '4px 20px',
        borderRadius: RADIUS.row,
        background: over ? C.signalTint : undefined,
        color: over ? C.inkStrong : C.white,
      }}
    >
      <Disc kind={over ? 'overdue' : done ? 'done' : d.status === 'later' ? 'later' : 'ring-white'} />
      <span style={{ fontSize: size, fontWeight: over ? 700 : done ? 500 : 600, flexGrow: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: over ? C.inkStrong : done ? C.blueLighter : C.white }}>
        {short ? d.short : d.title}
      </span>
      <span style={{ fontSize: 26, fontWeight: over ? 700 : done ? 500 : 600, whiteSpace: 'nowrap', color: over ? C.inkStrong : d.status === 'due-soon' ? C.white : C.blueLighter }}>{timeText(d)}</span>
    </div>
  );
}

function Then({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 20, background: C.inkSoft, borderRadius: RADIUS.strip, padding: '16px 30px', minWidth: 0 }}>
      <span style={{ ...LABEL, fontSize: 26, color: C.blueLighter, flexShrink: 0 }}>Then</span>
      <span style={{ fontSize: 32, fontWeight: 600, color: C.white, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{children}</span>
    </div>
  );
}

export { Then };

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Cleaning, equipment checks and stock tasks. A recall or the 30-minute bench clean takes the screen as the hero. */
export default function DutiesTile({ screen, variant }: { screen: TvScreen; variant: 'steady' | 'rail' | 'hero' }) {
  const { duties, benchClean, run, onDemand } = screen;
  const done = duties.filter(d => d.status === 'done').length;

  if (variant === 'hero' && screen.recall) return <RecallTakeover recall={screen.recall} screen={screen} />;

  if (variant === 'hero') {
    const total = BENCH_CLEAN_MINUTES * 60;
    const live = onDemand.queue[0];
    const next = benchClean.next != null ? `next bench clean ${hm(benchClean.next)}` : 'last bench clean today';
    const then = live
      ? `Make ${live.qty} ${live.name} · ${live.bench} · by ${hm(live.dueAt)}`
      : run.status === 'on-track' || run.status === 'late'
        ? `Back to the ${run.name.toLowerCase()} · ${next}`
        : `Back to work · ${next}`;
    return (
      <div style={{ height: '100%', boxSizing: 'border-box', padding: '40px 56px', display: 'flex', flexDirection: 'column', color: C.white }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <IconDisc bg={C.tileSales}>
              <Sparkles size={36} color={C.inkStrong} strokeWidth={2.2} />
            </IconDisc>
            <span style={{ ...LABEL, fontSize: 34, fontWeight: 800 }}>Duties · everyone</span>
          </div>
          <Pill size={34} outline={C.white}>
            Every 30 minutes
          </Pill>
        </div>
        <div style={{ ...BIG(120), lineHeight: 0.98, marginTop: 28 }}>Stop. Clean your bench.</div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 24, marginTop: 20 }}>
          <span style={{ ...BIG(180, -0.04), lineHeight: 0.9 }}>{clock(benchClean.secondsLeft)}</span>
          <span style={{ fontSize: 40, fontWeight: 600, color: C.blueLighter }}>left of {BENCH_CLEAN_MINUTES} minutes</span>
        </div>
        <div style={{ marginTop: 18 }}>
          <Track pct={(benchClean.secondsLeft / total) * 100} height={24} track={C.inkSoft} fill={C.tileSales} />
        </div>
        {SHOW_BENCH_CHIPS && (
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${benchClean.benches.length}, minmax(0, 1fr))`, gap: 14, marginTop: 24 }}>
            {benchClean.benches.map(b =>
              b.done ? (
                <div key={b.name} style={{ display: 'flex', alignItems: 'center', gap: 12, background: C.tileSales, color: C.inkStrong, borderRadius: 24, padding: '14px 18px', minWidth: 0 }}>
                  <span style={{ width: 46, height: 46, borderRadius: 999, background: C.white, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Check size={26} color={C.inkStrong} strokeWidth={3} aria-hidden />
                  </span>
                  <span style={{ minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 30, fontWeight: 800, lineHeight: 1.15, whiteSpace: 'nowrap' }}>{b.name}</span>
                    <span style={{ display: 'block', fontSize: 24, fontWeight: 600 }}>Done</span>
                  </span>
                </div>
              ) : (
                <div key={b.name} style={{ display: 'flex', alignItems: 'center', gap: 12, boxSizing: 'border-box', border: `3px solid ${C.blueLight}`, borderRadius: 24, padding: '11px 15px', minWidth: 0 }}>
                  <Disc kind="ring-white" />
                  <span style={{ minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 30, fontWeight: 800, lineHeight: 1.15, whiteSpace: 'nowrap' }}>{b.name}</span>
                    <span style={{ display: 'block', fontSize: 24, fontWeight: 600, color: C.blueLighter }}>Cleaning</span>
                  </span>
                </div>
              ),
            )}
          </div>
        )}
        <Then>{then}</Then>
      </div>
    );
  }

  const rail = variant === 'rail';
  const rows = dutyRows(duties, rail ? 3 : 4);
  const summary = `${done} of ${duties.length} done${!rail && benchClean.next != null ? ` · bench clean at ${hm(benchClean.next)}` : ''}`;
  return (
    <div style={{ height: '100%', boxSizing: 'border-box', padding: rail ? '22px 14px 18px' : '28px 36px', display: 'flex', flexDirection: 'column', gap: rail ? 8 : 10, color: C.white }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, padding: rail ? '0 16px' : 0 }}>
        <span style={{ ...LABEL, fontSize: rail ? 24 : 26 }}>Duties</span>
        <span style={{ fontSize: rail ? 24 : 26, fontWeight: 600, color: C.blueLighter, whiteSpace: 'nowrap' }}>{summary}</span>
      </div>
      {rows.map(d => (
        <Row key={d.id} d={d} size={rail ? 28 : 30} short={rail || d.title.length > STEADY_NAME_FITS} />
      ))}
      {rows.length === 0 && <div style={{ fontSize: 30, fontWeight: 600, padding: '4px 20px', color: C.blueLighter }}>Nothing due today.</div>}
    </div>
  );
}
