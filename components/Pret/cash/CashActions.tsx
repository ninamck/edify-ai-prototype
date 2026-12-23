'use client';

import Link from 'next/link';
import type { CSSProperties } from 'react';
import { ChevronRight } from 'lucide-react';
import * as ui from '@/components/Pret/supportCentreUi';
import type { CashAudience } from '../cashOperators';
import { SAFE_AT_CLOSE, SAFE_AT_HANDOVER, SAFE_AT_OPENING } from '../cashSetup';

type Action = { label: string; href: string; note?: string };
export type CardState = { value: string; sub: string; warn: boolean };

const hairline = '1px solid var(--color-border-subtle)';
const WARN = { bg: 'var(--color-warning-light)', fg: 'var(--color-warning)', border: 'var(--color-warning-border)' };

function ActionCard({ id, title, state, actions }: { id: string; title: string; state: CardState; actions: Action[] }) {
  const style: CSSProperties = {
    ...ui.card, display: 'grid', gridRow: 'span 4', gridTemplateRows: 'subgrid', rowGap: 4, alignContent: 'start', minWidth: 0,
    ...(state.warn ? { background: WARN.bg, border: `1px solid ${WARN.border}` } : {}),
  };
  return (
    <section aria-labelledby={id} style={style}>
      <h2 id={id} style={ui.h2}>{title}</h2>
      <p style={{ margin: 0, fontSize: 20, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: state.warn ? WARN.fg : 'var(--color-text-primary)' }}>{state.value}</p>
      <p style={{ margin: 0, fontSize: 12, color: 'var(--color-text-secondary)' }}>{state.sub}</p>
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

/** What Set-up switches on for the Today actions. */
export type ActionSetup = { paidOuts: boolean; safeCounts: string[]; change: boolean; charity: boolean; collector: boolean };

const SAFE_ACTIONS: [string, Action][] = [
  [SAFE_AT_OPENING, { label: 'Opening safe count', href: '/cash/count?kind=safe-float' }],
  [SAFE_AT_HANDOVER, { label: 'Handover safe count', href: '/cash/count?kind=handover' }],
  [SAFE_AT_CLOSE, { label: 'Closing safe count', href: '/cash/count?kind=safe-close' }],
];

/**
 * What the shop holds, with what the manager can do about each. The only time
 * cues: the opening safe count while it is due, and after close, closing the
 * tills in place of skims and spot checks. `tillsLeft` is set only after close.
 */
export default function CashActions({ audience, tills, safe, bags, setup, paidOutsToExplain, openingDue, tillsLeft }: {
  audience: CashAudience; tills: CardState; safe: CardState; bags: CardState; setup: ActionSetup; paidOutsToExplain?: number;
  openingDue?: boolean; tillsLeft?: number;
}) {
  const paidOuts: Action = { label: 'Paid outs', href: '/cash/paid-outs', note: paidOutsToExplain ? `${paidOutsToExplain} to explain` : undefined };
  const tillActions: Record<CashAudience, Action[]> = {
    pret: [
      { label: 'Skim a till', href: '/cash/count?kind=skim' },
      { label: 'Spot check', href: '/cash/count?kind=spot-check' },
      { label: 'Close a till', href: '/cash/count?kind=cash-out' },
    ],
    pub: [
      { label: 'Skim a till', href: '/cash/count?kind=skim' },
      { label: 'Spot check', href: '/cash/count?kind=spot-check' },
      { label: 'Early cash-out', href: '/cash/count?kind=cash-out' },
      { label: 'Cash in or out', href: '/cash/movements' },
    ],
    dunkin: [
      { label: 'Skim the till', href: '/cash/count?kind=skim' },
      { label: 'Spot check', href: '/cash/count?kind=spot-check' },
      { label: 'Close the till', href: '/cash/count?kind=cash-out' },
    ],
    turtle: [
      { label: 'Skim a till', href: '/cash/count?kind=skim' },
      { label: 'Spot check', href: '/cash/count?kind=spot-check' },
      { label: 'Close a till', href: '/cash/count?kind=cash-out' },
    ],
  };
  const afterClose = tillsLeft !== undefined;
  const closeNote = !tillsLeft ? 'Counted' : audience === 'dunkin' ? 'To count' : `${tillsLeft} to count`;
  const tillsNow = afterClose
    ? tillActions[audience]
      .filter(a => !/kind=(skim|spot-check)/.test(a.href) && !(audience === 'pub' && a.href.endsWith('kind=cash-out')))
      .map(a => (a.href.endsWith('kind=cash-out') ? { ...a, note: closeNote } : a))
    : tillActions[audience];
  const safeActions: Action[] = [
    ...SAFE_ACTIONS.filter(([when]) => setup.safeCounts.includes(when))
      .map(([when, a]) => (openingDue && when === SAFE_AT_OPENING ? { ...a, note: 'Due now' } : a)),
    { label: 'Ad hoc safe count', href: '/cash/count?kind=safe-check' },
  ];
  const bankActions: Action[] = [
    { label: setup.collector ? 'Record a collection' : 'Record a deposit', href: '/cash/collection' },
    ...(setup.charity ? [{ label: 'Charity banking', href: '/cash/charity' }] : []),
    ...(setup.change ? [{ label: 'Record change received', href: '/cash/change' }] : []),
  ];
  const tillsCard = <ActionCard key="tills" id="tills-h" title={audience === 'dunkin' ? 'Till' : 'Tills'} state={tills} actions={setup.paidOuts ? [...tillsNow, paidOuts] : tillsNow} />;
  const safeCard = <ActionCard key="safe" id="safe-h" title="Safe" state={safe} actions={safeActions} />;
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
        {openingDue ? [safeCard, tillsCard] : [tillsCard, safeCard]}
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
