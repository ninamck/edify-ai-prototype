import { hotLineAt } from '@/components/Production/pretHotLoopStore';
import { siteProductivity, productivityTrend, type BatchProductivity } from '@/components/Production/productivity';
import { buildHourlySalesByRecipe } from '@/components/Production/salesActuals';
import { DEMO_TODAY, dayOffset, getBench } from '@/components/Production/fixtures';
import { DELIVERIES } from '@/components/Pret/briefing/briefingData';
import { RECALL, hm, toMin } from '@/components/Pret/dayplan/planner';
import { SEED_SCHEDULES, dueFor, runsOn } from '@/components/Pret/tasks/taskStore';
import { appliesTo } from '@/components/Pret/rules/catalogue';
import { PRET_TEMPLATES } from '@/app/checklists/pretFixtures';
import { teamAt, firstName } from '@/components/Pret/tasks/teams';
import { partAt, type TvPart } from './tvDayparts';

/**
 * Everything the kitchen TV shows at one minute of the day, worked out from
 * the same stores as the rest of the prototype. Pure: the same clock and
 * events always give the same screen.
 */

export const TV_SHOP = 'fitzroy-espresso';
export const TV_KITCHEN = 'hub-central';
export const TV_SHOP_NAME = 'Pret Victoria Hub';

// ── Demo events ─────────────────────────────────────────────────────

export type TvEventKind = 'catering' | 'soldout' | 'spoke' | 'fridge-missed' | 'ahead' | 'recall';
export type TvEvent = { id: string; kind: TvEventKind; at: number };
export type TvState = { clock: number; events: TvEvent[] };

/** What happens on a normal walk: a catering order mid-morning, the tuna selling out at lunch. */
export const SEED_TV_STATE: TvState = {
  clock: 12 * 60 + 40,
  events: [
    { id: 'seed-catering', kind: 'catering', at: 9 * 60 + 50 },
    { id: 'seed-soldout', kind: 'soldout', at: 12 * 60 + 52 },
  ],
};

const happened = (events: TvEvent[], now: number, kind: TvEventKind) =>
  events.filter(e => e.kind === kind && e.at <= now).sort((a, b) => a.at - b.at);

// ── Make now ────────────────────────────────────────────────────────

export type MakeSource = 'hot' | 'soldout' | 'spoke' | 'catering';

export type MakeItem = {
  id: string;
  name: string;
  qty: number;
  reason: string;
  source: MakeSource;
  arrivedAt: number;
  dueAt: number;
  /** Minutes past due, 0 when not late. */
  lateBy: number;
};

type Job = { name: string; qty: number; reason: string; source: MakeSource; dueIn: number; doneIn: number };

/** Unplanned work. Each one is made by `doneIn` minutes after it arrives. */
function jobFor(e: TvEvent): Job | null {
  switch (e.kind) {
    case 'catering':
      return { name: 'Classic club sandwich', qty: 24, reason: 'Catering order: 3 platters collected 11:15', source: 'catering', dueIn: 70, doneIn: 66 };
    case 'soldout':
      return { name: 'Tuna & sweetcorn sandwich', qty: 10, reason: `Sold out at ${hm(e.at)}`, source: 'soldout', dueIn: 15, doneIn: 18 };
    case 'spoke':
      return { name: "Sandwiches for King's Cross", qty: 14, reason: "King's Cross is busy and asked for 14 more", source: 'spoke', dueIn: 25, doneIn: 22 };
    default:
      return null;
  }
}

export type HotShelf = {
  cooking: { name: string; count: number; readyIn: number }[];
  nextBatchAt: string;
  minsToNextBatch: number;
  nextBatch: { name: string; count: number }[];
  open: boolean;
  wasteSoFar: number;
};

function makeNow(events: TvEvent[], now: number, hot: ReturnType<typeof hotLineAt>): MakeItem[] {
  const jobs: MakeItem[] = [];
  for (const e of events) {
    const job = jobFor(e);
    if (!job || e.at > now || now >= e.at + job.doneIn) continue;
    const dueAt = e.at + job.dueIn;
    jobs.push({ id: e.id, name: job.name, qty: job.qty, reason: job.reason, source: job.source, arrivedAt: e.at, dueAt, lateBy: Math.max(0, now - dueAt) });
  }
  jobs.sort((a, b) => b.lateBy - a.lateBy || a.dueAt - b.dueAt);
  const nextBatch = toMin(hot.nextBatchHHMM);
  const shelf: MakeItem[] = hot.toMake.map(it => {
    const held = hot.heldByRecipe[it.recipeId] ?? 0;
    return {
      id: `hot-${it.recipeId}`,
      name: it.name,
      qty: it.count,
      reason: held === 0 ? 'Hot shelf is empty' : `Hot shelf low: ${held} left`,
      source: 'hot',
      arrivedAt: now,
      dueAt: nextBatch,
      lateBy: 0,
    };
  });
  return [...jobs, ...shelf];
}

// ── Sales ───────────────────────────────────────────────────────────

export type SalesHour = { hour: number; forecast: number; actual: number | null; isCurrent: boolean };

export type SalesNow = {
  open: boolean;
  soldSoFar: number;
  forecastSoFar: number;
  /** +8 means 8% ahead of forecast. */
  pct: number;
  dayForecast: number;
  lastWeekDay: number;
  tomorrowForecast: number;
  hours: SalesHour[];
  topSellers: { name: string; sold: number }[];
  soldOut: { name: string; at: string }[];
  breakfast: { pct: number; sold: number } | null;
  lunch: { pct: number; sold: number } | null;
  windDown: string[];
};

/** Bakery stock and fillings aren't what a customer buys, so they stay off the top sellers. */
const NOT_A_SELLER = /loaf|filling|urn|tray|refresh/i;
const AHEAD = 0.18;

function salesNow(events: TvEvent[], now: number, open: number, hot: ReturnType<typeof hotLineAt>): SalesNow {
  const data = buildHourlySalesByRecipe(TV_KITCHEN, DEMO_TODAY, hm(Math.min(now, 23 * 60 + 59)));
  const ahead = happened(events, now, 'ahead')[0];
  const lift = (hour: number, v: number) => (ahead && hour * 60 + 60 > ahead.at ? Math.round(v * (1 + AHEAD)) : v);
  const hours: SalesHour[] = data.hourTotals.map(h => ({
    hour: h.hour,
    forecast: h.forecast,
    actual: h.actual == null ? null : lift(h.hour, h.actual),
    isCurrent: h.isCurrent,
  }));
  const soldSoFar = hours.reduce((a, h) => a + (h.actual ?? 0), 0);
  const forecastSoFar = data.totalForecastSoFar;
  const pct = forecastSoFar > 0 ? ((soldSoFar - forecastSoFar) / forecastSoFar) * 100 : 0;
  const result = (from: number, to: number) => {
    if (now < to * 60) return null;
    const span = hours.filter(h => h.hour >= from && h.hour < to);
    const sold = span.reduce((a, h) => a + (h.actual ?? 0), 0);
    const fc = span.reduce((a, h) => a + h.forecast, 0);
    return { sold, pct: fc > 0 ? ((sold - fc) / fc) * 100 : 0 };
  };
  const topSellers = data.rows
    .filter(r => !NOT_A_SELLER.test(r.line.recipe.name))
    .sort((a, b) => b.soldSoFar - a.soldSoFar)
    .slice(0, 3)
    .map(r => ({ name: r.line.recipe.name, sold: r.soldSoFar }));
  const soldOut = happened(events, now, 'soldout').map(e => ({ name: 'Tuna & sweetcorn sandwich', at: hm(e.at) }));
  const windDown: string[] = [];
  if (now >= 14 * 60) {
    for (const it of Object.keys(hot.remainingDemand)) {
      const held = hot.heldByRecipe[it] ?? 0;
      const name = hot.shelf.find(s => s.recipeId === it)?.name;
      if (name && held > 0 && held >= hot.remainingDemand[it]) windDown.push(name);
    }
  }
  return {
    open: now >= open,
    soldSoFar,
    forecastSoFar,
    pct,
    dayForecast: data.totalForecastDay,
    lastWeekDay: lastWeek(),
    tomorrowForecast: tomorrow(),
    hours,
    topSellers,
    soldOut,
    breakfast: result(6, 11),
    lunch: result(11, 15),
    windDown: windDown.slice(0, 3),
  };
}

let lastWeekCache: number | undefined;
function lastWeek(): number {
  return (lastWeekCache ??= buildHourlySalesByRecipe(TV_KITCHEN, dayOffset(-7), '23:59').totalSoldSoFar);
}
let tomorrowCache: number | undefined;
function tomorrow(): number {
  return (tomorrowCache ??= buildHourlySalesByRecipe(TV_KITCHEN, dayOffset(1), '00:00').totalForecastDay);
}

// ── Kitchen pace ────────────────────────────────────────────────────

export type KitchenRun = { label: string; from: number; to: number; done: number; total: number };

export type KitchenNow = {
  done: number;
  total: number;
  unitsDone: number;
  /** Minutes the finished batches beat their expected time by. Negative is behind. */
  minutesAhead: number;
  /** Behind or ahead by more than this reads as not on plan. */
  onPlan: boolean;
  uplhToday: number | null;
  uplhAverage: number | null;
  runs: KitchenRun[];
  current: KitchenRun | null;
  inProgress: { name: string; bench: string; endsAt: string }[];
  upNext: { name: string; bench: string; startsAt: string }[];
  finished: boolean;
  nextHubRun: { to: string; arrives: string; leaves: string } | null;
  /** When the van leaves for tomorrow's first Hub run. */
  firstRunTomorrow: string;
};

type TemplateBatch = { b: BatchProductivity; start: number; end: number; run: string };

let templateCache: { batches: TemplateBatch[]; teamHours: number; uplhAverage: number | null } | undefined;

/**
 * The prototype only times yesterday's kitchen, so today replays yesterday's
 * batches on today's clock. A real kitchen reads today's bench data.
 */
function template() {
  if (templateCache) return templateCache;
  const y = siteProductivity(TV_KITCHEN, [dayOffset(-1)]);
  const batches = y.batches
    .filter(b => b.batch.status === 'complete' || b.batch.status === 'reviewed')
    .map(b => {
      const start = toMin(b.batch.startTime);
      const runs = getBench(b.batch.benchId)?.runs ?? [];
      const run = runs.find(r => start >= toMin(r.startTime) - 15 && start < toMin(r.startTime) + r.durationMinutes && r.label !== 'N1');
      return { b, start, end: start + b.actualMinutes, run: run?.label ?? 'P2' };
    })
    .sort((a, b) => a.start - b.start);
  const trend = productivityTrend(TV_KITCHEN).map(p => p.unitsPerLabourHour).filter((v): v is number => v != null);
  templateCache = {
    batches,
    teamHours: y.labour.teamHours,
    uplhAverage: trend.length ? trend.reduce((a, v) => a + v, 0) / trend.length : null,
  };
  return templateCache;
}

function kitchenNow(now: number): KitchenNow {
  const t = template();
  const done = t.batches.filter(x => x.end <= now);
  const minutesAhead = Math.round(done.reduce((a, x) => a + ((x.b.targetMinutes ?? x.b.actualMinutes) - x.b.actualMinutes), 0));
  const first = t.batches[0]?.start ?? 5 * 60;
  const last = Math.max(...t.batches.map(x => x.end));
  const elapsed = Math.min(1, Math.max(0, (now - first + 15) / (last - first + 30)));
  const unitsDone = done.reduce((a, x) => a + x.b.batch.actualQty, 0);
  const runLabels = [...new Set(t.batches.map(x => x.run))];
  const runs = runLabels.map(label => {
    const inRun = t.batches.filter(x => x.run === label);
    return {
      label,
      from: Math.min(...inRun.map(x => x.start)),
      to: Math.max(...inRun.map(x => x.end)),
      done: inRun.filter(x => x.end <= now).length,
      total: inRun.length,
    };
  });
  const current = runs.find(r => r.done < r.total && r.from - 30 <= now) ?? null;
  const allRuns = DELIVERIES.filter(d => d.from === 'Victoria Hub').sort((a, b) => a.window[0].localeCompare(b.window[0]));
  const next = allRuns.find(d => toMin(d.window[0]) - 30 > now);
  return {
    done: done.length,
    total: t.batches.length,
    unitsDone,
    minutesAhead,
    onPlan: Math.abs(minutesAhead) <= 5,
    uplhToday: done.length > 0 && elapsed > 0 ? unitsDone / (t.teamHours * elapsed) : null,
    uplhAverage: t.uplhAverage,
    runs,
    current,
    inProgress: t.batches.filter(x => x.start <= now && x.end > now).map(x => ({ name: x.b.recipeName, bench: x.b.benchName, endsAt: hm(x.end) })),
    upNext: t.batches.filter(x => x.start > now).slice(0, 3).map(x => ({ name: x.b.recipeName, bench: x.b.benchName, startsAt: hm(x.start) })),
    finished: now >= last,
    nextHubRun: next
      ? { to: next.siteId === 'fitzroy-kings-cross' ? "King's Cross" : 'Islington', arrives: next.window[0], leaves: hm(toMin(next.window[0]) - 30) }
      : null,
    firstRunTomorrow: hm(toMin(allRuns[0]?.window[0] ?? '05:00') - 30),
  };
}

// ── Cleaning ────────────────────────────────────────────────────────

export type DutyState = 'done' | 'due-soon' | 'due' | 'late' | 'held' | 'later';

export type Duty = {
  id: string;
  title: string;
  /** When it's due, after any move out of a rush. */
  at: number;
  /** When it was due before Edify moved it out of a rush. */
  movedFrom?: number;
  foodSafety: boolean;
  state: DutyState;
  doneAt?: string;
  doneBy?: string;
  lateBy: number;
  from: 'Support Centre' | 'Kitchen rota';
};

/**
 * Victoria Hub's own kitchen rota. Demo data: Pret's real cleaning schedule
 * would arrive as checklists on schedules, like the fridge checks do.
 */
const KITCHEN_ROTA: { id: string; title: string; at: string; foodSafety: boolean }[] = [
  { id: 'rota-sanitise-am', title: 'Sanitise the sandwich benches', at: '05:15', foodSafety: true },
  { id: 'rota-bench1', title: 'Clean down Bench 1 after the bake', at: '08:15', foodSafety: false },
  { id: 'rota-press-am', title: 'Clean the toastie presses and ovens', at: '09:45', foodSafety: false },
  { id: 'rota-sanitise-p2', title: 'Sanitise the sandwich benches before P2', at: '10:15', foodSafety: true },
  { id: 'rota-bins', title: 'Empty the bins and sweep the kitchen', at: '12:30', foodSafety: false },
  { id: 'rota-press-pm', title: 'Clean the toastie presses and ovens', at: '14:15', foodSafety: false },
  { id: 'rota-hot-shelf', title: 'Clean down the hot shelf', at: '16:30', foodSafety: false },
  { id: 'rota-floor', title: 'Mop the kitchen floor', at: '18:30', foodSafety: false },
];

const FOOD_SAFETY_TEMPLATES = new Set(['pret-fridge-temps', 'pret-opening', 'pret-closing']);
const DONE_AFTER = 6;
const LATE_AFTER = 10;

function onShift(at: number): string {
  const team = teamAt(TV_SHOP).filter(m => {
    const [a, b] = (m.shift ?? '00:00-23:59').split('-').map(toMin);
    return at >= a && at < b;
  });
  const pick = team[at % Math.max(1, team.length)];
  return pick ? firstName(pick.name) : 'the team';
}

function cleaning(events: TvEvent[], now: number, rushes: { from: number; to: number; label: string }[]): Duty[] {
  const today = new Date();
  const scheduled = SEED_SCHEDULES.filter(s => runsOn(s, today) && appliesTo(s.where, TV_SHOP)).map(s => {
    const due = dueFor(s.time, TV_SHOP, today);
    return {
      id: `${s.id}`,
      title: PRET_TEMPLATES.find(t => t.id === s.templateId)?.name ?? s.templateId,
      at: due.getHours() * 60 + due.getMinutes(),
      foodSafety: FOOD_SAFETY_TEMPLATES.has(s.templateId),
      from: 'Support Centre' as const,
      fridge: s.templateId === 'pret-fridge-temps',
    };
  });
  const rota = KITCHEN_ROTA.map(r => ({ ...r, at: toMin(r.at), from: 'Kitchen rota' as const, fridge: false }));
  const all = [...scheduled, ...rota].sort((a, b) => a.at - b.at);

  const missed = new Set<string>();
  for (const e of happened(events, now, 'fridge-missed')) {
    const fridge = all.filter(d => d.fridge);
    const target = [...fridge].reverse().find(d => d.at <= e.at + 15) ?? fridge[0];
    if (target) missed.add(target.id);
  }

  return all.map(d => {
    const rush = !d.foodSafety ? rushes.find(r => d.at > r.from && d.at < r.to) : undefined;
    const at = rush ? rush.to : d.at;
    const isMissed = missed.has(d.id);
    const doneMin = at + DONE_AFTER + (d.id.length % 4);
    let state: DutyState;
    if (!isMissed && now >= doneMin) state = 'done';
    else if (rush && now >= d.at && now < at) state = 'held';
    else if (now >= at + (isMissed ? LATE_AFTER : DONE_AFTER + 10)) state = 'late';
    else if (now >= at) state = 'due';
    else if (now >= at - 15) state = 'due-soon';
    else state = 'later';
    return {
      id: d.id,
      title: d.title,
      at,
      movedFrom: rush ? d.at : undefined,
      foodSafety: d.foodSafety,
      state,
      doneAt: state === 'done' ? hm(doneMin) : undefined,
      doneBy: state === 'done' ? onShift(doneMin) : undefined,
      lateBy: state === 'late' ? now - at : 0,
      from: d.from,
    };
  });
}

// ── Alerts ──────────────────────────────────────────────────────────

export type AlertTone = 'red' | 'amber';
export type AlertKind = 'recall' | 'make' | 'cleaning';
export type TvAlert = { id: string; tone: AlertTone; kind: AlertKind; title: string; detail: string };

const NEW_FOR = 5;

function alerts(events: TvEvent[], now: number, make: MakeItem[], duties: Duty[], part: TvPart): TvAlert[] {
  const out: TvAlert[] = [];
  for (const e of happened(events, now, 'recall')) {
    if (now < e.at + 45) out.push({ id: e.id, tone: 'red', kind: 'recall', title: RECALL.title, detail: 'Take every pack off the shelf and out of the chiller. Count them and put them in the returns cage.' });
  }
  for (const m of make.filter(m => m.lateBy > 0)) {
    out.push({ id: `late-${m.id}`, tone: 'red', kind: 'make', title: `${m.qty} ${m.name.toLowerCase()} are late`, detail: `${m.reason}. Due ${hm(m.dueAt)}.` });
  }
  for (const m of make.filter(m => m.source !== 'hot' && m.lateBy === 0 && now < m.arrivedAt + NEW_FOR)) {
    out.push({ id: `new-${m.id}`, tone: 'amber', kind: 'make', title: `Make now: ${m.qty} ${m.name.toLowerCase()}`, detail: `${m.reason}. Ready by ${hm(m.dueAt)}.` });
  }
  for (const d of duties.filter(d => d.state === 'late')) {
    out.push({ id: `late-${d.id}`, tone: d.foodSafety ? 'red' : 'amber', kind: 'cleaning', title: `${d.title}: late`, detail: `Due at ${hm(d.at)}, ${d.lateBy} minutes ago.${d.foodSafety ? ' Food safety: do it now.' : ''}` });
  }
  for (const d of duties.filter(d => d.state === 'due-soon' || d.state === 'due')) {
    if (part.rush && !d.foodSafety) continue;
    out.push({ id: `due-${d.id}`, tone: 'amber', kind: 'cleaning', title: d.state === 'due' ? `${d.title}: due now` : `${d.title} at ${hm(d.at)}`, detail: d.foodSafety ? 'Food safety check.' : `From the ${d.from === 'Kitchen rota' ? 'kitchen rota' : 'Support Centre'}.` });
  }
  return out;
}

// ── The screen ──────────────────────────────────────────────────────

export type TvScreen = {
  now: number;
  part: TvPart;
  make: MakeItem[];
  hot: HotShelf;
  sales: SalesNow;
  kitchen: KitchenNow;
  duties: Duty[];
  alerts: TvAlert[];
};

export function screenAt(state: TvState): TvScreen {
  const now = state.clock;
  const part = partAt(now);
  const hot = hotLineAt(now);
  const make = makeNow(state.events, now, hot);
  const duties = cleaning(state.events, now, part.rushes);
  return {
    now,
    part,
    make,
    hot: {
      cooking: hot.cooking.map(c => ({ name: c.name, count: c.count, readyIn: c.readyInMin ?? 0 })),
      nextBatchAt: hot.nextBatchHHMM,
      minsToNextBatch: hot.minsToNextBatch,
      nextBatch: hot.nextBatch.slice(0, 4).map(i => ({ name: i.name, count: i.count })),
      open: now >= 7 * 60 && now < 16 * 60,
      wasteSoFar: hot.wasteTotal,
    },
    sales: salesNow(state.events, now, part.open, hot),
    kitchen: kitchenNow(now),
    duties,
    alerts: alerts(state.events, now, make, duties, part),
  };
}
