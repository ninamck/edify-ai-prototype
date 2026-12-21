'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { ArrowLeft, Search } from 'lucide-react';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import { SIDE_LABEL, SIDES, type SideView } from '@/app/assisted-ordering/basket/side';
import { personFor } from '@/components/Pret/people';
import { ESTATE_SITES } from '@/components/Stock/fixtures';
import { hm, landsBy, useFreshness, useLiveEdits, useNow, withLiveEdits } from '@/components/Stock/live/liveStock';
import StatusBadge from '../StatusBadge';
import AcceptedLines, { ACCEPTED_LINES_CSS } from './AcceptedLines';
import BflClaimSheet from './BflClaimSheet';
import ClaimDrawer, { StatusChip } from './ClaimDrawer';
import { reasonById, type Claim } from '../claims';
import { approveClaim, declineClaim, raiseClaim, use75Bs, useAllClaims } from './bflClaims';
import {
  countedText,
  creditValue,
  deliveryById,
  deliveryValue,
  invoiceMatchedAt,
  raiser,
  stampNow,
  statusOf,
  stockItemIdOf,
  unitPriceOf,
  useDeliveryDemo,
  useDeliveryNow,
  type BflDelivery,
  type DeliveryCredit,
  type DeliveryLine,
} from './bflDeliveries';
import { bflCode, live75BFor, SEVENTY_FIVE_B_REASONS, shortDay, STATUS, type CreditStatus } from './bflRules';

const gbp = (n: number) => `£${n.toFixed(2)}`;
const units = (n: number, unit: string) => `${n} ${n === 1 ? unit.replace(/s$/, '') : unit}`;
const WITH_BFL: CreditStatus[] = ['sent', 'review', 'more-evidence', 'investigating', 'escalated'];

function when(iso: string, now: Date): string {
  const d = new Date(iso);
  const day = d.toDateString() === now.toDateString()
    ? 'today'
    : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  return `${day} at ${hm(d)}`;
}

export default function PretDeliveryPage({ id, openLine, openClaim }: { id: string; openLine?: string; openClaim?: string }) {
  const now = useNow();
  if (!now) return null;
  return <Delivery id={id} openLine={openLine} openClaim={openClaim} now={now} />;
}

function Delivery({ id, openLine, openClaim, now }: { id: string; openLine?: string; openClaim?: string; now: Date }) {
  const { activeSiteId, activeSite, isSpoke } = useActiveSite();
  const delivery = deliveryById({ id: activeSiteId, name: activeSite.name, spoke: isSpoke }, now, id);
  if (!delivery) {
    return (
      <div style={{ ...BODY, textAlign: 'center' }}>
        <p style={{ fontSize: 15, fontWeight: 700 }}>This delivery isn&apos;t at {activeSite.name}</p>
        <Link href="/receive/accepted" style={{ fontSize: 13 }}>Back to accepted deliveries</Link>
      </div>
    );
  }
  return <DeliveryBody delivery={delivery} openLine={openLine} openClaim={openClaim} now={now} />;
}

function DeliveryBody({ delivery, openLine, openClaim, now }: { delivery: BflDelivery; openLine?: string; openClaim?: string; now: Date }) {
  const [demo] = useDeliveryDemo();
  const all = useAllClaims();
  const [allowances] = use75Bs();
  const today = useDeliveryNow() ?? now;
  const [edits, setEdits] = useLiveEdits();
  const fresh = useFreshness(now);
  const [claimLine, setClaimLine] = useState<DeliveryLine | null>(() => delivery.lines.find((l) => l.id === openLine) ?? null);
  const [drawer, setDrawer] = useState<string | null>(openClaim ?? null);
  const [side, setSide] = useState<SideView>('all');
  const [search, setSearch] = useState('');
  const [done, setDone] = useState<string | null>(null);

  const manager = personFor(delivery.siteId);
  const me = raiser(delivery.siteId, demo);
  const iAmManager = demo.raiseAs === 'manager';
  const matchedAt = invoiceMatchedAt(delivery, demo);
  const mine = (all ?? []).filter((c) => c.deliveryId === delivery.id);
  const shopClaims = mine.filter((c) => c.route !== 'bfl');
  const fromBfl = mine.filter((c) => c.route === 'bfl');
  const waiting = mine.filter((c) => c.status === 'waiting');
  const sum = (xs: DeliveryCredit[]) => xs.reduce((s, c) => s + creditValue(c), 0);
  const withBfl = sum(shopClaims.filter((c) => WITH_BFL.includes(statusOf(c))));
  const accepted = sum(shopClaims.filter((c) => ['accepted', 'pre-approved'].includes(statusOf(c))));
  const rejected = sum(shopClaims.filter((c) => statusOf(c) === 'rejected'));
  const live = allowances.filter((b) => delivery.lines.some((l) => live75BFor([b], delivery.siteId, l.productId, today)));

  const site = ESTATE_SITES.find((s) => s.siteId === delivery.siteId);
  const stockNow = useMemo(
    () => new Map((site ? withLiveEdits(site.items, edits, delivery.siteId) : []).map((i) => [i.id, i])),
    [site, edits, delivery.siteId],
  );

  const q = search.trim().toLowerCase();
  const shown = delivery.lines.filter((l) => (side === 'all' || l.side === side) && (!q || l.name.toLowerCase().includes(q)));
  // Door claims and refusals never went into stock, so only claims raised since count against what's left.
  const claimedOn = (lineId: string) => shopClaims
    .filter((c) => c.lineId === lineId && (c.route === 'special' || c.route === 'recall' || !c.route) && c.status !== 'declined')
    .reduce((n, c) => n + c.qty, 0);

  const raise = (claim: Claim) => {
    if (!claimLine) return;
    const at = stampNow().toISOString();
    const saved = raiseClaim({
      ...claim,
      id: `special-${delivery.id}-${claim.id}`,
      lineId: claimLine.id,
      deliveryId: delivery.id,
      grnNumber: delivery.grnNumber,
      siteId: delivery.siteId,
      lineName: claimLine.name,
      unit: claimLine.stockUnit,
      by: me.name,
      byRole: me.role,
      at,
      status: 'sent',
      route: 'special',
      code: claim.code ?? bflCode(claim, claimLine.name),
    }, !iAmManager);

    const item = stockNow.get(stockItemIdOf(claimLine.productId)) ?? [...stockNow.values()].find((i) => i.id.endsWith(`-${claimLine.productId}`));
    if (item) {
      setEdits((prev) => [
        {
          siteId: delivery.siteId,
          itemId: item.id,
          from: item.currentStock,
          to: Math.max(0, Math.round((item.currentStock - claim.qty) * 100) / 100),
          at,
          by: me.name,
          kind: 'credit',
          source: `BFL special credit, ${reasonById(claim.reason).label.toLowerCase()}`,
        },
        ...prev,
      ]);
    }
    const out = `${units(claim.qty, claimLine.stockUnit)} came out of stock.${item && fresh ? ` Live levels shows the line as updating, and it settles ${landsBy(fresh)}.` : ''}`;
    setDone(saved.status === 'waiting'
      ? `Sent to ${manager.name} to approve before it goes to BFL. ${out}`
      : `Sent to BFL as ${saved.cnRef}: ${STATUS[saved.status].label.toLowerCase()}. ${out}`);
    setClaimLine(null);
  };

  const decide = (credit: DeliveryCredit, approve: boolean) => {
    if (approve) approveClaim(credit, manager.name);
    else declineClaim(credit, manager.name);
    setDone(approve
      ? `Approved. ${credit.by.split(' ')[0]}'s claim went to BFL.`
      : `Declined. The ${units(credit.qty, credit.unit)} stay out of stock: log them as waste if they were binned.`);
  };

  const allowanceFor = (l: DeliveryLine) => allowances.find((b) => b.reason === 'short-life' && live75BFor([b], delivery.siteId, l.productId, today));

  return (
    <div className="pdl" style={BODY}>
      <style>{CSS + ACCEPTED_LINES_CSS}</style>
      <Link href="/receive/accepted" style={BACK}><ArrowLeft size={14} aria-hidden /> Accepted deliveries</Link>

      <header style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>
            BFL delivery, {new Date(delivery.acceptedAt).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--color-text-secondary)' }}>
            {delivery.grnNumber} · Order {delivery.poNumber} · Accepted {when(delivery.acceptedAt, now)} by {delivery.acceptedBy}
          </p>
        </div>
        <span style={{ ...PILL, ...(matchedAt ? PILL_DONE : PILL_MUTED) }}>
          {matchedAt ? `Invoice matched ${when(matchedAt, now)}` : 'Invoice not matched yet'}
        </span>
      </header>

      {done && <p role="status" style={{ ...NOTE, ...NOTE_GOOD }}>{done}</p>}

      {live.map((b) => (
        <p key={b.id} style={{ ...NOTE, ...NOTE_INFO }}>
          <strong>The Support Centre allows {b.reason === 'short-life' ? 'short life credits' : `credits for ${SEVENTY_FIVE_B_REASONS.find((r) => r.id === b.reason)?.label.toLowerCase()}`}</strong> for {b.productNames.join(', ')} until {shortDay(new Date(`${b.to}T12:00`))} ({b.ref}).
        </p>
      ))}

      {iAmManager && waiting.length > 0 && (
        <p style={{ ...NOTE, ...NOTE_WARN }}>
          <strong>{waiting.length === 1 ? `${waiting[0].by.split(' ')[0]} asked for credit on 1 line.` : `${waiting.length} claims need you.`}</strong> {waiting.length === 1 ? 'It goes' : 'They go'} to BFL once you approve.
        </p>
      )}

      <div className="pdl-facts">
        <Fact label="Lines" value={String(delivery.lines.length)} />
        <Fact label="Accepted ex VAT" value={gbp(deliveryValue(delivery))} />
        <Fact label="Waiting on BFL" value={gbp(withBfl)} />
        <Fact label="Credited" value={gbp(accepted)} />
        <Fact label="Rejected" value={gbp(rejected)} tone={rejected > 0 ? 'bad' : undefined} />
      </div>

      {fromBfl.length > 0 && (
        <section aria-labelledby="pdl-bfl" style={CARD}>
          <h2 id="pdl-bfl" style={H2}>From BFL</h2>
          <ul style={LIST}>
            {fromBfl.map((c) => (
              <li key={c.id} style={ROW}>
                <div style={ROW_TEXT}>
                  <div>{c.bflNote}</div>
                  <div style={SUB}>{when(c.at, now)}{c.cnRef ? ` · ${c.cnRef}` : ''}</div>
                </div>
                <button type="button" onClick={() => setDrawer(c.id)} style={BTN}>View</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {shopClaims.length > 0 && (
        <section aria-labelledby="pdl-claims" style={{ ...CARD, padding: '12px 16px' }}>
          <h2 id="pdl-claims" style={{ ...H2, fontSize: 14, margin: '0 0 2px' }}>Claims on this delivery</h2>
          <ul style={LIST}>
            {shopClaims.map((c, i) => (
              <li key={c.id} style={{ ...ROW, padding: '6px 0', ...(i === shopClaims.length - 1 ? { borderBottom: 'none' } : null) }}>
                <div style={ROW_TEXT}>
                  <div style={{ fontWeight: 600 }}>{c.lineName}</div>
                  <div style={SUB}>
                    {countedText(c)}, {c.route === 'refused' ? 'refused at the door' : reasonById(c.reason).label.toLowerCase()}{c.code ? `, code ${c.code}` : ''} · {c.by.split(' ')[0]}, {when(c.at, now)}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  <strong>{gbp(creditValue(c))}</strong>
                  {c.status === 'waiting' && iAmManager ? (
                    <>
                      <button type="button" onClick={() => decide(c, false)} style={BTN}>Decline</button>
                      <button type="button" onClick={() => decide(c, true)} style={BTN_PRIMARY}>Approve and send</button>
                    </>
                  ) : (
                    <StatusChip c={c} onOpen={() => setDrawer(c.id)} />
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="pdl-lines" style={{ ...CARD, padding: 0, overflow: 'hidden' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 20, borderBottom: '1px solid var(--color-border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h2 id="pdl-lines" style={{ ...H2, margin: 0 }}>What was accepted</h2>
            <StatusBadge status="Delivered" variant="success" />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <div role="tablist" aria-label="Show lines for" style={TRACK}>
              {(['all', ...SIDES] as SideView[]).map((s) => {
                const on = side === s;
                return (
                  <button key={s} type="button" role="tab" aria-selected={on} onClick={() => setSide(s)} style={{ ...SEG, ...(on ? SEG_ON : null) }}>
                    {s === 'all' ? 'Everything' : SIDE_LABEL[s]}
                    <span style={{ ...COUNT, ...(on ? COUNT_ON : null) }}>{s === 'all' ? delivery.lines.length : delivery.lines.filter((l) => l.side === s).length}</span>
                  </button>
                );
              })}
            </div>
            <label style={{ ...SEARCH, flex: '1 1 240px', maxWidth: 360 }}>
              <Search size={15} aria-hidden style={{ color: 'var(--color-text-muted)' }} />
              <span className="pdl-sr">Search this delivery</span>
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search this delivery" style={SEARCH_INPUT} />
            </label>
          </div>
        </div>
        {shown.length === 0 ? (
          <p style={{ padding: 24, textAlign: 'center', fontSize: 13, color: 'var(--color-text-muted)' }}>No lines match.</p>
        ) : (
          <AcceptedLines
            delivery={delivery}
            groups={(side === 'all' ? SIDES : [side])
              .map((s) => ({ side: s, lines: shown.filter((l) => l.side === s) }))
              .filter((g) => g.lines.length > 0)}
            credits={shopClaims}
            claimedOn={claimedOn}
            onClaim={setClaimLine}
            onOpen={setDrawer}
          />
        )}
      </section>

      {claimLine && (
        <BflClaimSheet
          line={{ id: claimLine.id, name: claimLine.name, unit: claimLine.stockUnit, price: unitPriceOf(claimLine) }}
          arrived={claimLine.received * claimLine.packSize}
          claimedElsewhere={claimedOn(claimLine.id)}
          mode="special"
          siteId={delivery.siteId}
          deliveredOn={new Date(delivery.acceptedAt)}
          allowance={allowanceFor(claimLine)}
          saveLabel={iAmManager ? 'Send to BFL' : `Send to ${manager.name.split(' ')[0]}`}
          onSave={raise}
          onClose={() => setClaimLine(null)}
        />
      )}
      {drawer && <ClaimDrawer id={drawer} view="shop" onClose={() => setDrawer(null)} />}
    </div>
  );
}

function Fact({ label, value, tone }: { label: string; value: string; tone?: 'bad' }) {
  return (
    <div style={{ ...CARD, padding: '12px 14px' }}>
      <div style={LABEL}>{label}</div>
      <div style={{ fontSize: 17, fontWeight: 700, marginTop: 4, color: tone === 'bad' ? 'var(--color-error)' : undefined }}>{value}</div>
    </div>
  );
}

const CSS = `
.pdl-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.pdl-facts { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; }
.pdl button:focus-visible, .pdl a:focus-visible, .pdl input:focus-visible { outline: 2px solid var(--color-accent-active); outline-offset: 2px; }
@media (max-width: 800px) { .pdl-facts { grid-template-columns: 1fr 1fr; } }
`;

const BODY: CSSProperties = {
  width: '100%',
  maxWidth: 1240,
  margin: '0 auto',
  padding: '32px clamp(16px, 4vw, 48px) 80px',
  display: 'flex',
  flexDirection: 'column',
  gap: 20,
  boxSizing: 'border-box',
  fontFamily: 'var(--font-primary)',
  color: 'var(--color-text-primary)',
};

const BACK: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)', textDecoration: 'none', alignSelf: 'flex-start' };

const CARD: CSSProperties = { background: '#ffffff', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border-subtle)', borderRadius: 12, padding: 20 };

const H2: CSSProperties = { margin: '0 0 8px', fontSize: 15, fontWeight: 700 };

const LIST: CSSProperties = { listStyle: 'none', margin: 0, padding: 0 };

const ROW: CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '10px 0', borderBottom: '1px solid var(--color-border-subtle)', fontSize: 13 };

const ROW_TEXT: CSSProperties = { flex: '1 1 240px', minWidth: 0 };

const SUB: CSSProperties = { fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 };

const LABEL: CSSProperties = { fontSize: 11, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--color-text-secondary)' };

const NOTE: CSSProperties = { margin: 0, padding: '10px 14px', borderRadius: 10, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border-subtle)', background: '#ffffff', fontSize: 13, lineHeight: 1.45 };
const NOTE_WARN: CSSProperties = { background: 'var(--color-warning-light)', borderColor: 'var(--color-warning-border)' };
const NOTE_GOOD: CSSProperties = { background: 'var(--color-success-light)', borderColor: 'var(--color-success-border)' };
const NOTE_INFO: CSSProperties = { background: 'var(--color-bg-hover)', borderColor: 'var(--color-border)' };

const PILL: CSSProperties = { display: 'inline-flex', alignItems: 'center', padding: '3px 10px', borderRadius: 999, borderWidth: 1, borderStyle: 'solid', fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap' };
const PILL_DONE: CSSProperties = { background: 'var(--color-success-light)', borderColor: 'var(--color-success-border)', color: 'var(--color-success)' };
const PILL_MUTED: CSSProperties = { background: 'var(--color-bg-hover)', borderColor: 'var(--color-border-subtle)', color: 'var(--color-text-secondary)' };

/** The production NavTabBar chrome: a grey rounded track, the current view as a navy pill, a count chip. */
const TRACK: CSSProperties = { display: 'inline-flex', alignItems: 'center', maxWidth: '100%', overflowX: 'auto', padding: 3, borderRadius: 999, background: '#ECEBE9' };
const SEG: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0, height: 42, padding: '0 18px', borderRadius: 999, border: 'none', background: 'transparent', color: 'var(--color-text-secondary)', fontSize: 13, fontWeight: 600, fontFamily: 'var(--font-primary)', whiteSpace: 'nowrap', cursor: 'pointer' };
const SEG_ON: CSSProperties = { background: 'var(--color-accent-active)', color: 'var(--color-text-on-active)' };
const COUNT: CSSProperties = { minWidth: 18, padding: '1px 6px', borderRadius: 999, fontSize: 12, fontWeight: 700, lineHeight: 1.25, textAlign: 'center', background: 'var(--color-border-subtle)', color: 'var(--color-text-secondary)' };
const COUNT_ON: CSSProperties = { background: 'rgba(255,255,255,0.25)', color: 'var(--color-text-on-active)' };
const SEARCH: CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, height: 40, padding: '0 12px', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', borderRadius: 8, background: '#ffffff' };
const SEARCH_INPUT: CSSProperties = { border: 0, outline: 'none', flex: 1, minWidth: 0, font: 'inherit', fontSize: 13, background: 'transparent' };

const BTN: CSSProperties = {
  height: 40,
  padding: '0 14px',
  borderRadius: 8,
  borderWidth: 1,
  borderStyle: 'solid',
  borderColor: 'var(--color-border)',
  background: '#ffffff',
  color: 'var(--color-text-primary)',
  font: 'inherit',
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
};
const BTN_PRIMARY: CSSProperties = { ...BTN, background: 'var(--color-accent-active)', borderColor: 'var(--color-accent-active)', color: '#ffffff' };
