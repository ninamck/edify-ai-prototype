'use client';

import { useEffect, useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { AlertTriangle, ArrowUpRight, BookOpen, Clock, ListChecks, Lock, Sparkles, StickyNote, X } from 'lucide-react';
import { C as BRAND, T } from '../refinedTokens';
import type { JobKind } from './setupData';

export const C = { ...BRAND, box: '#E8EEFD', cream: '#FCF6E8', page: '#F3EFE6', white: '#FFFFFF' };
export { T };

export const FONT = 'var(--font-mock-sans), Poppins, sans-serif';

export const card: CSSProperties = { background: C.white, borderRadius: 16, border: `1px solid ${C.divider}`, padding: 20 };
export const h2: CSSProperties = { margin: 0, fontSize: T.lg, fontWeight: 700, color: C.ink };
export const lede: CSSProperties = { margin: '4px 0 0', fontSize: T.sm, lineHeight: 1.5, color: C.muted };
export const label: CSSProperties = { fontSize: T.sm, fontWeight: 600, color: C.ink };
export const input: CSSProperties = { width: '100%', minHeight: 44, padding: '10px 12px', borderRadius: 10, border: `1.5px solid ${C.edifyTint}`, background: C.white, fontSize: T.md, fontFamily: FONT, color: C.ink, boxSizing: 'border-box' };

export function btn(kind: 'primary' | 'secondary' | 'quiet' = 'secondary'): CSSProperties {
  return {
    minHeight: 44,
    padding: kind === 'quiet' ? '0 10px' : '0 18px',
    borderRadius: 100,
    border: kind === 'secondary' ? `1.5px solid ${C.ink}` : 'none',
    background: kind === 'primary' ? C.ink : 'transparent',
    color: kind === 'primary' ? C.white : C.ink,
    fontSize: T.sm,
    fontWeight: 700,
    fontFamily: FONT,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    textDecoration: kind === 'quiet' ? 'underline' : 'none',
    textUnderlineOffset: 3,
    whiteSpace: 'nowrap',
  };
}

export function Switch({ on, onChange, label: name, locked }: { on: boolean; onChange: (v: boolean) => void; label: string; locked?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={name}
      aria-disabled={locked || undefined}
      onClick={() => !locked && onChange(!on)}
      style={{ flex: 'none', width: 52, height: 44, border: 'none', background: 'transparent', padding: 0, cursor: locked ? 'not-allowed' : 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
    >
      <span aria-hidden style={{ width: 44, height: 26, borderRadius: 100, background: on ? (locked ? C.muted : C.ink) : C.done, position: 'relative', transition: 'background 0.15s' }}>
        <span style={{ position: 'absolute', top: 3, left: on ? 21 : 3, width: 20, height: 20, borderRadius: 100, background: C.white, transition: 'left 0.15s', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {locked && <Lock size={11} color={C.muted} />}
        </span>
      </span>
    </button>
  );
}

/** Anything Edify read, found or will do. Blue means Edify. */
export function EdifyBox({ title, children, live }: { title: string; children: ReactNode; live?: boolean }) {
  return (
    <div aria-live={live ? 'polite' : undefined} style={{ background: C.box, border: `1px solid ${C.edifyTint}`, borderRadius: 12, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: T.sm, fontWeight: 700, color: C.ink }}>
        <Sparkles size={16} color={C.edify} aria-hidden /> {title}
      </div>
      {children}
    </div>
  );
}

export function Chip({ children, tone = 'plain', icon }: { children: ReactNode; tone?: 'plain' | 'edify' | 'gold' | 'pink' | 'lock'; icon?: ReactNode }) {
  const bg = { plain: '#F1F3F9', edify: C.box, gold: C.goldTint, pink: C.pinkWash, lock: '#F1F3F9' }[tone];
  const border = { plain: 'transparent', edify: C.edifyTint, gold: '#EBD49E', pink: C.pinkTint, lock: 'transparent' }[tone];
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 10px', borderRadius: 100, background: bg, border: `1px solid ${border}`, fontSize: T.xs, fontWeight: 600, color: C.ink, whiteSpace: 'nowrap' }}>
      {icon}
      {children}
    </span>
  );
}

/** Arrow keys move through a radio group or tab list, as screen reader users expect. */
export function arrowKeys(e: KeyboardEvent<HTMLElement>, role: 'radio' | 'tab' = 'radio') {
  const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'];
  if (!keys.includes(e.key)) return;
  const group = e.currentTarget.closest(role === 'radio' ? '[role=radiogroup]' : '[role=tablist]');
  if (!group) return;
  const items = Array.from(group.querySelectorAll<HTMLElement>(`[role=${role}]`));
  const i = items.indexOf(e.currentTarget);
  const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : (i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
  e.preventDefault();
  items[next].focus();
  items[next].click();
}

export function AlwaysOn({ why }: { why: string }) {
  return (
    <span style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: T.xs, fontWeight: 600, color: C.ink, padding: '0 4px' }} title={why}>
      <Lock size={13} aria-hidden /> Always on
    </span>
  );
}

export function Seg<V extends string>({ value, options, onChange, name }: { value: V; options: { id: V; label: string }[]; onChange: (v: V) => void; name: string }) {
  return (
    <div role="radiogroup" aria-label={name} style={{ display: 'inline-flex', alignSelf: 'flex-start', flexWrap: 'wrap', background: '#EEF1F8', borderRadius: 22, padding: 3, gap: 2 }}>
      {options.map(o => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          tabIndex={value === o.id ? 0 : -1}
          onKeyDown={e => arrowKeys(e)}
          onClick={() => onChange(o.id)}
          style={{ minHeight: 38, padding: '0 14px', borderRadius: 100, border: 'none', background: value === o.id ? C.ink : 'transparent', color: value === o.id ? C.white : C.ink, fontSize: T.sm, fontWeight: 600, fontFamily: FONT, cursor: 'pointer' }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function JobIcon({ kind, size = 36 }: { kind: JobKind | 'event' | 'fixed' | 'recall'; size?: number }) {
  const Icon = { edify: ArrowUpRight, checklist: ListChecks, read: BookOpen, note: StickyNote, event: Sparkles, fixed: Clock, recall: AlertTriangle }[kind];
  const blue = kind === 'edify' || kind === 'event';
  return (
    <span aria-hidden style={{ flex: 'none', width: size, height: size, borderRadius: 100, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: kind === 'recall' ? C.pinkWash : blue ? C.box : '#F1F3F9', border: `1px solid ${kind === 'recall' ? C.pinkTint : blue ? C.edifyTint : 'transparent'}` }}>
      <Icon size={Math.round(size * 0.48)} color={kind === 'recall' ? C.pink : blue ? C.edify : C.ink} />
    </span>
  );
}

/** Only the top panel answers Escape and Tab when one opens over another. */
const stack: string[] = [];

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** A side panel or centred sheet. Escape closes it, focus stays inside, and goes back where it came from. */
export function Panel({ title, sub, onClose, children, footer, side = 'right', width = 520 }: { title: string; sub?: string; onClose: () => void; children: ReactNode; footer?: ReactNode; side?: 'right' | 'centre'; width?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    const me = `${title}-${Math.random()}`;
    stack.push(me);
    const first = ref.current?.querySelector<HTMLElement>('[data-autofocus]') ?? ref.current?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (stack[stack.length - 1] !== me) return;
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
      if (e.key !== 'Tab' || !ref.current) return;
      const items = Array.from(ref.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (!items.length) return;
      const [a, z] = [items[0], items[items.length - 1]];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      stack.splice(stack.indexOf(me), 1);
      back?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const id = `panel-${title.replace(/\W+/g, '-').toLowerCase()}`;
  const centre = side === 'centre';
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(8,32,94,0.32)', display: 'flex', justifyContent: centre ? 'center' : 'flex-end', alignItems: centre ? 'center' : 'stretch', padding: centre ? 24 : 0 }} onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        className="dps-panel"
        style={{ width: `min(${width}px, 100%)`, maxHeight: centre ? 'calc(100dvh - 48px)' : '100dvh', background: C.white, borderRadius: centre ? 20 : '20px 0 0 20px', display: 'flex', flexDirection: 'column', fontFamily: FONT, color: C.ink, boxShadow: '0 20px 60px rgba(8,32,94,0.25)' }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '18px 20px 14px', borderBottom: `1px solid ${C.divider}` }}>
          <div style={{ flex: 1 }}>
            <h2 id={id} style={h2}>{title}</h2>
            {sub && <p style={lede}>{sub}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label={`Close ${title}`} style={{ ...btn('quiet'), width: 44, padding: 0, textDecoration: 'none' }}>
            <X size={20} aria-hidden />
          </button>
        </div>
        <div style={{ flex: 1, overflowY: 'auto', padding: 20, display: 'flex', flexDirection: 'column', gap: 18 }}>{children}</div>
        {footer && <div style={{ padding: '14px 20px', borderTop: `1px solid ${C.divider}`, display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>{footer}</div>}
      </div>
    </div>
  );
}

export function Field({ id, name, hint, children }: { id?: string; name: string; hint?: string; children: ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {id ? <label htmlFor={id} style={label}>{name}</label> : <span style={label}>{name}</span>}
      {hint && <span style={{ fontSize: T.xs, color: C.muted, lineHeight: 1.4 }}>{hint}</span>}
      {children}
    </div>
  );
}

export function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 44, fontSize: T.sm, color: C.ink, cursor: 'pointer' }}>
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} style={{ width: 20, height: 20, accentColor: C.ink }} />
      {children}
    </label>
  );
}
