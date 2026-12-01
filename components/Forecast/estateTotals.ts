/**
 * All shops forecast: every shop's own forecast, added up.
 *
 * Each shop keeps its own numbers. A change made from the All shops view
 * is saved as one change per shop (flagged `estate`), so the shop's own
 * forecast screen shows it with Leah's name and reason. Shops whose
 * manager already changed that day or product keep the manager's number.
 */
import { PRET_SITES, type SiteId } from '@/components/Production/fixtures';
import { forwardTotalsFor } from '@/components/Forecast/economics';
import { buildForecastRows } from '@/components/Forecast/accuracy';
import type { ProductionRecipe } from '@/components/Production/fixtures';
import { shopLabel } from '@/components/Pret/forecastToPlan';
import type { DayForecastChange, ForecastAdjustment } from '@/components/Pret/forecastAdjustments';

/** Someone's change already on a shop, as shown in the shop list. */
export type ShopChange = { pct: number; reason: string; by: string; estate: boolean };

export type EstateShop = {
  siteId: SiteId;
  shopName: string;
  /** Pret's forecast, as Pret sent it. */
  edify: number;
  /** What the shop's own screen shows now. */
  now: number;
  /** What a change for all shops is applied to: Pret's forecast, after any whole-day change. */
  base: number;
  change: ShopChange | null;
};

export type EstateProductDay = { date: string; edify: number; now: number; shops: EstateShop[] };

export type EstateProduct = {
  skuId: string;
  name: string;
  recipe: ProductionRecipe;
  category: string;
  byDate: EstateProductDay[];
  horizonTotal: number;
};

type DayChanges = { find: (siteId: string, date: string) => DayForecastChange | undefined };
type Adjustments = { find: (siteId: string, skuId: string, date: string) => ForecastAdjustment | undefined };

const pctOf = (edify: number, value: number) => Math.round(((value - edify) / Math.max(edify, 1)) * 100);

export function dayMultiplier(dayChanges: DayChanges, siteId: SiteId, date: string): number {
  const c = dayChanges.find(siteId, date);
  return c ? c.value / Math.max(c.edify, 1) : 1;
}

export function estateRevenue(date: string, dayChanges: DayChanges): EstateShop[] {
  return PRET_SITES.map(site => {
    const edify = forwardTotalsFor(site.id, date).revenue;
    const c = dayChanges.find(site.id, date);
    return {
      siteId: site.id,
      shopName: shopLabel(site),
      edify,
      now: edify * dayMultiplier(dayChanges, site.id, date),
      base: edify,
      change: c ? { pct: pctOf(c.edify, c.value), reason: c.reason, by: c.by, estate: !!c.estate } : null,
    };
  });
}

export function estateProducts(
  dates: string[],
  adjustments: Adjustments,
  dayChanges: DayChanges,
): EstateProduct[] {
  const products = new Map<string, EstateProduct>();
  for (const site of PRET_SITES) {
    for (const row of buildForecastRows(site.id, dates)) {
      let product = products.get(row.skuId);
      if (!product) {
        product = {
          skuId: row.skuId,
          name: row.recipe.name,
          recipe: row.recipe,
          category: row.category,
          byDate: dates.map(date => ({ date, edify: 0, now: 0, shops: [] })),
          horizonTotal: 0,
        };
        products.set(row.skuId, product);
      }
      row.byDate.forEach((cell, i) => {
        const edify = cell.forecast?.projectedUnits ?? 0;
        if (edify <= 0) return;
        const base = Math.round(edify * dayMultiplier(dayChanges, site.id, cell.date));
        const adj = adjustments.find(site.id, row.skuId, cell.date);
        const now = adj?.value ?? base;
        const day = product.byDate[i];
        day.edify += edify;
        day.now += now;
        day.shops.push({
          siteId: site.id,
          shopName: shopLabel(site),
          edify,
          now,
          base,
          change: adj ? { pct: pctOf(adj.edify, adj.value), reason: adj.reason, by: adj.by, estate: !!adj.estate } : null,
        });
        product.horizonTotal += now;
      });
    }
  }
  return [...products.values()]
    .filter(p => p.horizonTotal > 0)
    .sort((a, b) => b.horizonTotal - a.horizonTotal);
}

/** A shop takes a change for all shops unless its own manager already changed it. */
export const takesEstateChange = (shop: EstateShop) => !shop.change || shop.change.estate;

export const afterChange = (shop: EstateShop, pct: number) =>
  takesEstateChange(shop) ? Math.round(shop.base * (1 + pct / 100)) : shop.now;
