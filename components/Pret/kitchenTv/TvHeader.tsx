import { Clock } from 'lucide-react';
import { hm } from '@/components/Pret/dayplan/planner';
import { TV_SHOP_NAME, type CutoffNow, type TvScreen } from './kitchenTvData';
import { timelinePosition } from './tvDayparts';
import { C, BIG, IconDisc } from './tvTheme';

/** A heads-up, not a task: the team can't send the order, but they know what's running low. */
function CutoffChip({ cutoff }: { cutoff: CutoffNow }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16, background: C.cream, borderRadius: 999, padding: '10px 30px 10px 12px', flexShrink: 0 }}>
      <IconDisc bg={C.ink} size={60}>
        <Clock size={32} color={C.white} strokeWidth={2.4} />
      </IconDisc>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.1, whiteSpace: 'nowrap' }}>
          Order closes {cutoff.minutesLeft <= 30 ? `in ${cutoff.minutesLeft} min` : hm(cutoff.at)}
        </span>
        <span style={{ fontSize: 24, fontWeight: 600, lineHeight: 1.2, color: C.inkSoft, whiteSpace: 'nowrap' }}>Running low? Tell the manager</span>
      </div>
    </div>
  );
}

/**
 * Shop and date, the day's phases with a marker at now, the order cut-off when
 * it's close, and the clock. The chip leaves room for the current phase name only.
 */
export default function TvHeader({ screen }: { screen: TvScreen }) {
  const pos = timelinePosition(screen.day, screen.now) * 100;
  const { cutoff } = screen;
  return (
    <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 40, minHeight: 84, flexShrink: 0 }}>
      <div style={{ display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
        <div style={{ fontSize: 40, lineHeight: 1.15, fontWeight: 800, letterSpacing: '-0.01em' }}>{TV_SHOP_NAME}</div>
        <div style={{ fontSize: 26, fontWeight: 500, color: C.inkSoft }}>
          {new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
        </div>
      </div>
      <div style={{ width: cutoff ? 700 : 1040, display: 'flex', flexDirection: 'column', gap: 12, transition: 'width 500ms cubic-bezier(0.22, 1, 0.36, 1)' }}>
        <div aria-hidden style={{ position: 'relative', height: 18, borderRadius: 999, background: C.blueLighter }}>
          <div style={{ width: `${pos}%`, height: 18, borderRadius: 999, background: C.accentBlue, transition: 'width 600ms ease' }} />
          <div
            style={{
              position: 'absolute',
              top: -9,
              left: `${pos}%`,
              width: 36,
              height: 36,
              marginLeft: -18,
              boxSizing: 'border-box',
              borderRadius: 999,
              background: C.ink,
              border: `6px solid ${C.ground}`,
              transition: 'left 600ms ease',
            }}
          />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', fontSize: 24, fontWeight: 500, color: C.inkSoft, whiteSpace: 'nowrap' }}>
          {screen.day.phases.map(p => {
            const current = p.id === screen.phase?.id;
            return (
              <div key={p.id} aria-current={current ? 'step' : undefined} style={current ? { fontWeight: 700, color: C.ink } : undefined}>
                {!cutoff || current ? p.label : ''}
              </div>
            );
          })}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 28, flexShrink: 0 }}>
        {cutoff && <CutoffChip cutoff={cutoff} />}
        <div style={BIG(84, -0.02)}>{hm(Math.floor(screen.now))}</div>
      </div>
    </header>
  );
}
