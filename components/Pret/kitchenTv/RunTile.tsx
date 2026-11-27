import { hm } from '@/components/Pret/dayplan/planner';
import type { RunNow } from './kitchenTvData';
import { C, LABEL, BIG, Track } from './tvTheme';

function statusLine(run: RunNow, short: boolean): string {
  switch (run.status) {
    case 'finished':
      return short ? `Finished ${hm(run.finishAt)}` : `Finished at ${hm(run.finishAt)}`;
    case 'not-started':
      return short ? `Starts ${hm(run.startsAt)}` : `Starts at ${hm(run.startsAt)}`;
    case 'late':
      return short ? `Done by ${hm(run.finishAt)}` : `Running late: finish at ${hm(run.finishAt)}`;
    default:
      return short ? `Done by ${hm(run.finishAt)}` : `On track to finish at ${hm(run.finishAt)}`;
  }
}

/** Made of planned for the current production run, and each bench's share of it. */
export default function RunTile({ run, variant }: { run: RunNow; variant: 'steady' | 'half' }) {
  const pct = run.planned > 0 ? (run.made / run.planned) * 100 : 0;

  if (variant === 'half') {
    return (
      <div style={{ height: '100%', boxSizing: 'border-box', padding: '22px 26px', display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ ...LABEL, fontSize: 24 }}>{run.name}</div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={BIG(72)}>{run.made}</span>
          <span style={{ fontSize: 28, fontWeight: 600 }}>/ {run.planned}</span>
        </div>
        <Track pct={pct} height={18} track={C.white} fill={C.accentBlue} />
        <div style={{ fontSize: 24, fontWeight: 600 }}>{statusLine(run, true)}</div>
      </div>
    );
  }

  return (
    <div style={{ height: '100%', boxSizing: 'border-box', padding: '36px 40px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ ...LABEL, fontSize: 28 }}>{run.name}</div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 16, marginTop: 4 }}>
        <span style={{ ...BIG(190, -0.04), lineHeight: 0.86 }}>{run.made}</span>
        <span style={{ fontSize: 48, fontWeight: 600 }}>/ {run.planned}</span>
      </div>
      <div style={{ marginTop: 10 }}>
        <Track pct={pct} height={36} track={C.white} fill={C.accentBlue} />
      </div>
      <div style={{ fontSize: 40, fontWeight: 800, lineHeight: 1.15 }}>{statusLine(run, false)}</div>
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        {run.benches.map(b => (
          <div key={b.label} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 26, fontWeight: 600 }}>
              <span>{b.label}</span>
              <span style={{ fontVariantNumeric: 'tabular-nums' }}>{Math.round(b.pct)}%</span>
            </div>
            <Track pct={b.pct} height={20} track={C.white} fill={C.ink} />
          </div>
        ))}
      </div>
      <div style={{ fontSize: 26, fontWeight: 500, marginTop: 10 }}>{run.next}</div>
    </div>
  );
}
