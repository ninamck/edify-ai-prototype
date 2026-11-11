import { DEMO_TODAY, dayOffset, dayOfWeek, forecastFor } from '@/components/Production/fixtures';

/**
 * The plain facts behind a forecast that Pret asked to see: sales on the
 * last three same weekdays, the comparable day last year, and whether the
 * product sold out (so the forecast is lifted for real demand, not for
 * what was made). Deterministic per product and shop so the numbers hold
 * still between visits.
 */

function hash(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i += 1) h = (h * 31 + input.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function jitter(seed: string, spread: number): number {
  return 1 + (((hash(seed) % 1000) / 1000) * 2 - 1) * spread;
}

const FULL_DAY: Record<string, string> = {
  Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday',
};

export function fullDayName(iso: string): string {
  return FULL_DAY[dayOfWeek(iso)];
}

export function shortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

export type SameWeekdaySale = { date: string; label: string; sold: number };

export function lastThreeSameWeekdays(siteId: string, skuId: string, date: string): SameWeekdaySale[] {
  const base = forecastFor(siteId, skuId, date)?.projectedUnits ?? 0;
  return [21, 14, 7].map(back => {
    const d = dayOffset(-back, date);
    return { date: d, label: `${dayOfWeek(d)} ${shortDate(d)}`, sold: Math.max(0, Math.round(base * jitter(`${siteId}|${skuId}|${d}`, 0.12))) };
  });
}

/** Named comparable days. Anything else compares to the same weekday a year ago. */
const NAMED_COMPARABLES: Record<string, { label: string; lift: number }> = {
  '2026-04-24': { label: 'Friday after Easter last year', lift: 1.08 },
  '2026-04-25': { label: 'Saturday of London Marathon weekend last year', lift: 0.82 },
  '2026-04-27': { label: 'Monday after the clocks went forward last year', lift: 0.97 },
};

export function comparableDay(siteId: string, skuId: string, date: string): { label: string; sold: number } {
  const base = forecastFor(siteId, skuId, date)?.projectedUnits ?? 0;
  const named = NAMED_COMPARABLES[date];
  const lastYear = dayOffset(-364, date);
  const lift = named?.lift ?? jitter(`${siteId}|${skuId}|${lastYear}`, 0.15);
  return {
    label: named ? `${named.label} (${shortDate(lastYear)})` : `Same ${fullDayName(date)} last year (${shortDate(lastYear)})`,
    sold: Math.max(0, Math.round(base * lift)),
  };
}

export type SoldOut = {
  date: string;
  at: string;
  made: number;
  sold: number;
  /** Units Edify added on top for the demand it couldn't see. */
  uplift: number;
};

/**
 * About one product in six sold out yesterday at a given shop. Sold equals
 * made on those days, so Edify estimates the demand it missed from the
 * hours left in the day.
 */
export function soldOutYesterday(siteId: string, skuId: string): SoldOut | null {
  const h = hash(`${siteId}|${skuId}|soldout`);
  if (h % 6 !== 0) return null;
  const date = dayOffset(-1, DEMO_TODAY);
  const made = forecastFor(siteId, skuId, date)?.projectedUnits ?? 0;
  if (made < 4) return null;
  const minutes = 11 * 60 + 10 + (h % 150);
  const at = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  const uplift = Math.max(1, Math.round(made * (0.1 + (h % 10) / 100)));
  return { date, at, made, sold: made, uplift };
}

/** Average of the last three same weekdays, for "About 15 on a Thursday". */
export function sameWeekdayAverage(sales: SameWeekdaySale[]): number {
  if (sales.length === 0) return 0;
  return Math.round(sales.reduce((s, x) => s + x.sold, 0) / sales.length);
}
