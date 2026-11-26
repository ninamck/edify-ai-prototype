'use client';

import { useEffect, useMemo, useState } from 'react';
import { usePretState, useWalkthroughMode } from '@/components/Pret/pretStore';
import { hm } from '@/components/Pret/dayplan/planner';
import { SEED_TV_STATE, TV_SHOP_NAME, screenAt, type TvState } from './kitchenTvData';
import { partsFor } from './tvDayparts';
import { C, T, LABEL, NUM } from './tvTheme';
import AlertBand from './AlertBand';
import MakeNow from './MakeNow';
import SalesPace from './SalesPace';
import KitchenPace from './KitchenPace';
import CleaningDuties from './CleaningDuties';
import DemoBar from './DemoBar';

const W = 1920;
const H = 1080;
const PAD = 28;
const GAP = 20;
const HEADER = 112;
const ALERT = 132;
const EASE = '700ms cubic-bezier(0.22, 1, 0.36, 1)';

/**
 * The kitchen TV: one 1920x1080 stage scaled to whatever screen it's on, so
 * a laptop preview matches the 120-inch screen. Display only.
 */
export default function KitchenTv() {
  const [state, setState] = usePretState<TvState>('kitchen-tv', SEED_TV_STATE);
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
    const id = window.setInterval(() => setState(s => ({ ...s, clock: Math.min(s.clock + 1, 20 * 60) })), 1000);
    return () => window.clearInterval(id);
  }, [playing, setState]);

  const screen = useMemo(() => screenAt(state), [state]);
  const { part } = screen;
  const parts = useMemo(() => partsFor(), []);
  const nextPart = parts[parts.findIndex(p => p.id === part.id) + 1];
  const alertH = screen.alerts.length > 0 ? ALERT + GAP : 0;
  const bodyH = H - PAD * 2 - HEADER - GAP - alertH - GAP - part.stripHeight;
  const bodyW = W - PAD * 2;
  const makeW = Math.round((bodyW - GAP) * part.makeWidth);
  const salesH = Math.round((bodyH - GAP) * part.salesHeight);

  if (scale === 0) return <div style={{ position: 'fixed', inset: 0, background: C.bg }} />;

  return (
    <div style={{ position: 'fixed', inset: 0, background: C.bg, overflow: 'hidden', fontFamily: 'var(--font-primary)' }}>
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: W,
          height: H,
          transform: `translate(-50%, -50%) scale(${scale})`,
          transformOrigin: 'center',
          background: C.bg,
          color: C.text,
          padding: PAD,
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          gap: GAP,
          WebkitFontSmoothing: 'antialiased',
        }}
      >
        <header style={{ height: HEADER, display: 'flex', alignItems: 'center', gap: 32, flexShrink: 0 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: T.title, fontWeight: 700, lineHeight: 1.05 }}>{TV_SHOP_NAME}</div>
            <div style={{ ...LABEL, marginTop: 6 }}>Kitchen</div>
          </div>
          <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
            <div style={{ fontSize: T.bodyL, fontWeight: 700, color: part.rush ? C.hot : C.text, lineHeight: 1.1 }}>{part.label}</div>
            <div style={{ fontSize: T.label, fontWeight: 600, color: C.text2, marginTop: 6 }}>
              {nextPart ? `Until ${hm(part.to)}, then ${nextPart.label.toLowerCase()}` : `Shop closes ${hm(part.close)}`}
            </div>
          </div>
          <div style={{ width: 2, alignSelf: 'stretch', background: C.border }} />
          <div style={{ textAlign: 'right' }}>
            <div style={{ ...NUM, fontSize: T.num }}>{hm(screen.now)}</div>
            <div style={{ fontSize: T.label, fontWeight: 600, color: C.text2, marginTop: 4 }}>
              {new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
            </div>
          </div>
        </header>

        <div style={{ height: alertH ? ALERT : 0, marginBottom: alertH ? 0 : -GAP, transition: `height ${EASE}, margin ${EASE}`, overflow: 'hidden', flexShrink: 0 }}>
          <AlertBand alerts={screen.alerts} height={ALERT} />
        </div>

        <div style={{ height: bodyH, display: 'flex', gap: GAP, transition: `height ${EASE}`, flexShrink: 0 }}>
          <div style={{ width: makeW, display: 'flex', transition: `width ${EASE}`, flexShrink: 0 }}>
            <MakeNow screen={screen} size={part.sizes.make} />
          </div>
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: GAP }}>
            <div style={{ height: salesH, display: 'flex', transition: `height ${EASE}`, flexShrink: 0 }}>
              <SalesPace screen={screen} size={part.sizes.sales} />
            </div>
            <div style={{ flex: 1, minHeight: 0, display: 'flex' }}>
              <KitchenPace screen={screen} size={part.sizes.kitchen} />
            </div>
          </div>
        </div>

        <div style={{ height: part.stripHeight, display: 'flex', transition: `height ${EASE}`, flexShrink: 0 }}>
          <CleaningDuties screen={screen} size={part.sizes.cleaning} />
        </div>
      </div>

      <DemoBar
        open={barOpen ?? !walkthrough}
        onClose={() => setBarOpen(false)}
        state={state}
        setState={setState}
        playing={playing}
        setPlaying={setPlaying}
        parts={parts}
        currentPart={part.id}
      />
    </div>
  );
}
