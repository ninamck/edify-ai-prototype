'use client';

import Link from 'next/link';
import type { CSSProperties } from 'react';
import { AlertTriangle } from 'lucide-react';
import { hm, useNow } from '@/components/Stock/live/liveStock';
import { writePretState } from '@/components/Pret/pretStore';
import { CHECKLISTS_TAB_KEY } from '@/app/checklists/tabs';
import { PILL, PILL_BAD } from './RecallDesk';
import { isLive, lotOf, shopState, useRecalls, type Recall } from './recallStore';

const gbp = (n: number) => `£${n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const units = (n: number, unit: string) => `${n.toLocaleString('en-GB')} ${n === 1 ? unit.replace(/s$/, '') : unit}`;
const totals = (r: Recall) => ({
  found: r.shops.reduce((n, s) => n + (s.found ?? 0), 0),
  credited: r.shops.reduce((n, s) => n + (s.credited ?? 0), 0),
  unit: r.shops[0]?.unit ?? 'units',
});

/** Live recalls on the All sites dashboard: how far each has got across the estate. Lifting stays on Day setup's Tasks. */
export default function RecallTrackingTile() {
  const now = useNow();
  const [recalls] = useRecalls();
  if (!now) return null;
  const live = recalls.filter(isLive);
  const last = recalls.filter((r) => !isLive(r)).sort((a, b) => Date.parse(b.liftedAt!) - Date.parse(a.liftedAt!))[0];

  if (live.length === 0) {
    const t = last && totals(last);
    return (
      <div style={BODY}>
        <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>No recalls live.</p>
        {last && t && (
          <p style={SUB}>
            Last: {last.product}, {lotOf(last)}, lifted by {last.liftedBy?.split(' ')[0]} · {last.productId ? `${units(t.found, t.unit)} found · ` : ''}{gbp(t.credited)} credited
          </p>
        )}
      </div>
    );
  }

  return (
    <div style={BODY}>
      <ul style={LIST}>
        {live.map((r) => {
          const done = r.shops.filter((s) => s.doneAt).length;
          const late = r.shops.filter((s) => shopState(r, s, now) === 'late').length;
          const t = totals(r);
          const pct = r.shops.length ? Math.round((done / r.shops.length) * 100) : 0;
          return (
            <li key={r.id} style={ROW}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 14, fontWeight: 700 }}>{r.product}, {lotOf(r)}</span>
                <span style={{ ...PILL, ...PILL_BAD }}><AlertTriangle size={12} aria-hidden /> Recall live</span>
              </div>
              <p style={SUB}>
                {r.ref ? `Recall ${r.ref} · ` : ''}Sent {hm(new Date(r.raisedAt))} · due by {hm(new Date(r.dueAt))}{r.blockOrdering ? ' · ordering blocked' : ''}
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <div aria-hidden style={BAR}>
                  <div style={{ width: `${pct}%`, height: '100%', borderRadius: 999, background: 'var(--color-success)' }} />
                </div>
                <span style={{ fontSize: 13, fontWeight: 600 }}>
                  {done.toLocaleString('en-GB')} of {r.shops.length.toLocaleString('en-GB')} sites done
                </span>
                {late > 0 && (
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-error)' }}>{late.toLocaleString('en-GB')} late</span>
                )}
              </div>
              <p style={SUB}>{r.productId ? `${units(t.found, t.unit)} found · ` : ''}{gbp(t.credited)} credited to BFL</p>
            </li>
          );
        })}
      </ul>
      <Link href="/checklists" onClick={() => writePretState(CHECKLISTS_TAB_KEY, 'tasks')} style={LINK}>See recalls on Tasks</Link>
    </div>
  );
}

const BODY: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 10, fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)' };
const LIST: CSSProperties = { listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column' };
const ROW: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 6, padding: '10px 0', borderBottom: '1px solid var(--color-border-subtle)' };
const SUB: CSSProperties = { margin: 0, fontSize: 12.5, color: 'var(--color-text-secondary)' };
const BAR: CSSProperties = { flex: '0 1 220px', minWidth: 120, height: 8, borderRadius: 999, background: 'var(--color-border-subtle)', overflow: 'hidden' };
const LINK: CSSProperties = { alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', minHeight: 44, fontSize: 14, fontWeight: 600, color: 'var(--color-link)', textDecoration: 'underline' };
