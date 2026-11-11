/**
 * Franchise area — types + seed fixtures for the demo "group view".
 *
 * Models a franchisor (the GROUP) that sits above several franchises of the
 * same Pret A Manger brand — different regional operators (London, the
 * South West, and a single US outpost in New York), each its own "instance"
 * of Edify. Each franchise owns its own stores, but they all draw from one
 * shared group library (recipes / suppliers / products). Production + CPU
 * sharing is roadmap.
 *
 * Pure data only — no React imports — so it can be consumed by the
 * FranchiseContext, the top-bar switcher, and the /franchise overview.
 *
 * Demo-only: metrics are static illustrative values, not real aggregates.
 */

import { ALL_LIBRARY_RECIPES } from '@/components/Recipe/libraryFixtures';
import { SEED_SUPPLIERS, SEED_MASTER_PRODUCTS } from '@/components/Suppliers/fixtures';

export type FranchiseStore = {
  id: string;
  name: string;
  location: string;
  /**
   * When set, selecting this single store drops the franchise admin into
   * that store's normal view by driving `ActiveSiteContext`. Only the
   * Pret brand maps to the real persona sites today; the other brands
   * are visual-only fixtures for the demo.
   */
  activeSiteId?: string;
  needsAttention?: boolean;
};

export type FranchiseMetrics = {
  /** Pre-formatted, brand-local currency string (e.g. "£6.4k"). */
  salesToday: string;
  storesNeedingAttention: number;
};

export type Franchise = {
  id: string;
  /** Each franchise is a regional operator of the shared Pret brand. */
  name: string;
  /** Short avatar label (region code) so same-brand cards stay distinct. */
  code?: string;
  tagline: string;
  /** Brand colour used for the avatar / accents on the overview + switcher. */
  brandColor: string;
  category: string;
  stores: FranchiseStore[];
  metrics: FranchiseMetrics;
  /** Whether this franchise draws from the shared group library. */
  sharesLibrary: boolean;
};

export type FranchiseGroup = {
  id: string;
  name: string;
  franchises: Franchise[];
};

export const FRANCHISES: Franchise[] = [
  {
    id: 'fitzroy-london',
    name: 'Pret A Manger — London',
    code: 'LDN',
    tagline: 'Flagship London franchise',
    brandColor: '#2F5D50',
    category: 'Coffee & bakery',
    sharesLibrary: true,
    metrics: { salesToday: '£6.4k', storesNeedingAttention: 1 },
    stores: [
      {
        id: 'fitzroy-espresso',
        name: 'Pret Victoria Hub',
        location: 'London Central · Hub kitchen',
        activeSiteId: 'fitzroy-espresso',
      },
      {
        id: 'fitzroy-kings-cross',
        name: "Pret King's Cross",
        location: "London · King's Cross",
        activeSiteId: 'fitzroy-kings-cross',
      },
      {
        id: 'fitzroy-heathrow',
        name: 'Pret Heathrow T5',
        location: 'Heathrow T5 · Airport',
        activeSiteId: 'fitzroy-heathrow',
        needsAttention: true,
      },
      {
        id: 'fitzroy-gatwick',
        name: 'Pret Gatwick Hub',
        location: 'Gatwick · Airport',
        activeSiteId: 'fitzroy-gatwick',
      },
      {
        id: 'fitzroy-islington',
        name: 'Pret Islington',
        location: 'London · Islington',
        activeSiteId: 'fitzroy-islington',
      },
    ],
  },
  {
    id: 'fitzroy-south-west',
    name: 'Pret A Manger — South West',
    code: 'SW',
    tagline: 'South West England franchise',
    brandColor: '#3E7C68',
    category: 'Coffee & bakery',
    sharesLibrary: true,
    metrics: { salesToday: '£3.8k', storesNeedingAttention: 1 },
    stores: [
      { id: 'fitzroy-bristol', name: 'Pret Bristol', location: 'Bristol · Clifton' },
      { id: 'fitzroy-bath', name: 'Pret Bath', location: 'Bath · City centre', needsAttention: true },
      { id: 'fitzroy-cardiff', name: 'Pret Cardiff', location: 'Cardiff · The Hayes' },
      { id: 'fitzroy-exeter', name: 'Pret Exeter', location: 'Exeter · High Street' },
    ],
  },
  {
    id: 'fitzroy-us',
    name: 'Pret A Manger — New York',
    code: 'NYC',
    tagline: 'US franchise · first overseas store',
    brandColor: '#225B7A',
    category: 'Coffee & bakery',
    sharesLibrary: true,
    metrics: { salesToday: '$11.6k', storesNeedingAttention: 1 },
    stores: [
      { id: 'fitzroy-new-york', name: 'Pret SoHo', location: 'New York · SoHo, Manhattan' },
      { id: 'fitzroy-ny-midtown', name: 'Pret Midtown', location: 'New York · Midtown, Manhattan' },
      { id: 'fitzroy-ny-williamsburg', name: 'Pret Williamsburg', location: 'New York · Williamsburg, Brooklyn', needsAttention: true },
      { id: 'fitzroy-ny-upper-west', name: 'Pret Upper West Side', location: 'New York · Upper West Side, Manhattan' },
      { id: 'fitzroy-ny-jfk', name: 'Pret JFK', location: 'New York · JFK Airport, Terminal 4' },
    ],
  },
];

export const FRANCHISE_GROUP: FranchiseGroup = {
  id: 'fitzroy-group',
  name: 'Pret A Manger',
  franchises: FRANCHISES,
};

/** Total store count across every franchise in the group. */
export const TOTAL_STORE_COUNT: number = FRANCHISES.reduce(
  (n, f) => n + f.stores.length,
  0,
);

export type SharedLibraryCounts = {
  recipes: number;
  suppliers: number;
  products: number;
};

/**
 * Counts for the "Shared across the group" tiles, drawn from the same
 * fixtures the rest of the app renders so the numbers line up with the
 * recipes / suppliers screens the demo links into.
 */
export const SHARED_LIBRARY_COUNTS: SharedLibraryCounts = {
  recipes: ALL_LIBRARY_RECIPES.length,
  suppliers: SEED_SUPPLIERS.length,
  products: SEED_MASTER_PRODUCTS.length,
};

export function getFranchise(id: string): Franchise | undefined {
  return FRANCHISES.find((f) => f.id === id);
}

export function getFranchiseStore(
  storeId: string,
): { franchise: Franchise; store: FranchiseStore } | undefined {
  for (const franchise of FRANCHISES) {
    const store = franchise.stores.find((s) => s.id === storeId);
    if (store) return { franchise, store };
  }
  return undefined;
}
