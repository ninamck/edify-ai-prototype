'use client';

import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';

/**
 * How many labels: tap minus or plus, or tap the number and type it. Big
 * enough for a gloved finger on the bench tablet. Tapping the number selects
 * it, so typing replaces it.
 */
export default function LabelCountInput({
  value,
  onChange,
  min,
  max,
  label,
  size = 'lg',
  id,
}: {
  value: number;
  onChange: (n: number) => void;
  min: number;
  max: number;
  /** Read out for the number box, e.g. "Labels for Caster sugar". */
  label: string;
  size?: 'lg' | 'sm';
  id?: string;
}) {
  // While typing, the box shows what was typed, even if it's empty.
  const [draft, setDraft] = useState<string | null>(null);

  const clamp = (n: number) => Math.max(min, Math.min(max, n));
  const lg = size === 'lg';
  const btn = lg ? 56 : 44;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: lg ? 12 : 6 }}>
      <button
        type="button"
        aria-label="One fewer"
        onClick={() => {
          setDraft(null);
          onChange(clamp(value - 1));
        }}
        disabled={value <= min}
        style={stepBtn(btn, value <= min)}
      >
        <Minus size={lg ? 22 : 18} />
      </button>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        aria-label={label}
        value={draft ?? String(value)}
        onFocus={e => e.currentTarget.select()}
        onClick={e => e.currentTarget.select()}
        onChange={e => {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 3);
          setDraft(digits);
          if (digits !== '') onChange(clamp(Number(digits)));
        }}
        onBlur={() => setDraft(null)}
        style={{
          width: lg ? 96 : 56,
          height: btn,
          padding: 0,
          borderRadius: lg ? 14 : 12,
          border: '1.5px solid var(--color-border)',
          background: '#ffffff',
          textAlign: 'center',
          fontSize: lg ? 32 : 20,
          fontWeight: 700,
          fontFamily: 'var(--font-primary)',
          fontVariantNumeric: 'tabular-nums',
          color: value === 0 ? 'var(--color-text-muted)' : 'var(--color-text-primary)',
          boxSizing: 'border-box',
        }}
      />
      <button
        type="button"
        aria-label="One more"
        onClick={() => {
          setDraft(null);
          onChange(clamp(value + 1));
        }}
        disabled={value >= max}
        style={stepBtn(btn, value >= max)}
      >
        <Plus size={lg ? 22 : 18} />
      </button>
    </div>
  );
}

function stepBtn(size: number, disabled: boolean): React.CSSProperties {
  return {
    width: size,
    height: size,
    borderRadius: size > 48 ? 14 : 12,
    border: '1.5px solid var(--color-border)',
    background: '#ffffff',
    color: 'var(--color-text-primary)',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.4 : 1,
    flexShrink: 0,
  };
}
