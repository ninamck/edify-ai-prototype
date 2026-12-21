'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, Plus, Search, X } from 'lucide-react';

/** The fields every form in New task shares: sections, switches and the chip picker. */

export const sectionLabel: CSSProperties = { margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--color-text-primary)' };
export const fieldLabel: CSSProperties = { fontSize: 13.5, fontWeight: 600, color: 'var(--color-text-primary)' };
export const inputStyle: CSSProperties = {
  width: '100%', minHeight: 40, padding: '9px 12px', borderRadius: 10, border: '1.5px solid var(--color-border, rgba(0,28,53,0.18))',
  fontSize: 14.5, fontWeight: 500, fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)', background: '#fff', boxSizing: 'border-box',
};
export const mutedStyle: CSSProperties = { margin: 0, fontSize: 13.5, lineHeight: 1.45, fontWeight: 500, color: 'var(--color-text-secondary)' };
export const divider: CSSProperties = { borderTop: '1px solid var(--color-border-subtle, rgba(0,28,53,0.08))', margin: '0 -16px' };
export const pillBtn: CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: 5, minHeight: 36, padding: '0 14px', borderRadius: 100, border: '1.5px solid var(--color-border, rgba(0,28,53,0.18))',
  background: '#fff', fontSize: 13.5, fontWeight: 600, fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)', cursor: 'pointer', textDecoration: 'none',
};
export const linkBtn: CSSProperties = {
  border: 'none', background: 'none', padding: '6px 0', fontSize: 13.5, fontWeight: 600, fontFamily: 'var(--font-primary)',
  color: 'var(--color-text-primary)', textDecoration: 'underline', textUnderlineOffset: 2, cursor: 'pointer',
};
const addChipBtn: CSSProperties = { ...pillBtn, gap: 4, minHeight: 28, padding: '0 10px', fontSize: 13 };

export function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <h4 style={sectionLabel}>{title}</h4>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 8, border: 'none', background: 'none', padding: 0, cursor: 'pointer', fontFamily: 'var(--font-primary)', fontSize: 14.5, fontWeight: 600, color: 'var(--color-text-primary)', textAlign: 'left', minHeight: 36 }}
    >
      <span aria-hidden style={{ width: 36, height: 20, borderRadius: 100, background: checked ? 'var(--color-accent-active, #001C35)' : 'var(--color-border, rgba(0,28,53,0.18))', position: 'relative', flexShrink: 0, transition: 'background 0.2s ease' }}>
        <span style={{ position: 'absolute', top: 2, left: checked ? 18 : 2, width: 16, height: 16, borderRadius: '50%', background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,0.15)', transition: 'left 0.2s ease' }} />
      </span>
      {label}
    </button>
  );
}

export type PickOption = { key: string; label: string; group: string };

/**
 * Chips for what's picked, and an Add button that opens a searchable list in
 * groups. Ticking keeps the list open so several can be added in one go. The
 * list floats in a portal anchored to the Add button, because the card clips
 * overflow and opening it in place shoved the form about.
 */
export function ChipPicker<O extends PickOption>({ chips, onRemove, options, groups, chosen, onToggle, searchLabel, noMatch }: {
  chips: { key: string; label: string }[];
  onRemove: (key: string) => void;
  options: O[];
  groups: string[];
  chosen: (o: O) => boolean;
  onToggle: (o: O) => void;
  searchLabel: string;
  noMatch: string;
}) {
  const btnRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
      {chips.map(c => (
        <span key={c.key} style={{ display: 'inline-flex', alignItems: 'center', gap: 1, minHeight: 28, padding: '0 2px 0 10px', boxSizing: 'border-box', borderRadius: 100, background: 'var(--color-accent-active, #001C35)', color: '#fff', fontSize: 13, fontWeight: 600 }}>
          {c.label}
          <button type="button" aria-label={`Remove ${c.label}`} onClick={() => onRemove(c.key)} style={{ width: 24, height: 24, flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 100, border: 'none', background: 'transparent', color: 'rgba(255,255,255,0.85)', cursor: 'pointer' }}>
            <X size={12} aria-hidden />
          </button>
        </span>
      ))}
      <button ref={btnRef} type="button" onClick={() => setOpen(o => !o)} onKeyDown={e => { if (open && e.key === 'Escape') { e.stopPropagation(); setOpen(false); } }} style={addChipBtn} aria-expanded={open} aria-haspopup="listbox">
        <Plus size={12} aria-hidden /> Add
      </button>
      {open && createPortal(
        <PickerList anchor={btnRef} options={options} groups={groups} chosen={chosen} onToggle={onToggle} onClose={() => { setOpen(false); btnRef.current?.focus(); }} searchLabel={searchLabel} noMatch={noMatch} />,
        document.body,
      )}
    </div>
  );
}

function PickerList<O extends PickOption>({ anchor, options, groups, chosen, onToggle, onClose, searchLabel, noMatch }: {
  anchor: React.RefObject<HTMLButtonElement | null>;
  options: O[];
  groups: string[];
  chosen: (o: O) => boolean;
  onToggle: (o: O) => void;
  onClose: () => void;
  searchLabel: string;
  noMatch: string;
}) {
  const [q, setQ] = useState('');
  const [focused, setFocused] = useState(true);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [place, setPlace] = useState<CSSProperties | null>(null);
  const [listMax, setListMax] = useState(260);
  const shown = options.filter(o => o.label.toLowerCase().includes(q.trim().toLowerCase()));
  useLayoutEffect(() => {
    const position = () => {
      const r = anchor.current?.getBoundingClientRect();
      if (!r) return;
      const gap = 6, margin = 12, search = 54;
      const below = window.innerHeight - r.bottom - gap - margin;
      const above = r.top - gap - margin;
      const up = below < 260 && above > below;
      const width = Math.min(340, window.innerWidth - margin * 2);
      const left = Math.max(margin, Math.min(r.left, window.innerWidth - width - margin));
      setListMax(Math.max(120, Math.min(260, (up ? above : below) - search)));
      setPlace(up ? { left, width, bottom: window.innerHeight - r.top + gap } : { left, width, top: r.bottom + gap });
    };
    position();
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    return () => {
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
    };
  }, [anchor]);
  const placed = !!place;
  useEffect(() => {
    if (placed) inputRef.current?.focus({ preventScroll: true });
  }, [placed]);
  useEffect(() => {
    const away = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!anchor.current?.contains(t) && !listRef.current?.contains(t)) onClose();
    };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [anchor, onClose]);
  return (
    <div
      ref={listRef}
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}
      style={{ position: 'fixed', zIndex: 500, visibility: place ? 'visible' : 'hidden', ...place, display: 'flex', flexDirection: 'column', borderRadius: 12, background: '#fff', boxShadow: '0 8px 24px rgba(0,28,53,0.16), 0 0 0 1px rgba(0,28,53,0.08)', overflow: 'hidden' }}
    >
      <div style={{ padding: 8, borderBottom: '1px solid var(--color-border-subtle, rgba(0,28,53,0.12))' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 10px', minHeight: 36, borderRadius: 8, border: `1.5px solid ${focused ? 'var(--color-accent-active, #001C35)' : 'var(--color-border, rgba(0,28,53,0.18))'}` }}>
          <Search size={14} color="var(--color-text-secondary)" aria-hidden />
          <input ref={inputRef} value={q} onChange={e => setQ(e.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} placeholder={searchLabel} aria-label={searchLabel} style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', fontSize: 13.5, fontWeight: 500, fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)' }} />
        </div>
      </div>
      <div role="listbox" aria-multiselectable aria-label={searchLabel} style={{ maxHeight: listMax, overflowY: 'auto', padding: '4px 0' }}>
        {groups.map(g => {
          const items = shown.filter(o => o.group === g);
          if (!items.length) return null;
          return (
            <div key={g} role="group" aria-label={g}>
              <div style={{ padding: '8px 12px 4px', fontSize: 13, fontWeight: 700, color: 'var(--color-text-secondary)' }}>{g}</div>
              {items.map(o => {
                const on = chosen(o);
                const [name, detail] = o.label.split(/, (.+)/);
                return (
                  <button
                    key={o.key}
                    type="button"
                    role="option"
                    aria-selected={on}
                    onClick={() => onToggle(o)}
                    style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', minHeight: 36, padding: '0 12px', border: 'none', background: on ? 'rgba(0,28,53,0.05)' : 'none', textAlign: 'left', cursor: 'pointer', fontFamily: 'var(--font-primary)', fontSize: 13.5 }}
                  >
                    <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      <span style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>{name}</span>
                      {detail && <span style={{ fontWeight: 500, color: 'var(--color-text-secondary)' }}> · {detail}</span>}
                    </span>
                    {on && <Check size={16} color="var(--color-accent-active, #001C35)" aria-hidden />}
                  </button>
                );
              })}
            </div>
          );
        })}
        {!shown.length && <p style={{ ...mutedStyle, padding: '8px 12px' }}>{noMatch}</p>}
      </div>
    </div>
  );
}
