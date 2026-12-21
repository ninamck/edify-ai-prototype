'use client';

import { useMemo } from 'react';
import { readPretState, usePretState, writePretState } from '@/components/Pret/pretStore';

/**
 * Shelf-life labels printed at the bench for an ingredient taken out of its
 * original pack. The person enters the manufacturer's date from that pack;
 * the printer holds each ingredient's shelf life and works out the use-by.
 */
export type PackIngredient = { id: string; name: string };

export type ShelfLifeLabel = {
  id: string;
  siteId: string;
  benchId: string;
  ingredientId: string;
  ingredientName: string;
  /** yyyy-mm-dd, from the original pack. */
  manufacturedOn: string;
  qty: number;
  at: string;
};

const KEY = 'shelf-life-labels';
const NONE: ShelfLifeLabel[] = [];

/** Latest label per ingredient printed at this bench. */
export function useLastShelfLifeLabels(siteId: string, benchId: string) {
  const [labels] = usePretState<ShelfLifeLabel[]>(KEY, NONE);
  return useMemo(() => {
    const last = new Map<string, ShelfLifeLabel>();
    for (const l of labels) if (l.siteId === siteId && l.benchId === benchId) last.set(l.ingredientId, l);
    return last;
  }, [labels, siteId, benchId]);
}

export function recordShelfLifeLabel(label: Omit<ShelfLifeLabel, 'id' | 'at'>) {
  const at = new Date().toISOString();
  writePretState(KEY, [...readPretState(KEY, NONE), { ...label, id: `${label.ingredientId}-${at}`, at }]);
}

/** "19 Dec" */
export function formatDayMonth(isoDate: string) {
  return new Date(`${isoDate}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
