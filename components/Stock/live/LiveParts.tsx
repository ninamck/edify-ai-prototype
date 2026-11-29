'use client';

import type { CSSProperties } from 'react';
import { CircleAlert, RefreshCw } from 'lucide-react';
import type { StockItem } from '../status';
import { UPDATE_MINUTES, hm, landsBy, type Freshness } from './liveStock';

export type ParStatus = 'empty' | 'below' | 'above' | 'none';

export const PAR_LABEL: Record<ParStatus, string> = {
  empty: 'Empty',
  below: 'Below minimum',
  above: 'Above minimum',
  none: 'No par set',
};

const PAR_TONE: Record<ParStatus, CSSProperties> = {
  empty: { background: 'var(--color-error-light)', color: 'var(--color-error)', borderColor: 'var(--color-error-border)' },
  below: { background: 'var(--color-warning-light)', color: 'var(--color-warning)', borderColor: 'var(--color-warning-border)' },
  above: { background: 'var(--color-success-light)', color: 'var(--color-success)', borderColor: 'var(--color-success-border)' },
  none: { background: 'var(--color-bg-hover)', color: 'var(--color-text-secondary)', borderColor: 'var(--color-border-subtle)' },
};

export function parStatus(item: StockItem): ParStatus {
  if (item.currentStock <= 0) return 'empty';
  if (item.parLevel === null) return 'none';
  return item.currentStock < item.parLevel ? 'below' : 'above';
}

export function ParBadge({ status }: { status: ParStatus }) {
  return (
    <span style={{ ...CHIP, ...PAR_TONE[status] }}>{PAR_LABEL[status]}</span>
  );
}

export function UpdatingChip() {
  return (
    <span style={{ ...CHIP, background: 'var(--color-bg-hover)', color: 'var(--color-text-primary)', borderColor: 'var(--color-border)' }}>
      <RefreshCw size={11} aria-hidden /> Updating
    </span>
  );
}

export function qty(n: number, unit: string): string {
  const shown = Number.isInteger(n) ? n : Math.round(n * 10) / 10;
  return `${shown} ${unit}`;
}

/** What to say when the figures aren't current. The stock screens and the basket add their own next step. */
export function freshnessWarning(fresh: Freshness): { title: string; body: string } | null {
  if (fresh.tills === 'behind') {
    return {
      title: `Stock as of ${hm(fresh.stockAt)}, ${fresh.minutesOld} minutes ago.`,
      body: `Updates are running late, so sales since ${hm(fresh.salesTo)} aren't added yet. Nothing is lost: Edify adds them when it catches up.`,
    };
  }
  if (fresh.tills === 'stopped') {
    return {
      title: `No till sales since ${hm(fresh.salesTo)}.`,
      body: "Stock may read high, because sales since then aren't in.",
    };
  }
  return null;
}

/** One line per screen saying how fresh the figures are. Never one per row. */
export function FreshnessLine({ fresh, updating = 0 }: { fresh: Freshness; updating?: number }) {
  const mine = updating > 0
    ? ` ${updating === 1 ? 'One line you counted or edited is' : `${updating} lines you counted or edited are`} marked updating until Edify adds ${updating === 1 ? 'it' : 'them'}, ${landsBy(fresh)}.`
    : '';
  const warning = freshnessWarning(fresh);
  if (!warning) {
    return (
      <p role="status" style={LINE}>
        <span aria-hidden style={{ width: 8, height: 8, borderRadius: 4, background: 'var(--color-success)', flexShrink: 0, marginTop: 5 }} />
        <span>
          <strong>Stock as of {hm(fresh.stockAt)}.</strong> Till sales in to {hm(fresh.salesTo)}. Updates every {UPDATE_MINUTES} minutes.{mine}
        </span>
      </p>
    );
  }
  const next = fresh.tills === 'stopped' ? ' Check the tills are online, and count the lines that matter before you order.' : '';
  return (
    <p role="status" style={{ ...LINE, ...WARN }}>
      <CircleAlert size={16} aria-hidden style={{ flexShrink: 0, marginTop: 1 }} />
      <span>
        <strong>{warning.title}</strong> {warning.body}{next}{mine}
      </span>
    </p>
  );
}

const CHIP: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  padding: '2px 8px',
  borderRadius: 999,
  borderWidth: 1,
  borderStyle: 'solid',
  fontSize: 11,
  fontWeight: 600,
  whiteSpace: 'nowrap',
};

const LINE: CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: 8,
  margin: 0,
  padding: '10px 14px',
  borderRadius: 10,
  borderWidth: 1,
  borderStyle: 'solid',
  borderColor: 'var(--color-border-subtle)',
  background: '#ffffff',
  fontSize: 13,
  lineHeight: 1.45,
  color: 'var(--color-text-primary)',
};

const WARN: CSSProperties = {
  background: 'var(--color-warning-light)',
  borderColor: 'var(--color-warning-border)',
};
