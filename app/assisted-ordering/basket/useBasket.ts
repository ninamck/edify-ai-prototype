'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  nextPoNumber, useArrivals, useBasketDraft, usePlacedOrders, useQuickCounts, type BasketDraft, type PlacedOrder,
} from '@/components/Pret/basketStore';
import { personFor } from '@/components/Pret/people';
import { readPretState } from '@/components/Pret/pretStore';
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

export type SinceLastLooked = { name: string; from: string; to: string; why: string };

function reasonText(r: LineReasons | undefined): string | undefined {
  if (!r) return undefined;
  const parts = [...r.picked, ...(r.other ? [r.other] : [])];
  return parts.length ? parts.join(', ') : undefined;
}

export function useBasket(now: Date, site: BasketSite = DEFAULT_BASKET_SITE) {
  const person = personFor(site.id);
  const [counts, setCounts] = useQuickCounts(site.id);
  const [arrived, setArrived] = useArrivals(site.id);
  const [draft, setDraft] = useBasketDraft(site.id);
  const [placed, setPlaced] = usePlacedOrders();
  const [resumedFrom] = useState<BasketDraft | null>(() => readPretState<BasketDraft | null>(`basket-draft.${site.id}`, null));

  const fixtures = useMemo<Fixtures>(() => buildFixtures(now, site, { counts, arrived }), [now, site, counts, arrived]);
  const startQuantities = useMemo(() => {
    const map: Record<string, number> = {};
    for (const order of fixtures.orders) for (const line of order.lines) map[line.id] = line.startQuantity;
    return map;
  }, [fixtures]);
  const startRemoved = useMemo(
    () => new Set(fixtures.orders.flatMap((o) => o.lines.filter((l) => l.startsRemoved).map((l) => l.id))),
    [fixtures],
  );

  const [step, setStep] = useState<Step>('basket');
  /** Orders where the shop cleared Edify's suggestions. Lines they added stay. */
  const [cleared, setCleared] = useState<Set<string>>(() => new Set());
  const [overrides, setOverrides] = useState<Record<string, number>>(() => resumedFrom?.overrides ?? {});
  const [removed, setRemoved] = useState<Set<string>>(() => (resumedFrom ? new Set(resumedFrom.removed) : startRemoved));
  const [stopped, setStopped] = useState<Set<string>>(() => new Set(resumedFrom?.stopped ?? []));
  const [reasons, setReasons] = useState<Record<string, LineReasons>>(() => resumedFrom?.reasons ?? {});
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
      for (const id of late) next[id] = new Date().toISOString();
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
            ? `${line.counted.by} counted it`
            : 'stock moved';
        changes.push({ name: line.name, from: orderFigure(before, line), to: orderFigure(line.suggested, line), why });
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
      const activeLines = order.lines.filter((l) => !removed.has(l.id) && !stopped.has(l.id) && (quantities[l.id] ?? 0) > 0);
      const total = activeLines.reduce((sum, l) => sum + (quantities[l.id] ?? 0) * l.unitPrice, 0);
      const deliveryDate = order.id in dates ? dates[order.id] : order.deliveryDate;
      const supplier = fixtures.suppliers.find((s) => s.id === order.supplierId);
      const cutOffAt = deliveryDate && supplier ? cutOffFor(supplier, deliveryDate) : order.cutOffAt;
      return { ...order, activeLines, total, deliveryDate, cutOffAt };
    });
  }, [cleared, suggestedOrders, builtOrders, removed, stopped, quantities, dates, fixtures]);

  const ordersWithLines = visibleOrders.filter((o) => o.activeLines.length > 0);
  const basketTotal = ordersWithLines.reduce((sum, o) => sum + toBase(o.total, o.currency), 0);

  const setQuantity = useCallback((lineId: string, quantity: number) => {
    const next = Math.max(0, Math.round(quantity));
    setOverrides((prev) => ({ ...prev, [lineId]: next }));
    if (next === 0) setRemoved((prev) => new Set(prev).add(lineId));
  }, []);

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
    const at = new Date().toISOString();
    setCounts((prev) => ({ ...prev, [line.productId]: { quantity, at, by: person.name } }));
    setOverrides((prev) => {
      const next = { ...prev };
      delete next[line.id];
      return next;
    });
    showToast(`Counted ${quantity} ${line.stockUnit} of ${line.name}. The suggestion is updated.`);
  }, [person.name, setCounts, showToast]);

  const saveDraft = useCallback(() => {
    const suggestions: Record<string, number> = {};
    for (const order of fixtures.orders) for (const line of order.lines) suggestions[line.id] = line.suggested;
    setDraft({
      savedAt: new Date().toISOString(),
      savedBy: person.name,
      overrides,
      removed: [...removed],
      stopped: [...stopped],
      reasons,
      suggestions,
    });
    showToast(`Saved at ${formatTime(new Date())}. Come back to it any time before cut-off.`);
  }, [fixtures, person.name, overrides, removed, stopped, reasons, setDraft, showToast]);

  const placeOrders = useCallback(() => {
    const placedAt = new Date().toISOString();
    const newOrders: PlacedOrder[] = ordersWithLines.map((o, index) => ({
      id: `${o.id}-${placedAt}`,
      poNumber: nextPoNumber(placed, index),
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
    }));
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
  }, [ordersWithLines, basketTotal, placed, site.id, site.name, person.name, quantities, reasons, setPlaced, setDraft]);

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
    fixtures,
    step,
    setStep,
    cleared,
    quantities,
    removed,
    stopped,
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
    startAgain,
    missingReasons,
    recordCount,
    saveDraft,
    draft,
    sinceLastLooked,
    resumedFrom,
    dismissSinceLastLooked: () => setResumeSeen(true),
  };
}

export type BasketState = ReturnType<typeof useBasket>;
