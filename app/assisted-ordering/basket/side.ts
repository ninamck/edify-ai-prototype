import { PRET_CATALOGUE } from '@/components/Pret/pretCatalogue';
import type { PretCatalogueItem } from '@/components/Pret/pretCatalogueTypes';

/** Front of house sells and serves at the counter; back of house is the kitchen. Still one order to the supplier. */
export type Side = 'front' | 'back';
export type SideView = 'all' | Side;

export const SIDE_LABEL: Record<Side, string> = { front: 'Front of house', back: 'Back of house' };
export const SIDES: Side[] = ['front', 'back'];

/** Frozen bake-off lines are bought in to sell, but the kitchen bakes them, so they sit back of house until Pret say otherwise. */
function sideOfItem(item: PretCatalogueItem): Side {
  switch (item.kind) {
    case 'drink':
    case 'coffee-bar':
      return 'front';
    case 'bought-to-sell':
      return item.area === 'Freezer' ? 'back' : 'front';
    case 'packaging':
      return item.area === 'Front counter' ? 'front' : 'back';
    default:
      return 'back';
  }
}

const SIDE_BY_PRODUCT = new Map(PRET_CATALOGUE.map((item) => [item.id, sideOfItem(item)]));

/** Undefined for products outside Pret's catalogue, which don't split. */
export function sideOf(productId: string): Side | undefined {
  return SIDE_BY_PRODUCT.get(productId);
}
