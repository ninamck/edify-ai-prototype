'use client';

import type { CSSProperties } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import { hm, useNow } from '@/components/Stock/live/liveStock';
import { bflDeliveries, deliveryValue, invoiceMatchedAt, useDeliveryCredits, useDeliveryDemo } from './bflDeliveries';

/** A Pret shop's accepted BFL deliveries, newest first, with what's been claimed and whether claims are still open. */
export default function PretAcceptedList() {
  const now = useNow();
  const { activeSiteId, activeSite, isSpoke } = useActiveSite();
  const [demo] = useDeliveryDemo();
  const [credits] = useDeliveryCredits();
  if (!now) return null;
  const deliveries = bflDeliveries({ id: activeSiteId, name: activeSite.name, spoke: isSpoke }, now);
  const waitingForMe = demo.raiseAs === 'manager' ? credits.filter((c) => c.siteId === activeSiteId && c.status === 'waiting').length : 0;

  return (
    <div style={BODY}>
      {waitingForMe > 0 && (
        <p role="status" style={{ ...NOTE, background: 'var(--color-warning-light)', borderColor: 'var(--color-warning-border)' }}>
          <strong>{waitingForMe === 1 ? '1 claim needs your approval' : `${waitingForMe} claims need your approval`}</strong> before {waitingForMe === 1 ? 'it goes' : 'they go'} to BFL.
        </p>
      )}
      <p style={{ margin: 0, fontSize: 12, color: 'var(--color-text-secondary)' }}>{deliveries.length} deliveries at {activeSite.name}</p>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {deliveries.map((d) => {
          const day = new Date(d.acceptedAt);
          const isToday = day.toDateString() === now.toDateString();
          const matched = invoiceMatchedAt(d, demo);
          const mine = credits.filter((c) => c.deliveryId === d.id && c.status !== 'declined');
          const waiting = mine.filter((c) => c.status === 'waiting').length;
          return (
            <li key={d.id}>
              <Link href={`/receive/delivery/${encodeURIComponent(d.id)}`} style={ROW}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 700 }}>
                    BFL, {isToday ? 'this morning' : day.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })}
                  </div>
                  <div style={SUB}>
                    {d.grnNumber} · {d.lines.length} lines · accepted at {hm(day)} by {d.acceptedBy}
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                    <span style={{ ...PILL, ...(matched ? DONE : OPEN) }}>{matched ? 'Invoice matched, claims closed' : 'Claims open until the invoice is matched'}</span>
                    {d.doorClaims.length > 0 && <span style={{ ...PILL, ...MUTED }}>{d.doorClaims.length} claimed at the door</span>}
                    {mine.length > 0 && <span style={{ ...PILL, ...MUTED }}>{mine.length} claimed since</span>}
                    {waiting > 0 && <span style={{ ...PILL, ...OPEN }}>{waiting} waiting for approval</span>}
                  </div>
                </div>
                <strong style={{ whiteSpace: 'nowrap' }}>£{deliveryValue(d).toFixed(2)}</strong>
                <ChevronRight size={16} aria-hidden style={{ color: 'var(--color-text-muted)', flexShrink: 0 }} />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const BODY: CSSProperties = { width: '100%', maxWidth: 920, margin: '0 auto', padding: '24px 16px 64px', display: 'flex', flexDirection: 'column', gap: 12, boxSizing: 'border-box', fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)' };
const NOTE: CSSProperties = { margin: 0, padding: '10px 14px', borderRadius: 10, borderWidth: 1, borderStyle: 'solid', fontSize: 13, lineHeight: 1.45 };
const ROW: CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, padding: 16, borderRadius: 12, border: '1px solid var(--color-border-subtle)', background: '#ffffff', color: 'inherit', textDecoration: 'none' };
const SUB: CSSProperties = { fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 };
const PILL: CSSProperties = { display: 'inline-flex', alignItems: 'center', padding: '2px 8px', borderRadius: 999, borderWidth: 1, borderStyle: 'solid', fontSize: 11, fontWeight: 600 };
const OPEN: CSSProperties = { background: 'var(--color-warning-light)', borderColor: 'var(--color-warning-border)', color: 'var(--color-warning)' };
const DONE: CSSProperties = { background: 'var(--color-success-light)', borderColor: 'var(--color-success-border)', color: 'var(--color-success)' };
const MUTED: CSSProperties = { background: 'var(--color-bg-hover)', borderColor: 'var(--color-border-subtle)', color: 'var(--color-text-secondary)' };
