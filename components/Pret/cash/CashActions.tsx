'use client';

import Link from 'next/link';
import type { CSSProperties } from 'react';
import { ChevronRight } from 'lucide-react';
import * as ui from '@/components/Pret/supportCentreUi';

type Action = { label: string; href: string; note?: string };
export type CardState = { value: string; sub: string; warn: boolean };

const hairline = '1px solid var(--color-border-subtle)';
const WARN = { bg: 'var(--color-warning-light)', fg: 'var(--color-warning)', border: 'var(--color-warning-border)' };

function ActionCard({ id, title, state, actions }: { id: string; title: string; state: CardState; actions: Action[] }) {
  const style: CSSProperties = {
    ...ui.card, gap: 4, minWidth: 0,
    ...(state.warn ? { background: WARN.bg, border: `1px solid ${WARN.border}` } : {}),
  };
  return (
    <section aria-labelledby={id} style={style}>
      <h2 id={id} style={ui.h2}>{title}</h2>
      <p style={{ margin: 0, fontSize: 20, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: state.warn ? WARN.fg : 'var(--color-text-primary)' }}>{state.value}</p>
      {state.sub && <p style={{ margin: 0, fontSize: 12, color: 'var(--color-text-secondary)' }}>{state.sub}</p>}
      <ul style={{ margin: 0, padding: '12px 0 0', listStyle: 'none' }}>
        {actions.map(a => (
          <li key={a.href} style={{ borderTop: hairline }}>
            <Link href={a.href} style={{ minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, textDecoration: 'none', color: 'var(--color-text-primary)', fontSize: 14, fontWeight: 600 }}>
              <span>{a.label}</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                {a.note && <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)' }}>{a.note}</span>}
                <ChevronRight size={16} aria-hidden style={{ color: 'var(--color-text-secondary)' }} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What the shop holds, with what the manager can do about each, and no times or statuses. */
export default function CashActions({ pret, tills, safe, bags, paidOutsToExplain }: {
  pret: boolean; tills: CardState; safe: CardState; bags: CardState; paidOutsToExplain?: number;
}) {
  const tillActions: Action[] = pret
    ? [
      { label: 'Skim a till', href: '/cash/count?kind=skim' },
      { label: 'Spot check', href: '/cash/count?kind=spot-check' },
      { label: 'Close a till', href: '/cash/count?kind=cash-out' },
    ]
    : [
      { label: 'Skim a till', href: '/cash/count?kind=skim' },
      { label: 'Spot check', href: '/cash/count?kind=spot-check' },
      { label: 'Early cash-out', href: '/cash/count?kind=cash-out' },
      { label: 'Cash in or out', href: '/cash/movements' },
      { label: 'Paid outs', href: '/cash/paid-outs', note: paidOutsToExplain ? `${paidOutsToExplain} to explain` : undefined },
    ];
  const safeActions: Action[] = pret
    ? [
      { label: 'Opening safe count', href: '/cash/count?kind=safe-float' },
      { label: 'Handover safe count', href: '/cash/count?kind=handover' },
      { label: 'Closing safe count', href: '/cash/count?kind=safe-close' },
      { label: 'Took change from the safe', href: '/cash/count?kind=safe-check', note: 'Count it' },
    ]
    : [
      { label: 'Safe count', href: '/cash/count?kind=safe-float' },
      { label: 'Handover count', href: '/cash/count?kind=handover' },
    ];
  const bankActions: Action[] = pret
    ? [
      { label: 'Record a collection', href: '/cash/collection' },
      { label: 'Charity banking', href: '/cash/charity' },
      { label: 'Change', href: '/cash/change' },
    ]
    : [
      { label: 'Bank the takings', href: '/cash/collection' },
      { label: 'Order change', href: '/cash/change' },
    ];
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
        <ActionCard id="tills-h" title="Tills" state={tills} actions={tillActions} />
        <ActionCard id="safe-h" title="Safe" state={safe} actions={safeActions} />
        <ActionCard id="banking-h" title="Banking" state={bags} actions={bankActions} />
      </div>
      <div>
        <Link href="/cash/close" style={{ ...ui.primaryBtn, minHeight: 44, padding: '0 20px', display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>
          Close the day
        </Link>
      </div>
    </>
  );
}
