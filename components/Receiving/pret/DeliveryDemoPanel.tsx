'use client';

import { useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import { personFor, TEAM_MEMBER } from '@/components/Pret/people';
import { lotOf, raiseDemoIngredientRecall } from '@/components/Pret/recall/recallStore';
import { useLiveEdits } from '@/components/Stock/live/liveStock';
import StockDemoPanel, { BTN, HINT, Label, ON } from '@/components/Stock/live/LiveStockDemo';
import {
  basketSiteOf,
  bflRaises,
  bflRespond,
  claimHeadline,
  clear75Bs,
  isOpen,
  runDaysOn,
  sendDemo75B,
  shopNameOf,
  useAllClaims,
  type BflAction,
  type BflRaise,
} from './bflClaims';
import { bflDeliveries, DELIVERY_CLOCKS, stampNow, statusOf, useDeliveryCredits, useDeliveryDemo, writeReceived, type DeliveryCredit } from './bflDeliveries';
import { EXCEPTION_LABEL, EXCEPTION_TOGGLES, REJECTIONS, STATUS, type RejectionId } from './bflRules';

const RAISES: { id: BflRaise; label: string }[] = [
  { id: 'correction', label: 'Invoice correction' },
  { id: 'picking', label: 'Picking error credit' },
  { id: 'recharge', label: "Recharge another shop's stock" },
];

/** Demo controls for Deliveries: plays BFL, and stands in for the Support Centre where phase 1 needs it. Not part of the product. */
export default function DeliveryDemoPanel() {
  const { activeSiteId, activeSite, isSpoke } = useActiveSite();
  const [demo, setDemo] = useDeliveryDemo();
  const [credits, setCredits] = useDeliveryCredits();
  const all = useAllClaims() ?? [];
  const [, setEdits] = useLiveEdits();
  const [rejectAs, setRejectAs] = useState<RejectionId>('too-late');
  const [sent, setSent] = useState<{ text: string; href?: string } | null>(null);
  const allSites = activeSiteId === 'all-sites';
  const manager = allSites ? null : personFor(activeSiteId);
  const site = { id: activeSiteId, name: activeSite.name, spoke: isSpoke };
  const newest = () => (allSites ? null : bflDeliveries(site, stampNow())[0]);
  const matchedToday = Object.keys(demo.matched).length > 0;

  // BFL answers the claim open in the drawer, or else the shop's newest open claim.
  const shopClaims = (c: DeliveryCredit) => c.route !== 'bfl' && c.route !== 'settled' && c.route !== 'refused';
  const focus = all.find((c) => c.id === demo.focus);
  const target = focus ?? all.find((c) => shopClaims(c) && isOpen(c) && (allSites || c.siteId === activeSiteId));

  const respond = (a: BflAction) => {
    if (!target) return;
    const d = a.kind === 'investigate' ? bflDeliveries(basketSiteOf(target.siteId), stampNow()).find((x) => x.id === target.deliveryId) : undefined;
    bflRespond(target, a.kind === 'investigate' ? { ...a, deliveredAt: d?.acceptedAt } : a);
  };

  const roles = manager
    ? [
        { id: 'manager' as const, label: `${manager.name}, ${manager.role}` },
        { id: 'team' as const, label: `${TEAM_MEMBER.name}, ${TEAM_MEMBER.role}` },
      ]
    : [];

  return (
    <StockDemoPanel>
      <Label>Today&apos;s BFL delivery</Label>
      <div style={COL}>
        <span style={HINT}>What the ASN carries</span>
        <div style={ROW}>
          {EXCEPTION_TOGGLES.map((k) => {
            const on = demo.exceptions.includes(k);
            return (
              <button key={k} type="button" aria-pressed={on} onClick={() => setDemo((d) => ({ ...d, exceptions: on ? d.exceptions.filter((x) => x !== k) : [...d.exceptions, k] }))} style={{ ...BTN, ...(on ? ON : null) }}>
                {EXCEPTION_LABEL[k]}
              </button>
            );
          })}
        </div>
        <div style={ROW}>
          <button type="button" aria-pressed={demo.closed} onClick={() => setDemo((d) => ({ ...d, closed: !d.closed }))} style={{ ...BTN, ...(demo.closed ? ON : null) }}>Delivered while closed</button>
        </div>
      </div>

      <Label>Clock</Label>
      <div style={COL}>
        <div style={ROW}>
          {DELIVERY_CLOCKS.map((c) => (
            <button key={c.id} type="button" aria-pressed={demo.clock === c.id} onClick={() => setDemo((d) => ({ ...d, clock: c.id }))} style={{ ...BTN, ...(demo.clock === c.id ? ON : null) }}>
              {c.id === 'warn' || c.id === 'late' ? `Jump to ${c.label}` : c.label}
            </button>
          ))}
        </div>
        {demo.daysOn > 0 && (
          <span style={HINT}>
            The demo is {demo.daysOn} working {demo.daysOn === 1 ? 'day' : 'days'} on.{' '}
            <button type="button" onClick={() => setDemo((d) => ({ ...d, daysOn: 0 }))} style={LINK}>Back to today</button>
          </span>
        )}
      </div>

      <Label>BFL responds</Label>
      <div style={COL}>
        {target ? (
          <span style={{ fontSize: 12, fontWeight: 600 }}>
            {claimHeadline(target)}{allSites ? ` at ${shopNameOf(target.siteId)}` : ''} · {STATUS[statusOf(target)].label}
            <span style={{ ...HINT, display: 'block', fontWeight: 400 }}>{focus ? 'The claim you last opened.' : 'The newest open claim. Open one to pick it.'}</span>
          </span>
        ) : (
          <span style={HINT}>No open claims yet. Raise one at the door or from a delivery.</span>
        )}
        <div style={ROW}>
          <button type="button" disabled={!target} onClick={() => respond({ kind: 'accept' })} style={btn(!!target)}>Accept</button>
          <button type="button" disabled={!target} onClick={() => respond({ kind: 'more' })} style={btn(!!target)}>Ask for more evidence</button>
          <button type="button" disabled={!target} onClick={() => respond({ kind: 'investigate', cctv: false })} style={btn(!!target)}>Investigate</button>
          <button type="button" disabled={!target} onClick={() => respond({ kind: 'investigate', cctv: true })} style={btn(!!target)}>Investigate with CCTV</button>
          <button type="button" disabled={!target} onClick={() => respond({ kind: 'escalate' })} style={btn(!!target)}>Escalate</button>
        </div>
        <div style={ROW}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={SR}>Rejection reason</span>
            <select value={rejectAs} onChange={(e) => setRejectAs(e.target.value as RejectionId)} style={{ ...BTN, maxWidth: 220 }}>
              {REJECTIONS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
            </select>
          </label>
          <button type="button" disabled={!target} onClick={() => respond({ kind: 'reject', reason: rejectAs })} style={btn(!!target)}>Reject</button>
        </div>
        <div style={ROW}>
          <button type="button" onClick={() => runDaysOn(3, all)} style={BTN}>Run 3 working days on</button>
        </div>
      </div>

      {!allSites && (
        <>
          <Label>BFL sends</Label>
          <div style={ROW}>
            {RAISES.map((r) => (
              <button key={r.id} type="button" onClick={() => { const d = newest(); if (d) bflRaises(r.id, d); }} style={BTN}>{r.label}</button>
            ))}
          </div>
          <span style={HINT}>On {activeSite.name}&apos;s newest delivery.</span>

          <Label>Support Centre stand-ins</Label>
          <div style={COL}>
            <div style={ROW}>
              <button
                type="button"
                style={BTN}
                onClick={() => {
                  const r = raiseDemoIngredientRecall(stampNow(), activeSiteId);
                  setSent(r ? { text: `Recall sent: ${r.product}, ${lotOf(r)}.`, href: `/stock/recall/${r.id}` } : { text: 'No shop has a recallable ingredient on its deliveries.' });
                }}
              >
                Start an ingredient recall
              </button>
              <button
                type="button"
                style={BTN}
                onClick={() => {
                  const b = sendDemo75B(activeSiteId);
                  setSent(b ? { text: `${b.ref} sent: short life credits for ${b.productNames.join(', ')} until ${new Date(`${b.to}T12:00`).toLocaleDateString('en-GB', { weekday: 'short' })}.` } : { text: 'No delivery to base a 75B on.' });
                }}
              >
                Send a 75B credit
              </button>
            </div>
            {sent && (
              <span role="status" style={{ fontSize: 12 }}>
                {sent.text} {sent.href && <Link href={sent.href} style={{ fontWeight: 700 }}>Open the check</Link>}
              </span>
            )}
          </div>
        </>
      )}

      <Label>Deliveries</Label>
      <div style={COL}>
        {roles.length > 0 && (
          <>
            <span style={HINT}>Claim as</span>
            <div style={ROW}>
              {roles.map((r) => (
                <button key={r.id} type="button" aria-pressed={demo.raiseAs === r.id} onClick={() => setDemo((d) => ({ ...d, raiseAs: r.id }))} style={{ ...BTN, ...(demo.raiseAs === r.id ? ON : null) }}>
                  {r.label}
                </button>
              ))}
            </div>
          </>
        )}
        <div style={ROW}>
          {!allSites && (
            <button
              type="button"
              style={BTN}
              onClick={() => {
                const id = newest()?.id;
                if (!id) return;
                setDemo((d) => (matchedToday ? { ...d, matched: {} } : { ...d, matched: { [id]: new Date().toISOString() } }));
              }}
            >
              {matchedToday ? 'Unmatch today’s invoice' : 'Match today’s BFL invoice now'}
            </button>
          )}
          <button
            type="button"
            style={BTN}
            onClick={() => {
              setCredits([]);
              writeReceived([]);
              clear75Bs();
              setEdits((prev) => prev.filter((e) => e.kind !== 'credit'));
              setDemo((d) => ({ ...d, daysOn: 0, focus: undefined, matched: {} }));
              setSent(null);
            }}
          >
            Clear claims{credits.length ? ` (${credits.length})` : ''}
          </button>
        </div>
        <span style={HINT}>
          A manager&apos;s claim goes straight to BFL. A team member&apos;s waits for the manager. Matching the invoice no longer closes claims. Clear claims also clears deliveries accepted at the door and 75B credits.
        </span>
      </div>
    </StockDemoPanel>
  );
}

const btn = (on: boolean): CSSProperties => ({ ...BTN, opacity: on ? 1 : 0.45, cursor: on ? 'pointer' : 'not-allowed' });
const COL: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 6 };
const ROW: CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 6 };
const LINK: CSSProperties = { border: 'none', background: 'none', padding: 0, font: 'inherit', fontWeight: 700, textDecoration: 'underline', cursor: 'pointer', color: 'var(--color-text-primary)' };
const SR: CSSProperties = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' };
