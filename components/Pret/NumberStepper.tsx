'use client';

import type { CSSProperties } from 'react';
import { Minus, Plus } from 'lucide-react';
import * as ui from './supportCentreUi';

/** Count a quantity on a phone or tablet: −, the number, +. */
export default function NumberStepper({ value, onChange, name, id, inputLabel, blankAtZero }: {
  value: number;
  onChange: (n: number) => void;
  /** What one step is, for the buttons: "One more {name}". */
  name: string;
  /** Pass when a visible <label htmlFor> names the box; otherwise give inputLabel. */
  id?: string;
  inputLabel?: string;
  /** Show an empty box with a 0 placeholder until something is counted. */
  blankAtZero?: boolean;
}) {
  const atZero = value <= 0;
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
      <button type="button" aria-label={`One fewer ${name}`} disabled={atZero} onClick={() => onChange(value - 1)}
        style={{ ...BTN, opacity: atZero ? 0.4 : 1, cursor: atZero ? 'not-allowed' : 'pointer' }}>
        <Minus size={18} aria-hidden />
      </button>
      <input
        id={id}
        aria-label={id ? undefined : inputLabel}
        inputMode="numeric"
        placeholder={blankAtZero ? '0' : undefined}
        value={blankAtZero && atZero ? '' : value}
        onChange={e => onChange(Number(e.target.value.replace(/\D/g, '')) || 0)}
        style={INPUT}
      />
      <button type="button" aria-label={`One more ${name}`} onClick={() => onChange(value + 1)} style={BTN}>
        <Plus size={18} aria-hidden />
      </button>
    </div>
  );
}

const BTN: CSSProperties = {
  width: 44, height: 44, flexShrink: 0, borderRadius: 8, border: '1px solid var(--color-border)', background: '#ffffff',
  color: 'var(--color-text-primary)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
};
const INPUT: CSSProperties = { ...ui.input, width: 56, height: 44, boxSizing: 'border-box', textAlign: 'center', fontSize: 16, fontWeight: 700 };
