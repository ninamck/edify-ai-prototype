/**
 * Pret's three selling dayparts. Every screen that splits a day uses these
 * hours so the forecast, the Spoke order and the hourly view agree.
 */
export type Daypart = 'morning' | 'midday' | 'afternoon';

export const DAYPARTS: Record<Daypart, { label: string; short: string; hours: string }> = {
  morning: { label: 'Morning', short: 'Morning', hours: '06:00–11:00' },
  midday: { label: 'Midday', short: 'Midday', hours: '11:00–15:00' },
  afternoon: { label: 'Afternoon', short: 'Afternoon', hours: '15:00–19:00' },
};

export function daypartHours(p: Daypart): string {
  return DAYPARTS[p].hours;
}
