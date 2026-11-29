'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { ArrowLeft, Search } from 'lucide-react';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import { SIDE_LABEL, SIDES, type SideView } from '@/app/assisted-ordering/basket/side';
import { personFor } from '@/components/Pret/people';
import { ESTATE_SITES } from '@/components/Stock/fixtures';
import { hm, landsBy, useFreshness, useLiveEdits, useNow, withLiveEdits } from '@/components/Stock/live/liveStock';
import ClaimSheet from '../ClaimSheet';
import { reasonById, type Claim } from '../claims';
import {
  creditValue,
  deliveryById,
  deliveryValue,
  invoiceMatchedAt,
  lineValue,
  nextCnRef,
  raiser,
  stockItemIdOf,
  unitPriceOf,
  useDeliveryCredits,
  useDeliveryDemo,
  type BflDelivery,
  type DeliveryCredit,
  type DeliveryLine,
} from './bflDeliveries';

const gbp = (n: number) => `£${n.toFixed(2)}`;
const units = (n: number, unit: string) => `${n} ${n === 1 ? unit.replace(/s$/, '') : unit}`;

function when(iso: string, now: Date): string {
  const d = new Date(iso);
  const day = d.toDateString() === now.toDateString()
    ? 'today'
    : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  return `${day} at ${hm(d)}`;
}

export default function PretDeliveryPage({ id, openLine }: { id: string; openLine?: string }) {
  const now = useNow();
  if (!now) return null;
  return <Delivery id={id} openLine={openLine} now={now} />;
}

function Delivery({ id, openLine, now }: { id: string; openLine?: string; now: Date }) {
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
  return <DeliveryBody delivery={delivery} openLine={openLine} now={now} />;
}

function DeliveryBody({ delivery, openLine, now }: { delivery: BflDelivery; openLine?: string; now: Date }) {
  const [demo] = useDeliveryDemo();
  const [credits, setCredits] = useDeliveryCredits();
  const [edits, setEdits] = useLiveEdits();
  const fresh = useFreshness(now);
  const [claimLine, setClaimLine] = useState<DeliveryLine | null>(() => delivery.lines.find((l) => l.id === openLine) ?? null);
  const [side, setSide] = useState<SideView>('all');
  const [search, setSearch] = useState('');
  const [done, setDone] = useState<string | null>(null);

  const manager = personFor(delivery.siteId);
  const me = raiser(delivery.siteId, demo);
  const iAmManager = demo.raiseAs === 'manager';
  const matchedAt = invoiceMatchedAt(delivery, demo);
  const open = !matchedAt;
  const mine = credits.filter((c) => c.deliveryId === delivery.id);
  const live = mine.filter((c) => c.status !== 'declined');
  const waiting = mine.filter((c) => c.status === 'waiting');
  const doorValue = delivery.doorClaims.reduce((s, c) => {
    const line = delivery.lines.find((l) => l.id === c.lineId);
    return s + (line ? c.qty * unitPriceOf(line) : 0);
  }, 0);
  const sinceValue = live.reduce((s, c) => s + creditValue(c), 0);

  const site = ESTATE_SITES.find((s) => s.siteId === delivery.siteId);
  const stockNow = useMemo(
    () => new Map((site ? withLiveEdits(site.items, edits, delivery.siteId) : []).map((i) => [i.id, i])),
    [site, edits, delivery.siteId],
  );

  const q = search.trim().toLowerCase();
  const shown = delivery.lines.filter((l) => (side === 'all' || l.side === side) && (!q || l.name.toLowerCase().includes(q)));
  const claimedOn = (lineId: string) => live.filter((c) => c.lineId === lineId).reduce((n, c) => n + c.qty, 0);

  const raise = (claim: Claim) => {
    if (!claimLine) return;
    const at = new Date().toISOString();
    const straight = iAmManager;
    const cnRef = straight ? nextCnRef(credits) : undefined;
    const credit: DeliveryCredit = {
      ...claim,
      deliveryId: delivery.id,
      grnNumber: delivery.grnNumber,
      siteId: delivery.siteId,
      lineName: claimLine.name,
      unit: claimLine.stockUnit,
      by: me.name,
      byRole: me.role,
      at,
      status: straight ? 'sent' : 'waiting',
      cnRef,
    };
    setCredits((prev) => [credit, ...prev]);

    const stockId = stockItemIdOf(claimLine.productId);
    const item = stockNow.get(stockId);
    if (item) {
      setEdits((prev) => [
        {
          siteId: delivery.siteId,
          itemId: stockId,
          from: item.currentStock,
          to: Math.max(0, Math.round((item.currentStock - claim.qty) * 100) / 100),
          at,
          by: me.name,
          kind: 'credit',
          source: `BFL credit, ${reasonById(claim.reason).label.toLowerCase()}`,
        },
        ...prev,
      ]);
    }
    const out = `${units(claim.qty, claimLine.stockUnit)} came out of stock.${item && fresh ? ` Live levels shows the line as updating, and it settles ${landsBy(fresh)}.` : ''}`;
    setDone(straight
      ? `Sent to BFL as ${cnRef}. ${out}`
      : `Sent to ${manager.name} to approve before it goes to BFL. ${out}`);
    setClaimLine(null);
  };

  const decide = (credit: DeliveryCredit, approve: boolean) => {
    const at = new Date().toISOString();
    setCredits((prev) => {
      const cnRef = approve ? nextCnRef(prev) : undefined;
      return prev.map((c) => (c.id === credit.id ? { ...c, status: approve ? 'sent' : 'declined', cnRef, decidedBy: manager.name, decidedAt: at } : c));
    });
    setDone(approve
      ? `Approved. ${credit.by.split(' ')[0]}'s claim went to BFL.`
      : `Declined. The ${units(credit.qty, credit.unit)} stay out of stock: log them as waste if they were binned.`);
  };

  return (
    <div className="pdl" style={BODY}>
      <style>{CSS}</style>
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
        <span style={{ ...PILL, ...(open ? PILL_OPEN : PILL_DONE) }}>
          {open ? 'Invoice not matched yet' : `Invoice matched ${when(matchedAt, now)}`}
        </span>
      </header>

      {done && <p role="status" style={{ ...NOTE, ...NOTE_GOOD }}>{done}</p>}

      <p style={{ ...NOTE, ...(open ? null : NOTE_WARN) }}>
        {open
          ? 'Found a problem once a case was opened? Claim it here until BFL’s invoice is matched. The units come out of stock straight away.'
          : `BFL’s invoice was matched ${when(matchedAt, now)}, so this delivery is closed for claims. Ask the Support Centre if something’s wrong.`}
      </p>

      {iAmManager && waiting.length > 0 && (
        <p style={{ ...NOTE, ...NOTE_WARN }}>
          <strong>{waiting.length === 1 ? `${waiting[0].by.split(' ')[0]} asked for credit on 1 line.` : `${waiting.length} claims need you.`}</strong> {waiting.length === 1 ? 'It goes' : 'They go'} to BFL once you approve.
        </p>
      )}

      <div className="pdl-facts">
        <Fact label="Lines" value={String(delivery.lines.length)} />
        <Fact label="Accepted" value={gbp(deliveryValue(delivery))} />
        <Fact label="Claimed at the door" value={gbp(doorValue)} />
        <Fact label="Claimed since" value={gbp(sinceValue)} />
      </div>

      {(delivery.doorClaims.length > 0 || mine.length > 0) && (
        <section aria-labelledby="pdl-claims" style={CARD}>
          <h2 id="pdl-claims" style={H2}>Claims on this delivery</h2>
          <ul style={LIST}>
            {mine.map((c) => (
              <li key={c.id} style={ROW}>
                <div style={ROW_TEXT}>
                  <div style={{ fontWeight: 600 }}>{c.lineName}</div>
                  <div style={SUB}>
                    {units(c.qty, c.unit)}, {reasonById(c.reason).label.toLowerCase()}{c.photo ? ', photo attached' : ''} · {c.by.split(' ')[0]}, {when(c.at, now)}
                    {c.decidedBy && c.status !== 'waiting' ? ` · ${c.status === 'sent' ? 'approved' : 'declined'} by ${c.decidedBy.split(' ')[0]}` : ''}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  <strong>{gbp(creditValue(c))}</strong>
                  {c.status === 'sent' && <span style={{ ...PILL, ...PILL_DONE }}>Sent to BFL, {c.cnRef}</span>}
                  {c.status === 'declined' && <span style={{ ...PILL, ...PILL_MUTED }}>Declined</span>}
                  {c.status === 'waiting' && (iAmManager ? (
                    <>
                      <button type="button" onClick={() => decide(c, false)} style={BTN}>Decline</button>
                      <button type="button" onClick={() => decide(c, true)} style={BTN_PRIMARY}>Approve and send</button>
                    </>
                  ) : (
                    <span style={{ ...PILL, ...PILL_OPEN }}>Waiting for {manager.name.split(' ')[0]}</span>
                  ))}
                </div>
              </li>
            ))}
            {delivery.doorClaims.map((c) => {
              const line = delivery.lines.find((l) => l.id === c.lineId);
              if (!line) return null;
              return (
                <li key={`door-${c.lineId}`} style={ROW}>
                  <div style={ROW_TEXT}>
                    <div style={{ fontWeight: 600 }}>{line.name}</div>
                    <div style={SUB}>{c.qty / line.packSize} {line.orderUnitPlural} short at the door · {c.by.split(' ')[0]}, {when(c.at, now)}</div>
                  </div>
                  <strong>{gbp(c.qty * unitPriceOf(line))}</strong>
                  <span style={{ ...PILL, ...PILL_DONE }}>Sent to BFL at the door</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section aria-labelledby="pdl-lines" style={{ ...CARD, padding: 0 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 16, borderBottom: '1px solid var(--color-border-subtle)' }}>
          <h2 id="pdl-lines" style={{ ...H2, margin: 0 }}>What was accepted</h2>
          <label style={SEARCH}>
            <Search size={15} aria-hidden style={{ color: 'var(--color-text-muted)' }} />
            <span className="pdl-sr">Search this delivery</span>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search this delivery" style={SEARCH_INPUT} />
          </label>
          <div role="group" aria-label="Show lines for" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {(['all', ...SIDES] as SideView[]).map((s) => (
              <button key={s} type="button" aria-pressed={side === s} onClick={() => setSide(s)} style={{ ...SEG, ...(side === s ? SEG_ON : null) }}>
                {s === 'all' ? 'Everything' : SIDE_LABEL[s]} <span style={{ opacity: 0.8 }}>{s === 'all' ? delivery.lines.length : delivery.lines.filter((l) => l.side === s).length}</span>
              </button>
            ))}
          </div>
        </div>
        {shown.length === 0 ? (
          <p style={{ padding: 24, textAlign: 'center', fontSize: 13, color: 'var(--color-text-muted)' }}>No lines match.</p>
        ) : (
          (side === 'all' ? SIDES : [side]).map((s) => {
            const group = shown.filter((l) => l.side === s);
            if (group.length === 0) return null;
            return (
              <div key={s}>
                <h3 style={GROUP}>{SIDE_LABEL[s]} <span style={{ fontWeight: 500, color: 'var(--color-text-muted)' }}>{group.length} lines</span></h3>
                <ul style={LIST}>
                  {group.map((l) => {
                    const door = delivery.doorClaims.find((c) => c.lineId === l.id);
                    const claimed = claimedOn(l.id);
                    const left = l.received * l.packSize - claimed;
                    return (
                      <li key={l.id} style={{ ...ROW, padding: '12px 16px' }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 600 }}>{l.name}</div>
                          <div style={SUB}>
                            {l.received} {l.received === 1 ? l.orderUnit : l.orderUnitPlural}
                            {l.packSize > 1 ? `, ${l.received * l.packSize} ${l.stockUnit}` : ''}
                            {door ? ` · ${door.qty / l.packSize} short at the door` : ''}
                            {claimed > 0 ? ` · ${units(claimed, l.stockUnit)} claimed since` : ''}
                          </div>
                        </div>
                        <span style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{gbp(lineValue(l))}</span>
                        {open && (
                          <button
                            type="button"
                            onClick={() => setClaimLine(l)}
                            disabled={left <= 0}
                            style={{ ...BTN, opacity: left > 0 ? 1 : 0.45 }}
                            aria-label={`Request credit on ${l.name}`}
                          >
                            Request credit
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })
        )}
      </section>

      {claimLine && (
        <ClaimSheet
          line={{ id: claimLine.id, name: claimLine.name, unit: claimLine.stockUnit, price: unitPriceOf(claimLine) }}
          supplier="BFL"
          arrived={claimLine.received * claimLine.packSize}
          claimedElsewhere={claimedOn(claimLine.id)}
          afterAccepting
          saveLabel={iAmManager ? 'Send to BFL' : `Send to ${manager.name.split(' ')[0]}`}
          onSave={raise}
          onClose={() => setClaimLine(null)}
        />
      )}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ ...CARD, padding: '12px 14px' }}>
      <div style={LABEL}>{label}</div>
      <div style={{ fontSize: 17, fontWeight: 700, marginTop: 4 }}>{value}</div>
    </div>
  );
}

const CSS = `
.pdl-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.pdl-facts { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
.pdl button:focus-visible, .pdl a:focus-visible, .pdl input:focus-visible { outline: 2px solid var(--color-accent-active); outline-offset: 2px; }
@media (max-width: 700px) { .pdl-facts { grid-template-columns: 1fr 1fr; } }
`;

const BODY: CSSProperties = {
  width: '100%',
  maxWidth: 920,
  margin: '0 auto',
  padding: '20px 16px 64px',
  display: 'flex',
  flexDirection: 'column',
  gap: 14,
  boxSizing: 'border-box',
  fontFamily: 'var(--font-primary)',
  color: 'var(--color-text-primary)',
};

const BACK: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)', textDecoration: 'none', alignSelf: 'flex-start' };

const CARD: CSSProperties = { background: '#ffffff', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border-subtle)', borderRadius: 12, padding: 16 };

const H2: CSSProperties = { margin: '0 0 8px', fontSize: 15, fontWeight: 700 };

const GROUP: CSSProperties = { margin: 0, padding: '10px 16px', fontSize: 13, fontWeight: 700, background: 'var(--color-bg-hover)', borderBottom: '1px solid var(--color-border-subtle)' };

const LIST: CSSProperties = { listStyle: 'none', margin: 0, padding: 0 };

const ROW: CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '10px 0', borderBottom: '1px solid var(--color-border-subtle)', fontSize: 13 };

const ROW_TEXT: CSSProperties = { flex: '1 1 240px', minWidth: 0 };

const SUB: CSSProperties = { fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 };

const LABEL: CSSProperties = { fontSize: 11, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--color-text-secondary)' };

const NOTE: CSSProperties = { margin: 0, padding: '10px 14px', borderRadius: 10, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border-subtle)', background: '#ffffff', fontSize: 13, lineHeight: 1.45 };
const NOTE_WARN: CSSProperties = { background: 'var(--color-warning-light)', borderColor: 'var(--color-warning-border)' };
const NOTE_GOOD: CSSProperties = { background: 'var(--color-success-light)', borderColor: 'var(--color-success-border)' };

const PILL: CSSProperties = { display: 'inline-flex', alignItems: 'center', padding: '3px 10px', borderRadius: 999, borderWidth: 1, borderStyle: 'solid', fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap' };
const PILL_OPEN: CSSProperties = { background: 'var(--color-warning-light)', borderColor: 'var(--color-warning-border)', color: 'var(--color-warning)' };
const PILL_DONE: CSSProperties = { background: 'var(--color-success-light)', borderColor: 'var(--color-success-border)', color: 'var(--color-success)' };
const PILL_MUTED: CSSProperties = { background: 'var(--color-bg-hover)', borderColor: 'var(--color-border-subtle)', color: 'var(--color-text-secondary)' };

const SEARCH: CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, height: 38, padding: '0 12px', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', borderRadius: 8, background: '#ffffff' };
const SEARCH_INPUT: CSSProperties = { border: 0, outline: 'none', flex: 1, minWidth: 0, font: 'inherit', fontSize: 13, background: 'transparent' };

const BTN: CSSProperties = {
  height: 34,
  padding: '0 12px',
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
const SEG: CSSProperties = { ...BTN, height: 32, borderRadius: 999, fontSize: 12 };
const SEG_ON: CSSProperties = { background: 'var(--color-accent-active)', borderColor: 'var(--color-accent-active)', color: '#ffffff' };
