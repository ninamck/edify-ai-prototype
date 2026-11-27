import { buildHourlySalesByRecipe } from '@/components/Production/salesActuals';
import { DEMO_TODAY } from '@/components/Production/fixtures';
import { rushesAt, hm, toMin } from '@/components/Pret/dayplan/planner';
import { shopOf, teamAt } from '@/components/Pret/tasks/teams';
import { SUPPORT_CENTRE } from '@/components/Pret/people';

/**
 * Everything the staff room screen shows at one moment. Pure: the same clock
 * always gives the same screen. Sales come from the same store as the kitchen
 * TV, in items and percent only. The rota and the news are demo data.
 */

export const STAFF_SHOP = 'fitzroy-espresso';
const SALES_SITE = 'hub-central';
export const STAFF_ROOM_NAME = 'Victoria Hub team room';

// ── Placeholders for data the prototype doesn't have ────────────────

/** Open question: Pret's break rules. Stub: 30 minutes for any shift over 6 hours. */
const BREAK_AFTER_HOURS = 6;
const BREAK_MINUTES = 30;

export type StaffState = { clock: number };
export const SEED_STAFF_STATE: StaffState = { clock: 12 * 60 + 14 };

// ── Rota ────────────────────────────────────────────────────────────

export type Station = 'Kitchen' | 'Barista' | 'Front' | 'Lead';

type Person = { name: string; role: string; station: Station };

/**
 * Demo rota for Victoria Hub, Friday to Thursday like Pret's weeks. Tom, Grace
 * and Femi come from the shared team list, so today's shifts match the day
 * plan. null means a day off.
 */
const DEMO_COLLEAGUES: (Person & { week: (string | null)[] })[] = [
  { name: 'Ola Bankole', role: 'Team member', station: 'Kitchen', week: ['05:30-14:00', '05:30-14:00', null, null, '05:30-14:00', '05:30-14:00', '05:30-14:00'] },
  { name: 'Maya Costa', role: 'Team member', station: 'Barista', week: ['06:30-12:30', null, '06:30-15:00', '06:30-15:00', '06:30-15:00', null, '06:30-12:30'] },
  { name: 'Luca Romano', role: 'Team member', station: 'Front', week: ['10:00-18:30', '10:00-18:30', '10:00-18:30', null, null, '10:00-18:30', '10:00-18:30'] },
  { name: 'Hana Sato', role: 'Team member', station: 'Kitchen', week: [null, '07:00-15:30', '07:00-15:30', '07:00-15:30', '07:00-15:30', '07:00-15:30', null] },
  { name: 'Kwame Asante', role: 'Team member', station: 'Barista', week: ['13:00-19:30', '13:00-19:30', null, '13:00-19:30', '13:00-19:30', null, '13:00-19:30'] },
];

/** Days off for the shared team; on other days they work their usual shift. */
const SHARED_DAYS_OFF: Record<string, number[]> = { 'Tom Bailey': [2, 3], 'Grace Lin': [3, 4], 'Femi Adebayo': [1, 5] };
const SHARED_STATION: Record<string, Station> = { 'Hub kitchen leader': 'Lead', 'Shift lead': 'Lead', 'Team member': 'Front' };

export type RotaShift = { start: number; end: number; breakAt: number | null };
export type RotaRow = Person & { short: string; week: (RotaShift | null)[] };

const shortName = (name: string) => {
  const [first, last] = name.split(' ');
  return last ? `${first} ${last[0]}.` : first;
};

function parse(range: string | null, rushes: { from: number; to: number }[]): RotaShift | null {
  if (!range) return null;
  const [start, end] = range.split('-').map(toMin);
  if (end - start <= BREAK_AFTER_HOURS * 60) return { start, end, breakAt: null };
  let breakAt = Math.round((start + end) / 2 / 15) * 15;
  const rush = rushes.find(r => breakAt + BREAK_MINUTES > r.from && breakAt < r.to);
  if (rush) breakAt = rush.to + BREAK_MINUTES <= end - 60 ? rush.to : rush.from - BREAK_MINUTES;
  return { start, end, breakAt };
}

/** Index of today in Pret's Friday-start week: Friday is 0. */
export const todayIndex = (date = new Date()) => (date.getDay() + 2) % 7;

let rotaCache: RotaRow[] | undefined;

function rota(): RotaRow[] {
  if (rotaCache) return rotaCache;
  const rushes = rushesAt(STAFF_SHOP);
  const t = todayIndex();
  const shared: RotaRow[] = teamAt(STAFF_SHOP).map(m => ({
    name: m.name,
    short: shortName(m.name),
    role: m.role,
    station: SHARED_STATION[m.role] ?? 'Front',
    week: Array.from({ length: 7 }, (_, i) => (i !== t && SHARED_DAYS_OFF[m.name]?.includes(i) ? null : parse(m.shift, rushes))),
  }));
  const demo: RotaRow[] = DEMO_COLLEAGUES.map(p => ({ ...p, short: shortName(p.name), week: p.week.map(w => parse(w, rushes)) }));
  rotaCache = [...shared, ...demo];
  return rotaCache;
}

export type ShiftState = 'done' | 'on' | 'break' | 'later';

export type DayRow = { name: string; short: string; station: Station; shift: RotaShift; state: ShiftState };

export type RotaDay = {
  rows: DayRow[];
  onNow: number;
  /** The next person to start, if anyone. */
  next: { name: string; at: number } | null;
  /** First names of everyone off that day. */
  off: string[];
};

function stateAt(s: RotaShift, now: number): ShiftState {
  if (now >= s.end) return 'done';
  if (now < s.start) return 'later';
  if (s.breakAt != null && now >= s.breakAt && now < s.breakAt + BREAK_MINUTES) return 'break';
  return 'on';
}

/** One day of the rota. With no clock (tomorrow), every shift is still to come. */
function rotaDay(index: number, now: number | null): RotaDay {
  const all = rota();
  const rows = all
    .filter(r => r.week[index])
    .map(r => ({ name: r.name, short: r.short, station: r.station, shift: r.week[index]!, state: now == null ? ('later' as const) : stateAt(r.week[index]!, now) }))
    .sort((a, b) => a.shift.start - b.shift.start || a.shift.end - b.shift.end);
  const upcoming = rows.filter(r => r.state === 'later')[0];
  return {
    rows,
    onNow: rows.filter(r => r.state === 'on' || r.state === 'break').length,
    next: upcoming ? { name: upcoming.short.split(' ')[0], at: upcoming.shift.start } : null,
    off: all.filter(r => !r.week[index]).map(r => r.name.split(' ')[0]),
  };
}

/** Today and tomorrow share one time axis so their bars line up. */
function axis(days: RotaDay[]) {
  const shifts = days.flatMap(d => d.rows.map(r => r.shift));
  return {
    from: Math.floor(Math.min(...shifts.map(s => s.start)) / 60) * 60,
    to: Math.ceil(Math.max(...shifts.map(s => s.end)) / 60) * 60,
  };
}

export { BREAK_MINUTES };

// ── Sales, in items ─────────────────────────────────────────────────

export type ItemHour = { hour: number; forecast: number; actual: number | null; isCurrent: boolean };

export type ItemSales = {
  open: boolean;
  opensAt: number;
  sold: number;
  forecastSoFar: number;
  dayForecast: number;
  /** +8 means 8% ahead of forecast. */
  pct: number;
  hours: ItemHour[];
  /** The last full hour against its forecast. */
  lastHour: { hour: number; pct: number } | null;
  bestSeller: { name: string; sold: number } | null;
};

function itemSales(now: number): ItemSales {
  const data = buildHourlySalesByRecipe(SALES_SITE, DEMO_TODAY, hm(Math.min(now, 23 * 60 + 59)));
  const opensAt = toMin(shopOf(STAFF_SHOP)?.open ?? '06:30');
  const full = data.hourTotals.filter(h => h.isPast && !h.isCurrent && h.actual != null && h.forecast > 0);
  const last = full[full.length - 1];
  const best = [...data.rows].sort((a, b) => b.soldSoFar - a.soldSoFar)[0];
  return {
    open: now >= opensAt,
    opensAt,
    sold: data.totalSoldSoFar,
    forecastSoFar: data.totalForecastSoFar,
    dayForecast: data.totalForecastDay,
    pct: data.totalForecastSoFar > 0 ? ((data.totalSoldSoFar - data.totalForecastSoFar) / data.totalForecastSoFar) * 100 : 0,
    hours: data.hourTotals.map(h => ({ hour: h.hour, forecast: h.forecast, actual: h.actual, isCurrent: h.isCurrent })),
    lastHour: last ? { hour: last.hour, pct: ((last.actual! - last.forecast) / last.forecast) * 100 } : null,
    bestSeller: best && best.soldSoFar > 0 ? { name: best.line.recipe.name, sold: best.soldSoFar } : null,
  };
}

// ── Weekly Pret ─────────────────────────────────────────────────────

export type NewsKind = 'launch' | 'thanks' | 'rota';
export type NewsItem = { kind: NewsKind; title: string; body: string };

/** Demo data: Pret's weekly news would come from the Support Centre each Friday. */
function weeklyPret(date = new Date()): { from: string; items: NewsItem[] } {
  const monday = new Date(date.getTime() + ((8 - date.getDay()) % 7 || 7) * 86400000);
  return {
    from: `${SUPPORT_CENTRE.name}, Support Centre`,
    items: [
      {
        kind: 'launch',
        title: 'Winter soups from Monday',
        body: `Three new soups join the hot shelf on ${monday.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}. Recipe cards are on the tablet.`,
      },
      { kind: 'thanks', title: 'Thank you, Hub kitchen', body: "King's Cross says every Hub run landed on time this week." },
      { kind: 'rota', title: 'Christmas shifts', body: 'Put your availability in by Sunday. Grace has the sheet.' },
    ],
  };
}

// ── The screen ──────────────────────────────────────────────────────

export type StaffScreen = {
  now: number;
  today: RotaDay;
  tomorrow: RotaDay;
  tomorrowLabel: string;
  axis: { from: number; to: number };
  sales: ItemSales;
  news: ReturnType<typeof weeklyPret>;
};

let cache: { minute: number; screen: StaffScreen } | undefined;

export function staffScreenAt(state: StaffState): StaffScreen {
  const minute = Math.floor(state.clock);
  if (cache?.minute !== minute) {
    const t = todayIndex();
    const today = rotaDay(t, minute);
    const tomorrow = rotaDay((t + 1) % 7, null);
    cache = {
      minute,
      screen: {
        now: minute,
        today,
        tomorrow,
        tomorrowLabel: new Date(Date.now() + 86400000).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }),
        axis: axis([today, tomorrow]),
        sales: itemSales(minute),
        news: weeklyPret(),
      },
    };
  }
  return cache.screen;
}
