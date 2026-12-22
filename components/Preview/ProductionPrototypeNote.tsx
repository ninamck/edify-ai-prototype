'use client';

import { FlaskConical } from 'lucide-react';
import { isPretPreview } from '@/lib/demoConfig';

/** Pret's preview only: says the production screens are a prototype, not what Edify runs today. */
export default function ProductionPrototypeNote() {
  if (!isPretPreview) return null;
  return (
    <p
      role="note"
      style={{
        margin: 0,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '8px 20px',
        background: '#FEF3E2',
        borderBottom: '1px solid #F5D9A8',
        color: '#5C2A00',
        fontFamily: 'var(--font-primary)',
        fontSize: 13,
        lineHeight: 1.45,
      }}
    >
      <FlaskConical size={14} aria-hidden style={{ flexShrink: 0 }} />
      <span>
        <strong>Prototype only.</strong> Production here is early thinking and works differently from production in Edify today.
      </span>
    </p>
  );
}
