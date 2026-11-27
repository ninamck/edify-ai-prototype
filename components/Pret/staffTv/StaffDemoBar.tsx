'use client';

import Link from 'next/link';
import { FastForward, Maximize2, Pause, RotateCcw, X } from 'lucide-react';
import { hm } from '@/components/Pret/dayplan/planner';
import { SEED_STAFF_STATE } from './staffTvData';

const JUMPS: { label: string; at: number }[] = [
  { label: 'Opening', at: 6 * 60 + 15 },
  { label: 'Breakfast', at: 8 * 60 + 30 },
  { label: 'Lunch', at: 12 * 60 + 14 },
  { label: 'Afternoon', at: 15 * 60 + 30 },
  { label: 'Close', at: 18 * 60 + 40 },
];

const MIN = 4 * 60;
const MAX = 21 * 60;

/** Demo controls only. Press D to show or hide; not part of the product. */
export default function StaffDemoBar({
  open,
  onClose,
  clock,
  setClock,
  playing,
  setPlaying,
}: {
  open: boolean;
  onClose: () => void;
  clock: number;
  setClock: (m: number) => void;
  playing: boolean;
  setPlaying: (p: boolean | ((prev: boolean) => boolean)) => void;
}) {
  if (!open) {
    return <div style={{ position: 'fixed', right: 12, bottom: 10, fontSize: 11, color: 'rgba(0,0,0,0.4)', fontFamily: 'var(--font-primary)' }}>Press D for demo controls</div>;
  }
  const set = (m: number) => setClock(Math.max(MIN, Math.min(MAX, m)));
  return (
    <div
      role="region"
      aria-label="Demo controls"
      style={{
        position: 'fixed',
        left: '50%',
        bottom: 12,
        transform: 'translateX(-50%)',
        width: 'min(1100px, calc(100vw - 24px))',
        background: '#ffffff',
        color: 'var(--color-text-primary)',
        border: '1.5px dashed var(--color-border)',
        borderRadius: 14,
        boxShadow: '0 12px 40px rgba(0,0,0,0.18)',
        padding: '10px 14px',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        fontFamily: 'var(--font-primary)',
        fontSize: 12,
        zIndex: 50,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span style={LABEL}>Demo clock</span>
        <strong style={{ fontSize: 16, fontVariantNumeric: 'tabular-nums', minWidth: 48 }}>{hm(Math.floor(clock))}</strong>
        <button type="button" onClick={() => set(clock - 30)} style={BTN}>−30 min</button>
        <button type="button" onClick={() => set(clock + 30)} style={BTN}>+30 min</button>
        <button type="button" onClick={() => setPlaying(p => !p)} style={pill(playing)} aria-pressed={playing}>
          {playing ? <Pause size={13} /> : <FastForward size={13} />} 1 min a second
        </button>
        <input type="range" min={MIN} max={MAX} step={1} value={Math.floor(clock)} onChange={e => set(Number(e.target.value))} aria-label="Time of day" style={{ flex: 1, minWidth: 140 }} />
        <button
          type="button"
          onClick={() => {
            setPlaying(false);
            setClock(SEED_STAFF_STATE.clock);
          }}
          style={BTN}
        >
          <RotateCcw size={13} /> Reset
        </button>
        <button type="button" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())} style={BTN}>
          <Maximize2 size={13} /> Full screen
        </button>
        <Link href="/kitchen-tv" style={{ ...BTN, textDecoration: 'none' }}>
          Kitchen screen
        </Link>
        <Link href="/production/productivity" style={{ ...BTN, textDecoration: 'none' }}>
          Back to Edify
        </Link>
        <button type="button" onClick={onClose} style={{ ...BTN, padding: '6px 8px' }} aria-label="Hide demo controls (D)">
          <X size={14} />
        </button>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <span style={LABEL}>Jump to</span>
        {JUMPS.map(j => {
          const active = Math.floor(clock) === j.at;
          return (
            <button key={j.label} type="button" onClick={() => set(j.at)} aria-pressed={active} style={pill(active)}>
              {j.label} <span style={{ opacity: 0.7 }}>{hm(j.at)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const LABEL: React.CSSProperties = { fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--color-text-secondary)', marginRight: 4 };

const BTN: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  padding: '6px 10px',
  borderRadius: 8,
  border: '1px solid var(--color-border)',
  background: '#ffffff',
  color: 'var(--color-text-primary)',
  fontSize: 12,
  fontWeight: 600,
  fontFamily: 'var(--font-primary)',
  cursor: 'pointer',
  whiteSpace: 'nowrap',
};

function pill(active: boolean): React.CSSProperties {
  return {
    ...BTN,
    background: active ? 'var(--color-accent-active)' : '#ffffff',
    color: active ? '#ffffff' : 'var(--color-text-primary)',
    borderColor: active ? 'var(--color-accent-active)' : 'var(--color-border)',
  };
}
