'use client';

import { useMemo } from 'react';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import { formatTime, isoDate } from '@/app/assisted-ordering/basket/format';
import { arrivedBy, deliveriesAt, statusAt, type DeliveryDrop } from '@/components/Pret/briefing/briefingData';
import { useShopOrders } from '@/components/Pret/orderDesk';
import { useDemoNow } from '@/components/Pret/orderingDemo';
import { PRET_CATALOGUE } from '@/components/Pret/pretCatalogue';
import { MOCK_POS, type PO, type POLine } from '../mockData';
import { asnPlan, substituteName, useDeliveryDemo } from './bflDeliveries';

/**
 * Pret orders a shop is still waiting on: the BFL order on its way (the
 * shop's last order on the Support Centre's order desk) and any Hub run the
 * day plan has due today. BFL is a shop's only supplier, and chilled, ambient
 * and frozen all come on the one order, so there is only ever one open.
 */

export const PRET_PO_PREFIX = 'po-pret-';

type HubLine = [name: string, qty: number, price: number];

const HUB_RUNS: Record<string, HubLine[]> = {
  'kx-hub2': [
    ['Classic Super Club', 12, 1.85],
    ['Tuna Mayo Baguette', 8, 1.6],
    ['Chicken Caesar & Bacon Baguette', 6, 2.05],
    ['Egg & Cress', 10, 1.2],
    ['Fruit pots', 8, 0.95],
  ],
  'hr-hub2': [
    ['Classic Super Club', 18, 1.85],
    ['Tuna Mayo Baguette', 12, 1.6],
    ['Chicken Caesar & Bacon Baguette', 10, 2.05],
    ['Egg & Cress', 10, 1.2],
    ['Fruit pots', 12, 0.95],
  ],
};

const longDate = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const STORAGE = new Map(PRET_CATALOGUE.map((p) => [p.id, p.area === 'Freezer' ? 'frozen' as const : p.area === 'Walk-in' || p.area === 'Bar fridge' ? 'chilled' as const : 'ambient' as const]));
const storageOf = (productId: string) => STORAGE.get(productId);
const sku = (name: string) => `HUB-${name.replace(/[^A-Za-z]/g, '').slice(0, 6).toUpperCase()}`;

function dropWhen(d: DeliveryDrop, at: string): string {
  const status = statusAt(d, at);
  if (status === 'due') return `Due today ${d.window[0]} to ${d.window[1]}`;
  if (status === 'missing') return `Due ${d.window[0]} to ${d.window[1]}, not here yet`;
  return `Arrived ${arrivedBy(d, at)}, not checked in yet`;
}

/** The active shop's Pret orders, also registered with the receiving screen. Null until the clock is known. */
export function usePretReceivePos(): PO[] | null {
  const now = useDemoNow();
  const { activeSiteId, activeSite } = useActiveSite();
  const shops = useShopOrders(now ?? new Date(0));
  const shop = shops.find((s) => s.siteId === activeSiteId);
  const [demo] = useDeliveryDemo();

  const pos = useMemo(() => {
    if (!now) return null;
    const out: PO[] = [];
    const at = formatTime(now);

    const hubRuns: PO[] = [];
    for (const d of deliveriesAt(activeSiteId)) {
      const lines = HUB_RUNS[d.id];
      if (!lines) continue;
      hubRuns.push({
        id: `${PRET_PO_PREFIX}${d.id}-${isoDate(now)}`,
        poNumber: `TRF-${d.id.toUpperCase()}`,
        supplier: d.from,
        site: activeSite.name,
        status: 'Sent',
        dateSent: longDate(now),
        drop: d.what,
        when: dropWhen(d, at),
        lines: lines.map(([name, qty, price], i): POLine => ({
          id: `${d.id}-l${i}`, name, sku: sku(name), unit: 'EA', price, expectedQty: qty,
        })),
      });
    }

    // The demo always has a BFL delivery waiting, whatever the order desk says about the last order.
    const last = shop?.last;
    if (last) {
      const lines = last.items;
      const plan = asnPlan(lines, demo.exceptions);
      if (lines.length > 0) {
        out.push({
          id: `${PRET_PO_PREFIX}${activeSiteId}-${last.po}`,
          poNumber: last.po,
          supplier: 'BFL',
          site: activeSite.name,
          status: 'Sent',
          dateSent: longDate(last.sentAt),
          when: `Here, not checked in yet · ordered ${last.sentAt.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} at ${formatTime(last.sentAt)}`,
          lines: lines.flatMap((l): POLine[] => {
            const p = plan.get(l.productId);
            const id = `${last.po}-${l.productId}`;
            const line: POLine = {
              id,
              name: l.name,
              sku: l.productId.toUpperCase(),
              unit: l.orderUnit,
              price: l.unitPrice,
              expectedQty: l.quantity,
              asn: p?.asn ?? l.quantity,
              bflException: p?.exception,
              storage: storageOf(l.productId),
            };
            if (p?.exception.kind !== 'substituted') return [line];
            const sub = substituteName(l.name);
            line.bflException = { kind: 'substituted', otherName: sub, otherLineId: `${id}-sub` };
            return [line, {
              id: `${id}-sub`,
              name: sub,
              sku: `${l.productId.toUpperCase()}-ALT`,
              unit: l.orderUnit,
              price: l.unitPrice,
              expectedQty: l.quantity,
              asn: l.quantity,
              bflException: { kind: 'substitute', otherName: l.name, otherLineId: id },
              storage: line.storage,
            }];
          }),
        });
      }
    }

    return [...out, ...hubRuns];
  }, [now, activeSiteId, activeSite.name, shop?.last, demo.exceptions]);

  // Receiving looks orders up in MOCK_POS, so the shop's orders join it. Received ones keep their status; waiting ones follow the demo.
  if (pos) {
    for (const po of pos) {
      const at = MOCK_POS.findIndex((p) => p.id === po.id);
      if (at < 0) MOCK_POS.unshift(po);
      else if (MOCK_POS[at].status === 'Sent') MOCK_POS.splice(at, 1, po);
    }
  }
  return pos;
}

/** Commodities a whole delivery of can go missing (S17). Bread first; frozen where a shop takes no bread from BFL. */
const COMMODITIES = [
  { id: 'bread', label: 'bread', matches: /bread|bloomer|baguette|loaf|sourdough|brioche|bagel|roll\b|croissant/i },
  { id: 'frozen', label: 'frozen', matches: /frozen|ice cream/i },
];

/** Bags, pouches and trays for bread are packaging, not bread. */
const PACKAGING = /\b(bag|pouch|tray|cover|sleeve|box|lid|wrap|packaging)s?\b/i;
const inGroup = (c: (typeof COMMODITIES)[number], name: string) => c.matches.test(name) && !PACKAGING.test(name);

export function commodityOf(name: string) {
  return COMMODITIES.find((c) => inGroup(c, name));
}