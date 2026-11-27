'use client';

import { useEffect, useMemo, useState } from 'react';
import { readPretState, usePretState } from './pretStore';

/**
 * Demo controls for ordering: the clock, who's in the order and what happened
 * to the last one. Not part of the product. Cleared by "Reset walkthrough".
 */

export type DemoClock = 'real' | 'morning' | 'near' | 'window' | 'after';
export type DemoLastOrder = 'acknowledged' | 'waiting' | 'failed' | 'reverted';

export type OrderingDemo = {
  clock: DemoClock;
  /** Someone else in the order: as the shop's sample data has it, always, or never. */
  coEditor: 'auto' | 'on' | 'off';
  /** Place the order as the shop manager, or as a team member whose big changes need approval. */
  orderAs: 'manager' | 'team';
  /** What happened to the last order, by shop. Missing means the shop's sample data. */
  lastOrder: Record<string, DemoLastOrder>;
  staleStock: boolean;
  /** Bumped to rebuild the order from saved state. */
  rebuild: number;
};

export const DEMO_SEED: OrderingDemo = { clock: 'real', coEditor: 'auto', orderAs: 'manager', lastOrder: {}, staleStock: false, rebuild: 0 };

export const DEMO_CLOCKS: { id: DemoClock; label: string; at?: [number, number] }[] = [
  { id: 'real', label: 'Real time' },
  { id: 'morning', label: 'Morning, 09:30', at: [9, 30] },
  { id: 'near', label: 'Cut-off close, 13:45', at: [13, 45] },
  { id: 'window', label: 'Support Centre check, 15:00', at: [15, 0] },
  { id: 'after', label: 'After cut-off, 18:00', at: [18, 0] },
];

export function useOrderingDemo() {
  return usePretState<OrderingDemo>('ordering-demo', DEMO_SEED);
}

export function readOrderingDemo(): OrderingDemo {
  return readPretState<OrderingDemo>('ordering-demo', DEMO_SEED);
}

/** Today at the demo time, or the real time. */
export function demoNow(real: Date, clock: DemoClock): Date {
  const at = DEMO_CLOCKS.find((c) => c.id === clock)?.at;
  if (!at) return real;
  const d = new Date(real);
  d.setHours(at[0], at[1], 0, 0);
  return d;
}

/** When something happens, on the demo clock, so saves and sends land on the right side of cut-off. */
export function stampNow(): Date {
  return demoNow(new Date(), readOrderingDemo().clock);
}

/** The clock for ordering screens: null until mounted, refreshed every 30 seconds, pinned when the demo sets a time. */
export function useDemoNow(): Date | null {
  const [real, setReal] = useState<Date | null>(null);
  const [demo] = useOrderingDemo();
  useEffect(() => {
    const tick = () => setReal(new Date());
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);
  return useMemo(() => (real ? demoNow(real, demo.clock) : null), [real, demo.clock]);
}
