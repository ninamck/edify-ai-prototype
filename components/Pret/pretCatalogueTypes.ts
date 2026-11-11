import type { StockCategory, StockLocation } from '@/components/Stock/status';

/**
 * One product from Pret's export, with the demo values the prep prototype
 * needs to count, order and cost it. `name` and `pretCode` are exactly as
 * Pret exported them; everything else is a plausible demo value.
 */
export type PretCatalogueItem = {
  id: string;
  name: string;
  pretCode: string;
  /** Product Class / Category exactly as exported (often blank or "Food"). */
  exportClass: string;
  exportCategory: string;
  category: StockCategory;
  area: StockLocation;
  kind: 'ingredient' | 'bought-to-sell' | 'drink' | 'packaging' | 'label' | 'coffee-bar';
  /** Who places the BFL order on a Hub and Spoke estate. */
  orderedBy: 'hub' | 'spoke';
  /** A Spoke holds and counts this line. Hub-only lines are production ingredients. */
  heldAtSpoke: boolean;
  /** What a person counts in: "loaf", "can", "pack". */
  countUnit: string;
  countUnitPlural: string;
  /** What BFL delivers: "tray", "case", "box". */
  packUnit: string;
  /** Count units in one pack (8 loaves to a tray). */
  packQty: number;
  packCost: number;
  costPerCount: number;
  /** What recipes use: "slice", "g", "ml", "each". */
  recipeUnit: string;
  /** Recipe units in one count unit (16 slices to a loaf). */
  recipePerCount: number;
  contentLabel: string;
  /** Typical daily use at a Spoke, in count units. Drives demo stock levels. */
  dailyUse: number;
  trial: boolean;
};
