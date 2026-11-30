'use client';

import { useMemo } from 'react';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import { buildFixtures } from '@/app/assisted-ordering/basket/fixtures';
import { formatShortDate, formatTime, isoDate } from '@/app/assisted-ordering/basket/format';
import { arrivedBy, deliveriesAt, statusAt } from '@/components/Pret/briefing/briefingData';
import { useShopOrders } from '@/components/Pret/orderDesk';
import { useDemoNow } from '@/components/Pret/orderingDemo';
import { MOCK_POS, type PO, type POLine } from '../mockData';

/**
 * Pret orders a shop is still waiting on: the BFL order on its way (the
 * shop's last order on the Support Centre's order desk) and any Hub run the
 * day plan has due today. They sit above the older example orders.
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
const sku = (name: string) => `HUB-${name.replace(/[^A-Za-z]/g, '').slice(0, 6).toUpperCase()}`;

/** The active shop's Pret orders, also registered with the receiving screen. Null until the clock is known. */
export function usePretReceivePos(): PO[] | null {
  const now = useDemoNow();
  const { activeSiteId, activeSite, isSpoke } = useActiveSite();
  const shops = useShopOrders(now ?? new Date(0));
  const shop = shops.find((s) => s.siteId === activeSiteId);

  const pos = useMemo(() => {
    if (!now) return null;
    const out: PO[] = [];
    const at = formatTime(now);

    for (const d of deliveriesAt(activeSiteId)) {
      const lines = HUB_RUNS[d.id];
      if (!lines) continue;
      const due = statusAt(d, at) === 'due';
      out.push({
        id: `${PRET_PO_PREFIX}${d.id}-${isoDate(now)}`,
        poNumber: `TRF-${d.id.toUpperCase()}`,
        supplier: d.from,
        site: activeSite.name,
        status: 'Sent',
        dateSent: longDate(now),
        when: due ? `${d.what}, due today ${d.window[0]} to ${d.window[1]}` : `${d.what}, arrived at ${arrivedBy(d, at)}, not checked in yet`,
        lines: lines.map(([name, qty, price], i): POLine => ({
          id: `${d.id}-l${i}`, name, sku: sku(name), unit: 'EA', price, expectedQty: qty,
        })),
      });
    }

    const last = shop?.last;
    if (last && (last.status === 'acknowledged' || last.status === 'waiting')) {
      const day = new Date(last.cutOffAt);
      day.setHours(12, 0, 0, 0);
      const bfl = buildFixtures(day, { id: activeSiteId, name: activeSite.name, spoke: isSpoke }).orders.find((o) => o.supplierId === 'sup-bfl');
      const lines = (bfl?.lines ?? []).filter((l) => !l.startsRemoved && l.suggested > 0).slice(0, last.lines);
      if (lines.length > 0) {
        out.push({
          id: `${PRET_PO_PREFIX}${activeSiteId}-${last.po}`,
          poNumber: last.po,
          supplier: 'BFL',
          site: activeSite.name,
          status: 'Sent',
          dateSent: longDate(last.sentAt),
          when: `Sent ${longDate(last.sentAt)} at ${formatTime(last.sentAt)}, arrives ${formatShortDate(last.deliveryDate)}`,
          lines: lines.map((l): POLine => ({
            id: `${last.po}-${l.productId}`,
            name: l.name,
            sku: l.productId.toUpperCase(),
            unit: l.orderUnit,
            price: l.unitPrice,
            expectedQty: l.suggested,
          })),
        });
      }
    }
    return out;
  }, [now, activeSiteId, activeSite.name, isSpoke, shop?.last]);

  // Receiving looks orders up in MOCK_POS, so the shop's orders join it. Received ones keep their status.
  if (pos) for (const po of pos) if (!MOCK_POS.some((p) => p.id === po.id)) MOCK_POS.unshift(po);
  return pos;
}
