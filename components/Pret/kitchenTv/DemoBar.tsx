'use client';

import Link from 'next/link';
import { Maximize2, Pause, Play, RotateCcw, X } from 'lucide-react';
import { hm } from '@/components/Pret/dayplan/planner';
import { SEED_TV_STATE, type TvEventKind, type TvState } from './kitchenTvData';
import type { PartId, TvPart } from './tvDayparts';

/** A moment in each part of the day where the screen has something to say. */
const JUMP: Record<PartId, number> = {
  ready: 6 * 60,
  breakfast: 8 * 60 + 15,
  lull: 10 * 60 + 5,
  lunch: 12 * 60 + 58,
  afternoon: 15 * 60 + 10,
  close: 17 * 60 + 30,
};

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
  parts,
  currentPart,
}: {
  open: boolean;
  onClose: () => void;
  state: TvState;
  setState: (next: TvState | ((prev: TvState) => TvState)) => void;
  playing: boolean;
  setPlaying: (p: boolean | ((prev: boolean) => boolean)) => void;
  parts: TvPart[];
  currentPart: PartId;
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
  const trigger = (kind: TvEventKind) =>
    setState(s => ({
      ...s,
      events: [...s.events.filter(e => !(e.kind === kind && e.at > s.clock)), { id: `${kind}-${s.clock}-${s.events.length}`, kind, at: s.clock }],
    }));

  return (
    <div
      role="region"
      aria-label="Demo controls"
      style={{
        position: 'fixed',
        left: '50%',
        bottom: 12,
        transform: 'translateX(-50%)',
        width: 'min(1180px, calc(100vw - 24px))',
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
        <strong style={{ fontSize: 16, fontVariantNumeric: 'tabular-nums', minWidth: 48 }}>{hm(state.clock)}</strong>
        <button type="button" onClick={() => setClock(state.clock - 10)} style={BTN}>−10 min</button>
        <button type="button" onClick={() => setClock(state.clock + 10)} style={BTN}>+10 min</button>
        <button type="button" onClick={() => setPlaying(p => !p)} style={BTN} aria-pressed={playing}>
          {playing ? <Pause size={13} /> : <Play size={13} />} {playing ? 'Pause' : 'Play, 1 min a second'}
        </button>
        <input
          type="range"
          min={MIN}
          max={MAX}
          step={5}
          value={state.clock}
          onChange={e => setClock(Number(e.target.value))}
          aria-label="Time of day"
          style={{ flex: 1, minWidth: 160 }}
        />
        <button
          type="button"
          onClick={() => {
            setPlaying(false);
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
        <Link href="/production/productivity" style={{ ...BTN, textDecoration: 'none' }}>
          Back to Edify
        </Link>
        <button type="button" onClick={onClose} style={{ ...BTN, padding: '6px 8px' }} aria-label="Hide demo controls (D)">
          <X size={14} />
        </button>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <span style={LABEL}>Jump to</span>
        {parts.map(p => (
          <button key={p.id} type="button" onClick={() => setClock(JUMP[p.id])} aria-pressed={p.id === currentPart} style={pill(p.id === currentPart)}>
            {p.label} <span style={{ opacity: 0.7 }}>{hm(JUMP[p.id])}</span>
          </button>
        ))}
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
