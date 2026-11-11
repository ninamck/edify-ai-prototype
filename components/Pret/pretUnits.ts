import { PRET_CATALOGUE } from './pretCatalogue';
import type { PretCatalogueItem } from './pretCatalogueTypes';

export const PRET_SUPPLIER_ID = 'sup-bfl';
export const PRET_SUPPLIER_NAME = 'BFL';

const BY_ID = new Map(PRET_CATALOGUE.map((p) => [p.id, p]));
const BY_NAME = new Map(PRET_CATALOGUE.map((p) => [p.name.toLowerCase(), p]));

export function pretProduct(id: string): PretCatalogueItem | undefined {
  return BY_ID.get(id);
}

export function pretProductByName(name: string): PretCatalogueItem | undefined {
  return BY_NAME.get(name.toLowerCase());
}

/** "tray of 8 loaves", "case of 24 cans", "pack of 3". */
export function packLabel(p: PretCatalogueItem): string {
  const unit = p.packQty === 1 ? p.countUnit : p.countUnitPlural;
  return unit === 'each' ? `${p.packUnit} of ${p.packQty}` : `${p.packUnit} of ${p.packQty} ${unit}`;
}

/** "16 slices a loaf", "1,000 g a pack". */
export function recipeLabel(p: PretCatalogueItem): string {
  if (p.recipeUnit === 'each' && p.recipePerCount === 1) return `used whole`;
  const unit = p.recipeUnit === 'g' || p.recipeUnit === 'ml' || p.recipeUnit === 'each'
    ? p.recipeUnit
    : p.recipePerCount === 1 ? p.recipeUnit : `${p.recipeUnit}s`;
  const countUnit = p.countUnit === 'each' ? 'item' : p.countUnit;
  return `${p.recipePerCount.toLocaleString('en-GB')} ${unit} a ${countUnit}`;
}

/**
 * Pack-size changes BFL has made under a new supplier code. The units table
 * flags every product they affect. Coronation Mayo is Pret's own example:
 * its export name already reads "(Chef Special, new pack size)".
 */
export type PackChange = {
  productId: string;
  oldCode: string;
  newCode: string;
  oldPack: string;
  newPack: string;
  /** Recipe units per count unit after the change. */
  newRecipePerCount: number;
  newCountUnit: string;
  effectiveFrom: string;
  /** What breaks if nobody updates the table. */
  impact: string;
};

export const PACK_CHANGES: PackChange[] = [
  {
    productId: 'pret-coronation-mayo-chef-special-new-pack-size',
    oldCode: 'Coronation Mayo (Chef Special)',
    newCode: 'Coronation Mayo (Chef Special, new pack size)',
    oldPack: 'case of 6 × 1kg tubs',
    newPack: 'case of 4 × 2.5kg tubs',
    newRecipePerCount: 2500,
    newCountUnit: 'tub',
    effectiveFrom: 'Mon 16 Nov',
    impact: 'Counts in tubs would read 2.5 times too low, and the Chef Special recipe would cost at 1kg a tub.',
  },
  {
    productId: 'pret-cucumbers',
    oldCode: 'Cucumbers',
    newCode: 'Cucumbers (pack of 2)',
    oldPack: 'pack of 3',
    newPack: 'pack of 2',
    newRecipePerCount: 350,
    newCountUnit: 'each',
    effectiveFrom: 'Substitution on Thu 12 Nov delivery',
    impact: 'Ordering by the pack would arrive a third short unless the suggestion rounds to packs of 2.',
  },
];

export function packChangeFor(productId: string): PackChange | undefined {
  return PACK_CHANGES.find((c) => c.productId === productId);
}
