'use client';

import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { FlaskConical, X } from 'lucide-react';
import { usePretState } from '@/components/Pret/pretStore';
import { BEHIND_AFTER_MINUTES, STOPPED_AFTER_MINUTES, UPDATE_MINUTES, useLiveDemo, useLiveEdits, type Tills } from './liveStock';

/** Demo controls for live stock. Not part of the product. Shared by the stock screens and the ordering panel. */

const TILLS: { id: Tills; label: string }[] = [
  { id: 'live', label: 'Up to date' },
  { id: 'behind', label: 'Updates running late' },
  { id: 'stopped', label: 'Tills stopped sending' },
];

export function LiveStockControls() {
  const [demo, setDemo] = useLiveDemo();
  const [edits, setEdits] = useLiveEdits();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {TILLS.map((t) => (
          <button key={t.id} type="button" aria-pressed={demo.tills === t.id} onClick={() => setDemo((d) => ({ ...d, tills: t.id }))} style={{ ...BTN, ...(demo.tills === t.id ? ON : null) }}>
            {t.label}
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        <button
          type="button"
          style={BTN}
          onClick={() => setDemo((d) => ({ tills: d.tills === 'behind' ? 'live' : d.tills, ranUpdateAt: new Date().toISOString() }))}
        >
          Run the next update now
        </button>
        <button type="button" style={{ ...BTN, opacity: edits.length ? 1 : 0.45 }} disabled={!edits.length} onClick={() => setEdits([])}>
          Clear counts and edits{edits.length ? ` (${edits.length})` : ''}
        </button>
      </div>
      <span style={HINT}>
        Edify rebuilds live stock every {UPDATE_MINUTES} minutes. Late means the last update is over {BEHIND_AFTER_MINUTES} minutes old. Stopped means no till sales for over {STOPPED_AFTER_MINUTES} minutes. Running the update settles anything marked updating.
      </span>
    </div>
  );
}

/** `children` adds the area's own controls above the live stock ones. */
export default function StockDemoPanel({ children }: { children?: ReactNode }) {
  const [open, setOpen] = usePretState<boolean>('stock-demo-open', false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (e.key === 'd' || e.key === 'D') setOpen((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setOpen]);

  if (!open) {
    return (
      <button type="button" style={TRIGGER} onClick={() => setOpen(true)} aria-label="Show demo controls (D)">
        <FlaskConical size={14} aria-hidden /> Demo
      </button>
    );
  }
  return (
    <section role="region" aria-label="Demo controls" style={PANEL}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <strong style={{ fontSize: 13 }}>Demo controls</strong>
        <button type="button" onClick={() => setOpen(false)} style={{ ...BTN, padding: '4px 6px' }} aria-label="Hide demo controls (D)">
          <X size={14} aria-hidden />
        </button>
      </div>
      {children}
      <Label>Live stock</Label>
      <LiveStockControls />
    </section>
  );
}

export function Label({ children }: { children: ReactNode }) {
  return <span style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--color-text-secondary)' }}>{children}</span>;
}

export const HINT: CSSProperties = { fontSize: 11, color: 'var(--color-text-secondary)' };

export const BTN: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  padding: '6px 10px',
  borderRadius: 8,
  borderWidth: 1,
  borderStyle: 'solid',
  borderColor: 'var(--color-border)',
  background: '#ffffff',
  color: 'var(--color-text-primary)',
  fontSize: 12,
  fontWeight: 600,
  fontFamily: 'var(--font-primary)',
  cursor: 'pointer',
};

export const ON: CSSProperties = {
  background: 'var(--color-accent-active)',
  borderColor: 'var(--color-accent-active)',
  color: '#ffffff',
};

const PANEL: CSSProperties = {
  position: 'fixed',
  right: 16,
  bottom: 16,
  zIndex: 10000,
  width: 'min(380px, calc(100vw - 32px))',
  maxHeight: 'calc(100dvh - 32px)',
  overflowY: 'auto',
  boxSizing: 'border-box',
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
  padding: 14,
  background: '#ffffff',
  border: '1.5px dashed var(--color-border)',
  borderRadius: 14,
  boxShadow: '0 12px 40px rgba(0,0,0,0.18)',
  fontFamily: 'var(--font-primary)',
  fontSize: 12,
  color: 'var(--color-text-primary)',
};

const TRIGGER: CSSProperties = {
  position: 'fixed',
  right: 16,
  bottom: 16,
  zIndex: 60,
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  padding: '6px 12px',
  borderRadius: 999,
  border: '1.5px dashed var(--color-border)',
  background: '#ffffff',
  color: 'var(--color-text-primary)',
  fontFamily: 'var(--font-primary)',
  fontSize: 12,
  fontWeight: 600,
  cursor: 'pointer',
  boxShadow: '0 4px 12px rgba(0,0,0,0.12)',
};
