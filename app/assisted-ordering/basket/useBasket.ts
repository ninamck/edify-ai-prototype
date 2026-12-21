'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  nextPoNumber, useArrivals, useBasketDraft, usePlacedOrders, useQuickCounts, type BasketDraft, type DraftHeldLine, type PlacedOrder,
} from '@/components/Pret/basketStore';
import { APPROVAL_MULTIPLE, baseShopOrders, cutOffs, type DeskAction } from '@/components/Pret/orderDesk';
import { readOrderingDemo, stampNow } from '@/components/Pret/orderingDemo';
import { personFor, TEAM_MEMBER } from '@/components/Pret/people';
import { readPretState } from '@/components/Pret/pretStore';
import { useRecallBlocks } from '@/components/Pret/recall/recallStore';
import { freshnessAt, readLiveDemo } from '@/components/Stock/live/liveStock';
import { DEFAULT_BASKET_SITE, buildFixtures, cutOffFor, lineFromProduct, newOrderFor, type BasketSite, type Fixtures } from './fixtures';
import { formatShortDate, formatTime, toBase } from './format';
import { needsReason, orderFigure } from './logic';
import type { BasketLine, BasketOrder, CatalogueProduct } from './types';

export type Step = 'basket' | 'checkout' | 'sent';
export type LineReasons = { picked: string[]; other?: string };

export type SentSummary = {
  /** Supplier name to purchase order number. */
  poNumbers: Record<string, string>;
  suppliers: number;
  lines: number;
  total: number;
  sent: string[];
  awaitingApproval: string[];
  deliveryDates: string[];
};

export type ActiveOrder = BasketOrder & {
  activeLines: BasketLine[];
  total: number;
  deliveryDate: string | null;
};

/** A line whose suggestion Edify moved since the draft was saved. */
export type SinceLastLooked = { lineId: string; name: string; from: number; to: number; why: string };

/** Someone else in the same order: their changes show, and a clash waits for a decision. */
export type CoEditor = { name: string; role: string; since: Date };
export type OtherChange = { by: string; at: Date };
export type Clash = { lineId: string; mine: number; theirs: number; by: string; at: Date };

const CO_EDIT_DELAY_MS = 8000;

export { APPROVAL_MULTIPLE };
const APPROVER_ROLES = new Set(['Shop manager', 'Hub kitchen leader']);

function reasonText(r: LineReasons | undefined): string | undefined {
  if (!r) return undefined;
  const parts = [...r.picked, ...(r.other ? [r.other] : [])];
  return parts.length ? parts.join(', ') : undefined;
}

export function useBasket(now: Date, site: BasketSite = DEFAULT_BASKET_SITE) {
  const [demo] = useState(readOrderingDemo);
  const person = demo.orderAs === 'team' ? TEAM_MEMBER : personFor(site.id);
  const [counts, setCounts] = useQuickCounts(site.id);
  const [arrived, setArrived] = useArrivals(site.id);
  const [draft, setDraft] = useBasketDraft(site.id);
  const [placed, setPlaced] = usePlacedOrders();
  /** A draft saved before the last cut-off belonged to the order that already went. */
  const [resumedFrom] = useState<BasketDraft | null>(() => {
    const saved = readPretState<BasketDraft | null>(`basket-draft.${site.id}`, null);
    return saved && new Date(saved.savedAt).getTime() > cutOffs(now).last.cutOffAt.getTime() ? saved : null;
  });

  const recalled = useRecallBlocks(site.id);
  const [liveDemo] = useState(readLiveDemo);
  const stockFresh = useMemo(() => freshnessAt(now, liveDemo), [now, liveDemo]);
  const fixtures = useMemo<Fixtures>(
    () => ({ ...buildFixtures(now, site, { counts, arrived }), stockAt: formatTime(stockFresh.stockAt) }),
    [now, site, counts, arrived, stockFresh],
  );
  const startQuantities = useMemo(() => {
    const map: Record<string, number> = {};
    for (const order of fixtures.orders) for (const line of order.lines) map[line.id] = line.startQuantity;
    return map;
  }, [fixtures]);
  const startRemoved = useMemo(
    () => new Set(fixtures.orders.flatMap((o) => o.lines.filter((l) => l.startsRemoved).map((l) => l.id))),
    [fixtures],
  );

  const coEditors = useMemo<CoEditor[]>(() => {
    if (demo.coEditor === 'off') return [];
    const fromData = baseShopOrders(now).find((o) => o.siteId === site.id)?.next.editors ?? [];
    const manager = personFor(site.id);
    const editors = demo.coEditor === 'on' && fromData.length < 2
      ? [
          { name: manager.name, role: manager.role, since: new Date(now.getTime() - 6 * 60_000) },
          { name: TEAM_MEMBER.name, role: TEAM_MEMBER.role, since: new Date(now.getTime() - 14 * 60_000) },
        ]
      : fromData;
    return editors.filter((e) => e.name !== person.name);
  }, [now, site.id, person.name, demo.coEditor]);
  /** What the other person had already changed when you opened the order. */
  const [seededOthers] = useState(() => {
    const shop = baseShopOrders(now).find((o) => o.siteId === site.id);
    const others = new Set(coEditors.map((e) => e.name));
    const quantities: Record<string, number> = {};
    const lineReasons: Record<string, LineReasons> = {};
    const changes: Record<string, OtherChange> = {};
    for (const change of shop?.next.changes ?? []) {
      if (!others.has(change.by)) continue;
      const line = fixtures.orders.flatMap((o) => o.lines).find((l) => l.name === change.name);
      if (!line) continue;
      quantities[line.id] = Number.parseInt(change.now, 10);
      if (change.reason) lineReasons[line.id] = { picked: [change.reason] };
      changes[line.id] = { by: change.by, at: shop?.next.lastChange?.at ?? now };
    }
    return { quantities, lineReasons, changes };
  });
  const [otherChanges, setOtherChanges] = useState<Record<string, OtherChange>>(seededOthers.changes);
  const [clashes, setClashes] = useState<Clash[]>([]);
  const [firstEdit, setFirstEdit] = useState<string | null>(null);

  const [step, setStep] = useState<Step>('basket');
  /** Orders where the shop cleared Edify's suggestions. Lines they added stay. */
  const [cleared, setCleared] = useState<Set<string>>(() => new Set());
  const [overrides, setOverrides] = useState<Record<string, number>>(() => {
    const start = { ...seededOthers.quantities, ...resumedFrom?.overrides };
    const actions = readPretState<Record<string, DeskAction[]>>('order-desk.actions', {})[site.id] ?? [];
    for (const h of resumedFrom?.held ?? []) {
      const decided = actions.filter((a) => (a.kind === 'approved' || a.kind === 'edify') && a.at >= h.since).at(-1);
      if (decided?.kind === 'edify') delete start[h.lineId];
    }
    return start;
  });
  const [removed, setRemoved] = useState<Set<string>>(() => (resumedFrom ? new Set(resumedFrom.removed) : startRemoved));
  const [stopped, setStopped] = useState<Set<string>>(() => new Set(resumedFrom?.stopped ?? []));
  const [reasons, setReasons] = useState<Record<string, LineReasons>>(() => ({ ...seededOthers.lineReasons, ...resumedFrom?.reasons }));
  const [resumeSeen, setResumeSeen] = useState(false);
  /** Lines you haven't touched follow Edify's latest suggestion; lines you changed keep your figure. */
  const quantities = useMemo(() => ({ ...startQuantities, ...overrides }), [startQuantities, overrides]);

  // Coming back to a saved order: the late delivery has turned up since.
  useEffect(() => {
    if (!resumedFrom) return;
    const late = fixtures.orders.flatMap((o) => o.lines.filter((l) => l.overdue.length > 0).map((l) => l.productId));
    if (late.length === 0) return;
    setArrived((prev) => {
      const next = { ...prev };
      for (const id of late) next[id] = stampNow().toISOString();
      return next;
    });
  }, [resumedFrom]); // eslint-disable-line react-hooks/exhaustive-deps

  const sinceLastLooked = useMemo<SinceLastLooked[]>(() => {
    if (!resumedFrom || resumeSeen) return [];
    const changes: SinceLastLooked[] = [];
    for (const order of fixtures.orders) {
      for (const line of order.lines) {
        const before = resumedFrom.suggestions[line.id];
        if (before === undefined || before === line.suggested) continue;
        const why = line.arrived
          ? `${line.arrived.quantity} ${line.stockUnit} from the late delivery arrived`
          : line.counted
            ? `${line.counted.by.split(' ')[0]} counted it`
            : line.suggested > before ? 'less in stock' : 'more in stock';
        changes.push({ lineId: line.id, name: line.name, from: before, to: line.suggested, why });
      }
    }
    return changes;
  }, [fixtures, resumedFrom, resumeSeen]);
  const [addedLines, setAddedLines] = useState<Record<string, BasketLine[]>>({});
  const [builtOrders, setBuiltOrders] = useState<BasketOrder[]>([]);
  const [dates, setDates] = useState<Record<string, string | null>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [sent, setSent] = useState<SentSummary | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4000);
  }, []);

  const suggestedOrders = useMemo<BasketOrder[]>(
    () => fixtures.orders.map((o) => ({ ...o, lines: [...o.lines, ...(addedLines[o.id] ?? [])] })),
    [fixtures, addedLines],
  );

  /** Orders on screen right now: Edify's, with anything the shop added. */
  const visibleOrders = useMemo<ActiveOrder[]>(() => {
    return [...suggestedOrders, ...builtOrders].map((raw) => {
      const order = cleared.has(raw.id) ? { ...raw, lines: raw.lines.filter((l) => l.addedByYou) } : raw;
      const activeLines = order.lines.filter((l) => !removed.has(l.id) && !stopped.has(l.id) && !recalled.has(l.productId) && (quantities[l.id] ?? 0) > 0);
      const total = activeLines.reduce((sum, l) => sum + (quantities[l.id] ?? 0) * l.unitPrice, 0);
      const deliveryDate = order.id in dates ? dates[order.id] : order.deliveryDate;
      const supplier = fixtures.suppliers.find((s) => s.id === order.supplierId);
      const cutOffAt = deliveryDate && supplier ? cutOffFor(supplier, deliveryDate) : order.cutOffAt;
      const needsApproval = !APPROVER_ROLES.has(person.role)
        && activeLines.some((l) => !l.addedByYou && (quantities[l.id] ?? 0) > APPROVAL_MULTIPLE * l.suggested);
      return { ...order, activeLines, total, deliveryDate, cutOffAt, needsApproval };
    });
  }, [cleared, suggestedOrders, builtOrders, removed, stopped, recalled, quantities, dates, fixtures, person.role]);

  const ordersWithLines = visibleOrders.filter((o) => o.activeLines.length > 0);
  const basketTotal = ordersWithLines.reduce((sum, o) => sum + toBase(o.total, o.currency), 0);

  const setQuantity = useCallback((lineId: string, quantity: number) => {
    const next = Math.max(0, Math.round(quantity));
    setOverrides((prev) => ({ ...prev, [lineId]: next }));
    if (next === 0) setRemoved((prev) => new Set(prev).add(lineId));
    setFirstEdit((prev) => prev ?? lineId);
  }, []);

  const quantitiesRef = useRef(quantities);
  useEffect(() => {
    quantitiesRef.current = quantities;
  }, [quantities]);

  // In the walkthrough, the other person changes the line you changed first, a few seconds later.
  const otherName = coEditors[0]?.name;
  const lineNames = useRef<Record<string, string>>({});
  useEffect(() => {
    for (const order of fixtures.orders) for (const line of order.lines) lineNames.current[line.id] = line.name;
  }, [fixtures]);
  const clashOn = useCallback((lineId: string) => {
    if (!otherName) return;
    const mine = quantitiesRef.current[lineId] ?? 0;
    const theirs = mine + 1;
    const at = stampNow();
    setOtherChanges((prev) => ({ ...prev, [lineId]: { by: otherName, at } }));
    setClashes((prev) => [...prev.filter((c) => c.lineId !== lineId), { lineId, mine, theirs, by: otherName, at }]);
    const name = lineNames.current[lineId];
    if (name) showToast(`${otherName.split(' ')[0]} changed ${name} after you did. Choose which figure goes.`);
  }, [otherName, showToast]);
  useEffect(() => {
    if (!otherName || !firstEdit) return;
    const timer = setTimeout(() => clashOn(firstEdit), CO_EDIT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [otherName, firstEdit, clashOn]);

  const settleClash = useCallback((lineId: string, keep: 'mine' | 'theirs') => {
    const clash = clashes.find((c) => c.lineId === lineId);
    if (!clash) return;
    setClashes((prev) => prev.filter((c) => c.lineId !== lineId));
    if (keep === 'theirs') {
      setOverrides((prev) => ({ ...prev, [lineId]: clash.theirs }));
    } else {
      setOtherChanges((prev) => {
        const next = { ...prev };
        delete next[lineId];
        return next;
      });
    }
  }, [clashes]);

  const removeLine = useCallback((order: BasketOrder, line: BasketLine) => {
    if (line.addedByYou && line.id.startsWith('line-added-')) {
      setAddedLines((prev) => ({ ...prev, [order.id]: (prev[order.id] ?? []).filter((l) => l.id !== line.id) }));
      setBuiltOrders((prev) =>
        prev
          .map((o) => (o.id === order.id ? { ...o, lines: o.lines.filter((l) => l.id !== line.id) } : o))
          .filter((o) => o.lines.length > 0),
      );
      showToast(`${line.name} removed`);
      return;
    }
    setRemoved((prev) => new Set(prev).add(line.id));
  }, [showToast]);

  const undoRemove = useCallback((line: BasketLine) => {
    setRemoved((prev) => {
      const next = new Set(prev);
      next.delete(line.id);
      return next;
    });
    setStopped((prev) => {
      const next = new Set(prev);
      next.delete(line.id);
      return next;
    });
    setOverrides((prev) => ({ ...prev, [line.id]: prev[line.id] > 0 ? prev[line.id] : Math.max(1, line.suggested) }));
    setReasons((prev) => {
      const next = { ...prev };
      delete next[line.id];
      return next;
    });
  }, []);

  const stopSuggesting = useCallback((line: BasketLine) => {
    setStopped((prev) => new Set(prev).add(line.id));
    showToast(`Edify won't suggest ${line.name} at ${fixtures.siteName}`);
  }, [fixtures.siteName, showToast]);

  const setLineReasons = useCallback((lineId: string, value: LineReasons) => {
    setReasons((prev) => ({ ...prev, [lineId]: value }));
  }, []);

  const inBasket = useCallback(
    (productId: string) => visibleOrders.some((o) => o.activeLines.some((l) => l.productId === productId)),
    [visibleOrders],
  );

  /** Frozen lines for a delivery whose cut-off has passed go on their own add-on order. */
  const addFrozenAddOn = useCallback((item: CatalogueProduct, deliveryDate: string) => {
    const supplier = fixtures.suppliers.find((s) => s.id === item.supplierId);
    if (!supplier) return;
    const line = { ...lineFromProduct(item, fixtures.today, now), id: `line-added-addon-${item.productId}` };
    setOverrides((prev) => ({ ...prev, [line.id]: 1 }));
    setRemoved((prev) => {
      const next = new Set(prev);
      next.delete(line.id);
      return next;
    });
    const id = `ord-addon-${supplier.id}-${deliveryDate}`;
    setBuiltOrders((prev) => {
      const current = prev.find((o) => o.id === id);
      if (current) {
        if (current.lines.some((l) => l.id === line.id)) return prev;
        return prev.map((o) => (o.id === id ? { ...o, lines: [...o.lines, line] } : o));
      }
      return [...prev, {
        id,
        supplierId: supplier.id,
        supplierName: `${supplier.name} frozen add-on`,
        currency: supplier.currency,
        minimum: 0,
        deliveryDate,
        cutOffAt: cutOffFor(supplier, deliveryDate),
        addOnFor: deliveryDate,
        lines: [line],
      }];
    });
    showToast(`${item.name} added to ${supplier.name}'s ${formatShortDate(deliveryDate)} delivery`);
  }, [fixtures, now, showToast]);

  const addProduct = useCallback((item: CatalogueProduct) => {
    const line = lineFromProduct(item, fixtures.today, now);
    setOverrides((prev) => ({ ...prev, [line.id]: 1 }));
    setRemoved((prev) => {
      const next = new Set(prev);
      next.delete(line.id);
      return next;
    });

    const existing = fixtures.orders.find((o) => o.supplierId === item.supplierId);
    const arrives = existing && (existing.id in dates ? dates[existing.id] : existing.deliveryDate);
    const orderName = existing ? `${existing.supplierName}'s ${arrives ? `${formatShortDate(arrives)} ` : ''}order` : '';
    const matchingFixture = existing?.lines.find((l) => l.productId === item.productId);
    if (existing && matchingFixture && !cleared.has(existing.id)) {
      undoRemove(matchingFixture);
      showToast(`${item.name} is back in ${orderName}`);
      return;
    }
    if (existing) {
      setAddedLines((prev) => ({ ...prev, [existing.id]: [...(prev[existing.id] ?? []), line] }));
      showToast(`${item.name} added to ${orderName}`);
      return;
    }
    const supplier = fixtures.suppliers.find((s) => s.id === item.supplierId);
    if (!supplier) return;
    setBuiltOrders((prev) => {
      const current = prev.find((o) => o.supplierId === supplier.id);
      if (current) {
        if (current.lines.some((l) => l.id === line.id)) return prev;
        return prev.map((o) => (o.id === current.id ? { ...o, lines: [...o.lines, line] } : o));
      }
      return [...prev, { ...newOrderFor(supplier, fixtures.today, now), lines: [line] }];
    });
    showToast(`${item.name} added to a new ${supplier.name} order`);
  }, [fixtures, cleared, dates, now, showToast, undoRemove]);

  const clearSuggestions = useCallback((order: BasketOrder) => {
    setCleared((prev) => new Set(prev).add(order.id));
    showToast(`Edify's suggestions cleared from ${order.supplierName}. What you added stays.`);
  }, [showToast]);

  const restoreSuggestions = useCallback((order: BasketOrder) => {
    setCleared((prev) => {
      const next = new Set(prev);
      next.delete(order.id);
      return next;
    });
    showToast(`Edify's suggestions are back in ${order.supplierName}`);
  }, [showToast]);

  const setDeliveryDate = useCallback((orderId: string, date: string | null) => {
    setDates((prev) => ({ ...prev, [orderId]: date }));
  }, []);

  const setNote = useCallback((orderId: string, note: string) => {
    setNotes((prev) => ({ ...prev, [orderId]: note }));
  }, []);

  /** Lines changed enough from Edify's suggestion that a reason is needed before sending. */
  const missingReasons = useMemo(
    () => ordersWithLines.flatMap((o) => o.activeLines.filter((l) => needsReason(l, quantities[l.id] ?? 0, reasons[l.id]))),
    [ordersWithLines, quantities, reasons],
  );

  const recordCount = useCallback((line: BasketLine, quantity: number) => {
    const at = stampNow().toISOString();
    setCounts((prev) => ({ ...prev, [line.productId]: { quantity, at, by: person.name } }));
    setOverrides((prev) => {
      const next = { ...prev };
      delete next[line.id];
      return next;
    });
    showToast(`Counted ${quantity} ${line.stockUnit} of ${line.name}. The suggestion is updated.`);
  }, [person.name, setCounts, showToast]);

  // Every change saves itself. What the basket opened with isn't a change, so it doesn't overwrite an earlier draft.
  const opened = useRef({ overrides, removed, stopped, reasons });
  useEffect(() => {
    const o = opened.current;
    if (overrides === o.overrides && removed === o.removed && stopped === o.stopped && reasons === o.reasons) return;
    const timer = setTimeout(() => {
      const suggestions: Record<string, number> = {};
      for (const order of fixtures.orders) for (const line of order.lines) suggestions[line.id] = line.suggested;
      const at = stampNow().toISOString();
      const held = fixtures.orders.flatMap((o) => o.lines).flatMap((l): DraftHeldLine[] => {
        const q = overrides[l.id];
        if (q === undefined || l.addedByYou || l.suggested <= 0 || q <= APPROVAL_MULTIPLE * l.suggested || removed.has(l.id)) return [];
        const before = draft?.held?.find((h) => h.lineId === l.id && h.quantity === q);
        if (before) return [before];
        if (APPROVER_ROLES.has(person.role)) return [];
        return [{
          lineId: l.id, name: l.name, edify: orderFigure(l.suggested, l), asked: orderFigure(q, l), quantity: q, by: person.name,
          times: Math.round((q / l.suggested) * 10) / 10, money: (q - l.suggested) * l.unitPrice, since: at,
        }];
      });
      setDraft({
        savedAt: at,
        savedBy: person.name,
        overrides,
        removed: [...removed],
        stopped: [...stopped],
        reasons,
        suggestions,
        held,
      });
    }, 500);
    return () => clearTimeout(timer);
  }, [overrides, removed, stopped, reasons]); // eslint-disable-line react-hooks/exhaustive-deps

  const toPlaced = useCallback((o: ActiveOrder, placedAt: string, poNumber: string): PlacedOrder => ({
    id: `${o.id}-${placedAt}`,
    poNumber,
    siteId: site.id,
    siteName: site.name,
    supplierName: o.supplierName,
    placedAt,
    placedBy: person.name,
    deliveryDate: o.deliveryDate,
    total: o.total,
    status: o.needsApproval ? 'Awaiting approval' : 'Sent',
    lines: o.activeLines.map((l) => ({
      name: l.name,
      orderUnit: l.orderUnit,
      orderUnitPlural: l.orderUnitPlural,
      quantity: quantities[l.id] ?? 0,
      edify: l.addedByYou ? null : l.suggested,
      unitPrice: l.unitPrice,
      reason: reasonText(reasons[l.id]),
    })),
  }), [site.id, site.name, person.name, quantities, reasons]);

  /** Frozen lines added after the order closed go to BFL on their own, when someone sends them. */
  const sendAddOn = useCallback((orderId: string) => {
    const order = ordersWithLines.find((o) => o.id === orderId && o.addOnFor);
    if (!order) return;
    const po = nextPoNumber(placed, 0);
    setPlaced((prev) => [toPlaced({ ...order, needsApproval: false }, stampNow().toISOString(), po), ...prev]);
    setBuiltOrders((prev) => prev.filter((o) => o.id !== orderId));
    const n = order.activeLines.length;
    showToast(`${n} frozen ${n === 1 ? 'line' : 'lines'} sent to BFL for ${formatShortDate(order.addOnFor!)} · ${po}`);
  }, [ordersWithLines, placed, setPlaced, toPlaced, showToast]);

  const placeOrders = useCallback(() => {
    const placedAt = stampNow().toISOString();
    const newOrders: PlacedOrder[] = ordersWithLines.map((o, index) => toPlaced(o, placedAt, nextPoNumber(placed, index)));
    setPlaced((prev) => [...newOrders, ...prev]);
    setDraft(null);
    const summary: SentSummary = {
      poNumbers: Object.fromEntries(newOrders.map((o) => [o.supplierName, o.poNumber])),
      suppliers: ordersWithLines.length,
      lines: ordersWithLines.reduce((sum, o) => sum + o.activeLines.length, 0),
      total: basketTotal,
      sent: ordersWithLines.filter((o) => !o.needsApproval).map((o) => o.supplierName),
      awaitingApproval: ordersWithLines.filter((o) => o.needsApproval).map((o) => o.supplierName),
      deliveryDates: ordersWithLines.map((o) => o.deliveryDate).filter((d): d is string => !!d).sort(),
    };
    setSent(summary);
    setStep('sent');
  }, [ordersWithLines, basketTotal, placed, toPlaced, setPlaced, setDraft]);

  const startAgain = useCallback(() => {
    setStep('basket');
    setCleared(new Set());
    setOverrides({});
    setRemoved(startRemoved);
    setStopped(new Set());
    setReasons({});
    setAddedLines({});
    setBuiltOrders([]);
    setDates({});
    setNotes({});
    setSent(null);
  }, [startRemoved]);

  return {
    siteId: site.id,
    coEditors,
    otherChanges,
    clashes,
    settleClash,
    fixtures,
    step,
    setStep,
    cleared,
    quantities,
    removed,
    stopped,
    recalled,
    reasons,
    visibleOrders,
    ordersWithLines,
    basketTotal,
    notes,
    sent,
    toast,
    setQuantity,
    removeLine,
    undoRemove,
    stopSuggesting,
    setLineReasons,
    inBasket,
    addProduct,
    addFrozenAddOn,
    clearSuggestions,
    restoreSuggestions,
    setDeliveryDate,
    setNote,
    placeOrders,
    sendAddOn,
    startAgain,
    missingReasons,
    recordCount,
    draft,
    /** The draft for the order still open, not one that went at the last cut-off. */
    savedDraft: draft && new Date(draft.savedAt).getTime() > cutOffs(now).last.cutOffAt.getTime() ? draft : null,
    sinceLastLooked,
    resumedFrom,
    personName: person.name,
    stockFresh,
    /** Demo only: the other person changes a line now, instead of after a pause. */
    clashNow: () => {
      const lineId = firstEdit ?? ordersWithLines[0]?.activeLines[0]?.id;
      if (lineId) clashOn(lineId);
    },
    dismissSinceLastLooked: () => setResumeSeen(true),
  };
}

export type BasketState = ReturnType<typeof useBasket>;
