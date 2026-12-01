'use client';

import { useMemo } from 'react';
import { DEMO_TODAY, dayOffset } from '@/components/Production/fixtures';
import { usePretState } from './pretStore';

/**
 * A manager's change to Edify's forecast for one product, shop and day.
 * Edify's figure is kept beside it so the plan, the order and the result
 * can all show "Edify 24, you 30, because of the event".
 */
export type ForecastAdjustment = {
  siteId: string;
  skuId: string;
  recipeName: string;
  date: string;
  edify: number;
  value: number;
  reason: string;
  note?: string;
  by: string;
  role: string;
  /** ISO timestamp. */
  at: string;
  /** Made after the Hub's cut-off, so it reached the Hub as a late change. */
  afterCutoff?: boolean;
  /** Set for every shop at once from the All shops view. */
  estate?: boolean;
};

/**
 * Fixed lists, no free text, so every change can be counted and fed back
 * to the forecast. The list shown follows the direction of the change.
 * Shared by product changes and whole-day changes.
 */
export const RAISE_REASONS = [
  'Event nearby',
  'Sold out early last time',
  'Sales running ahead lately',
  'Warm, sunny weather',
  'Offices busier',
  'Promotion or new range',
  'Holiday or tourist crowds',
  'Shop nearby closed',
  'Diversion bringing people past us',
  'Large order booked',
] as const;

export const LOWER_REASONS = [
  'Closure or roadworks',
  'Strike or travel disruption',
  'Too much waste last time',
  'Sales running behind lately',
  'Cold or wet weather',
  'Offices quiet',
] as const;

/** Support Centre reviews these each week to find what the lists are missing. */
export const NONE_OF_THESE = 'None of these';

export function reasonsFor(edify: number, value: number): readonly string[] {
  return [...(value >= edify ? RAISE_REASONS : LOWER_REASONS), NONE_OF_THESE];
}

/**
 * A manager's change to Edify's whole-day revenue forecast for one shop
 * and day. Every product moves by `value / edify`; product changes sit
 * on top.
 */
export type DayForecastChange = {
  siteId: string;
  date: string;
  /** Edify's revenue forecast, £. */
  edify: number;
  /** The manager's revenue forecast, £. */
  value: number;
  reason: string;
  by: string;
  role: string;
  /** ISO timestamp. */
  at: string;
  /** Set for every shop at once from the All shops view. */
  estate?: boolean;
};

const NO_DAY_CHANGES: DayForecastChange[] = [];

export function useDayForecastChanges() {
  const [list, setList] = usePretState<DayForecastChange[]>('forecast-day-changes', NO_DAY_CHANGES);
  return useMemo(() => {
    const same = (a: DayForecastChange, siteId: string, date: string) => a.siteId === siteId && a.date === date;
    return {
      list,
      find: (siteId: string, date: string) => list.find(a => same(a, siteId, date)),
      forSite: (siteId: string) => list.filter(a => a.siteId === siteId),
      save: (change: DayForecastChange) =>
        setList(prev => [...prev.filter(a => !same(a, change.siteId, change.date)), change]),
      remove: (siteId: string, date: string) => setList(prev => prev.filter(a => !same(a, siteId, date))),
      saveMany: (changes: DayForecastChange[]) =>
        setList(prev => [...prev.filter(a => !changes.some(c => same(a, c.siteId, c.date))), ...changes]),
      removeEstate: (date: string) => setList(prev => prev.filter(a => !(a.estate && a.date === date))),
    };
  }, [list, setList]);
}

const YESTERDAY = dayOffset(-1, DEMO_TODAY);
const DAY_AFTER = dayOffset(2, DEMO_TODAY);

/**
 * Seeded so the Result tab has a change to judge and the Hub plan has a
 * late change to show before anyone has touched anything.
 */
const SEED: ForecastAdjustment[] = [
  {
    siteId: 'site-spoke-south', skuId: 'sku-croissant', recipeName: 'All-butter croissant', date: YESTERDAY,
    edify: 14, value: 17, reason: 'Event nearby', note: 'Conference at the British Library',
    by: 'Priya Shah', role: 'Shop manager', at: `${dayOffset(-2, DEMO_TODAY)}T11:05:00Z`,
  },
  {
    siteId: 'site-spoke-south', skuId: 'sku-egg-mayo-sandwich', recipeName: 'Egg mayo sandwich', date: YESTERDAY,
    edify: 26, value: 20, reason: 'Too much waste last time',
    by: 'Priya Shah', role: 'Shop manager', at: `${dayOffset(-2, DEMO_TODAY)}T11:08:00Z`,
  },
  {
    siteId: 'site-spoke-west', skuId: 'sku-croissant', recipeName: 'All-butter croissant', date: DEMO_TODAY,
    edify: 19, value: 25, reason: 'Event nearby', note: 'Portobello market moved to Thursday',
    by: 'Hannah Cole', role: 'Shop manager', at: `${YESTERDAY}T17:20:00Z`, afterCutoff: true,
  },
  {
    siteId: 'site-spoke-east', skuId: 'sku-club-sandwich', recipeName: 'Classic club sandwich', date: DEMO_TODAY,
    edify: 54, value: 44, reason: 'Closure or roadworks', note: 'Shoreditch High St entrance shut',
    by: 'Sam Reid', role: 'Shop manager', at: `${YESTERDAY}T18:02:00Z`, afterCutoff: true,
  },
  {
    siteId: 'site-spoke-south', skuId: 'sku-club-sandwich', recipeName: 'Classic club sandwich', date: DAY_AFTER,
    edify: 29, value: 35, reason: 'Event nearby', note: 'Emirates match, fans through the station',
    by: 'Priya Shah', role: 'Shop manager', at: `${DEMO_TODAY}T07:12:00Z`,
  },
];

export function adjustmentKey(skuId: string, date: string) {
  return `${skuId}|${date}`;
}

export function useForecastAdjustments() {
  const [list, setList] = usePretState<ForecastAdjustment[]>('forecast-adjustments', SEED);
  return useMemo(() => {
    const find = (siteId: string, skuId: string, date: string) =>
      list.find(a => a.siteId === siteId && a.skuId === skuId && a.date === date);
    return {
      list,
      find,
      forSite: (siteId: string) => list.filter(a => a.siteId === siteId),
      forDate: (date: string) => list.filter(a => a.date === date),
      save: (adj: ForecastAdjustment) =>
        setList(prev => [
          ...prev.filter(a => !(a.siteId === adj.siteId && a.skuId === adj.skuId && a.date === adj.date)),
          adj,
        ]),
      remove: (siteId: string, skuId: string, date: string) =>
        setList(prev => prev.filter(a => !(a.siteId === siteId && a.skuId === skuId && a.date === date))),
      saveMany: (adjs: ForecastAdjustment[]) =>
        setList(prev => [
          ...prev.filter(a => !adjs.some(n => n.siteId === a.siteId && n.skuId === a.skuId && n.date === a.date)),
          ...adjs,
        ]),
      removeEstate: (skuId: string, date: string) =>
        setList(prev => prev.filter(a => !(a.estate && a.skuId === skuId && a.date === date))),
    };
  }, [list, setList]);
}

export function formatAdjustedAt(iso: string): string {
  const d = new Date(iso);
  const day = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
  return `${day} at ${time}`;
}
