import { useCallback } from 'react';
import { usePretState } from './pretStore';

/** Where the cash day starts on the demo clock. Time keeps running from there. */
export type CashClock = 'real' | 'opening' | 'morning' | 'afternoon' | 'close';

export const CASH_CLOCKS: { id: CashClock; label: string; hint: string }[] = [
  { id: 'real', label: 'Real time', hint: 'This computer' },
  { id: 'opening', label: 'Opening', hint: 'Just after opening' },
  { id: 'morning', label: 'Mid-morning', hint: '10:30' },
  { id: 'afternoon', label: 'Afternoon', hint: '14:10' },
  { id: 'close', label: 'After close', hint: 'Tills closed, Z-read in' },
];

type Hours = { open: string; close: string };
type Stored = { clock: CashClock; setAt: number };

const SEED: Stored = { clock: 'real', setAt: 0 };
/** After this long the demo clock starts again from its preset, so a clock left on overnight doesn't drift into tomorrow. */
const MAX_RUN_MS = 12 * 60 * 60 * 1000;

let active: Stored = SEED;
let hours: Hours | null = null;

const toMinute = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

function startMinute(clock: CashClock, h: Hours | null): number | null {
  if (clock === 'opening') return toMinute(h?.open ?? '06:30') + 10;
  if (clock === 'morning') return 10 * 60 + 30;
  if (clock === 'afternoon') return 14 * 60 + 10;
  if (clock === 'close') return toMinute(h?.close ?? '22:00') + 20;
  return null;
}

/** Now, on the cash demo clock. Real time unless a demo clock is set. */
export function cashNow(): Date {
  const real = new Date();
  const start = startMinute(active.clock, hours);
  if (start === null) return real;
  const ran = real.getTime() - active.setAt;
  const d = new Date(real);
  d.setHours(0, start, 0, 0);
  return new Date(d.getTime() + (ran >= 0 && ran < MAX_RUN_MS ? ran : 0));
}

function sync(stored: Stored, shopHours: Hours | null | undefined) {
  active = stored;
  if (shopHours !== undefined) hours = shopHours;
}

/**
 * Reads the demo clock and points `cashNow` at it. Call it at the top of any
 * screen that reads the time; pass the shop's hours so Opening and After close
 * follow that shop. The first render uses real time, matching the server.
 */
export function useCashClock(shopHours?: Hours | null): [CashClock, (clock: CashClock) => void] {
  const [stored, setStored] = usePretState<Stored>('cash-clock', SEED);
  sync(stored, shopHours);
  const setClock = useCallback((clock: CashClock) => setStored({ clock, setAt: Date.now() }), [setStored]);
  return [stored.clock, setClock];
}
