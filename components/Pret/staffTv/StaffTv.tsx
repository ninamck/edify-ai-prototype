'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { usePretState, useWalkthroughMode } from '@/components/Pret/pretStore';
import { hm } from '@/components/Pret/dayplan/planner';
import { C, FONT, RADIUS, BIG } from '@/components/Pret/kitchenTv/tvTheme';
import { SEED_STAFF_STATE, STAFF_ROOM_NAME, staffScreenAt, type StaffState } from './staffTvData';
import RotaDayTile from './RotaDayTile';
import StaffSalesTile from './StaffSalesTile';
import WeeklyPretTile from './WeeklyPretTile';
import StaffDemoBar from './StaffDemoBar';

/** "Femi", "Femi and Maya", "Femi, Maya and Hana". */
const names = (list: string[]) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`);

const W = 1920;
const H = 1080;

// The kitchen TV's 12-column, 2-row grid, in stage pixels.
const GX = 40;
const GY = 149;
const GW = 1840;
const GH = 891;
const GAP = 24;
const COL = (GW - 11 * GAP) / 12;
const ROW = (GH - GAP) / 2;

function Tile({ label, col, span, row, ground, ink, children }: { label: string; col: number; span: number; row: 0 | 1; ground: string; ink: string; children: ReactNode }) {
  return (
    <section
      aria-label={label}
      style={{
        position: 'absolute',
        left: GX + col * (COL + GAP),
        top: GY + row * (ROW + GAP),
        width: span * COL + (span - 1) * GAP,
        height: ROW,
        borderRadius: RADIUS.tile,
        background: ground,
        color: ink,
        overflow: 'hidden',
      }}
    >
      {children}
    </section>
  );
}

/**
 * The staff room screen: today's and tomorrow's rota, sales in items and the
 * Support Centre's weekly news. Same 1920x1080 stage and tokens as the
 * kitchen TV. Display only, and static: nothing rotates.
 */
export default function StaffTv() {
  const [state, setState] = usePretState<StaffState>('staff-tv', SEED_STAFF_STATE);
  const [walkthrough] = useWalkthroughMode();
  const [playing, setPlaying] = useState(false);
  const [scale, setScale] = useState(0);
  const [barOpen, setBarOpen] = useState<boolean | null>(null);

  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / W, window.innerHeight / H));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'd' && !e.metaKey && !e.ctrlKey) setBarOpen(o => !(o ?? !walkthrough));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [walkthrough]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => setState(s => ({ clock: Math.min(s.clock + 1, 21 * 60) })), 1000);
    return () => window.clearInterval(id);
  }, [playing, setState]);

  const screen = useMemo(() => staffScreenAt(state), [state]);
  const { today, tomorrow } = screen;
  const todaySummary = [`${today.onNow} on now`, today.next ? `${today.next.name} starts at ${hm(today.next.at)}` : null].filter(Boolean).join(' · ');
  const tomorrowSummary = [screen.tomorrowLabel, tomorrow.off.length ? `${names(tomorrow.off)} off` : null].filter(Boolean).join(' · ');

  if (scale === 0) return <div style={{ position: 'fixed', inset: 0, background: C.ground }} />;

  return (
    <div style={{ position: 'fixed', inset: 0, background: C.ground, overflow: 'hidden', fontFamily: FONT }}>
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: W,
          height: H,
          transform: `translate(-50%, -50%) scale(${scale})`,
          transformOrigin: 'center',
          boxSizing: 'border-box',
          padding: '36px 40px 40px',
          background: C.ground,
          color: C.ink,
          fontFamily: FONT,
          WebkitFontSmoothing: 'antialiased',
        }}
      >
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 84 }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: 40, lineHeight: 1.15, fontWeight: 800, letterSpacing: '-0.01em' }}>{STAFF_ROOM_NAME}</div>
            <div style={{ fontSize: 26, fontWeight: 500, color: C.inkSoft }}>
              {new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
            </div>
          </div>
          <div style={BIG(84, -0.02)}>{hm(screen.now)}</div>
        </header>
        <Tile label="Today's rota" col={0} span={8} row={0} ground={C.tilePlain} ink={C.ink}>
          <RotaDayTile title="Today's rota" summary={todaySummary} day={today} axis={screen.axis} now={screen.now} />
        </Tile>
        <Tile label="Tomorrow's rota" col={0} span={8} row={1} ground={C.tileRun} ink={C.ink}>
          <RotaDayTile title="Tomorrow" summary={tomorrowSummary} day={tomorrow} axis={screen.axis} now={null} laterBg={C.white} />
        </Tile>
        <Tile label="Sales today" col={8} span={4} row={0} ground={C.tileSales} ink={C.ink}>
          <StaffSalesTile sales={screen.sales} />
        </Tile>
        <Tile label="Weekly Pret" col={8} span={4} row={1} ground={C.tileDuties} ink={C.white}>
          <WeeklyPretTile news={screen.news} />
        </Tile>
      </div>

      <StaffDemoBar open={barOpen ?? !walkthrough} onClose={() => setBarOpen(false)} clock={state.clock} setClock={m => setState({ clock: m })} playing={playing} setPlaying={setPlaying} />
    </div>
  );
}
