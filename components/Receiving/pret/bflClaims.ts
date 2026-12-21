'use client';

import { useMemo } from 'react';
import { ACTIVE_SITES } from '@/components/ActiveSite/ActiveSiteContext';
import type { BasketSite } from '@/app/assisted-ordering/basket/fixtures';
import { sideOf } from '@/app/assisted-ordering/basket/side';
import { SUPPORT_CENTRE, TEAM_MEMBER, personFor } from '@/components/Pret/people';
import { readPretState, usePretState, writePretState } from '@/components/Pret/pretStore';
import { useNow } from '@/components/Stock/live/liveStock';
import { claimValue, reasonById, type Claim } from '../claims';
import type { PO, POLine } from '../mockData';
import {
  bflDeliveries,
  bflLineInfo,
  bflProductCode,
  deliveryOn,
  nextCnRef,
  raiser,
  countedText,
  readDeliveryCredits,
  readDeliveryDemo,
  readReceivedDeliveries,
  stampNow,
  unitPriceOf,
  useDeliveryCredits,
  vatRateOf,
  writeReceived,
  type BflDelivery,
  type ClaimEvent,
  type DeliveryCredit,
  type DeliveryLine,
} from './bflDeliveries';
import {
  addWorkingDays,
  AUTO_ACCEPT_UNDER,
  bflCode,
  INVESTIGATE_ITEMS,
  INVESTIGATE_VALUE,
  rejectionOf,
  shopType,
  shortDay,
  STATUS,
  toIsoDay,
  type CreditStatus,
  type RejectionId,
  type SeventyFiveB,
  type SeventyFiveBReason,
} from './bflRules';

/**
 * Every BFL claim, wherever it started, as one record: door claims, special
 * credits, recall credits, what BFL credits or raises itself, and what the
 * Support Centre changes. The shop and the Support Centre read the same
 * record and see different actions.
 */

export const PRET_SHOPS = ACTIVE_SITES.filter((s) => s.type !== 'ALL');
export const shopNameOf = (siteId: string) => PRET_SHOPS.find((s) => s.id === siteId)?.name ?? siteId;
export function basketSiteOf(siteId: string): BasketSite {
  const s = PRET_SHOPS.find((x) => x.id === siteId);
  return { id: siteId, name: s?.name ?? siteId, spoke: s?.type === 'SPOKE' };
}

const KEY = 'delivery-credits';
const first = (name: string) => name.split(' ')[0];
const gbp = (n: number) => `£${Math.abs(n).toFixed(2)}`;
const hm = (d: Date) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

function latest(c: DeliveryCredit): DeliveryCredit {
  return readDeliveryCredits().find((x) => x.id === c.id) ?? c;
}

function put(c: DeliveryCredit): DeliveryCredit {
  const list = readDeliveryCredits();
  const at = list.findIndex((x) => x.id === c.id);
  writePretState(KEY, at < 0 ? [c, ...list] : list.map((x) => (x.id === c.id ? c : x)));
  return c;
}

const event = (text: string, by: string, status?: CreditStatus): ClaimEvent => ({ at: stampNow().toISOString(), by, text, status });

function patch(c: DeliveryCredit, p: Partial<DeliveryCredit>, e?: ClaimEvent): DeliveryCredit {
  const cur = latest(c);
  return put({ ...cur, ...p, events: e ? [...(cur.events ?? []), e] : cur.events });
}

// ─── Sending ────────────────────────────────────────────────────────────────

/** The item limit counts what's inside the case, so say it in those terms: "2 crates is 12 bottles". */
function overItems(c: DeliveryCredit): string {
  const inside = `${c.qty} ${/^(each|units?)$/i.test(c.unit) ? (c.qty === 1 ? 'item' : 'items') : c.unit}`;
  const packs = c.counted && c.counted.per > 1 ? `${c.counted.qty} ${c.counted.qty === 1 ? c.counted.unit : c.counted.units} is` : "it's";
  return `${packs} ${inside}, over the ${INVESTIGATE_ITEMS}-item limit`;
}

/** What BFL does the moment a claim lands: small ones accepted, big ones investigated, the rest queued. */
function firstResponse(c: DeliveryCredit): { status: CreditStatus; text: string; investigate?: string } {
  const value = claimValue(c);
  const why = c.investigate ?? (c.qty > INVESTIGATE_ITEMS ? overItems(c) : value > INVESTIGATE_VALUE ? `it's over £${INVESTIGATE_VALUE}` : undefined);
  if (why) return { status: 'investigating', investigate: why, text: `BFL investigates before it decides, because ${why}.` };
  if (value < AUTO_ACCEPT_UNDER) return { status: 'accepted', text: `Under £${AUTO_ACCEPT_UNDER}, so BFL accepted it straight away.` };
  return { status: 'sent', text: 'Sent to BFL. BFL aims to resolve it within 10 working days.' };
}

/** Sends a claim to BFL: it gets its credit reference and BFL's first response. */
export function sendClaim(c: DeliveryCredit, events: ClaimEvent[] = []): DeliveryCredit {
  const r = firstResponse(c);
  const sent: DeliveryCredit = {
    ...c,
    status: r.status,
    investigate: r.investigate,
    cnRef: c.cnRef ?? nextCnRef(readDeliveryCredits()),
    events: [
      ...(c.events ?? []),
      ...events,
      event(r.text, 'BFL', r.status),
      ...(c.reason === 'quality' ? [event('A copy went to the Pret Quality Team.', 'Edify')] : []),
    ],
  };
  return put(sent);
}

/** A shop's claim: a manager's goes to BFL, a team member's waits for the manager. */
export function raiseClaim(c: DeliveryCredit, asTeam: boolean): DeliveryCredit {
  const raised = event(`Raised by ${first(c.by)}${c.route === 'special' ? ' as a special credit' : ''}.`, c.by);
  if (asTeam) {
    const manager = personFor(c.siteId);
    return put({ ...c, status: 'waiting', events: [...(c.events ?? []), raised, event(`Waiting for ${first(manager.name)} to approve it.`, 'Edify', 'waiting')] });
  }
  return sendClaim({ ...c, events: [...(c.events ?? []), raised] });
}

export function approveClaim(c: DeliveryCredit, by: string): DeliveryCredit {
  const at = stampNow().toISOString();
  return sendClaim({ ...latest(c), decidedBy: by, decidedAt: at }, [event(`Approved by ${first(by)}.`, by)]);
}

export function declineClaim(c: DeliveryCredit, by: string): DeliveryCredit {
  return patch(c, { status: 'declined', decidedBy: by, decidedAt: stampNow().toISOString() }, event(`Declined by ${first(by)}. Nothing went to BFL.`, by, 'declined'));
}

// ─── BFL responds (demo) ────────────────────────────────────────────────────

export type BflAction =
  | { kind: 'accept' }
  | { kind: 'reject'; reason: RejectionId }
  | { kind: 'more' }
  | { kind: 'investigate'; cctv: boolean; deliveredAt?: string }
  | { kind: 'escalate' };

const MORE_ASK: Partial<Record<Claim['reason'], string>> = {
  damaged: 'BFL needs a clearer photo of the damage, with the label and batch code in shot.',
  'part-case': 'BFL needs a photo of the whole case, with the label and batch code in shot.',
  quality: 'BFL needs a photo of the product next to its label, with the batch code readable.',
  temperature: 'BFL needs a photo of the probe reading on the product itself.',
  'short-life': 'BFL needs a photo of the use-by label.',
  wrong: 'BFL needs a photo of the label of what came.',
};

/** The CCTV window: from ten minutes before the van to half an hour after. */
export function cctvWindow(deliveredAt: string): string {
  const d = new Date(deliveredAt);
  const from = new Date(d.getTime() - 10 * 60_000);
  const to = new Date(d.getTime() + 35 * 60_000);
  return `${hm(from)} to ${hm(to)} on ${shortDay(d)}`;
}

export function bflRespond(c: DeliveryCredit, a: BflAction): DeliveryCredit {
  const now = stampNow();
  switch (a.kind) {
    case 'accept':
      return patch(c, { status: 'accepted', dueAt: undefined, ask: undefined }, event(`BFL accepted it.${c.cnRef ? ` Credit note ${c.cnRef}` : ' Credit'} raised for ${gbp(claimValue(c))}.`, 'BFL', 'accepted'));
    case 'reject': {
      const r = rejectionOf(a.reason)!;
      return patch(c, { status: 'rejected', rejection: a.reason, dueAt: undefined, ask: undefined }, event(`BFL rejected it: ${r.label}. ${r.meaning}.`, 'BFL', 'rejected'));
    }
    case 'more': {
      const due = addWorkingDays(now, 3);
      const ask = MORE_ASK[c.reason] ?? 'BFL needs more photos to decide.';
      return patch(c, { status: 'more-evidence', dueAt: due.toISOString(), ask }, event(`${ask} Due ${shortDay(due)}.`, 'BFL', 'more-evidence'));
    }
    case 'investigate': {
      if (!a.cctv) return patch(c, { status: 'investigating', investigate: c.investigate ?? 'BFL is checking its warehouse stock' }, event('BFL is investigating: it checks its warehouse stock and the other shops on the route.', 'BFL', 'investigating'));
      const franchise = shopType(c.siteId) === 'franchise';
      const due = new Date(now.getTime() + 7 * 86_400_000);
      const window = cctvWindow(a.deliveredAt ?? c.at);
      return patch(
        c,
        { status: 'investigating', cctv: franchise ? 'shop-needed' : 'pret-logistics', dueAt: due.toISOString(), ask: `BFL needs CCTV for ${window}.`, investigate: c.investigate ?? 'BFL asked for CCTV' },
        event(franchise ? `BFL needs your CCTV for ${window}. Upload it by ${shortDay(due)} or the claim is rejected.` : `BFL asked for CCTV for ${window}. Pret Logistics is getting it, due ${shortDay(due)}.`, 'BFL', 'investigating'),
      );
    }
    case 'escalate':
      return patch(c, { status: 'escalated' }, event("BFL couldn't reach an outcome and passed it to the Support Centre.", 'BFL', 'escalated'));
  }
}

/** Moves the demo on by working days: queued claims go to review, and deadlines that pass reject the claim. */
export function runDaysOn(days: number, claims: DeliveryCredit[]) {
  const demo = readDeliveryDemo();
  writePretState('delivery-demo', { ...demo, daysOn: demo.daysOn + days });
  const now = stampNow();
  for (const c of claims) {
    if (c.override) continue;
    const due = c.dueAt ? new Date(c.dueAt) : null;
    if (c.status === 'more-evidence' && due && due <= now) {
      patch(c, { status: 'rejected', rejection: 'insufficient', noAppeal: true, dueAt: undefined }, event("Rejected: the evidence wasn't resubmitted in time. No appeal.", 'BFL', 'rejected'));
    } else if (c.cctv === 'shop-needed' && due && due <= now) {
      patch(c, { status: 'rejected', rejection: 'insufficient', noAppeal: true, dueAt: undefined }, event('Rejected: no CCTV from the shop by the deadline. No appeal.', 'BFL', 'rejected'));
    } else if (c.status === 'sent') {
      patch(c, { status: 'review' }, event('BFL is checking the evidence.', 'BFL', 'review'));
    }
  }
}

// ─── The shop acts ──────────────────────────────────────────────────────────

export function resubmitClaim(c: DeliveryCredit, input: { photos: Claim['photos']; comment?: string; by: string }): DeliveryCredit {
  const added = Object.keys(input.photos ?? {}).length;
  return patch(
    c,
    { status: 'review', photos: { ...(c.photos ?? {}), ...(input.photos ?? {}) }, comment: input.comment?.trim() || c.comment, dueAt: undefined, ask: undefined },
    event(`${first(input.by)} resubmitted it${added ? ` with ${added} more ${added === 1 ? 'photo' : 'photos'}` : ''}${input.comment?.trim() ? `: "${input.comment.trim()}"` : ''}.`, input.by, 'review'),
  );
}

export function uploadCctv(c: DeliveryCredit, by: string): DeliveryCredit {
  return patch(c, { cctv: 'shop-uploaded' }, event(`${first(by)} uploaded the CCTV for BFL.`, by));
}

export function askLookAgain(c: DeliveryCredit, note: string, by: string): DeliveryCredit {
  return patch(c, { lookAgain: { by, at: stampNow().toISOString(), note: note.trim() || undefined } }, event(`${first(by)} asked the Support Centre to look again${note.trim() ? `: "${note.trim()}"` : ''}.`, by));
}

// ─── The Support Centre acts ────────────────────────────────────────────────

export function overrideClaim(c: DeliveryCredit, outcome: 'accepted' | 'rejected', reason: string, by = SUPPORT_CENTRE.name): DeliveryCredit {
  const cur = latest(c);
  const why = reason.trim().replace(/[.!?]+$/, '');
  return patch(
    cur,
    { override: { by, at: stampNow().toISOString(), outcome, reason: why, was: cur.status, wasRejection: cur.rejection } },
    event(`${by} changed it to ${outcome}: ${why}.`, by, outcome),
  );
}

export function arrangeCctv(c: DeliveryCredit, by = SUPPORT_CENTRE.name): DeliveryCredit {
  const due = new Date(stampNow().getTime() + 7 * 86_400_000);
  return patch(c, { cctv: 'pret-logistics', dueAt: due.toISOString() }, event(`${first(by)} arranged the CCTV with Pret Logistics, due ${shortDay(due)}.`, by));
}

export function flagClaim(c: DeliveryCredit, note: string, by = SUPPORT_CENTRE.name): DeliveryCredit {
  return patch(c, { flag: note.trim() }, event(`${first(by)} flagged exceptional circumstances: ${note.trim()}.`, by));
}

export function chaseBfl(c: DeliveryCredit, by = SUPPORT_CENTRE.name): DeliveryCredit {
  return patch(c, {}, event(`${first(by)} chased BFL for an answer.`, by));
}

/** S24: after a warehouse recount, several claims become accepted at once. BFL's response stays on each. */
export function bulkAccept(claims: DeliveryCredit[], note: string, by = SUPPORT_CENTRE.name) {
  for (const c of claims) overrideClaim(c, 'accepted', note, by);
}

// ─── BFL raises its own (S08, S24, recharges) ───────────────────────────────

export type BflRaise = 'correction' | 'picking' | 'recharge';

export function bflRaises(kind: BflRaise, d: BflDelivery): DeliveryCredit | null {
  const line = d.lines.find((l) => !l.exception && l.received > 0 && !/milk/i.test(l.name)) ?? d.lines[0];
  if (!line) return null;
  const at = stampNow().toISOString();
  const base = {
    id: `bfl-${kind}-${d.id}-${Date.now()}`,
    lineId: line.id,
    deliveryId: d.id,
    grnNumber: d.grnNumber,
    siteId: d.siteId,
    lineName: line.name,
    by: 'BFL',
    byRole: 'Supplier',
    at,
    route: 'bfl' as const,
    status: 'accepted' as const,
  };
  const other = PRET_SHOPS.find((s) => s.id !== d.siteId && s.type !== 'ALL')?.name ?? 'another shop';
  const credit: DeliveryCredit =
    kind === 'correction'
      ? { ...base, reason: 'price', qty: 1, price: 12.4, unit: 'invoice', code: 'F', bflNote: 'BFL corrected the invoice: amending error, £12.40 credited.' }
      : kind === 'picking'
        ? { ...base, reason: 'short', qty: 1, price: 18, unit: line.orderUnit, bflNote: 'BFL found a picking error: £18.00 credited.' }
        : { ...base, reason: 'wrong', qty: 2, price: -line.unitPrice, unit: line.orderUnitPlural, code: 'K', bflNote: `BFL recharged 2 ${line.orderUnitPlural} of ${line.name.replace(/\s*\(.*\)$/, '')} meant for ${other}.` };
  return put({ ...credit, cnRef: kind === 'recharge' ? undefined : nextCnRef(readDeliveryCredits()), events: [event(credit.bflNote!, 'BFL', 'accepted')] });
}

// ─── Accepted at the door ───────────────────────────────────────────────────

export type DoorLine = { line: POLine; arrived: number; intoStock: number; refused?: { code: string; qty: number } };

export type DoorReceipt = {
  po: PO;
  siteId: string;
  grnNumber: string;
  lines: DoorLine[];
  claims: (Claim & { investigate?: string })[];
  closed?: BflDelivery['closed'];
  commodity?: BflDelivery['commodity'];
};

const countedAs = (l: DeliveryLine, qty: number) => ({ qty, unit: l.orderUnit, units: l.orderUnitPlural, per: l.packSize });

/** Saves a BFL delivery accepted at the door to the Pret record, with its claims sent to BFL. */
export function recordDoorReceipt(r: DoorReceipt): { delivery: BflDelivery; credits: DeliveryCredit[] } {
  const now = stampNow();
  const site = basketSiteOf(r.siteId);
  const person = raiser(r.siteId, readDeliveryDemo());
  const id = `bfl-door-${r.po.id}-${now.getTime()}`;
  const productOf = (l: POLine) => l.id.slice(r.po.poNumber.length + 1).replace(/-sub$/, '');

  const lines: DeliveryLine[] = r.lines.map(({ line, intoStock, refused }) => {
    const productId = productOf(line);
    const info = bflLineInfo(site, productId, now);
    return {
      id: `${id}|${line.id}`,
      productId,
      name: line.name,
      code: bflProductCode(productId),
      side: sideOf(productId) ?? 'back',
      vatRate: vatRateOf(line.name),
      orderUnit: line.unit,
      orderUnitPlural: info?.orderUnitPlural ?? `${line.unit}s`,
      packSize: info?.packSize ?? 1,
      stockUnit: info?.stockUnit ?? `${line.unit}s`,
      unitPrice: line.price,
      ordered: line.expectedQty,
      asn: line.asn ?? line.expectedQty,
      received: Math.max(0, intoStock),
      exception: line.bflException,
      refused,
    };
  });

  const delivery: BflDelivery = {
    id,
    siteId: r.siteId,
    siteName: site.name,
    grnNumber: r.grnNumber,
    poNumber: r.po.poNumber,
    supplier: 'BFL',
    acceptedAt: now.toISOString(),
    acceptedBy: person.name,
    invoiceMatchedAt: null,
    lines,
    doorClaims: [],
    fromDoor: true,
    closed: r.closed,
    commodity: r.commodity,
  };
  writeReceived([delivery, ...readReceivedDeliveries()]);

  const lineOf = (poLineId: string) => lines.find((l) => l.id === `${id}|${poLineId}`)!;
  const base = (l: DeliveryLine) => ({
    deliveryId: id,
    grnNumber: r.grnNumber,
    siteId: r.siteId,
    lineName: l.name,
    unit: l.stockUnit,
    by: person.name,
    byRole: person.role,
    at: now.toISOString(),
  });

  const credits: DeliveryCredit[] = [];
  for (const c of r.claims) {
    const l = lineOf(c.lineId);
    const credit: DeliveryCredit = {
      ...c,
      ...base(l),
      id: `door-${id}-${c.id}`,
      lineId: l.id,
      qty: c.qty * l.packSize,
      price: c.price / l.packSize,
      counted: countedAs(l, c.qty),
      code: c.code ?? bflCode(c, l.name),
      route: 'door',
      status: 'sent',
      investigate: c.investigate,
      events: [event(`Raised at the door by ${first(person.name)}.`, person.name)],
    };
    credits.push(sendClaim(credit));
  }

  for (const { line, refused } of r.lines) {
    const l = lineOf(line.id);
    const e = line.bflException;
    if (e && (e.kind === 'driver-missing' || e.kind === 'driver-damaged')) {
      const qty = (e.qty ?? 1) * l.packSize;
      credits.push(put({
        ...base(l), id: `settled-${id}-${line.id}`, lineId: l.id, reason: e.kind === 'driver-missing' ? 'missing' : 'damaged', qty, price: unitPriceOf(l), counted: countedAs(l, e.qty ?? 1),
        code: e.kind === 'driver-missing' ? 'A' : 'L', route: 'settled', status: 'pre-approved',
        events: [event('The driver noted it on the delivery note. BFL credits it when the driver gets back to the depot.', 'BFL', 'pre-approved')],
      }));
    }
    if (refused && refused.qty > 0) {
      credits.push(put({
        ...base(l), id: `refused-${id}-${line.id}`, lineId: l.id, reason: line.bflException?.kind === 'substitute' ? 'wrong' : 'other', qty: refused.qty * l.packSize, price: unitPriceOf(l), counted: countedAs(l, refused.qty),
        code: refused.code, route: 'refused', status: 'pre-approved',
        events: [event(`Refused at the door by ${first(person.name)}, code ${refused.code}. The driver took it back and BFL credits it.`, person.name, 'pre-approved')],
      }));
    }
  }
  return { delivery, credits };
}

/** Why BFL will investigate a door claim before it decides, so the shop knows before it accepts. Nothing when it goes straight through. */
export function doorInvestigation(po: PO, siteId: string, c: Claim): string | undefined {
  const line = po.lines.find((l) => l.id === c.lineId);
  if (!line) return undefined;
  const info = bflLineInfo(basketSiteOf(siteId), line.id.slice(po.poNumber.length + 1).replace(/-sub$/, ''), stampNow());
  const per = info?.packSize ?? 1;
  const units = info?.orderUnitPlural ?? `${line.unit}s`;
  return firstResponse({ ...c, qty: c.qty * per, price: c.price / per, unit: info?.stockUnit ?? units, counted: { qty: c.qty, unit: line.unit, units, per } } as DeliveryCredit).investigate;
}

// ─── History for the demo ───────────────────────────────────────────────────

type Seed = { back: number | 'old'; status: CreditStatus; reason: Claim['reason']; qty: number; extra?: Partial<DeliveryCredit>; story: [string, string, CreditStatus?][] };

/** A few claims already in flight across the estate, so the Support Centre has something to work. */
const SEEDS: Record<string, Seed[]> = {
  'fitzroy-espresso': [{
    back: 1, status: 'escalated', reason: 'quality', qty: 3, extra: { comment: 'soft and slimy when opened', useBy: undefined, batch: 'L4471', code: 'H' },
    story: [['Sent to BFL.', 'BFL', 'sent'], ['BFL is checking the evidence.', 'BFL', 'review'], ["BFL couldn't reach an outcome and passed it to the Support Centre.", 'BFL', 'escalated']],
  }],
  'fitzroy-kings-cross': [{
    back: 1, status: 'investigating', reason: 'short', qty: 12, extra: { code: 'E', investigate: "it's over 10 items" },
    story: [['BFL investigates before it decides, because it\'s over 10 items.', 'BFL', 'investigating']],
  }],
  'fitzroy-heathrow': [{
    back: 1, status: 'investigating', reason: 'damaged', qty: 4, extra: { code: 'L', comment: 'cases crushed in the cage', batch: 'B2209', cctv: 'shop-needed', investigate: 'BFL asked for CCTV' },
    story: [['Sent to BFL.', 'BFL', 'sent'], ['BFL needs your CCTV for the delivery. Upload it within 7 days or the claim is rejected.', 'BFL', 'investigating']],
  }],
  'fitzroy-gatwick': [{
    back: 'old', status: 'review', reason: 'short', qty: 6, extra: { code: 'E' },
    story: [['Sent to BFL.', 'BFL', 'sent'], ['BFL is checking the evidence.', 'BFL', 'review']],
  }],
  'fitzroy-islington': [{
    back: 2, status: 'rejected', reason: 'damaged', qty: 2, extra: { code: 'L', comment: 'tub lids split', rejection: 'too-late', lookAgain: { by: 'Jo Evans', at: '', note: 'The van came at 10:50. We called BFL at 10:20 to say it was late.' } },
    story: [['Sent to BFL.', 'BFL', 'sent'], ['BFL rejected it: Too Late. Credit raised after 11:00 on the day of delivery.', 'BFL', 'rejected'], ['Jo asked the Support Centre to look again: "The van came at 10:50. We called BFL at 10:20 to say it was late."', 'Jo Evans']],
  }],
};

const seedCache = new Map<string, DeliveryCredit[]>();

/** Door claims on the fixture deliveries, and the estate's claims already in flight. */
export function seedClaims(today: Date): DeliveryCredit[] {
  const key = toIsoDay(today);
  const hit = seedCache.get(key);
  if (hit) return hit;
  const out: DeliveryCredit[] = [];
  let ref = 20;
  for (const s of PRET_SHOPS) {
    const site = basketSiteOf(s.id);
    const deliveries = bflDeliveries(site, today).filter((d) => !d.fromDoor);
    deliveries.forEach((d, back) => {
      for (const dc of d.doorClaims) {
        const l = d.lines.find((x) => x.id === dc.lineId)!;
        out.push({
          id: `door-${d.id}-${dc.lineId}`, lineId: dc.lineId, reason: dc.reason, qty: dc.qty, price: unitPriceOf(l),
          deliveryId: d.id, grnNumber: d.grnNumber, siteId: d.siteId, lineName: l.name, unit: l.stockUnit,
          by: dc.by, byRole: TEAM_MEMBER.role, at: dc.at, code: 'E', route: 'door',
          status: back === 0 ? 'sent' : 'accepted', cnRef: `CN-${String(ref++).padStart(3, '0')}`,
          events: [
            { at: dc.at, by: dc.by, text: `Raised at the door by ${first(dc.by)}.` },
            { at: dc.at, by: 'BFL', text: 'Sent to BFL. BFL aims to resolve it within 10 working days.', status: 'sent' },
            ...(back === 0 ? [] : [{ at: d.invoiceMatchedAt ?? dc.at, by: 'BFL', text: 'BFL accepted it.', status: 'accepted' as const }]),
          ],
        });
      }
    });
    for (const seed of SEEDS[s.id] ?? []) {
      const d = seed.back === 'old' ? deliveryOn(site, oldDay(today)) : deliveries[seed.back];
      if (!d) continue;
      const l = d.lines.filter((x) => !x.exception && !/milk/i.test(x.name))[2] ?? d.lines[0];
      const at = new Date(d.acceptedAt);
      at.setMinutes(at.getMinutes() + 50);
      const by = personFor(s.id);
      const lookAgain = seed.extra?.lookAgain ? { ...seed.extra.lookAgain, at: new Date(at.getTime() + 86_400_000).toISOString() } : undefined;
      out.push({
        id: `seed-${d.id}-${seed.reason}`, lineId: l.id, reason: seed.reason, qty: seed.qty, price: unitPriceOf(l),
        deliveryId: d.id, grnNumber: d.grnNumber, siteId: s.id, lineName: l.name, unit: l.stockUnit,
        by: by.name, byRole: by.role, at: at.toISOString(), route: seed.back === 'old' ? 'door' : 'special',
        status: seed.status, cnRef: `CN-${String(ref++).padStart(3, '0')}`,
        photos: seed.reason === 'short' ? undefined : { damage: { src: 'demo', name: 'IMG_4127.jpg', takenAt: hm(at) }, label: { src: 'demo', name: 'IMG_4128.jpg', takenAt: hm(at) } },
        ...seed.extra,
        lookAgain,
        dueAt: seed.extra?.cctv === 'shop-needed' ? new Date(at.getTime() + 7 * 86_400_000).toISOString() : undefined,
        events: [
          { at: at.toISOString(), by: by.name, text: `Raised by ${first(by.name)}.` },
          ...seed.story.map(([text, who, status], i) => ({ at: new Date(at.getTime() + (i + 1) * 3_600_000 * 5).toISOString(), by: who, text, status })),
        ],
      });
    }
  }
  seedCache.set(key, out);
  return out;
}

/** Twelve working days back: past BFL's 10 working day target. */
function oldDay(today: Date): Date {
  const d = new Date(today);
  let left = 12;
  while (left > 0) {
    d.setDate(d.getDate() - 1);
    if (d.getDay() !== 0 && d.getDay() !== 6) left -= 1;
  }
  return d;
}

export function mergeClaims(stored: DeliveryCredit[], seeds: DeliveryCredit[]): DeliveryCredit[] {
  const ids = new Set(stored.map((c) => c.id));
  return [...stored, ...seeds.filter((s) => !ids.has(s.id))].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

/** Every BFL claim across the estate. Null until the clock is known. */
export function useAllClaims(): DeliveryCredit[] | null {
  const [stored] = useDeliveryCredits();
  const now = useNow(60_000);
  const day = now ? toIsoDay(now) : null;
  return useMemo(() => (day ? mergeClaims(stored, seedClaims(new Date(`${day}T12:00`))) : null), [stored, day]);
}

export const readAllClaims = () => mergeClaims(readDeliveryCredits(), seedClaims(new Date(`${toIsoDay(new Date())}T12:00`)));

/** Open claims the shop has to do something about. */
export function needsShop(c: DeliveryCredit): boolean {
  if (c.override) return false;
  return c.status === 'more-evidence' || (c.status === 'investigating' && c.cctv === 'shop-needed');
}

/** For the Support Centre: BFL escalations and shops asking for another look. */
export const needsPret = (c: DeliveryCredit) => !c.override && (c.status === 'escalated' || (!!c.lookAgain && c.status === 'rejected'));

export const isOpen = (c: DeliveryCredit) => !c.override && STATUS[c.status].open;

/** How the claim reads in one line, for chips and cards. */
export function claimHeadline(c: DeliveryCredit): string {
  return `${c.lineName.replace(/\s*\(.*\)$/, '')}: ${countedText(c)}, ${reasonById(c.reason).label.toLowerCase()}`;
}

// ─── 75B communications (S23) ───────────────────────────────────────────────

const B_KEY = 'bfl-75b';
const NO_75B: SeventyFiveB[] = [];

export function use75Bs() {
  return usePretState<SeventyFiveB[]>(B_KEY, NO_75B);
}

export const read75Bs = () => readPretState<SeventyFiveB[]>(B_KEY, NO_75B);

export function send75B(input: { reason: SeventyFiveBReason; productIds: string[]; productNames: string[]; from: string; to: string; siteIds: string[]; ref?: string }): SeventyFiveB {
  const list = read75Bs();
  const b: SeventyFiveB = {
    id: `75b-${Date.now()}`,
    ref: input.ref?.trim() || `75B-${String(412 + list.length).padStart(4, '0')}`,
    reason: input.reason,
    productIds: input.productIds,
    productNames: input.productNames,
    from: input.from,
    to: input.to,
    siteIds: input.siteIds,
    by: SUPPORT_CENTRE.name,
    at: stampNow().toISOString(),
  };
  writePretState(B_KEY, [b, ...list]);
  return b;
}

const ULTRA = /rocket|spinach|leaves|salad|cress/i;

/** Demo stand-in for Leah: a short life 75B for the leafiest line on the shop's newest delivery, to Friday. */
export function sendDemo75B(siteId: string): SeventyFiveB | null {
  const d = bflDeliveries(basketSiteOf(siteId), stampNow())[0];
  const line = d?.lines.find((l) => ULTRA.test(l.name)) ?? d?.lines.find((l) => /milk|yog|cream|cheese/i.test(l.name)) ?? d?.lines[0];
  if (!line) return null;
  const from = stampNow();
  const to = new Date(from);
  while (to.getDay() !== 5) to.setDate(to.getDate() + 1);
  return send75B({
    reason: 'short-life',
    productIds: [line.productId],
    productNames: [line.name.replace(/\s*\(.*\)$/, '')],
    from: toIsoDay(from),
    to: toIsoDay(to),
    siteIds: PRET_SHOPS.map((s) => s.id),
  });
}

export const clear75Bs = () => writePretState(B_KEY, NO_75B);
