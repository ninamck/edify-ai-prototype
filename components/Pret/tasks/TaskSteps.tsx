'use client';

import Link from 'next/link';
import { useEffect, useMemo } from 'react';
import { CloudOff, ExternalLink, Wifi } from 'lucide-react';
import type { EdifyActionKind } from '@/app/checklists/types';
import { closeToday, isSafeCount, timeOf, todaysCounts, useCashCloses, useCashCounts } from '@/components/Pret/cashStore';
import { useSubmittedCounts } from '@/components/Pret/countStore';
import { usePretState } from '@/components/Pret/pretStore';
import { updateStoreInstances, useChecklistStore } from '@/app/checklists/templatesStore';

export const EDIFY_ACTION: Record<EdifyActionKind, { label: string; href: string; manual: boolean }> = {
  'cash-safe-float': { label: 'Count the safe', href: '/cash/count?kind=safe-float', manual: false },
  'cash-close': { label: 'Close the day', href: '/cash/close', manual: false },
  'stock-count': { label: 'Count stock', href: '/stock?tab=stocktake', manual: false },
  receive: { label: 'Receive the delivery', href: '/receive', manual: true },
  'log-waste': { label: 'Log waste', href: '/log-waste', manual: true },
};

/** What Edify already knows was done today, so the step ticks itself. */
function useDoneInEdify(kind: EdifyActionKind, siteId: string | undefined): string | null {
  const [counts] = useCashCounts();
  const [closes] = useCashCloses();
  const [submitted] = useSubmittedCounts();
  return useMemo(() => {
    if (!siteId) return null;
    if (kind === 'cash-safe-float') {
      const c = todaysCounts(counts, siteId).find(x => isSafeCount(x.kind));
      return c ? `Safe counted in Edify at ${timeOf(c.when)} by ${c.countedBy}` : null;
    }
    if (kind === 'cash-close') {
      const c = closeToday(siteId, closes);
      return c ? `Day closed in Edify at ${timeOf(c.when)} by ${c.by}` : null;
    }
    if (kind === 'stock-count') {
      const today = new Date().toDateString();
      const c = submitted.find(s => s.siteId === siteId && new Date(s.date).toDateString() === today);
      return c ? `Counted in Edify at ${new Date(c.date).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} by ${c.counterName}` : null;
    }
    return null;
  }, [kind, siteId, counts, closes, submitted]);
}

const box: React.CSSProperties = {
  padding: '12px 14px',
  borderRadius: 10,
  border: '1px solid var(--color-border-subtle)',
  background: 'var(--color-bg-surface)',
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
};

const btn = (primary: boolean): React.CSSProperties => ({
  minHeight: 44,
  padding: '10px 14px',
  borderRadius: 10,
  border: primary ? 'none' : '1.5px solid var(--color-accent-active)',
  background: primary ? 'var(--color-accent-active)' : '#fff',
  color: primary ? 'var(--color-text-on-active)' : 'var(--color-accent-active)',
  fontSize: 14,
  fontWeight: 700,
  fontFamily: 'var(--font-primary)',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 6,
  textDecoration: 'none',
});

/** A step done on another Edify screen. It ticks itself when Edify sees the work. */
export function EdifyActionStep({ kind, siteId, value, onChange }: {
  kind: EdifyActionKind;
  siteId?: string;
  value: string | null;
  onChange: (v: string | null) => void;
}) {
  const action = EDIFY_ACTION[kind];
  const seen = useDoneInEdify(kind, siteId);

  useEffect(() => {
    if (seen && value !== seen) onChange(seen);
  }, [seen, value, onChange]);

  if (value) {
    return (
      <div style={box}>
        <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: 'var(--color-success)' }}>{value}</p>
        {!seen && (
          <button type="button" onClick={() => onChange(null)} style={{ ...btn(false), alignSelf: 'flex-start', minHeight: 36, fontSize: 13 }}>
            Undo
          </button>
        )}
      </div>
    );
  }
  return (
    <div style={box}>
      <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.45 }}>
        {action.manual
          ? 'Do this in Edify, then come back and mark it done.'
          : 'Do this in Edify. This step ticks itself when it’s done, so you don’t have to come back.'}
      </p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Link href={action.href} style={btn(true)}>
          {action.label} <ExternalLink size={14} aria-hidden />
        </Link>
        {action.manual && (
          <button
            type="button"
            onClick={() => onChange(`Marked as done at ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`)}
            style={btn(false)}
          >
            Mark as done
          </button>
        )}
      </div>
    </div>
  );
}

/** Something the team must read before they carry on. */
export function ReadConfirmStep({ body, value, onChange }: { body?: string; value: boolean; onChange: (v: boolean | null) => void }) {
  return (
    <div style={box}>
      {body && <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: 'var(--color-text-primary)', whiteSpace: 'pre-line' }}>{body}</p>}
      {value ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-success)' }}>Read and confirmed</span>
          <button type="button" onClick={() => onChange(null)} style={{ ...btn(false), minHeight: 36, fontSize: 13 }}>Undo</button>
        </div>
      ) : (
        <button type="button" onClick={() => onChange(true)} style={{ ...btn(true), alignSelf: 'flex-start' }}>
          I&rsquo;ve read this
        </button>
      )}
    </div>
  );
}

// ── Offline ─────────────────────────────────────────────────────────

/** The demo's network switch. Real shops follow the phone's connection. */
export const useOfflineDemo = () => usePretState<boolean>('offline-demo', false);

export function OfflineSwitch() {
  const [offline, setOffline] = useOfflineDemo();
  return (
    <button
      type="button"
      aria-pressed={offline}
      onClick={() => setOffline(!offline)}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 32, padding: '4px 10px', borderRadius: 999,
        border: '1px solid var(--color-border)', background: offline ? 'var(--color-warning-light)' : '#fff',
        color: 'var(--color-text-primary)', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--font-primary)',
        whiteSpace: 'nowrap', flexShrink: 0,
      }}
    >
      {offline ? <CloudOff size={13} aria-hidden /> : <Wifi size={13} aria-hidden />}
      {offline ? 'Offline (demo)' : 'Online'}
    </button>
  );
}

/** Sends anything saved offline once the shop is back online. */
export function usePendingSync(siteId: string): number {
  const [offline] = useOfflineDemo();
  const store = useChecklistStore();
  const pending = store.instances.filter(i => i.siteId === siteId && i.pendingSync).map(i => i.id);
  const key = pending.join(',');
  useEffect(() => {
    if (offline || !key) return;
    const t = setTimeout(() => updateStoreInstances(key.split(','), () => ({ pendingSync: false })), 1500);
    return () => clearTimeout(t);
  }, [offline, key]);
  return pending.length;
}
