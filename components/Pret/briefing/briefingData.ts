import { compareDay, forwardTotalsFor, type Phase } from '@/components/Forecast/economics';
import { DEMO_TODAY, dayOffset } from '@/components/Production/fixtures';
import { PRODUCTION_SITE } from '@/components/Pret/tasks/taskStore';
import { TASK_SHOPS } from '@/components/Pret/tasks/teams';

/**
 * Demo data for the morning briefings. Deliveries are a snapshot: each
 * briefing is prepared at a fixed time, so the same story reads the same
 * whenever the walkthrough runs. Sales come from the forecast fixtures,
 * which run on their own demo day.
 */

export type DeliveryStatus = 'arrived' | 'short' | 'late' | 'missing' | 'due';

export const DELIVERY_STATUS_LABEL: Record<DeliveryStatus, string> = {
  arrived: 'Arrived',
  short: 'Arrived short',
  late: 'Arrived late',
  missing: 'Not arrived',
  due: 'Still to come',
};

export type DeliveryDrop = {
  id: string;
  siteId: string;
  from: string;
  what: string;
  window: [string, string];
  /** As at the Support Centre briefing, 08:00. */
  status: DeliveryStatus;
  arrivedAt?: string;
  short?: { items: number; lines: string[] };
  note?: string;
  /** When a drop missing at 08:00 finally turned up. */
  cameAt?: string;
};

export const DELIVERIES: DeliveryDrop[] = [
  { id: 'vh-bid', siteId: 'fitzroy-espresso', from: 'Bidfood', what: 'Ambient', window: ['04:00', '05:00'], status: 'arrived', arrivedAt: '04:41' },
  { id: 'vh-fd', siteId: 'fitzroy-espresso', from: 'Fresh Direct', what: 'Produce', window: ['04:30', '05:30'], status: 'arrived', arrivedAt: '05:20' },
  { id: 'vh-arla', siteId: 'fitzroy-espresso', from: 'Arla', what: 'Dairy', window: ['05:00', '06:00'], status: 'short', arrivedAt: '05:55', short: { items: 16, lines: ['Semi-skimmed milk 2L, 8 of 20', 'Oat milk 1L, 8 of 12'] } },
  { id: 'kx-hub1', siteId: 'fitzroy-kings-cross', from: 'Victoria Hub', what: 'Hub run 1', window: ['05:00', '05:30'], status: 'arrived', arrivedAt: '05:18' },
  { id: 'kx-bid', siteId: 'fitzroy-kings-cross', from: 'Bidfood', what: 'Ambient', window: ['05:00', '06:00'], status: 'missing', note: 'No update from Bidfood', cameAt: '09:10' },
  { id: 'kx-hub2', siteId: 'fitzroy-kings-cross', from: 'Victoria Hub', what: 'Hub run 2', window: ['10:30', '11:00'], status: 'due' },
  { id: 'hr-hub1', siteId: 'fitzroy-heathrow', from: 'Gatwick Hub', what: 'Hub run 1', window: ['04:00', '04:30'], status: 'arrived', arrivedAt: '04:22' },
  { id: 'hr-fd', siteId: 'fitzroy-heathrow', from: 'Fresh Direct', what: 'Produce', window: ['06:00', '07:00'], status: 'late', arrivedAt: '07:38' },
  { id: 'hr-hub2', siteId: 'fitzroy-heathrow', from: 'Gatwick Hub', what: 'Hub run 2', window: ['11:00', '11:30'], status: 'due' },
  { id: 'is-hub1', siteId: 'fitzroy-islington', from: 'Victoria Hub', what: 'Hub run 1', window: ['06:00', '06:30'], status: 'short', arrivedAt: '06:24', short: { items: 18, lines: ['Classic Super Club, 9 of 24', 'Tuna Mayo Baguette, 5 of 12', 'Egg & Cress, 3 of 10', 'Fruit pots, 1 of 8'] } },
  { id: 'is-arla', siteId: 'fitzroy-islington', from: 'Arla', what: 'Dairy', window: ['07:30', '08:30'], status: 'due' },
  { id: 'gw-bid', siteId: 'fitzroy-gatwick', from: 'Bidfood', what: 'Ambient', window: ['03:30', '04:30'], status: 'arrived', arrivedAt: '04:05' },
  { id: 'gw-fd', siteId: 'fitzroy-gatwick', from: 'Fresh Direct', what: 'Produce', window: ['04:00', '05:00'], status: 'missing', note: 'Driver says 09:30', cameAt: '09:35' },
  { id: 'gw-arla', siteId: 'fitzroy-gatwick', from: 'Arla', what: 'Dairy', window: ['04:30', '05:30'], status: 'arrived', arrivedAt: '05:02' },
];

export const deliveriesAt = (siteId: string) => DELIVERIES.filter(d => d.siteId === siteId);

/** How a drop stood at a time of day. Drops still to come after 08:00 arrive on time. */
export function statusAt(d: DeliveryDrop, at: string): DeliveryStatus {
  if (d.arrivedAt && d.arrivedAt <= at) return d.status;
  if (d.status === 'due') return d.window[1] <= at ? 'arrived' : 'due';
  if (d.cameAt && d.cameAt <= at) return 'late';
  return d.window[1] <= at ? 'missing' : 'due';
}

/** When a drop arrived, if it has by then. */
export function arrivedBy(d: DeliveryDrop, at: string): string | null {
  const s = statusAt(d, at);
  if (s === 'due' || s === 'missing') return null;
  if (d.arrivedAt ?? d.cameAt) return (d.arrivedAt ?? d.cameAt)!;
  const mid = (toMin(d.window[0]) + toMin(d.window[1])) / 2;
  return `${String(Math.floor(mid / 60)).padStart(2, '0')}:${String(mid % 60).padStart(2, '0')}`;
}

const toMin = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));

export function countByStatus(drops: DeliveryDrop[]): Record<DeliveryStatus, number> {
  const out: Record<DeliveryStatus, number> = { arrived: 0, short: 0, late: 0, missing: 0, due: 0 };
  for (const d of drops) out[d.status] += 1;
  return out;
}

/** Share of drops that arrived on time and in full, each week, oldest first. */
export const SUPPLIER_ON_TIME: { supplier: string; weeks: number[] }[] = [
  { supplier: 'Fresh Direct', weeks: [97, 95, 88, 81] },
  { supplier: 'Bidfood', weeks: [94, 95, 93, 92] },
  { supplier: 'Arla', weeks: [98, 99, 97, 96] },
  { supplier: 'Hub runs', weeks: [99, 98, 99, 97] },
];

/** Yesterday's waste as a share of sales, from the waste log. */
export const WASTE_PCT: Record<string, number> = {
  'fitzroy-espresso': 4.1,
  'fitzroy-kings-cross': 6.8,
  'fitzroy-heathrow': 3.2,
  'fitzroy-islington': 5.5,
  'fitzroy-gatwick': 3.9,
};

export const ESTATE_WASTE_PCT = Object.values(WASTE_PCT).reduce((a, b) => a + b, 0) / Object.values(WASTE_PCT).length;

// ── Sales against forecast ──────────────────────────────────────────

export type SalesDay = { forecast: number; actual: number };

/**
 * The forecast fixtures are close to perfect, which makes a dull briefing.
 * Yesterday's actuals are set against them by these amounts instead, so
 * King's Cross's low sales line up with its high waste.
 */
const SALES_OFF_PCT: Record<string, number> = {
  'fitzroy-espresso': -2.1,
  'fitzroy-kings-cross': -9.4,
  'fitzroy-heathrow': 4.2,
  'fitzroy-islington': 1.3,
  'fitzroy-gatwick': 2.6,
};

/** The estate against forecast on earlier days, by days back. */
const ESTATE_OFF_PCT: Record<number, number> = { 2: 1.8, 3: -0.9, 4: 2.4, 5: -3.1, 6: 0.6, 7: 1.2 };

function forecastOn(siteId: string, date: string): number {
  const prod = PRODUCTION_SITE[siteId];
  return prod ? compareDay(prod, date).soFar.forecast.revenue : 0;
}

export const pctOff = (s: SalesDay) => (s.forecast > 0 ? ((s.actual - s.forecast) / s.forecast) * 100 : 0);

export function yesterdaySales(siteId: string): SalesDay {
  const forecast = forecastOn(siteId, dayOffset(-1, DEMO_TODAY));
  return { forecast, actual: forecast * (1 + (SALES_OFF_PCT[siteId] ?? 0) / 100) };
}

export function estateSales(daysBack: number): SalesDay {
  if (daysBack === 1) {
    return TASK_SHOPS.reduce(
      (sum, s) => {
        const d = yesterdaySales(s.siteId);
        return { forecast: sum.forecast + d.forecast, actual: sum.actual + d.actual };
      },
      { forecast: 0, actual: 0 },
    );
  }
  const forecast = TASK_SHOPS.reduce((n, s) => n + forecastOn(s.siteId, dayOffset(-daysBack, DEMO_TODAY)), 0);
  return { forecast, actual: forecast * (1 + (ESTATE_OFF_PCT[daysBack] ?? 0) / 100) };
}

export function todayForecast(siteId: string): { total: number; byPhase: Record<Phase, number> } {
  const prod = PRODUCTION_SITE[siteId];
  if (!prod) return { total: 0, byPhase: { morning: 0, midday: 0, afternoon: 0 } };
  const t = forwardTotalsFor(prod, DEMO_TODAY);
  return { total: t.revenue, byPhase: { morning: t.byPhase.morning.revenue, midday: t.byPhase.midday.revenue, afternoon: t.byPhase.afternoon.revenue } };
}

export const gbp = (n: number) => `£${Math.round(n).toLocaleString('en-GB')}`;
export function signedPct(n: number, dp = 0): string {
  const r = Number(n.toFixed(dp));
  return `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(r).toFixed(dp)}%`;
}
