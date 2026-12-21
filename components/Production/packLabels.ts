'use client';

import { useMemo } from 'react';
import { readPretState, usePretState, writePretState } from '@/components/Pret/pretStore';

/**
 * Weigh-up labels printed at the bench for an opened pack. The amount is
 * what the person weighed as left in the pack, not the recipe quantity;
 * planned weigh-ups for the next day print from the run sheet instead.
 */
export type PackUnit = 'g' | 'ml' | 'unit';

export type PackIngredient = { id: string; name: string; unit: PackUnit };

export type PackLabel = {
  id: string;
  siteId: string;
  benchId: string;
  ingredientId: string;
  ingredientName: string;
  left: number;
  unit: PackUnit;
  at: string;
};

const KEY = 'pack-labels';
const NONE: PackLabel[] = [];

/** Latest label per ingredient printed at this bench. */
export function useLastPackLabels(siteId: string, benchId: string) {
  const [labels] = usePretState<PackLabel[]>(KEY, NONE);
  return useMemo(() => {
    const last = new Map<string, PackLabel>();
    for (const l of labels) if (l.siteId === siteId && l.benchId === benchId) last.set(l.ingredientId, l);
    return last;
  }, [labels, siteId, benchId]);
}

export function recordPackLabel(label: Omit<PackLabel, 'id' | 'at'>) {
  const at = new Date().toISOString();
  writePretState(KEY, [...readPretState(KEY, NONE), { ...label, id: `${label.ingredientId}-${at}`, at }]);
}

export function formatPackAmount(n: number, unit: PackUnit) {
  if (unit === 'unit') return `${n} pcs`;
  if (n >= 1000) return `${(n / 1000).toLocaleString('en-GB', { maximumFractionDigits: 2 })}${unit === 'g' ? 'kg' : 'L'}`;
  return `${n.toLocaleString('en-GB')}${unit}`;
}
