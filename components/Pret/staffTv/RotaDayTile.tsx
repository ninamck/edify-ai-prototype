import { hm } from '@/components/Pret/dayplan/planner';
import { C, LABEL } from '@/components/Pret/kitchenTv/tvTheme';
import { BREAK_MINUTES, type RotaDay, type DayRow } from './staffTvData';

const NAME_W = 250;

const BAR: Record<DayRow['state'], { bg: string; fg: string }> = {
  on: { bg: C.ink, fg: C.white },
  break: { bg: C.ink, fg: C.white },
  done: { bg: C.cream, fg: C.inkSoft },
  later: { bg: C.blueLight, fg: C.ink },
};

const STATE_TEXT: Record<DayRow['state'], (r: DayRow) => string> = {
  on: r => r.station,
  break: () => 'On break',
  done: () => 'Finished',
  later: r => r.station,
};

/**
 * One day's rota as bars on a shared timeline, with breaks. Today has a line
 * at now; tomorrow (no clock) shows every shift still to come.
 */
export default function RotaDayTile({ title, summary, day, axis, now, laterBg }: { title: string; summary: string; day: RotaDay; axis: { from: number; to: number }; now: number | null; laterBg?: string }) {
  const span = axis.to - axis.from;
  const at = (m: number) => `${((m - axis.from) / span) * 100}%`;
  const ticks: number[] = [];
  for (let m = axis.from; m <= axis.to; m += 120) ticks.push(m);
  const showNow = now != null && now >= axis.from && now <= axis.to;
  const rowH = day.rows.length > 7 ? 32 : 38;

  return (
    <div style={{ height: '100%', boxSizing: 'border-box', padding: '24px 36px', display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
        <span style={LABEL}>{title}</span>
        <span style={{ fontSize: 26, fontWeight: 600, color: C.inkSoft, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{summary}</span>
      </div>
      <div style={{ position: 'relative', flexGrow: 1, display: 'flex', flexDirection: 'column', gap: 5 }}>
        <div aria-hidden style={{ display: 'flex', height: 30 }}>
          <div style={{ width: NAME_W, flexShrink: 0 }} />
          <div style={{ position: 'relative', flexGrow: 1 }}>
            {ticks.map(m => (
              <span key={m} style={{ position: 'absolute', left: at(m), transform: m === axis.from ? undefined : m === axis.to ? 'translateX(-100%)' : 'translateX(-50%)', fontSize: 22, fontWeight: 600, color: C.inkSoft }}>
                {hm(m)}
              </span>
            ))}
          </div>
        </div>
        {day.rows.map(r => {
          const bar = r.state === 'later' && laterBg ? { ...BAR.later, bg: laterBg } : BAR[r.state];
          const s = r.shift;
          return (
            <div key={r.name} style={{ display: 'flex', alignItems: 'center', height: rowH }}>
              <div style={{ width: NAME_W, flexShrink: 0, display: 'flex', alignItems: 'baseline', gap: 10, whiteSpace: 'nowrap' }}>
                <span style={{ fontSize: 24, fontWeight: 700, color: r.state === 'done' ? C.inkSoft : C.ink }}>{r.short}</span>
                <span style={{ fontSize: 22, fontWeight: 500, color: C.inkSoft }}>{STATE_TEXT[r.state](r)}</span>
              </div>
              <div style={{ position: 'relative', flexGrow: 1, height: rowH - 2 }}>
                <div
                  style={{
                    position: 'absolute',
                    left: at(s.start),
                    width: `calc(${at(s.end)} - ${at(s.start)})`,
                    top: 0,
                    bottom: 0,
                    boxSizing: 'border-box',
                    borderRadius: 12,
                    background: bar.bg,
                    color: bar.fg,
                    display: 'flex',
                    alignItems: 'center',
                    padding: '0 14px',
                    fontSize: 22,
                    fontWeight: 700,
                    overflow: 'hidden',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {hm(s.start)}–{hm(s.end)}
                </div>
                {s.breakAt != null && (
                  <div
                    role="img"
                    aria-label={`Break at ${hm(s.breakAt)}`}
                    title={`Break ${hm(s.breakAt)}`}
                    style={{
                      position: 'absolute',
                      left: at(s.breakAt),
                      width: `calc(${at(s.breakAt + BREAK_MINUTES)} - ${at(s.breakAt)})`,
                      top: 4,
                      bottom: 4,
                      borderRadius: 8,
                      background: r.state === 'break' ? C.tilePace : bar.bg === C.cream ? C.white : C.cream,
                    }}
                  />
                )}
              </div>
            </div>
          );
        })}
        {showNow && (
          <div aria-hidden style={{ position: 'absolute', top: 30, bottom: 0, left: NAME_W, right: 0, pointerEvents: 'none' }}>
            <div style={{ position: 'absolute', left: at(now!), top: 0, bottom: 0, width: 4, marginLeft: -2, borderRadius: 2, background: C.accentBlue }} />
          </div>
        )}
      </div>
    </div>
  );
}
