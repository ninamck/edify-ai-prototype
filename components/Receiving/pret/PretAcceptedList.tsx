'use client';

import type { CSSProperties } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import { hm, useNow } from '@/components/Stock/live/liveStock';
import { isOpen, needsShop, useAllClaims } from './bflClaims';
import { bflDeliveries, creditValue, deliveryById, deliveryValue, invoiceMatchedAt, statusOf, useDeliveryDemo, type BflDelivery, type DeliveryCredit } from './bflDeliveries';

const weekday = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { weekday: 'short' });

/** What a delivery's claims need, most urgent first. */
function chipsFor(claims: DeliveryCredit[], asManager: boolean): { text: string; tone: CSSProperties }[] {
  const out: { text: string; tone: CSSProperties }[] = [];
  const evidence = claims.filter((c) => !c.override && c.status === 'more-evidence');
  const cctv = claims.filter((c) => !c.override && c.status === 'investigating' && c.cctv === 'shop-needed');
  const waiting = claims.filter((c) => c.status === 'waiting');
  const investigating = claims.filter((c) => !c.override && c.status === 'investigating' && c.cctv !== 'shop-needed');
  const withBfl = claims.filter((c) => !c.override && ['sent', 'review', 'escalated'].includes(c.status));
  const rejected = claims.filter((c) => statusOf(c) === 'rejected');
  const credited = claims.filter((c) => ['accepted', 'pre-approved'].includes(statusOf(c)) && c.route !== 'bfl');
  const due = (c: DeliveryCredit) => (c.dueAt ? ` by ${weekday(c.dueAt)}` : '');
  if (evidence.length) out.push({ text: `${evidence.length} ${evidence.length === 1 ? 'needs' : 'need'} evidence${due(evidence[0])}`, tone: OPEN });
  if (cctv.length) out.push({ text: `CCTV needed${due(cctv[0])}`, tone: OPEN });
  if (waiting.length) out.push({ text: `${waiting.length} waiting for ${asManager ? 'you' : 'approval'}`, tone: OPEN });
  if (investigating.length) out.push({ text: `${investigating.length} investigating`, tone: MUTED });
  if (withBfl.length) out.push({ text: `${withBfl.length} with BFL`, tone: MUTED });
  if (rejected.length) out.push({ text: `£${rejected.reduce((s, c) => s + creditValue(c), 0).toFixed(2)} rejected`, tone: BAD });
  if (credited.length) out.push({ text: `£${credited.reduce((s, c) => s + creditValue(c), 0).toFixed(2)} credited`, tone: DONE });
  return out;
}

/** A Pret shop's accepted BFL deliveries: the ones that need the shop first, and older ones while a claim is still open. */
export default function PretAcceptedList() {
  const now = useNow();
  const { activeSiteId, activeSite, isSpoke } = useActiveSite();
  const [demo] = useDeliveryDemo();
  const all = useAllClaims();
  if (!now || !all) return null;
  const site = { id: activeSiteId, name: activeSite.name, spoke: isSpoke };
  const claims = all.filter((c) => c.siteId === activeSiteId && c.status !== 'declined');
  const recent = bflDeliveries(site, now);
  const older = [...new Set(claims.filter((c) => isOpen(c) && !recent.some((d) => d.id === c.deliveryId)).map((c) => c.deliveryId))]
    .map((id) => deliveryById(site, now, id))
    .filter((d): d is BflDelivery => !!d);
  const asManager = demo.raiseAs === 'manager';
  const needsMe = (d: BflDelivery) => claims.some((c) => c.deliveryId === d.id && (needsShop(c) || (asManager && c.status === 'waiting')));
  const deliveries = [...recent, ...older].sort((a, b) => Number(needsMe(b)) - Number(needsMe(a)) || Date.parse(b.acceptedAt) - Date.parse(a.acceptedAt));
  const waitingForMe = asManager ? claims.filter((c) => c.status === 'waiting').length : 0;
  const action = deliveries.filter(needsMe).length;

  return (
    <div style={BODY}>
      {waitingForMe > 0 && (
        <p role="status" style={{ ...NOTE, ...OPEN }}>
          <strong>{waitingForMe === 1 ? '1 claim needs your approval' : `${waitingForMe} claims need your approval`}</strong> before {waitingForMe === 1 ? 'it goes' : 'they go'} to BFL.
        </p>
      )}
      <p style={{ margin: 0, fontSize: 12, color: 'var(--color-text-secondary)' }}>
        {deliveries.length} deliveries at {activeSite.name}{action ? `, ${action} ${action === 1 ? 'needs' : 'need'} you` : ''}
      </p>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {deliveries.map((d) => {
          const day = new Date(d.acceptedAt);
          const isToday = day.toDateString() === now.toDateString();
          const matched = invoiceMatchedAt(d, demo);
          const chips = chipsFor(claims.filter((c) => c.deliveryId === d.id), asManager);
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
                    {chips.map((c) => <span key={c.text} style={{ ...PILL, ...c.tone }}>{c.text}</span>)}
                    <span style={{ ...PILL, ...MUTED }}>{matched ? 'Invoice matched' : 'Invoice not matched yet'}</span>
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
const PILL: CSSProperties = { display: 'inline-flex', alignItems: 'center', padding: '2px 8px', borderRadius: 999, borderWidth: 1, borderStyle: 'solid', fontSize: 12, fontWeight: 600 };
const OPEN: CSSProperties = { background: 'var(--color-warning-light)', borderColor: 'var(--color-warning-border)', color: 'var(--color-warning)' };
const DONE: CSSProperties = { background: 'var(--color-success-light)', borderColor: 'var(--color-success-border)', color: 'var(--color-success)' };
const BAD: CSSProperties = { background: 'var(--color-error-light)', borderColor: 'var(--color-error-border)', color: 'var(--color-error)' };
const MUTED: CSSProperties = { background: 'var(--color-bg-hover)', borderColor: 'var(--color-border-subtle)', color: 'var(--color-text-secondary)' };
