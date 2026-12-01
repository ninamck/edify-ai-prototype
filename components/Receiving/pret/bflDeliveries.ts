'use client';

import { buildFixtures, type BasketSite } from '@/app/assisted-ordering/basket/fixtures';
import { sideOf, type Side } from '@/app/assisted-ordering/basket/side';
import { TEAM_MEMBER, personFor } from '@/components/Pret/people';
import { usePretState } from '@/components/Pret/pretStore';
import { MOCK_CREDIT_NOTES } from '@/components/CreditNotes/mockData';
import { claimValue, describeClaim, reasonById, type Claim, type ClaimReasonId } from '../claims';

/**
 * BFL deliveries a Pret shop has accepted, built from the same products,
 * units and prices as the basket. The newest is this morning's, still open
 * for claims until BFL's invoice is matched; older ones are matched.
 */

export type DeliveryLine = {
  id: string;
  productId: string;
  name: string;
  /** BFL's product code. */
  code: string;
  side: Side;
  /** Percent. Food is zero-rated; drinks, crisps and packaging are standard-rated. */
  vatRate: number;
  orderUnit: string;
  orderUnitPlural: string;
  /** Stock units in one order unit. */
  packSize: number;
  stockUnit: string;
  /** Per order unit. */
  unitPrice: number;
  ordered: number;
  /** Order units BFL's advance shipping notice says it sent. */
  asn: number;
  /** Order units accepted at the door. */
  received: number;
};

const KEEP_WHOLE = /milk|mayo|bread|bloomer|coca|water|crisps/i;

/**
 * Lines BFL's ASN sends short, the way a depot runs out: one line a case
 * down and one not sent at all, or two not sent when every line is a single
 * case. Always the same lines for the same order, and
 * never the products other demos lean on (milk, the recall, Bloomer).
 */
export function asnShortfalls(lines: { productId: string; name: string; quantity: number }[]): Map<string, number> {
  const pool = lines.filter((l) => !KEEP_WHOLE.test(l.name) && l.quantity > 0);
  const multiCase = pool.filter((l) => l.quantity >= 2);
  const caseDown = multiCase[1] ?? multiCase[0];
  const rest = pool.filter((l) => l !== caseDown);
  const missing = caseDown ? [rest[5]] : [rest[5], rest[11]];
  const out = new Map<string, number>();
  if (caseDown) out.set(caseDown.productId, caseDown.quantity - 1);
  for (const l of missing) if (l) out.set(l.productId, 0);
  return out;
}

export type DoorClaim = { lineId: string; reason: ClaimReasonId; qty: number; by: string; at: string };

export type BflDelivery = {
  id: string;
  siteId: string;
  siteName: string;
  grnNumber: string;
  poNumber: string;
  supplier: string;
  acceptedAt: string;
  acceptedBy: string;
  /** When BFL's invoice was matched in the fixtures. Today's waits on the demo switch. */
  invoiceMatchedAt: string | null;
  lines: DeliveryLine[];
  doorClaims: DoorClaim[];
};

const DAY = 86_400_000;
const DAYS_SHOWN = 3;
const cache = new Map<string, BflDelivery>();

function at(day: Date, h: number, m: number): Date {
  const d = new Date(day);
  d.setHours(h, m, 0, 0);
  return d;
}

const STANDARD_RATED = /cup|lid|sleeve|napkin|straw|box|wrap|film|foil|glove|cutlery|fork|spoon|stirrer|cola|lemonade|water|juice|soda|crisps|chocolate|clean|sanitiser|liner|label/i;

function bflCode(productId: string): string {
  let h = 0;
  for (let i = 0; i < productId.length; i += 1) h = (h * 31 + productId.charCodeAt(i)) | 0;
  return `BFL-${100000 + (Math.abs(h) % 900000)}`;
}

function deliveryFor(site: BasketSite, day: Date): BflDelivery {
  const dayNumber = Math.floor(at(day, 12, 0).getTime() / DAY);
  const id = `bfl-${site.id}-${dayNumber}`;
  const hit = cache.get(id);
  if (hit) return hit;

  // The order went the afternoon before.
  const fixtures = buildFixtures(new Date(at(day, 12, 0).getTime() - DAY), site);
  const bfl = fixtures.orders.find((o) => o.supplierId === 'sup-bfl');
  const lines: DeliveryLine[] = (bfl?.lines ?? [])
    .filter((l) => !l.startsRemoved && l.suggested > 0)
    .map((l) => ({
      id: `${id}|${l.productId}`,
      productId: l.productId,
      name: l.name,
      code: bflCode(l.productId),
      side: sideOf(l.productId) ?? 'back',
      vatRate: STANDARD_RATED.test(l.name) ? 20 : 0,
      orderUnit: l.orderUnit,
      orderUnitPlural: l.orderUnitPlural,
      packSize: l.packSize,
      stockUnit: l.stockUnit,
      unitPrice: l.unitPrice,
      ordered: l.suggested,
      asn: l.suggested,
      received: l.suggested,
    }));
  const shortfalls = asnShortfalls(lines.map((l) => ({ productId: l.productId, name: l.name, quantity: l.ordered })));
  for (const l of lines) {
    const sent = shortfalls.get(l.productId);
    if (sent !== undefined) l.asn = l.received = sent;
  }

  // Two milks short at the door, claimed there and then.
  const doorClaims: DoorClaim[] = [];
  const milk = lines.find((l) => /milk/i.test(l.name) && l.ordered >= 3);
  const acceptedAt = at(day, 6, 40);
  if (milk) {
    milk.received = milk.ordered - 2;
    doorClaims.push({ lineId: milk.id, reason: 'short', qty: 2 * milk.packSize, by: TEAM_MEMBER.name, at: acceptedAt.toISOString() });
  }

  const today = new Date().setHours(0, 0, 0, 0) === new Date(day).setHours(0, 0, 0, 0);
  const delivery: BflDelivery = {
    id,
    siteId: site.id,
    siteName: site.name,
    grnNumber: `GRN-${40000 + ([...site.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % 16) * 500 + (dayNumber % 1000)}`,
    poNumber: `PRT-${String(47900 + (dayNumber % 1000)).padStart(6, '0')}`,
    supplier: 'BFL',
    acceptedAt: acceptedAt.toISOString(),
    acceptedBy: TEAM_MEMBER.name,
    invoiceMatchedAt: today ? null : at(day, 11, 20).toISOString(),
    lines,
    doorClaims,
  };
  cache.set(id, delivery);
  return delivery;
}

/** Newest first. */
export function bflDeliveries(site: BasketSite, now: Date): BflDelivery[] {
  return Array.from({ length: DAYS_SHOWN }, (_, back) => deliveryFor(site, new Date(now.getTime() - back * DAY)));
}

export function deliveryById(site: BasketSite, now: Date, id: string): BflDelivery | undefined {
  return bflDeliveries(site, now).find((d) => d.id === id);
}

export const lineValue = (l: DeliveryLine) => Math.round(l.received * l.unitPrice * 100) / 100;
export const lineVat = (l: DeliveryLine) => Math.round(lineValue(l) * l.vatRate) / 100;
export const deliveryValue = (d: BflDelivery) => Math.round(d.lines.reduce((s, l) => s + lineValue(l), 0) * 100) / 100;
/** Price of one stock unit: claims are made on what's in the case, not whole cases. */
export const unitPriceOf = (l: DeliveryLine) => Math.round((l.unitPrice / l.packSize) * 100) / 100;
export const stockItemIdOf = (productId: string) => `fe-${productId}`;

// ─── Credits raised after acceptance ─────────────────────────────────────────

export type CreditStatus = 'waiting' | 'sent' | 'declined';

export type DeliveryCredit = Claim & {
  deliveryId: string;
  grnNumber: string;
  siteId: string;
  lineName: string;
  /** Stock unit, plural: "bags". */
  unit: string;
  by: string;
  byRole: string;
  at: string;
  status: CreditStatus;
  /** Who approved or declined it, for a team member's claim. */
  decidedBy?: string;
  decidedAt?: string;
  /** Set when it goes to BFL. */
  cnRef?: string;
};

const NO_CREDITS: DeliveryCredit[] = [];

export function useDeliveryCredits() {
  return usePretState<DeliveryCredit[]>('delivery-credits', NO_CREDITS);
}

export function nextCnRef(credits: DeliveryCredit[]): string {
  const sent = credits.filter((c) => c.cnRef).length;
  return `CN-${String(41 + sent).padStart(3, '0')}`;
}

export type DeliveryDemo = {
  /** Raise claims as the shop's manager, or as a team member whose claims need the manager. */
  raiseAs: 'manager' | 'team';
  /** Today's deliveries whose BFL invoice the demo has matched, with when. */
  matched: Record<string, string>;
};

const DEMO_SEED: DeliveryDemo = { raiseAs: 'manager', matched: {} };

export function useDeliveryDemo() {
  return usePretState<DeliveryDemo>('delivery-demo', DEMO_SEED);
}

export function invoiceMatchedAt(d: BflDelivery, demo: DeliveryDemo): string | null {
  return d.invoiceMatchedAt ?? demo.matched[d.id] ?? null;
}

export function raiser(siteId: string, demo: DeliveryDemo) {
  return demo.raiseAs === 'team' ? TEAM_MEMBER : personFor(siteId);
}

export const creditValue = (c: DeliveryCredit) => claimValue(c);

/** Credits sent to BFL show in Credit notes with the rest. Safe to call on every render. */
export function syncCreditNotes(credits: DeliveryCredit[]) {
  const keep = new Set(credits.filter((c) => c.status === 'sent' && c.cnRef).map((c) => `cn-pret-${c.id}`));
  for (let i = MOCK_CREDIT_NOTES.length - 1; i >= 0; i--) {
    const id = MOCK_CREDIT_NOTES[i].id;
    if (id.startsWith('cn-pret-') && !keep.has(id)) MOCK_CREDIT_NOTES.splice(i, 1);
  }
  for (const c of credits) {
    if (c.status !== 'sent' || !c.cnRef || MOCK_CREDIT_NOTES.some((n) => n.id === `cn-pret-${c.id}`)) continue;
    const sentAt = new Date(c.decidedAt ?? c.at);
    const date = sentAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    const time = sentAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    MOCK_CREDIT_NOTES.unshift({
      id: `cn-pret-${c.id}`,
      ref: c.cnRef,
      supplier: 'BFL',
      raisedDate: date,
      daysOutstanding: 0,
      amount: creditValue(c),
      reason: reasonById(c.reason).creditNote,
      status: 'Requested',
      originRef: c.grnNumber,
      originType: 'GRN',
      originDate: date,
      chaseHistory: [{
        id: `ce-pret-${c.id}`,
        date: `${date} · ${time}`,
        type: 'raised',
        note: `${c.lineName}: ${describeClaim(c)}, £${creditValue(c).toFixed(2)}.${c.photo ? ' 1 photo attached.' : ''} Raised after the delivery was accepted${c.decidedBy ? `, approved by ${c.decidedBy}` : ''}.`,
        by: c.by,
      }],
    });
  }
}
