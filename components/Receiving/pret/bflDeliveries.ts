'use client';

import { buildFixtures, type BasketSite } from '@/app/assisted-ordering/basket/fixtures';
import { sideOf, type Side } from '@/app/assisted-ordering/basket/side';
import { useEffect, useMemo, useState } from 'react';
import { TEAM_MEMBER, personFor } from '@/components/Pret/people';
import { readPretState, usePretState, writePretState } from '@/components/Pret/pretStore';
import { MOCK_CREDIT_NOTES, type CreditNoteStatus } from '@/components/CreditNotes/mockData';
import { claimValue, describeClaim, photoCount, reasonById, type Claim, type ClaimReasonId } from '../claims';
import { addWorkingDays, type CreditStatus, type ExceptionKind, type LineException } from './bflRules';

export type { CreditStatus } from './bflRules';

/**
 * BFL deliveries a Pret shop has accepted: the ones accepted at the door in
 * this walkthrough, then three days built from the same products, units and
 * prices as the basket. Claims stay open on every one of them: after
 * acceptance a shop can still raise a special credit.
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
  /** What BFL's ASN or invoice already says about the line (S01 to S06). */
  exception?: LineException;
  /** Order units refused at the door, and BFL's code for why (S07). */
  refused?: { code: string; qty: number };
};

const KEEP_WHOLE = /milk|mayo|bread|bloomer|coca|water|crisps/i;

export type AsnLine = { productId: string; name: string; quantity: number };
export type AsnPlan = Map<string, { asn: number; exception: LineException }>;

/** The ASN exceptions the 3-day history carries. */
export const HISTORY_EXCEPTIONS: ExceptionKind[] = ['part', 'not-available', 'cancelled'];

/**
 * Lines BFL's ASN settles before the van arrives, the way a depot runs out:
 * one line a case down, one not available, one cancelled, one substituted,
 * and the driver's notes. Always the same lines for the same order, and
 * never the products other demos lean on (milk, the recall, Bloomer).
 */
export function asnPlan(lines: AsnLine[], kinds: ExceptionKind[]): AsnPlan {
  const pool = lines.filter((l) => !KEEP_WHOLE.test(l.name) && l.quantity > 0);
  const multiCase = pool.filter((l) => l.quantity >= 2);
  const caseDown = multiCase[1] ?? multiCase[0];
  const rest = pool.filter((l) => l !== caseDown);
  const used = new Set<string>();
  const pick = (...at: number[]) => {
    for (const i of [...at, ...rest.keys()]) {
      const l = rest[i];
      if (l && !used.has(l.productId)) {
        used.add(l.productId);
        return l;
      }
    }
    return undefined;
  };
  const out: AsnPlan = new Map();
  if (kinds.includes('part') && caseDown) out.set(caseDown.productId, { asn: caseDown.quantity - 1, exception: { kind: 'part' } });
  const plan: [ExceptionKind, number][] = [['not-available', 5], ['cancelled', 11], ['substituted', 3], ['driver-missing', 7], ['driver-damaged', 9]];
  for (const [kind, at] of plan) {
    if (!kinds.includes(kind)) continue;
    const l = pick(at);
    if (!l) continue;
    const driver = kind === 'driver-missing' || kind === 'driver-damaged';
    out.set(l.productId, {
      asn: driver ? l.quantity : 0,
      exception: driver ? { kind, qty: 1 } : { kind },
    });
  }
  return out;
}

/** What BFL substitutes for a line it can't supply. */
export const substituteName = (name: string) => `${name.replace(/\s*\(.*\)$/, '')}, BFL alternative`;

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
  /** Accepted at the door in this walkthrough, rather than built from the fixtures. */
  fromDoor?: boolean;
  /** S18: what the shop found when BFL delivered while it was closed. */
  closed?: { problems: string[]; reading?: string };
  /** S17: a whole commodity missing, and what BFL said on the phone. */
  commodity?: { group: string; outcome: 'today' | 'tomorrow' | 'lost' };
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

export const vatRateOf = (name: string) => (STANDARD_RATED.test(name) ? 20 : 0);

export function bflProductCode(productId: string): string {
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
      code: bflProductCode(l.productId),
      side: sideOf(l.productId) ?? 'back',
      vatRate: vatRateOf(l.name),
      orderUnit: l.orderUnit,
      orderUnitPlural: l.orderUnitPlural,
      packSize: l.packSize,
      stockUnit: l.stockUnit,
      unitPrice: l.unitPrice,
      ordered: l.suggested,
      asn: l.suggested,
      received: l.suggested,
    }));
  const plan = asnPlan(lines.map((l) => ({ productId: l.productId, name: l.name, quantity: l.ordered })), HISTORY_EXCEPTIONS);
  for (const l of lines) {
    const p = plan.get(l.productId);
    if (p) {
      l.asn = l.received = p.asn;
      l.exception = p.exception;
    }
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

// ─── Accepted at the door ────────────────────────────────────────────────────

const RECEIVED_KEY = 'bfl-received';
const NO_RECEIVED: BflDelivery[] = [];

/** Subscribe to deliveries accepted at the door, so lists update when one lands. */
export function useReceivedDeliveries() {
  return usePretState<BflDelivery[]>(RECEIVED_KEY, NO_RECEIVED);
}

export const readReceivedDeliveries = () => readPretState<BflDelivery[]>(RECEIVED_KEY, NO_RECEIVED);
export const writeReceived = (list: BflDelivery[]) => writePretState(RECEIVED_KEY, list);

/** Newest first: what was accepted at the door in this walkthrough, then the fixtures. */
export function bflDeliveries(site: BasketSite, now: Date): BflDelivery[] {
  const generated = Array.from({ length: DAYS_SHOWN }, (_, back) => deliveryFor(site, new Date(now.getTime() - back * DAY)));
  const received = readReceivedDeliveries().filter((d) => d.siteId === site.id);
  return [...received, ...generated].sort((a, b) => Date.parse(b.acceptedAt) - Date.parse(a.acceptedAt));
}

/** Any of a shop's deliveries, including older ones a claim still points at. */
export function deliveryById(site: BasketSite, now: Date, id: string): BflDelivery | undefined {
  const hit = bflDeliveries(site, now).find((d) => d.id === id);
  if (hit) return hit;
  const m = id.match(/^bfl-(.+)-(\d+)$/);
  if (!m || m[1] !== site.id) return undefined;
  return deliveryFor(site, new Date(Number(m[2]) * DAY));
}

/** The fixture delivery for a given day: claims on older deliveries keep them on the list. */
export const deliveryOn = (site: BasketSite, day: Date) => deliveryFor(site, day);

/** How BFL's products come in a delivery, for lines accepted at the door. */
const lineInfoCache = new Map<string, ReturnType<typeof buildFixtures>>();

export function bflLineInfo(site: BasketSite, productId: string, now: Date) {
  const key = `${site.id}-${Math.floor(now.getTime() / DAY)}`;
  const fixtures = lineInfoCache.get(key) ?? buildFixtures(new Date(now.getTime() - DAY), site);
  lineInfoCache.set(key, fixtures);
  const l = fixtures.orders.find((o) => o.supplierId === 'sup-bfl')?.lines.find((x) => x.productId === productId);
  return l ? { packSize: l.packSize, stockUnit: l.stockUnit, orderUnitPlural: l.orderUnitPlural } : null;
}

export const lineValue = (l: DeliveryLine) => Math.round(l.received * l.unitPrice * 100) / 100;
export const lineVat = (l: DeliveryLine) => Math.round(lineValue(l) * l.vatRate) / 100;
export const deliveryValue = (d: BflDelivery) => Math.round(d.lines.reduce((s, l) => s + lineValue(l), 0) * 100) / 100;
/** Price of one stock unit: claims are made on what's in the case, not whole cases. */
export const unitPriceOf = (l: DeliveryLine) => Math.round((l.unitPrice / l.packSize) * 100) / 100;
export const stockItemIdOf = (productId: string) => `fe-${productId}`;

// ─── The BFL claim record ────────────────────────────────────────────────────

/**
 * Where a claim started. Door and special are the shop's two routes; recall
 * comes from the recall check; settled and refused lines are credited by BFL
 * without a claim; BFL raises its own corrections, credits and recharges.
 */
export type ClaimRoute = 'door' | 'special' | 'recall' | 'settled' | 'refused' | 'bfl';

export type ClaimEvent = { at: string; by: string; text: string; status?: CreditStatus };

export type DeliveryCredit = Claim & {
  /** Empty for a recall credit: a recall is against the item, not a delivery. */
  deliveryId: string;
  grnNumber: string;
  /** The reference on the recall notice, for a recall credit. */
  recallRef?: string;
  siteId: string;
  lineName: string;
  /** Stock unit, plural: "bags". */
  unit: string;
  /** At the door the shop counts order units, so the claim reads the way it was counted. `per` is stock units in one. */
  counted?: { qty: number; unit: string; units: string; per: number };
  by: string;
  byRole: string;
  at: string;
  status: CreditStatus;
  /** Missing on claims saved before routes existed: those were special credits. */
  route?: ClaimRoute;
  /** Who approved or declined it, for a team member's claim. */
  decidedBy?: string;
  decidedAt?: string;
  /** Set when it goes to BFL. */
  cnRef?: string;
  /** More evidence or CCTV: when BFL needs it by. */
  dueAt?: string;
  /** What BFL asked for when it republished the claim. */
  ask?: string;
  /** StarKIS rejection reason id. */
  rejection?: string;
  /** Rejected because a deadline passed: there's no appeal. */
  noAppeal?: boolean;
  /** Why BFL investigates rather than decides straight away. */
  investigate?: string;
  cctv?: 'pret-logistics' | 'shop-needed' | 'shop-uploaded';
  /** The Support Centre's decision, made over BFL's. BFL's stays on the record. */
  override?: { by: string; at: string; outcome: 'accepted' | 'rejected'; reason: string; was: CreditStatus; wasRejection?: string };
  /** Exceptional circumstances, flagged the way Pret Logistics does on BFL's daily credit file. */
  flag?: string;
  /** The shop asked the Support Centre to look again at a rejection. */
  lookAgain?: { by: string; at: string; note?: string };
  /** BFL-raised: what BFL says it did. */
  bflNote?: string;
  events?: ClaimEvent[];
};

const NO_CREDITS: DeliveryCredit[] = [];

export function useDeliveryCredits() {
  return usePretState<DeliveryCredit[]>('delivery-credits', NO_CREDITS);
}

export const readDeliveryCredits = () => readPretState<DeliveryCredit[]>('delivery-credits', NO_CREDITS);

export function nextCnRef(credits: DeliveryCredit[]): string {
  const sent = credits.filter((c) => c.cnRef).length;
  return `CN-${String(41 + sent).padStart(3, '0')}`;
}

/** The status a shop sees: the Support Centre's decision wins over BFL's. */
export const statusOf = (c: DeliveryCredit): CreditStatus => c.override?.outcome ?? c.status;

// ─── Demo ────────────────────────────────────────────────────────────────────

export type DeliveryClock = 'delivery' | 'warn' | 'late' | 'real';

export const DELIVERY_CLOCKS: { id: DeliveryClock; label: string; at?: [number, number] }[] = [
  { id: 'delivery', label: 'Van arrives, 07:05', at: [7, 5] },
  { id: 'warn', label: '10:35', at: [10, 35] },
  { id: 'late', label: '11:01', at: [11, 1] },
  { id: 'real', label: 'Real time' },
];

export type DeliveryDemo = {
  /** Raise claims as the shop's manager, or as a team member whose claims need the manager. */
  raiseAs: 'manager' | 'team';
  /** Today's deliveries whose BFL invoice the demo has matched, with when. It no longer closes claims. */
  matched: Record<string, string>;
  /** Which exceptions today's ASN carries. */
  exceptions: ExceptionKind[];
  /** S18: BFL delivered while the shop was closed. */
  closed: boolean;
  clock: DeliveryClock;
  /** Working days the demo has run on, for deadlines and ages. */
  daysOn: number;
  /** The claim BFL responds to: the one last opened in the drawer. */
  focus?: string;
};

export const DELIVERY_DEMO_SEED: DeliveryDemo = {
  raiseAs: 'manager',
  matched: {},
  exceptions: ['not-available', 'part', 'substituted', 'driver-missing'],
  closed: false,
  clock: 'delivery',
  daysOn: 0,
};

export function useDeliveryDemo() {
  const [raw, set] = usePretState<DeliveryDemo>('delivery-demo', DELIVERY_DEMO_SEED);
  const value = useMemo(() => ({ ...DELIVERY_DEMO_SEED, ...raw }), [raw]);
  return [value, set] as const;
}

export const readDeliveryDemo = (): DeliveryDemo => ({ ...DELIVERY_DEMO_SEED, ...readPretState<DeliveryDemo>('delivery-demo', DELIVERY_DEMO_SEED) });

/** Today at the demo time, then moved on by the working days the demo has run. */
export function deliveryNow(real: Date, demo: Pick<DeliveryDemo, 'clock' | 'daysOn'>): Date {
  const at = DELIVERY_CLOCKS.find((c) => c.id === demo.clock)?.at;
  const d = new Date(real);
  if (at) d.setHours(at[0], at[1], 0, 0);
  return demo.daysOn ? addWorkingDays(d, demo.daysOn) : d;
}

/** When something happens in the delivery demo. */
export const stampNow = () => deliveryNow(new Date(), readDeliveryDemo());

/** The delivery clock: null until mounted, ticking every 30 seconds on real time. */
export function useDeliveryNow(): Date | null {
  const [real, setReal] = useState<Date | null>(null);
  const [demo] = useDeliveryDemo();
  useEffect(() => {
    const tick = () => setReal(new Date());
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);
  return useMemo(() => (real ? deliveryNow(real, demo) : null), [real, demo]);
}

export function invoiceMatchedAt(d: BflDelivery, demo: DeliveryDemo): string | null {
  return d.invoiceMatchedAt ?? demo.matched[d.id] ?? null;
}

export function raiser(siteId: string, demo: DeliveryDemo) {
  return demo.raiseAs === 'team' ? TEAM_MEMBER : personFor(siteId);
}

export const creditValue = (c: DeliveryCredit) => claimValue(c);

/** The quantity as the shop counted it: "1 case" for a door claim, "3 tubs" for a special credit. */
export function countedText(c: DeliveryCredit): string {
  if (c.counted) return `${c.counted.qty} ${c.counted.qty === 1 ? c.counted.unit : c.counted.units}`;
  return `${c.qty} ${c.qty === 1 ? c.unit.replace(/s$/, '') : c.unit}`;
}

/** describeClaim, in the unit the shop counted. */
export const describeCredit = (c: DeliveryCredit) =>
  describeClaim(c.counted ? { ...c, qty: c.counted.qty, price: c.price * c.counted.per } : c);

// ─── Credit notes ────────────────────────────────────────────────────────────

const NOTE_STATUS: Partial<Record<CreditStatus, CreditNoteStatus>> = {
  sent: 'Requested',
  review: 'Requested',
  'more-evidence': 'Chasing',
  investigating: 'Chasing',
  escalated: 'Chasing',
  accepted: 'Received',
};

/** Claims with BFL show in Credit notes with the rest, kept in step with their status. Safe to call on every render. */
export function syncCreditNotes(credits: DeliveryCredit[], siteName?: (siteId: string) => string) {
  const live = new Map(credits.filter((c) => c.cnRef && NOTE_STATUS[statusOf(c)] && creditValue(c) > 0).map((c) => [`cn-pret-${c.id}`, c]));
  for (let i = MOCK_CREDIT_NOTES.length - 1; i >= 0; i--) {
    const id = MOCK_CREDIT_NOTES[i].id;
    if (id.startsWith('cn-pret-') && !live.has(id)) MOCK_CREDIT_NOTES.splice(i, 1);
  }
  for (const [id, c] of live) {
    const status = NOTE_STATUS[statusOf(c)]!;
    const existing = MOCK_CREDIT_NOTES.find((n) => n.id === id);
    if (existing) {
      existing.status = status;
      existing.site = siteName?.(c.siteId);
      continue;
    }
    const sentAt = new Date(c.decidedAt ?? c.at);
    const date = sentAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    const time = sentAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    const photos = photoCount(c);
    const how = c.route === 'door' ? 'Raised at the door' : c.route === 'recall' ? 'Raised from the recall check' : c.route === 'bfl' ? 'Raised by BFL' : 'Raised as a special credit after the delivery was accepted';
    MOCK_CREDIT_NOTES.unshift({
      id,
      ref: c.cnRef!,
      supplier: 'BFL',
      site: siteName?.(c.siteId),
      raisedDate: date,
      daysOutstanding: 0,
      amount: creditValue(c),
      reason: reasonById(c.reason).creditNote,
      status,
      originRef: c.route === 'recall' ? c.recallRef ?? 'No reference' : c.grnNumber,
      originType: c.route === 'recall' ? 'Recall' : 'GRN',
      originDate: date,
      chaseHistory: [{
        id: `ce-pret-${c.id}`,
        date: `${date} · ${time}`,
        type: 'raised',
        note: c.bflNote ?? `${c.lineName}: ${describeCredit(c)}, £${creditValue(c).toFixed(2)}.${photos ? ` ${photos} ${photos === 1 ? 'photo' : 'photos'} attached.` : ''} ${how}${c.decidedBy ? `, approved by ${c.decidedBy}` : ''}.`,
        by: c.by,
      }],
    });
  }
}

