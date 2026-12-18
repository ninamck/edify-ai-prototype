'use client';

import { useCallback } from 'react';
import { cashShop } from './cashFixtures';
import { useCashAudience, type CashAudience } from './cashOperators';

/**
 * Kyle runs Dunkin' shops in New York and South Carolina, so the Dunkin set-up
 * renames the demo shops to five of his real stores, the same numbers guest
 * feedback uses. The ids stay the same so every fixture keeps
 * working; only what people read changes.
 */
export const DUNKIN_SHOPS: Record<string, { name: string; caption: string }> = {
  'all-sites': { name: 'All shops', caption: 'Every shop in the district' },
  'fitzroy-espresso': { name: 'Bronx #340462', caption: 'Drive-thru · Bronx, NY' },
  'fitzroy-kings-cross': { name: 'Yonkers #332974', caption: 'Drive-thru · Yonkers, NY' },
  'fitzroy-heathrow': { name: 'White Plains #302692', caption: 'Walk-in · White Plains, NY' },
  'fitzroy-gatwick': { name: 'Greenville #302065', caption: 'Drive-thru · Greenville, SC' },
  'fitzroy-islington': { name: 'Irmo #358804', caption: 'Drive-thru · Irmo, SC' },
};

/** Turtle Bay: Caribbean restaurants with bars, in UK cities. */
const TURTLE_BAY_SHOPS: Record<string, { name: string; caption: string }> = {
  'all-sites': { name: 'All restaurants', caption: 'Every Turtle Bay' },
  'fitzroy-espresso': { name: 'Turtle Bay Birmingham', caption: 'Restaurant and bar · Birmingham' },
  'fitzroy-kings-cross': { name: 'Turtle Bay Manchester', caption: 'Restaurant and bar · Manchester' },
  'fitzroy-heathrow': { name: 'Turtle Bay Leeds', caption: 'Restaurant and bar · Leeds' },
  'fitzroy-gatwick': { name: 'Turtle Bay Bristol', caption: 'Restaurant and bar · Bristol' },
  'fitzroy-islington': { name: 'Turtle Bay Brixton', caption: 'Restaurant and bar · Brixton' },
};

/** Customers whose demo shops are renamed to their own. */
export const RENAMED_SHOPS: Partial<Record<CashAudience, Record<string, { name: string; caption: string }>>> = {
  dunkin: DUNKIN_SHOPS,
  turtle: TURTLE_BAY_SHOPS,
};

export function shopName(siteId: string, audience: CashAudience, fallback?: string): string {
  return RENAMED_SHOPS[audience]?.[siteId]?.name ?? fallback ?? cashShop(siteId)?.name ?? siteId;
}

export function shopCaption(siteId: string, audience: CashAudience, fallback: string): string {
  return RENAMED_SHOPS[audience]?.[siteId]?.caption ?? fallback;
}

/** Name lookup that follows the demo switch. */
export function useShopName(): (siteId: string, fallback?: string) => string {
  const [audience] = useCashAudience();
  return useCallback((siteId: string, fallback?: string) => shopName(siteId, audience, fallback), [audience]);
}
