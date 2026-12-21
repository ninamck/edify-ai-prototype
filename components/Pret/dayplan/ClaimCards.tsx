'use client';

import { useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, Clock, Info } from 'lucide-react';
import ClaimDrawer from '@/components/Receiving/pret/ClaimDrawer';
import { claimHeadline, use75Bs, useAllClaims } from '@/components/Receiving/pret/bflClaims';
import { useDeliveryNow, useReceivedDeliveries, type DeliveryCredit } from '@/components/Receiving/pret/bflDeliveries';
import { CLAIM_WARN, cutoffOf, isLive75B, rejectionOf, shortDay, workingDaysBetween } from '@/components/Receiving/pret/bflRules';
import { usePretReceivePos } from '@/components/Receiving/pret/pretPos';
import { NAVY } from './AskEdify';

/** Screen 7: what a shop's BFL claims need from it today, on the day plan. */

const product = (c: DeliveryCredit) => c.lineName.replace(/\s*\(.*\)$/, '');
const weekday = (iso: string) => new Date(`${iso}T12:00`).toLocaleDateString('en-GB', { weekday: 'long' });

/** What the claim cards show for a shop. Null until the browser has loaded the record. */
export function useClaimAsks(siteId: string) {
  const all = useAllClaims();
  const [allowances] = use75Bs();
  const [received] = useReceivedDeliveries();
  const pos = usePretReceivePos();
  const now = useDeliveryNow();
  if (!all || !now) return null;

  const mine = all.filter((c) => c.siteId === siteId && !c.override);
  const evidence = mine.filter((c) => c.status === 'more-evidence');
  const cctv = mine.filter((c) => c.status === 'investigating' && c.cctv === 'shop-needed');
  const rejected = mine.filter((c) => c.status === 'rejected' && !c.lookAgain && workingDaysBetween(new Date(c.events?.[c.events.length - 1]?.at ?? c.at), now) <= 2);
  const live = allowances.filter((b) => isLive75B(b, siteId, now));

  const warn = new Date(now);
  warn.setHours(CLAIM_WARN[0], CLAIM_WARN[1], 0, 0);
  const cutoff = cutoffOf(now);
  const bfl = pos?.find((p) => p.supplier === 'BFL' && p.status === 'Sent');
  const acceptedToday = received.some((d) => d.siteId === siteId && new Date(d.acceptedAt).toDateString() === now.toDateString());
  const closing = bfl && !acceptedToday && now >= warn && now < cutoff ? bfl : undefined;

  /** Rejections and 75Bs are news, not jobs. */
  const jobs = evidence.length + cctv.length + (closing ? 1 : 0);
  return { evidence, cctv, rejected, live, closing, jobs };
}

export default function ClaimCards({ siteId }: { siteId: string }) {
  const asks = useClaimAsks(siteId);
  const [open, setOpen] = useState<string | null>(null);
  if (!asks) return null;
  const { evidence, cctv, rejected, live, closing } = asks;
  const bfl = closing;

  if (!evidence.length && !cctv.length && !rejected.length && !live.length && !closing) return null;

  return (
    <>
      {closing && bfl && (
        <Card tone="warn" icon={<Clock size={16} aria-hidden />} title={`Claims close at 11:00. ${bfl.lines.length} lines still need checking.`}>
          <p style={P}>BFL rejects anything claimed after 11:00 as Too Late. Check today&apos;s delivery now.</p>
          <Link href={`/receive/entry?pos=${encodeURIComponent(bfl.id)}`} style={BTN}>Check the delivery <ArrowRight size={16} aria-hidden /></Link>
        </Card>
      )}
      {evidence.map((c) => (
        <Card key={c.id} tone="warn" icon={<AlertTriangle size={16} aria-hidden />} title={`BFL wants more evidence for the ${product(c)} claim.${c.dueAt ? ` Due ${shortDay(new Date(c.dueAt))}.` : ''}`}>
          {c.ask && <p style={P}>{c.ask}</p>}
          <button type="button" onClick={() => setOpen(c.id)} style={BTN}>Add evidence <ArrowRight size={16} aria-hidden /></button>
        </Card>
      ))}
      {cctv.map((c) => (
        <Card key={c.id} tone="warn" icon={<AlertTriangle size={16} aria-hidden />} title={`Upload CCTV for BFL${c.dueAt ? ` by ${shortDay(new Date(c.dueAt))}` : ''}.`}>
          <p style={P}>{claimHeadline(c)}. Without it, BFL rejects the claim.</p>
          <button type="button" onClick={() => setOpen(c.id)} style={BTN}>Open the claim <ArrowRight size={16} aria-hidden /></button>
        </Card>
      ))}
      {rejected.length > 0 && (
        <Card icon={<Info size={16} aria-hidden />} title={`BFL rejected ${rejected.length === 1 ? '1 claim' : `${rejected.length} claims`}: ${[...new Set(rejected.map((c) => rejectionOf(c.rejection)?.label ?? 'no reason'))].join(', ')}.`}>
          <p style={P}>{rejected.map(claimHeadline).join('; ')}.</p>
          <button type="button" onClick={() => setOpen(rejected[0].id)} style={BTN_LIGHT}>See why</button>
        </Card>
      )}
      {live.map((b) => (
        <Card key={b.id} icon={<Info size={16} aria-hidden />} title={`${b.reason === 'short-life' ? 'Short life credits' : 'Special credits'} allowed for ${b.productNames.join(', ')} until ${weekday(b.to)}.`}>
          <p style={P}>From the Support Centre, {b.ref}. Raise them from the accepted delivery.</p>
          <Link href="/receive/accepted" style={BTN_LIGHT}>Accepted deliveries</Link>
        </Card>
      ))}
      {open && <ClaimDrawer id={open} view="shop" onClose={() => setOpen(null)} />}
    </>
  );
}

function Card({ tone, icon, title, children }: { tone?: 'warn'; icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} style={{ background: tone === 'warn' ? '#FFF4E0' : '#fff', borderRadius: 16, padding: 14, display: 'flex', flexDirection: 'column', gap: 8, color: NAVY }}>
      <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 700, display: 'flex', gap: 8, alignItems: 'flex-start', lineHeight: 1.35 }}>
        <span style={{ marginTop: 2, flex: 'none' }}>{icon}</span>{title}
      </h2>
      {children}
    </section>
  );
}

const P: CSSProperties = { margin: 0, fontSize: 14, lineHeight: 1.45 };
const BTN: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 8, alignSelf: 'flex-start', minHeight: 44, padding: '0 18px', borderRadius: 100, border: 'none', background: NAVY, color: '#fff', fontSize: 14.5, fontWeight: 700, fontFamily: 'var(--font-primary)', textDecoration: 'none', cursor: 'pointer' };
const BTN_LIGHT: CSSProperties = { ...BTN, background: '#fff', color: NAVY, border: `2px solid ${NAVY}` };
