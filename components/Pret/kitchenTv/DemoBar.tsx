'use client';

import Link from 'next/link';
import { FastForward, Maximize2, Pause, Play, RotateCcw, X } from 'lucide-react';
import { hm } from '@/components/Pret/dayplan/planner';
import { SEED_TV_STATE, type TvEventKind, type TvState } from './kitchenTvData';

export type PlaySpeed = 'real' | 'fast';

/** Moments where the screen has something to show. Fractions of a minute are seconds. */
const JUMPS: { label: string; at: number }[] = [
  { label: 'Morning run', at: 6 * 60 + 5 },
  { label: 'Breakfast', at: 8 * 60 + 15 },
  { label: 'Catering order', at: 9 * 60 + 52 },
  { label: 'Lunch peak', at: 12 * 60 + 14 },
  { label: 'Bench clean', at: 12 * 60 + 31.25 },
  { label: 'Tuna sold out', at: 12 * 60 + 53 },
  { label: 'Order cut-off', at: 13 * 60 + 37 },
  { label: 'Afternoon', at: 15 * 60 + 10 },
  { label: 'Close', at: 17 * 60 + 35 },
];

const TRIGGERS: { kind: TvEventKind; label: string; once: boolean }[] = [
  { kind: 'soldout', label: 'Tuna sold out', once: true },
  { kind: 'spoke', label: "King's Cross asks for more", once: false },
  { kind: 'fridge-missed', label: 'Fridge temps missed', once: true },
  { kind: 'ahead', label: 'Sales 18% ahead', once: true },
  { kind: 'recall', label: 'Leah sends a recall', once: true },
];

const MIN = 4 * 60;
const MAX = 20 * 60;

/** Demo controls only. Press D to show or hide; not part of the product. */
export default function DemoBar({
  open,
  onClose,
  state,
  setState,
  playing,
  setPlaying,
  liveJobId,
  recallLive,
  cutoffLive,
}: {
  open: boolean;
  onClose: () => void;
  state: TvState;
  setState: (next: TvState | ((prev: TvState) => TvState)) => void;
  playing: PlaySpeed | null;
  setPlaying: (p: PlaySpeed | null | ((prev: PlaySpeed | null) => PlaySpeed | null)) => void;
  liveJobId: string | null;
  recallLive: boolean;
  cutoffLive: boolean;
}) {
  if (!open) {
    return (
      <div style={{ position: 'fixed', right: 12, bottom: 10, fontSize: 11, color: 'rgba(0,0,0,0.4)', fontFamily: 'var(--font-primary)' }}>
        Press D for demo controls
      </div>
    );
  }

  const setClock = (m: number) => setState(s => ({ ...s, clock: Math.max(MIN, Math.min(MAX, m)) }));
  const fired = (kind: TvEventKind) => state.events.some(e => e.kind === kind && e.at <= state.clock);
  const trigger = (kind: TvEventKind, ref?: string) =>
    setState(s => ({
      ...s,
      events: [...s.events.filter(e => !(e.kind === kind && e.at > s.clock)), { id: `${kind}-${s.clock}-${s.events.length}`, kind, at: s.clock, ref }],
    }));
  const seconds = Math.round((state.clock % 1) * 60);
  const toggle = (speed: PlaySpeed) => setPlaying(p => (p === speed ? null : speed));

  return (
    <div
      role="region"
      aria-label="Demo controls"
      style={{
        position: 'fixed',
        left: '50%',
        bottom: 12,
        transform: 'translateX(-50%)',
        width: 'min(1240px, calc(100vw - 24px))',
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
        <strong style={{ fontSize: 16, fontVariantNumeric: 'tabular-nums', minWidth: 70 }}>
          {hm(Math.floor(state.clock))}
          <span style={{ fontSize: 12, opacity: 0.6 }}>:{String(seconds).padStart(2, '0')}</span>
        </strong>
        <button type="button" onClick={() => setClock(state.clock - 10)} style={BTN}>−10 min</button>
        <button type="button" onClick={() => setClock(state.clock + 10)} style={BTN}>+10 min</button>
        <button type="button" onClick={() => toggle('real')} style={pill(playing === 'real')} aria-pressed={playing === 'real'}>
          {playing === 'real' ? <Pause size={13} /> : <Play size={13} />} Real time
        </button>
        <button type="button" onClick={() => toggle('fast')} style={pill(playing === 'fast')} aria-pressed={playing === 'fast'}>
          {playing === 'fast' ? <Pause size={13} /> : <FastForward size={13} />} 1 min a second
        </button>
        <input
          type="range"
          min={MIN}
          max={MAX}
          step={1}
          value={Math.floor(state.clock)}
          onChange={e => setClock(Number(e.target.value))}
          aria-label="Time of day"
          style={{ flex: 1, minWidth: 140 }}
        />
        <button
          type="button"
          onClick={() => {
            setPlaying(null);
            setState(SEED_TV_STATE);
          }}
          style={BTN}
        >
          <RotateCcw size={13} /> Reset
        </button>
        <button
          type="button"
          onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())}
          style={BTN}
        >
          <Maximize2 size={13} /> Full screen
        </button>
        <Link href="/staff-tv" style={{ ...BTN, textDecoration: 'none' }}>
          Staff room screen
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
          const active = Math.abs(state.clock - j.at) < 0.02;
          return (
            <button key={j.label} type="button" onClick={() => setClock(j.at)} aria-pressed={active} style={pill(active)}>
              {j.label} <span style={{ opacity: 0.7 }}>{hm(Math.floor(j.at))}</span>
            </button>
          );
        })}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <span style={LABEL}>Make it happen now</span>
        {TRIGGERS.map(t => {
          const disabled = t.once && fired(t.kind);
          return (
            <button key={t.kind} type="button" disabled={disabled} onClick={() => trigger(t.kind)} style={{ ...BTN, opacity: disabled ? 0.45 : 1, cursor: disabled ? 'default' : 'pointer' }}>
              {t.label}
            </button>
          );
        })}
        <button
          type="button"
          disabled={!liveJobId}
          onClick={() => liveJobId && trigger('made', liveJobId)}
          style={{ ...BTN, opacity: liveJobId ? 1 : 0.45, cursor: liveJobId ? 'pointer' : 'default' }}
        >
          Bench marks it made
        </button>
        <button type="button" disabled={!recallLive} onClick={() => recallLive && trigger('recall-cleared')} style={{ ...BTN, opacity: recallLive ? 1 : 0.45, cursor: recallLive ? 'pointer' : 'default' }}>
          Manager confirms recall is off
        </button>
        <button type="button" disabled={!cutoffLive} onClick={() => cutoffLive && trigger('order-sent')} style={{ ...BTN, opacity: cutoffLive ? 1 : 0.45, cursor: cutoffLive ? 'pointer' : 'default' }}>
          Manager sends the order
        </button>
      </div>
    </div>
  );
}

const LABEL: React.CSSProperties = {
  fontSize: 10,
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
  color: 'var(--color-text-secondary)',
  marginRight: 4,
};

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
