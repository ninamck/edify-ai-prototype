'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Minus, Plus, Printer, Tag, X } from 'lucide-react';
import { usePretState } from '@/components/Pret/pretStore';
import { formatHHMM } from './labelJobs';

/** One tub to weigh up: an ingredient for one recipe on the day's plan. */
export type WeighUpLine = {
  id: string;
  ingredient: string;
  amount: string;
  forName: string;
};

type Printed = Record<string, { qty: number; at: string }[]>;
const NONE: Printed = {};

/**
 * Weigh-up labels from the ingredient summary, sent to the back-of-house
 * label printer in place of handwritten tub labels. One label per tub by
 * default; the printer holds the label format.
 */
export default function WeighUpLabelsButton({ lines }: { lines: WeighUpLine[] }) {
  const [printed, setPrinted] = usePretState<Printed>('weighup-labels', NONE);
  const [open, setOpen] = useState(false);
  const printedCount = lines.filter(l => printed[l.id]?.length).length;

  function print(qtyById: Record<string, number>) {
    const at = new Date().toISOString();
    setPrinted(prev => {
      const next = { ...prev };
      for (const [id, qty] of Object.entries(qtyById)) next[id] = [...(next[id] ?? []), { qty, at }];
      return next;
    });
    setOpen(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={lines.length === 0}
        title={lines.length === 0 ? 'Nothing on the plan needs weighing up' : 'Print weigh-up labels for the tubs'}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 7,
          padding: '8px 14px',
          borderRadius: 8,
          border: '1px solid var(--color-border-subtle)',
          background: 'var(--color-bg-surface)',
          color: 'var(--color-text-primary)',
          fontSize: 13,
          fontWeight: 700,
          fontFamily: 'var(--font-primary)',
          cursor: lines.length === 0 ? 'not-allowed' : 'pointer',
          opacity: lines.length === 0 ? 0.5 : 1,
        }}
      >
        <Tag size={15} />
        Print labels
        {printedCount > 0 && (
          <span
            aria-label={`${printedCount} of ${lines.length} tubs printed`}
            style={{ fontWeight: 600, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums' }}
          >
            {printedCount}/{lines.length}
          </span>
        )}
      </button>
      {open && typeof document !== 'undefined' &&
        createPortal(
          <WeighUpDialog lines={lines} printed={printed} onClose={() => setOpen(false)} onPrint={print} />,
          document.body,
        )}
    </>
  );
}

function WeighUpDialog({
  lines,
  printed,
  onClose,
  onPrint,
}: {
  lines: WeighUpLine[];
  printed: Printed;
  onClose: () => void;
  onPrint: (qtyById: Record<string, number>) => void;
}) {
  // Tubs already labelled start unticked, so reopening the window prints only what's left.
  const [qty, setQty] = useState<Record<string, number>>(() =>
    Object.fromEntries(lines.map(l => [l.id, printed[l.id]?.length ? 0 : 1])),
  );
  const printRef = useRef<HTMLButtonElement>(null);
  const total = useMemo(() => Object.values(qty).reduce((s, n) => s + n, 0), [qty]);
  const allOn = lines.every(l => (qty[l.id] ?? 0) > 0);

  useEffect(() => {
    printRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = (id: string, n: number) => setQty(prev => ({ ...prev, [id]: Math.max(0, Math.min(20, n)) }));

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1100,
        background: 'rgba(0,12,30,0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        fontFamily: 'var(--font-primary)',
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="weighup-title"
        onClick={e => e.stopPropagation()}
        style={{
          width: 620,
          maxWidth: '100%',
          maxHeight: '100%',
          background: '#ffffff',
          borderRadius: 18,
          boxShadow: '0 24px 64px rgba(0,0,0,0.4)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '22px 24px 14px' }}>
          <div style={{ flex: 1 }}>
            <h2 id="weighup-title" style={{ margin: 0, fontSize: 22, fontWeight: 700, color: 'var(--color-text-primary)' }}>
              Print weigh-up labels
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 14, color: 'var(--color-text-secondary)' }}>
              One label per tub, on the back-of-house label printer.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" style={iconBtn}>
            <X size={18} />
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 24px',
            borderTop: '1px solid var(--color-border-subtle)',
            borderBottom: '1px solid var(--color-border-subtle)',
            fontSize: 12,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            color: 'var(--color-text-muted)',
          }}
        >
          <span>{lines.length} tubs</span>
          <button
            type="button"
            onClick={() => setQty(Object.fromEntries(lines.map(l => [l.id, allOn ? 0 : Math.max(1, qty[l.id] ?? 0)])))}
            style={{
              border: 'none',
              background: 'transparent',
              minHeight: 36,
              padding: '0 4px',
              fontSize: 13,
              fontWeight: 700,
              color: 'var(--color-text-primary)',
              textDecoration: 'underline',
              cursor: 'pointer',
              fontFamily: 'var(--font-primary)',
            }}
          >
            {allOn ? 'Clear all' : 'Select all'}
          </button>
        </div>

        <ul style={{ listStyle: 'none', margin: 0, padding: '0 24px', overflowY: 'auto', flex: 1 }}>
          {lines.map(line => {
            const n = qty[line.id] ?? 0;
            const last = printed[line.id]?.at(-1);
            return (
              <li
                key={line.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '10px 0',
                  borderBottom: '1px solid var(--color-border-subtle)',
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-text-primary)' }}>
                    {line.ingredient} <span style={{ fontVariantNumeric: 'tabular-nums' }}>· {line.amount}</span>
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                    For {line.forName}
                    {last && ` · printed ${formatHHMM(last.at)}`}
                  </div>
                </div>
                <div role="group" aria-label={`Labels for ${line.ingredient}, ${line.forName}`} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <button type="button" aria-label="One fewer" onClick={() => set(line.id, n - 1)} disabled={n === 0} style={stepBtn(n === 0)}>
                    <Minus size={18} />
                  </button>
                  <span
                    aria-live="polite"
                    style={{
                      minWidth: 32,
                      textAlign: 'center',
                      fontSize: 20,
                      fontWeight: 700,
                      fontVariantNumeric: 'tabular-nums',
                      color: n === 0 ? 'var(--color-text-muted)' : 'var(--color-text-primary)',
                    }}
                  >
                    {n}
                  </span>
                  <button type="button" aria-label="One more" onClick={() => set(line.id, n + 1)} disabled={n >= 20} style={stepBtn(n >= 20)}>
                    <Plus size={18} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 10,
            padding: '16px 24px 22px',
            borderTop: '1px solid var(--color-border-subtle)',
          }}
        >
          <button type="button" onClick={onClose} style={secondaryBtn}>
            Cancel
          </button>
          <button
            ref={printRef}
            type="button"
            disabled={total === 0}
            onClick={() => onPrint(Object.fromEntries(Object.entries(qty).filter(([, n]) => n > 0)))}
            style={{ ...primaryBtn, opacity: total === 0 ? 0.5 : 1, cursor: total === 0 ? 'not-allowed' : 'pointer' }}
          >
            <Printer size={18} /> Print {total} label{total === 1 ? '' : 's'}
          </button>
        </div>
      </div>
    </div>
  );
}

const primaryBtn: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
  minHeight: 52,
  minWidth: 200,
  padding: '0 18px',
  borderRadius: 12,
  border: 'none',
  background: 'var(--color-accent-active)',
  color: '#ffffff',
  fontSize: 16,
  fontWeight: 700,
  fontFamily: 'var(--font-primary)',
};

const secondaryBtn: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: 52,
  padding: '0 18px',
  borderRadius: 12,
  border: '1.5px solid var(--color-border)',
  background: '#ffffff',
  color: 'var(--color-text-primary)',
  fontSize: 16,
  fontWeight: 700,
  fontFamily: 'var(--font-primary)',
  cursor: 'pointer',
};

const iconBtn: React.CSSProperties = {
  width: 44,
  height: 44,
  borderRadius: 10,
  border: '1px solid var(--color-border-subtle)',
  background: '#ffffff',
  color: 'var(--color-text-primary)',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  flexShrink: 0,
};

function stepBtn(disabled: boolean): React.CSSProperties {
  return {
    width: 44,
    height: 44,
    borderRadius: 12,
    border: '1.5px solid var(--color-border)',
    background: '#ffffff',
    color: 'var(--color-text-primary)',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.4 : 1,
  };
}
