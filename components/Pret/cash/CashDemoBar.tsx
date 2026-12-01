'use client';

import { useEffect, useState } from 'react';
import { CASH_CLOCKS, cashNow, useCashClock } from '../cashClock';

/** Presenter-only demo clock for the cash screens. Press D to open or close it. */
export default function CashDemoBar() {
  const [open, setOpen] = useState(false);
  const [, setTick] = useState(0);
  const [clock, setClock] = useCashClock();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable))) return;
      if (e.key.toLowerCase() === 'd') setOpen(o => !o);
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => setTick(n => n + 1), 15000);
    return () => window.clearInterval(id);
  }, [open]);

  if (!open) return null;
  const time = cashNow().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

  return (
    <div role="dialog" aria-label="Demo clock" style={{
      position: 'fixed', right: 16, bottom: 16, zIndex: 1000, width: 300, padding: 14, borderRadius: 12,
      background: '#ffffff', border: '1px solid var(--color-border)', boxShadow: '0 8px 24px rgba(0, 0, 0, 0.12)',
      display: 'flex', flexDirection: 'column', gap: 10, fontFamily: 'var(--font-primary)',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <strong style={{ fontSize: 14, color: 'var(--color-text-primary)' }}>Demo clock</strong>
        <span style={{ fontSize: 13, fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-primary)' }}>Now {time}</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {CASH_CLOCKS.map(c => {
          const on = clock === c.id;
          return (
            <button key={c.id} type="button" aria-pressed={on} onClick={() => setClock(c.id)} style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, minHeight: 44, padding: '0 12px',
              borderRadius: 8, border: on ? '1px solid transparent' : '1px solid var(--color-border)', cursor: 'pointer',
              background: on ? 'var(--color-accent-active)' : '#ffffff', color: on ? 'var(--color-text-on-active)' : 'var(--color-text-primary)',
              fontFamily: 'inherit', fontSize: 13, textAlign: 'left',
            }}>
              <span style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{c.label}</span>
              <span style={{ fontSize: 12, color: on ? 'var(--color-text-on-active)' : 'var(--color-text-secondary)' }}>{c.hint}</span>
            </button>
          );
        })}
      </div>
      <span style={{ fontSize: 12, lineHeight: 1.4, color: 'var(--color-text-secondary)' }}>
        Time keeps running from the point you pick. Press D to hide. Reset walkthrough sets it back to real time.
      </span>
    </div>
  );
}
