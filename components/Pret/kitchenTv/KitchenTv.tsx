'use client';

import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { usePretState, useWalkthroughMode } from '@/components/Pret/pretStore';
import { SEED_TV_STATE, screenAt, type TvMode, type TvState } from './kitchenTvData';
import type { TileId } from './tvDayparts';
import { C, FONT, RADIUS } from './tvTheme';
import TvHeader from './TvHeader';
import RunTile from './RunTile';
import SalesTile from './SalesTile';
import PaceTile from './PaceTile';
import DutiesTile from './DutiesTile';
import OnDemandTile from './OnDemandTile';
import DemoBar, { type PlaySpeed } from './DemoBar';

const W = 1920;
const H = 1080;

// The 12-column, 2-row grid under the header, in stage pixels.
const GX = 40;
const GY = 149;
const GW = 1840;
const GH = 891;
const GAP = 24;
const COL = (GW - 11 * GAP) / 12;
const ROW = (GH - GAP) / 2;
const x = (col: number) => GX + col * (COL + GAP);
const w = (span: number) => span * COL + (span - 1) * GAP;
const RAIL_X = x(8);
const RAIL_W = w(4);
const HALF_W = (RAIL_W - GAP) / 2;
// Rail heights from the reference layouts.
const HALF_H = 223;
const DUTIES_RAIL_H = 273;
const ONDEMAND_RAIL_H = 223;

type Rect = { left: number; top: number; width: number; height: number; radius: number };
type Variant = 'steady' | 'hero' | 'rail' | 'half';
type Place = Rect & { variant: Variant };

const full = (col: number, span: number, row: 0 | 1, rows = 1): Rect => ({
  left: x(col),
  top: GY + row * (ROW + GAP),
  width: w(span),
  height: rows === 2 ? GH : ROW,
  radius: RADIUS.tile,
});
const rail = (top: number, height: number, left = RAIL_X, width = RAIL_W): Rect => ({ left, top, width, height, radius: RADIUS.rail });

/** Where every tile sits in each mode. One hero at a time; the rest stack in the rail and keep their colour. */
function layout(mode: TvMode): Record<TileId, Place> {
  const bottom = GY + GH - HALF_H;
  const halves = {
    run: { ...rail(bottom, HALF_H, RAIL_X, HALF_W), variant: 'half' as const },
    pace: { ...rail(bottom, HALF_H, RAIL_X + HALF_W + GAP, HALF_W), variant: 'half' as const },
  };
  if (mode === 'on-demand') {
    const salesH = GH - DUTIES_RAIL_H - HALF_H - 2 * GAP;
    return {
      onDemand: { ...full(0, 8, 0, 2), variant: 'hero' },
      sales: { ...rail(GY, salesH), variant: 'rail' },
      duties: { ...rail(GY + salesH + GAP, DUTIES_RAIL_H), variant: 'rail' },
      ...halves,
    };
  }
  if (mode === 'bench-clean' || mode === 'recall') {
    const salesH = GH - ONDEMAND_RAIL_H - HALF_H - 2 * GAP;
    return {
      duties: { ...full(0, 8, 0, 2), variant: 'hero' },
      sales: { ...rail(GY, salesH), variant: 'rail' },
      onDemand: { ...rail(GY + salesH + GAP, ONDEMAND_RAIL_H), variant: 'rail' },
      ...halves,
    };
  }
  return {
    run: { ...full(0, 4, 0, 2), variant: 'steady' },
    sales: { ...full(4, 5, 0), variant: 'steady' },
    pace: { ...full(9, 3, 0), variant: 'steady' },
    duties: { ...full(4, 5, 1), variant: 'steady' },
    onDemand: { ...full(9, 3, 1), variant: 'steady' },
  };
}

const NAME: Record<TileId, string> = {
  run: 'Production run',
  sales: 'Sales today',
  pace: 'Kitchen pace',
  duties: 'Duties',
  onDemand: 'On demand',
};

const GROUND: Record<TileId, string> = {
  run: C.tileRun,
  sales: C.tileSales,
  pace: C.tilePace,
  duties: C.tileDuties,
  onDemand: C.tilePlain,
};

const CSS = `
.ktv-tile { transition: left 500ms cubic-bezier(0.22, 1, 0.36, 1), top 500ms cubic-bezier(0.22, 1, 0.36, 1), width 500ms cubic-bezier(0.22, 1, 0.36, 1), height 500ms cubic-bezier(0.22, 1, 0.36, 1), border-radius 500ms ease, background-color 500ms ease, color 500ms ease; }
.ktv-fade { animation: ktv-fade 450ms ease both; }
@keyframes ktv-fade { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) {
  .ktv-tile { transition: none; }
  .ktv-fade { animation: none; }
}
`;

function Tile({ id, place, ground, ink, hero, contentKey, children }: { id: TileId; place: Place; ground: string; ink: string; hero: boolean; contentKey: string; children: ReactNode }) {
  const style: CSSProperties = {
    position: 'absolute',
    left: place.left,
    top: place.top,
    width: place.width,
    height: place.height,
    borderRadius: place.radius,
    background: ground,
    color: ink,
    overflow: 'hidden',
    zIndex: hero ? 2 : 1,
  };
  return (
    <section aria-label={NAME[id]} className="ktv-tile" style={style}>
      <div key={contentKey} className="ktv-fade" style={{ height: '100%' }}>
        {children}
      </div>
    </section>
  );
}

/**
 * The kitchen screen: one 1920x1080 stage scaled to whatever screen it's on,
 * so a laptop preview matches the 120-inch screen. Display only.
 */
export default function KitchenTv() {
  const [state, setState] = usePretState<TvState>('kitchen-tv', SEED_TV_STATE);
  const [walkthrough] = useWalkthroughMode();
  const [playing, setPlaying] = useState<PlaySpeed | null>(null);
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
    const step = playing === 'real' ? 1 / 60 : 1;
    const id = window.setInterval(() => setState(s => ({ ...s, clock: Math.min(s.clock + step, 20 * 60) })), 1000);
    return () => window.clearInterval(id);
  }, [playing, setState]);

  const screen = useMemo(() => screenAt(state), [state]);
  const places = layout(screen.mode);
  const heroId = screen.mode === 'on-demand' ? 'onDemand' : screen.mode === 'bench-clean' || screen.mode === 'recall' ? 'duties' : null;

  const content: Record<TileId, ReactNode> = {
    run: <RunTile run={screen.run} variant={places.run.variant === 'half' ? 'half' : 'steady'} />,
    sales: <SalesTile sales={screen.sales} opens={screen.day.open} variant={places.sales.variant === 'rail' ? 'rail' : 'steady'} />,
    pace: <PaceTile pace={screen.pace} variant={places.pace.variant === 'half' ? 'half' : 'steady'} />,
    duties: <DutiesTile screen={screen} variant={places.duties.variant as 'steady' | 'rail' | 'hero'} />,
    onDemand: <OnDemandTile screen={screen} variant={places.onDemand.variant as 'steady' | 'rail' | 'hero'} />,
  };

  if (scale === 0) return <div style={{ position: 'fixed', inset: 0, background: C.ground }} />;

  return (
    <div style={{ position: 'fixed', inset: 0, background: C.ground, overflow: 'hidden', fontFamily: FONT }}>
      <style>{CSS}</style>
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
        <TvHeader screen={screen} />
        {(Object.keys(places) as TileId[]).map(id => {
          const hero = id === heroId;
          const recallHero = hero && screen.mode === 'recall';
          const ground = recallHero ? C.heroRecall : id === 'onDemand' && hero ? C.heroOnDemand : GROUND[id];
          const ink = recallHero ? C.inkStrong : id === 'duties' || (id === 'onDemand' && hero) ? C.white : C.ink;
          return (
            <Tile key={id} id={id} place={places[id]} ground={ground} ink={ink} hero={hero} contentKey={hero ? `hero-${screen.mode}` : places[id].variant}>
              {content[id]}
            </Tile>
          );
        })}
      </div>

      <DemoBar open={barOpen ?? !walkthrough} onClose={() => setBarOpen(false)} state={state} setState={setState} playing={playing} setPlaying={setPlaying} liveJobId={screen.onDemand.queue[0]?.id ?? null} recallLive={screen.recall != null} cutoffLive={screen.cutoff != null} />
    </div>
  );
}
