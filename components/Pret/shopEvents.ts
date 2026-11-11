'use client';

import { useMemo } from 'react';
import { DEMO_TODAY, dayOffset } from '@/components/Production/fixtures';
import { usePretState } from './pretStore';

/**
 * An event or closure that moves demand at one or more shops. Support
 * Centre or the shop adds it once; it shows up in "Why this number?" for
 * every product on those days instead of living in a free-text note.
 */
export type ShopEvent = {
  id: string;
  kind: 'event' | 'closure';
  name: string;
  /** Production site ids. Empty when the event is set by postcode. */
  siteIds: string[];
  postcode?: string;
  from: string;
  to: string;
  /** Expected change in demand, e.g. 40 for +40%, -100 for a full closure. */
  effectPct: number;
  addedBy: string;
};

const SEED: ShopEvent[] = [
  {
    id: 'ev-emirates', kind: 'event', name: 'Arsenal v Chelsea at the Emirates',
    siteIds: ['site-spoke-south'], from: dayOffset(2, DEMO_TODAY), to: dayOffset(2, DEMO_TODAY),
    effectPct: 25, addedBy: 'Priya Shah, Shop manager',
  },
  {
    id: 'ev-victoria-works', kind: 'closure', name: 'Victoria station entrance closed for works',
    siteIds: ['hub-central'], from: dayOffset(4, DEMO_TODAY), to: dayOffset(6, DEMO_TODAY),
    effectPct: -20, addedBy: 'Leah Morgan, Support Centre',
  },
  {
    id: 'ev-ec2-marathon', kind: 'event', name: 'London Marathon road closures',
    siteIds: [], postcode: 'E1', from: dayOffset(3, DEMO_TODAY), to: dayOffset(3, DEMO_TODAY),
    effectPct: -35, addedBy: 'Leah Morgan, Support Centre',
  },
];

/** Which postcode districts each shop sits in, for postcode-wide events. */
export const SHOP_POSTCODES: Record<string, string> = {
  'hub-central': 'SW1',
  'site-spoke-south': 'N1',
  'site-spoke-east': 'E1',
  'site-spoke-west': 'W11',
  'site-hybrid-airport': 'TW6',
  'site-hybrid-hub-gatwick': 'RH6',
  'site-standalone-north': 'N1',
};

export function useShopEvents() {
  const [list, setList] = usePretState<ShopEvent[]>('shop-events', SEED);
  return useMemo(() => ({
    list,
    add: (ev: ShopEvent) => setList(prev => [...prev, ev]),
    remove: (id: string) => setList(prev => prev.filter(e => e.id !== id)),
    on: (siteId: string, date: string) => eventsOn(list, siteId, date),
  }), [list, setList]);
}

export function eventsOn(list: ShopEvent[], siteId: string, date: string): ShopEvent[] {
  const postcode = SHOP_POSTCODES[siteId];
  return list.filter(e =>
    date >= e.from && date <= e.to &&
    (e.siteIds.includes(siteId) || (!!e.postcode && !!postcode && e.postcode === postcode)),
  );
}
