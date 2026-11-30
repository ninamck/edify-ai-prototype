'use client';

import { useMemo } from 'react';
import { ESTATE_SITES } from '@/components/Stock/fixtures';
import { ACTIVE_SITES } from '@/components/ActiveSite/ActiveSiteContext';
import { bflSupplier, buildFixtures, deliveryOptions, type FixtureLine } from '@/app/assisted-ordering/basket/fixtures';
import { addDays, formatTime, isoDate } from '@/app/assisted-ordering/basket/format';
import { usePlacedOrders, type BasketDraft, type PlacedOrder } from './basketStore';
import { personFor, TEAM_MEMBER, type PretPerson } from './people';
import { readPretState, usePretState } from './pretStore';
import { useDemoNow, useOrderingDemo, type DemoLastOrder } from './orderingDemo';
import { APPROVAL_REMINDER_MIN } from './dayplan/planner';

/** Pret's rule: a line over 3 times Edify's figure needs the shop manager's approval, unless they placed it. */
export const APPROVAL_MULTIPLE = 3;

/**
 * Every shop's BFL order for the last cut-off and the next one, for the
 * Support Centre tracker, Review approvals and the basket. Who changed what
 * is made up; lines and totals come from the basket's own order, and all of
 * it sits on the real clock, so "goes in 2h 10m" stays true.
 */

const round2 = (n: number) => Math.round(n * 100) / 100;
const DAY_MS = 86_400_000;

export type OrderItem = FixtureLine & { quantity: number };

/**
 * A shop's BFL order as the basket builds it at a time. Someone's changes go
 * on top the way the basket seeds them, then a saved draft's; held lines can
 * go back to Edify's figure, as they do when nobody approved them.
 */
function bflOrderAt(siteId: string, at: Date, opts: { draft?: BasketDraft | null; revertHeld?: boolean; changes?: LineChange[] } = {}) {
  const { draft, revertHeld, changes = [] } = opts;
  const site = ACTIVE_SITES.find((s) => s.id === siteId);
  const order = buildFixtures(at, { id: siteId, name: site?.name ?? siteId, spoke: site?.type === 'SPOKE' })
    .orders.find((o) => o.supplierId === 'sup-bfl');
  const all = order?.lines ?? [];
  const overrides: Record<string, number> = {};
  for (const c of changes) {
    const line = all.find((l) => l.name === c.name);
    if (line) overrides[line.id] = Number.parseInt(c.now, 10);
  }
  Object.assign(overrides, draft?.overrides);
  if (revertHeld) for (const h of draft?.held ?? []) delete overrides[h.lineId];
  const out = new Set([...(draft ? draft.removed : all.filter((l) => l.startsRemoved).map((l) => l.id)), ...(draft?.stopped ?? [])]);
  const items: OrderItem[] = all
    .map((l) => ({ ...l, quantity: overrides[l.id] ?? l.startQuantity }))
    .filter((l) => !out.has(l.id) && l.quantity > 0);
  return { items, lines: items.length, total: round2(items.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0)) };
}

const size = ({ lines, total }: { lines: number; total: number }) => ({ lines, total });

export type LineChange = { name: string; edify: string; now: string; by: string; reason?: string; money: number };
export type HeldLine = { name: string; edify: string; asked: string; by: string; times: number; money: number };
export type Editor = { name: string; role: string; since: Date };

export type NextStatus = 'untouched' | 'draft' | 'editing' | 'held' | 'sent-early';
/** 'closed': past the shops' cut-off, not yet sent to BFL, so the Support Centre can still check it. */
export type LastStatus = 'closed' | 'acknowledged' | 'waiting' | 'failed';

export type NextOrder = {
  cutOffAt: Date;
  deliveryDate: string;
  status: NextStatus;
  editors: Editor[];
  lastChange?: { by: string; at: Date };
  changes: LineChange[];
  held: HeldLine[];
  heldBy?: string;
  heldAt?: Date;
  approver: PretPerson;
  /** Essentials with no quantity, for the reminder rule (ORD-017). */
  essentialsZero: string[];
  /** Inputs that moved since someone last looked (SUG-013). */
  inputsChanged?: string;
  lines: number;
  total: number;
};

export type Addition = { at: Date; by: string; lines: string[]; why?: string; status: 'acknowledged' | 'waiting' };

export type LastOrder = {
  cutOffAt: Date;
  deliveryDate: string;
  po: string;
  sentAt: Date;
  /** Which version went at cut-off (SUG-016). */
  went: string;
  status: LastStatus;
  ackAt?: Date;
  tries?: number;
  toldAt?: Date;
  /** Lines that went at Edify's figure because nobody approved them by cut-off. */
  reverted: (HeldLine & { approver: string })[];
  /** What the Support Centre should look at in its window, before the order goes to BFL. */
  checks: { text: string; detail: string }[];
  additions: Addition[];
  lines: number;
  total: number;
  /** What went, line by line. */
  items: OrderItem[];
  timeline: { at: Date; what: string; tone?: 'good' | 'warn' | 'bad' }[];
};

export type ShopOrders = {
  siteId: string;
  siteName: string;
  manager: PretPerson;
  next: NextOrder;
  last: LastOrder;
};

export type DeskAction =
  | { kind: 'retry'; at: string; by: string }
  | { kind: 'approved'; at: string; by: string }
  | { kind: 'edify'; at: string; by: string };

const NO_ACTIONS: Record<string, DeskAction[]> = {};

/** What Support Centre and approvers did from the tracker or Review approvals, by shop. */
export function useDeskActions() {
  return usePretState<Record<string, DeskAction[]>>('order-desk.actions', NO_ACTIONS);
}

export function cutOffs(now: Date) {
  const supplier = bflSupplier();
  const options = deliveryOptions(supplier, addDays(isoDate(now), -4), 14);
  const past = options.filter((o) => o.cutOffAt.getTime() <= now.getTime());
  const future = options.filter((o) => o.cutOffAt.getTime() > now.getTime());
  return { last: past[past.length - 1], next: future[0] };
}

function minutes(from: Date, mins: number): Date {
  return new Date(from.getTime() + mins * 60_000);
}

/**
 * Shops close at Pret's own cut-off; Edify sends to BFL later, and the gap is
 * the Support Centre's check (SUG-016). 15:00 and 16:00 are what Ed told Gio;
 * Pret said 2pm against BFL's 4-5pm, so both are still to confirm.
 */
export const BFL_SENDS_AFTER_MIN = 60;

export function bflSendAt(shopCutOff: Date): Date {
  return minutes(shopCutOff, BFL_SENDS_AFTER_MIN);
}

/** The latest of two times that is still in the past. */
function before(now: Date, at: Date): Date {
  return at.getTime() > now.getTime() ? minutes(now, -3) : at;
}

function lastOrder(
  cutOffAt: Date, deliveryDate: string, now: Date,
  shape: { po: number; lines?: number; total?: number; went: string; status: LastStatus; reverted?: LastOrder['reverted']; additions?: Addition[] },
): LastOrder {
  const sentAt = bflSendAt(cutOffAt);
  const status: LastStatus = now.getTime() < sentAt.getTime() ? 'closed' : shape.status;
  const ackAt = status === 'acknowledged' ? minutes(sentAt, 3) : undefined;
  const timeline: LastOrder['timeline'] = [
    { at: minutes(cutOffAt, -8 * 60), what: 'Edify worked out the order' },
    { at: cutOffAt, what: `Closed for shops: ${shape.went}` },
  ];
  for (const r of shape.reverted ?? []) {
    timeline.push({ at: cutOffAt, what: `${r.name} at Edify's ${r.edify}, not ${r.asked}. ${r.approver} didn't approve it in time`, tone: 'warn' });
  }
  timeline.push({ at: sentAt, what: 'Sent to BFL' });
  if (ackAt) timeline.push({ at: ackAt, what: 'BFL acknowledged it', tone: 'good' });
  if (status === 'failed') {
    timeline.push({ at: minutes(sentAt, 1), what: "BFL didn't confirm. Edify is retrying", tone: 'bad' });
    timeline.push({ at: minutes(sentAt, 15), what: 'Still not through after 3 tries. Supply chain told', tone: 'bad' });
  }
  for (const a of shape.additions ?? []) {
    timeline.push({ at: a.at, what: `Frozen addition from ${a.by}: ${a.lines.join(', ')}`, tone: a.status === 'acknowledged' ? 'good' : undefined });
  }
  return {
    cutOffAt, deliveryDate, po: `PRT-${String(shape.po).padStart(6, '0')}`, sentAt, went: shape.went, status, ackAt,
    tries: status === 'failed' ? 3 : undefined,
    toldAt: status === 'failed' ? minutes(sentAt, 15) : undefined,
    reverted: shape.reverted ?? [], checks: [], additions: shape.additions ?? [], lines: shape.lines ?? 0, total: shape.total ?? 0, items: [],
    timeline: timeline.filter((t) => t.at.getTime() <= now.getTime()).sort((a, b) => a.at.getTime() - b.at.getTime()),
  };
}

function nextOrder(cutOffAt: Date, deliveryDate: string, approver: PretPerson, shape: Partial<NextOrder> = {}): NextOrder {
  return {
    cutOffAt, deliveryDate, status: 'untouched', editors: [], changes: [], held: [], essentialsZero: [], approver, lines: 0, total: 0, ...shape,
  };
}

/** The estate's orders, before anything done in the walkthrough. */
export function baseShopOrders(now: Date): ShopOrders[] {
  const { last, next } = cutOffs(now);
  const sinceCutOff = (mins: number) => before(now, minutes(last.cutOffAt, mins));
  const names = Object.fromEntries(ESTATE_SITES.map((s) => [s.siteId, s.siteName]));
  const hub = personFor('fitzroy-espresso');
  const kx = personFor('fitzroy-kings-cross');
  const lhr = personFor('fitzroy-heathrow');
  const isl = personFor('fitzroy-islington');

  const shops: ShopOrders[] = [
    {
      siteId: 'fitzroy-espresso', siteName: names['fitzroy-espresso'], manager: hub,
      next: nextOrder(next.cutOffAt, next.date, hub, {
        status: 'draft',
        lastChange: { by: hub.name, at: before(now, minutes(now, -42)) },
        changes: [
          { name: 'Baguette-Artisan', edify: '4 cases', now: '5 cases', by: hub.name, reason: 'Catering order', money: 11.1 },
          { name: 'Free Range Egg Mayo', edify: '6 tubs', now: '5 tubs', by: hub.name, reason: 'Have stock already', money: -7.2 },
        ],
      }),
      last: lastOrder(last.cutOffAt, last.date, now, {
        po: 48204, went: `Edify's figures and ${hub.name}'s changes`, status: 'acknowledged',
        additions: [{
          at: sinceCutOff(150), by: hub.name, lines: ['Baguette-Artisan, 2 cases'], status: 'acknowledged',
          why: "The Spokes' forecast went up 40 baguettes after cut-off",
        }],
      }),
    },
    {
      siteId: 'fitzroy-kings-cross', siteName: names['fitzroy-kings-cross'], manager: kx,
      next: nextOrder(next.cutOffAt, next.date, kx, {
        status: 'editing',
        editors: [
          { name: kx.name, role: kx.role, since: before(now, minutes(now, -6)) },
          { name: TEAM_MEMBER.name, role: TEAM_MEMBER.role, since: before(now, minutes(now, -14)) },
        ],
        lastChange: { by: TEAM_MEMBER.name, at: before(now, minutes(now, -4)) },
        changes: [
          { name: 'Crisps - Salt', edify: '1 case', now: '2 cases', by: TEAM_MEMBER.name, reason: 'Busy day or event', money: 21.36 },
        ],
      }),
      last: lastOrder(last.cutOffAt, last.date, now, {
        po: 48205, went: NOBODY_CHANGED, status: 'acknowledged',
      }),
    },
    {
      siteId: 'fitzroy-heathrow', siteName: names['fitzroy-heathrow'], manager: lhr,
      next: nextOrder(next.cutOffAt, next.date, lhr, {
        status: 'held',
        heldBy: 'Luis Ortega', heldAt: before(now, minutes(now, -95)),
        held: [
          { name: 'Coca-Cola - 330ml', edify: '2 cases', asked: '8 cases', by: 'Luis Ortega', times: 4, money: 70.56 },
          { name: 'Still Water 500ml', edify: '3 cases', asked: '10 cases', by: 'Luis Ortega', times: 3.3, money: 44.8 },
        ],
      }),
      last: lastOrder(last.cutOffAt, last.date, now, {
        po: 48206, went: "Edify's figures and Luis Ortega's changes", status: 'acknowledged',
        reverted: [{ name: 'Crisps - Sea Salt & Cider Vinegar', edify: '2 cases', asked: '7 cases', by: 'Luis Ortega', times: 3.5, money: 106.8, approver: lhr.name }],
      }),
    },
    {
      siteId: 'fitzroy-islington', siteName: names['fitzroy-islington'], manager: isl,
      next: nextOrder(next.cutOffAt, next.date, isl, {
        status: 'untouched', essentialsZero: ['Semi-skimmed milk'],
        inputsChanged: 'Bread - Fosters Bloomer stock is 40% lower than when Edify worked out the order',
      }),
      last: lastOrder(last.cutOffAt, last.date, now, {
        po: 48207, went: `Edify's figures and ${isl.name}'s changes`, status: 'failed',
      }),
    },
  ];
  const closedToday = now.toDateString() === last.cutOffAt.toDateString();
  const justBefore = minutes(last.cutOffAt, -1);
  const withSizes = shops.map((shop) => ({
    ...shop,
    next: { ...shop.next, ...size(bflOrderAt(shop.siteId, now, { changes: closedToday ? [] : shop.next.changes })) },
    last: { ...shop.last, ...bflOrderAt(shop.siteId, justBefore, { changes: closedToday ? shop.next.changes : [] }) },
  }));
  if (!closedToday) return withSizes;

  // From when shops close until midnight, the order these fixtures describe is the one that closed today, and the next one has only just opened.
  return withSizes.map((shop) => ({
    ...shop,
    last: {
      ...shop.last,
      went: closedWent(shop.next),
      reverted: shop.next.status === 'held' ? shop.next.held.map((h) => ({ ...h, approver: shop.next.approver.name })) : [],
      checks: [
        ...shop.next.essentialsZero.map((e) => ({ text: `${e} at zero`, detail: `${e} has no quantity on the order going to BFL.` })),
        ...(shop.next.inputsChanged ? [{ text: "Stock changed since Edify's suggestion", detail: `${shop.next.inputsChanged}.` }] : []),
      ],
    },
    next: nextOrder(shop.next.cutOffAt, shop.next.deliveryDate, shop.next.approver, { lines: shop.next.lines, total: shop.next.total }),
  }));
}

const NOBODY_CHANGED = "Edify's figures, nobody changed a line";

function closedWent(next: NextOrder): string {
  const by = next.heldBy ?? next.lastChange?.by;
  return by ? `Edify's figures and ${by}'s changes` : NOBODY_CHANGED;
}

/** "What went", once the person who saved the shop's draft is counted in. */
function wentWith(went: string, savedBy: string): string {
  if (went.includes(savedBy)) return went;
  const before = went.match(/^Edify's figures and (.+)'s changes$/)?.[1];
  return before ? `Edify's figures and changes from ${before} and ${savedBy}` : `Edify's figures and ${savedBy}'s changes`;
}

/** Layer on what happened in the walkthrough: drafts, sends, approvals, retries. */
function withLive(
  shops: ShopOrders[], now: Date, placed: PlacedOrder[], actions: Record<string, DeskAction[]>, lastCutOff: Date,
): ShopOrders[] {
  return shops.map((shop) => {
    let next = shop.next;
    let last = shop.last;
    const draft = readPretState<BasketDraft | null>(`basket-draft.${shop.siteId}`, null);
    const savedAt = draft ? new Date(draft.savedAt).getTime() : 0;
    if (draft && savedAt <= lastCutOff.getTime() && savedAt > lastCutOff.getTime() - DAY_MS) {
      last = { ...last, ...bflOrderAt(shop.siteId, minutes(lastCutOff, -1), { draft, revertHeld: true }), went: wentWith(last.went, draft.savedBy) };
    }
    if (draft && savedAt > lastCutOff.getTime()) {
      next = {
        ...next, status: next.status === 'editing' ? 'editing' : 'draft',
        lastChange: { by: draft.savedBy, at: new Date(draft.savedAt) },
        ...size(bflOrderAt(shop.siteId, now, { draft })),
      };
      const held = draft.held ?? [];
      if (held.length > 0) {
        next = {
          ...next, status: 'held',
          held: held.map(({ name, edify, asked, by, times, money }) => ({ name, edify, asked, by, times, money })),
          heldBy: held[0].by,
          heldAt: new Date(Math.max(...held.map((h) => new Date(h.since).getTime()))),
        };
      }
    }
    const sent = placed.find((p) => p.siteId === shop.siteId && new Date(p.placedAt).getTime() > lastCutOff.getTime() && !p.supplierName.includes('add-on'));
    if (sent?.status === 'Awaiting approval') {
      const held = sent.lines
        .filter((l) => l.edify !== null && l.edify > 0 && l.quantity > APPROVAL_MULTIPLE * l.edify)
        .map((l) => ({
          name: l.name, edify: packs(l.edify!, l), asked: packs(l.quantity, l), by: sent.placedBy,
          times: Math.round((l.quantity / l.edify!) * 10) / 10, money: (l.quantity - l.edify!) * l.unitPrice,
        }));
      next = {
        ...next, status: 'held', editors: [], held, heldBy: sent.placedBy, heldAt: new Date(sent.placedAt),
        lastChange: { by: sent.placedBy, at: new Date(sent.placedAt) }, lines: sent.lines.length, total: sent.total,
      };
    } else if (sent) {
      next = {
        ...next, status: 'sent-early', editors: [], lastChange: { by: sent.placedBy, at: new Date(sent.placedAt) },
        lines: sent.lines.length, total: sent.total,
      };
    }
    for (const add of placed.filter((p) => p.siteId === shop.siteId && p.supplierName.includes('add-on') && new Date(p.placedAt).getTime() > lastCutOff.getTime())) {
      last = {
        ...last,
        additions: [...last.additions, { at: new Date(add.placedAt), by: add.placedBy, lines: add.lines.map((l) => `${l.name}, ${l.quantity} ${l.quantity === 1 ? l.orderUnit : l.orderUnitPlural}`), status: 'waiting' }],
      };
    }
    for (const a of actions[shop.siteId] ?? []) {
      const at = new Date(a.at);
      if (a.kind === 'retry' && last.status === 'failed') {
        last = {
          ...last, status: 'acknowledged', ackAt: minutes(at, 1),
          timeline: [...last.timeline, { at, what: `${a.by} retried the send` }, { at: minutes(at, 1), what: 'BFL acknowledged it', tone: 'good' as const }]
            .filter((t) => t.at.getTime() <= now.getTime() + 60_000),
        };
      }
      if ((a.kind === 'approved' || a.kind === 'edify') && next.status === 'held' && (!next.heldAt || at.getTime() >= next.heldAt.getTime())) {
        next = {
          ...next, status: 'draft', held: [], lastChange: { by: a.by, at },
          changes: a.kind === 'approved'
            ? [...next.changes, ...next.held.map((h) => ({ name: h.name, edify: h.edify, now: h.asked, by: h.by, reason: `Approved by ${a.by}`, money: h.money }))]
            : next.changes,
        };
      }
    }
    return { ...shop, next, last };
  });
}

function packs(quantity: number, line: { orderUnit: string; orderUnitPlural: string }) {
  return `${quantity} ${quantity === 1 ? line.orderUnit : line.orderUnitPlural}`;
}

/** The demo's choice of what happened to a shop's last order. */
function withDemoLast(shop: ShopOrders, kind: DemoLastOrder | undefined, now: Date): ShopOrders {
  if (!kind) return shop;
  const { last, manager } = shop;
  const reverted = kind === 'reverted'
    ? [last.reverted[0] ?? { name: 'Crisps - Sea Salt & Cider Vinegar', edify: '2 cases', asked: '7 cases', by: TEAM_MEMBER.name, times: 3.5, money: 106.8, approver: manager.name }]
    : [];
  return {
    ...shop,
    last: {
      ...lastOrder(last.cutOffAt, last.deliveryDate, now, {
        po: Number(last.po.slice(4)), lines: last.lines, total: last.total,
        went: last.went,
        status: kind === 'reverted' ? 'acknowledged' : kind, reverted, additions: last.additions,
      }),
      checks: last.checks,
      items: last.items,
    },
  };
}

export function useShopOrders(now: Date): ShopOrders[] {
  const [placed] = usePlacedOrders();
  const [actions] = useDeskActions();
  const [demo] = useOrderingDemo();
  return useMemo(() => {
    const { last } = cutOffs(now);
    const shops = baseShopOrders(now).map((shop) => withDemoLast(shop, demo.lastOrder[shop.siteId], now));
    return withLive(shops, now, placed, actions, last.cutOffAt);
  }, [now, placed, actions, demo.lastOrder]);
}

/** An order held for this person's approval. */
export type ApprovalAsk = { heldBy: string; lines: number };

/** When Edify reminds the manager about lines still waiting for her. */
export function approvalReminderAt(next: NextOrder): Date {
  return minutes(next.cutOffAt, -APPROVAL_REMINDER_MIN);
}

const BEFORE_MOUNT = new Date(0);

export function useApprovalAsk(siteId: string, approverName: string): ApprovalAsk | null {
  const now = useDemoNow();
  const shops = useShopOrders(now ?? BEFORE_MOUNT);
  const next = now ? shops.find((s) => s.siteId === siteId)?.next : undefined;
  const held = next?.status === 'held' && next.approver.name === approverName;
  const heldBy = held ? next.heldBy ?? 'Someone in your team' : '';
  const lines = held ? next.held.length : 0;
  return useMemo(() => (held ? { heldBy, lines } : null), [held, heldBy, lines]);
}

export type Attention = { text: string; tone: 'bad' | 'warn' | 'neutral' | 'good' };

/** What needs someone, most urgent first. Empty means nothing to do. */
export function attentionFor(shop: ShopOrders, now: Date): Attention[] {
  const out: Attention[] = [];
  const { next, last } = shop;
  if (last.status === 'failed') out.push({ text: `Last order didn't reach BFL after ${last.tries} tries`, tone: 'bad' });
  if (last.status === 'waiting' && now.getTime() - last.sentAt.getTime() > 30 * 60_000) out.push({ text: 'BFL hasn\'t acknowledged the last order', tone: 'warn' });
  if (last.status === 'closed') for (const c of last.checks) out.push({ text: c.text, tone: 'warn' });
  if (next.status === 'held') out.push({ text: `${next.held.length} ${next.held.length === 1 ? 'line needs' : 'lines need'} ${next.approver.name}'s approval`, tone: 'warn' });
  if (next.essentialsZero.length) out.push({ text: `${next.essentialsZero.join(', ')} at zero`, tone: 'warn' });
  if (next.inputsChanged) out.push({ text: "Stock changed since Edify's suggestion", tone: 'warn' });
  if (last.reverted.length) out.push({ text: `${last.reverted.length} ${last.reverted.length === 1 ? 'line' : 'lines'} ${last.status !== 'closed' ? 'went' : last.reverted.length === 1 ? 'goes' : 'go'} at Edify's figure, not approved in time`, tone: last.status === 'closed' ? 'warn' : 'neutral' });
  return out;
}

export function nextStatusLabel(next: NextOrder): { text: string; tone: Attention['tone'] } {
  switch (next.status) {
    case 'untouched': return { text: 'Not opened', tone: 'neutral' };
    case 'draft': return { text: `Draft, changed by ${next.lastChange?.by.split(' ')[0] ?? 'the shop'}`, tone: 'neutral' };
    case 'editing': return { text: `${next.editors.map((e) => e.name.split(' ')[0]).join(' and ')} in it now`, tone: 'neutral' };
    case 'held': return { text: 'Needs approval', tone: 'warn' };
    case 'sent-early': return { text: `Sent early by ${next.lastChange?.by.split(' ')[0] ?? 'the shop'}`, tone: 'good' };
  }
}

export function lastStatusLabel(last: LastOrder): { text: string; tone: Attention['tone'] } {
  switch (last.status) {
    case 'closed': return { text: `Goes to BFL at ${formatTime(last.sentAt)}`, tone: 'neutral' };
    case 'acknowledged': return { text: 'Acknowledged by BFL', tone: 'good' };
    case 'waiting': return { text: 'Waiting for BFL', tone: 'warn' };
    case 'failed': return { text: "Didn't reach BFL", tone: 'bad' };
  }
}
