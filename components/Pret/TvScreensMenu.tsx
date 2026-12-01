'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, ExternalLink, Tv } from 'lucide-react';
import { AREA_BACK_BUTTON } from '@/components/TopBar/AreaTopBar';

const SCREENS = [
  { href: '/kitchen-tv', label: 'Kitchen TV', sub: 'Production, duties and recalls' },
  { href: '/staff-tv', label: 'Staff room screen', sub: 'Rota, sales and Weekly Pret' },
];

/** Opens Victoria Hub's TV screens in a new tab, so the Support Centre sees what the shop sees. */
export default function TvScreensMenu() {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={wrap} style={{ position: 'relative' }}>
      <button ref={trigger} type="button" aria-expanded={open} aria-controls={menuId} onClick={() => setOpen(o => !o)} style={{ ...AREA_BACK_BUTTON, gap: 6 }}>
        <Tv size={14} aria-hidden /> TV screens <ChevronDown size={13} aria-hidden />
      </button>
      {open && (
        <ul
          id={menuId}
          aria-label="Victoria Hub TV screens"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            right: 0,
            zIndex: 210,
            minWidth: 260,
            margin: 0,
            padding: 6,
            listStyle: 'none',
            background: '#ffffff',
            border: '1px solid var(--color-border-subtle)',
            borderRadius: 10,
            boxShadow: '0 6px 20px rgba(58,48,40,0.12)',
          }}
        >
          <li aria-hidden style={{ padding: '4px 12px 2px', fontSize: 11, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--color-text-secondary)' }}>Victoria Hub</li>
          {SCREENS.map(s => (
            <li key={s.href}>
              <a
                href={s.href}
                target="_blank"
                rel="noopener"
                onClick={() => setOpen(false)}
                style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, padding: '6px 12px', borderRadius: 6, textDecoration: 'none', color: 'var(--color-text-primary)', fontFamily: 'var(--font-primary)' }}
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--color-bg-hover)'; }}
                onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
              >
                <span style={{ flex: 1 }}>
                  <span style={{ display: 'block', fontSize: 14, fontWeight: 600 }}>{s.label}</span>
                  <span style={{ display: 'block', fontSize: 12, color: 'var(--color-text-secondary)' }}>{s.sub}</span>
                </span>
                <ExternalLink size={14} aria-hidden style={{ color: 'var(--color-text-secondary)' }} />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
