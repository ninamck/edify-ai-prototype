'use client';

import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Check as Tick } from 'lucide-react';
import * as ui from '@/components/Pret/supportCentreUi';
import { AREAS, type Viewer } from './data';

export const sub = 'color-mix(in srgb, var(--color-text-primary) 72%, white)';
export const flag: CSSProperties = { fontSize: 12.5, fontWeight: 700, color: 'var(--color-info)', lineHeight: 1.45 };
export const infoLine: CSSProperties = { fontSize: 12.5, color: 'var(--color-info)', lineHeight: 1.45 };
export const meta: CSSProperties = { fontSize: 12.5, color: sub, lineHeight: 1.45 };
export const sectionHead: CSSProperties = { margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: sub };
export const textarea: CSSProperties = { ...ui.input, minHeight: 84, lineHeight: 1.5, resize: 'vertical' };

export const DayPlanStyles = () => <style>{`input:focus-visible + .dp-box { outline: 2px solid var(--color-accent-active); outline-offset: 2px; }`}</style>;

export function useNarrow(px = 900) {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${px}px)`);
    const on = () => setNarrow(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [px]);
  return narrow;
}

export function Switch({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      style={{ flexShrink: 0, width: 44, height: 26, borderRadius: 999, border: 'none', padding: 3, cursor: 'pointer', background: on ? 'var(--color-accent-active)' : 'color-mix(in srgb, var(--color-text-primary) 28%, white)', display: 'flex', justifyContent: on ? 'flex-end' : 'flex-start', transition: 'background 150ms ease' }}
    >
      <span aria-hidden style={{ width: 20, height: 20, borderRadius: 999, background: '#fff' }} />
    </button>
  );
}

export function Check({ checked, onChange, disabled, children }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; children: ReactNode }) {
  return (
    <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', minHeight: 32, padding: '4px 0', cursor: disabled ? 'default' : 'pointer', fontSize: 13, lineHeight: 1.45, color: 'var(--color-text-primary)', opacity: disabled ? 0.7 : 1 }}>
      <input type="checkbox" className="sr-only" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} />
      <span aria-hidden className="dp-box" style={{ flexShrink: 0, width: 18, height: 18, marginTop: 1, borderRadius: 5, border: `1.5px solid ${checked ? 'var(--color-accent-active)' : 'color-mix(in srgb, var(--color-text-primary) 45%, white)'}`, background: checked ? 'var(--color-accent-active)' : '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
        {checked && <Tick size={13} strokeWidth={3} color="#fff" />}
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>{children}</span>
    </label>
  );
}

/** Pill radio group; the chosen option is navy. */
export function Choice<T extends string>({ label, options, value, onChange }: { label: string; options: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
      {options.map(o => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.id)}
            style={{ ...ui.ghostBtn, minHeight: 36, borderRadius: 999, ...(on ? { background: 'var(--color-accent-active)', color: 'var(--color-text-on-active)', border: '1px solid var(--color-accent-active)' } : null) }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Field({ label, htmlFor, error, children }: { label: string; htmlFor?: string; error?: string; children: ReactNode }) {
  return (
    <div style={ui.field}>
      {htmlFor ? <label htmlFor={htmlFor} style={ui.fieldLabel}>{label}</label> : <span style={ui.fieldLabel}>{label}</span>}
      {children}
      {error && <span role="alert" style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--color-error)' }}>{error}</span>}
    </div>
  );
}

export const VIEWERS: { id: Viewer; label: string }[] = [
  { id: 'hq', label: 'Head office (Leah Morgan)' },
  ...AREAS.map(a => ({ id: a.id as Viewer, label: `${a.manager}, area manager ${a.name}` })),
];

export function ViewerSelect({ value, onChange }: { value: Viewer; onChange: (v: Viewer) => void }) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, fontWeight: 700, color: sub, whiteSpace: 'nowrap', maxWidth: '100%' }}>
      Viewing as
      <select value={value} onChange={e => onChange(e.target.value as Viewer)} style={{ ...ui.input, fontWeight: 600, minWidth: 0, flex: 1 }}>
        {VIEWERS.map(v => <option key={v.id} value={v.id}>{v.label}</option>)}
      </select>
    </label>
  );
}

/** Page actions sit at the bottom, primary on the right. */
export function PublishBar({ count, forMyShops, onDiscard, onReview, done }: { count: number; forMyShops: boolean; onDiscard: () => void; onReview: () => void; done: string | null }) {
  const [asking, setAsking] = useState(false);
  if (!count && !done) return null;
  return (
    <div style={{ position: 'sticky', bottom: 0, zIndex: 5, marginTop: 8, padding: '12px 16px', background: '#fff', border: '1px solid var(--color-border)', borderRadius: 12, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
      <span role="status" style={{ flex: 1, minWidth: 180, fontSize: 13.5, fontWeight: 700, color: 'var(--color-text-primary)' }}>
        {count ? (asking ? `Discard ${count} ${count === 1 ? 'change' : 'changes'}?` : `${count} ${count === 1 ? 'change' : 'changes'} not published`) : done}
      </span>
      {count > 0 && (
        <span style={{ display: 'flex', gap: 8, marginLeft: 'auto' }}>
          {asking ? (
            <>
              <button type="button" style={ui.ghostBtn} onClick={() => setAsking(false)}>Keep them</button>
              <button type="button" style={{ ...ui.primaryBtn, background: 'var(--color-error)' }} onClick={() => { setAsking(false); onDiscard(); }}>Discard</button>
            </>
          ) : (
            <>
              <button type="button" style={ui.ghostBtn} onClick={() => setAsking(true)}>Discard</button>
              <button type="button" style={ui.primaryBtn} onClick={onReview}>{forMyShops ? 'Publish for my shops' : 'Review and publish'}</button>
            </>
          )}
        </span>
      )}
    </div>
  );
}
