'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { FlaskConical } from 'lucide-react';
import { isBrandSwitchable, isDemoBuild } from '@/lib/demoConfig';
import { CASH_CLOCKS, cashNow, useCashClock } from '../cashClock';
import { CASH_AUDIENCE_LABEL, useCashAudience, type CashAudience } from '../cashOperators';
import { resetPretWalkthrough } from '../pretStore';

/**
 * Presenter-only demo controls for the cash screens: customer, clock and reset.
 * Opens from the Demo button in the cash top bar, or the D key. Customer builds
 * hide the button but keep the key.
 */
export default function CashDemoBar() {
  const [open, setOpen] = useState(false);
  const [, setTick] = useState(0);
  const [cleared, setCleared] = useState(false);
  const [clock, setClock] = useCashClock();
  const [audience, setAudience] = useCashAudience();
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const showButton = !isDemoBuild || isBrandSwitchable;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable))) return;
      if (e.key.toLowerCase() === 'd') {
        setOpen(o => !o);
        setCleared(false);
      }
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => setTick(n => n + 1), 15000);
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('mousedown', onDown);
    };
  }, [open]);

  const time = cashNow().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

  return (
    <div ref={wrapRef} style={{ position: 'relative', display: 'inline-flex' }}>
      {showButton && (
        <button type="button" onClick={() => { setOpen(o => !o); setCleared(false); }} aria-expanded={open} aria-controls="cash-demo" style={{
          display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 44, padding: '0 12px', borderRadius: 6,
          background: open ? 'var(--color-bg-surface)' : '#ffffff', border: `1px solid ${open ? 'var(--color-accent-active)' : 'var(--color-border)'}`,
          fontFamily: 'var(--font-primary)', fontSize: 12, fontWeight: 600, color: 'var(--color-text-primary)', cursor: 'pointer', whiteSpace: 'nowrap',
        }}>
          <FlaskConical size={14} aria-hidden style={{ color: 'var(--color-accent-active)' }} />
          Demo
        </button>
      )}
      {open && (
        <div id="cash-demo" role="dialog" aria-label="Demo controls" style={{
          position: showButton ? 'absolute' : 'fixed', top: showButton ? 'calc(100% + 6px)' : undefined, bottom: showButton ? undefined : 16,
          right: showButton ? 0 : 16, zIndex: 1000, width: 320, maxHeight: 'calc(100vh - 96px)', overflowY: 'auto', padding: 14, borderRadius: 12,
          background: '#ffffff', border: '1px solid var(--color-border)', boxShadow: '0 8px 24px rgba(0, 0, 0, 0.12)',
          display: 'flex', flexDirection: 'column', gap: 14, fontFamily: 'var(--font-primary)',
        }}>
          <Group label="Customer">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {(Object.keys(CASH_AUDIENCE_LABEL) as CashAudience[]).map(a => (
                <button key={a} type="button" aria-pressed={audience === a} onClick={() => setAudience(a)} style={option(audience === a)}>
                  <span style={{ fontWeight: 700 }}>{CASH_AUDIENCE_LABEL[a]}</span>
                </button>
              ))}
            </div>
          </Group>

          <Group label="Clock" aside={`Now ${time}`}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {CASH_CLOCKS.map(c => {
                const on = clock === c.id;
                return (
                  <button key={c.id} type="button" aria-pressed={on} onClick={() => setClock(c.id)} style={{ ...option(on), justifyContent: 'space-between' }}>
                    <span style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{c.label}</span>
                    <span style={{ fontSize: 12, color: on ? 'var(--color-text-on-active)' : 'var(--color-text-secondary)' }}>{c.hint}</span>
                  </button>
                );
              })}
            </div>
          </Group>

          <button type="button" onClick={() => { resetPretWalkthrough(); setCleared(true); }} style={{ ...option(false), justifyContent: 'center', fontWeight: 700 }}>
            {cleared ? 'Walkthrough reset' : 'Reset walkthrough'}
          </button>
          <span role="status" style={{ fontSize: 12, lineHeight: 1.4, color: 'var(--color-text-secondary)' }}>
            {cleared
              ? 'Every close, deposit and count from this session is cleared and the clock is back on real time. The customer stays as picked.'
              : 'Time keeps running from the point you pick. Reset clears everything entered this session and puts the clock back on real time. Press D to open or close.'}
          </span>
        </div>
      )}
    </div>
  );
}

function Group({ label, aside, children }: { label: string; aside?: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <strong style={{ fontSize: 13, color: 'var(--color-text-primary)' }}>{label}</strong>
        {aside && <span style={{ fontSize: 13, fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-primary)' }}>{aside}</span>}
      </div>
      {children}
    </div>
  );
}

function option(on: boolean): CSSProperties {
  return {
    display: 'flex', alignItems: 'center', gap: 8, minHeight: 44, padding: '0 12px', borderRadius: 8, cursor: 'pointer',
    border: on ? '1px solid transparent' : '1px solid var(--color-border)',
    background: on ? 'var(--color-accent-active)' : '#ffffff', color: on ? 'var(--color-text-on-active)' : 'var(--color-text-primary)',
    fontFamily: 'inherit', fontSize: 13, textAlign: 'left',
  };
}
