import { hotLineAt } from '@/components/Production/pretHotLoopStore';
import { siteProductivity, productivityTrend, allBenches, type BatchProductivity } from '@/components/Production/productivity';
import { buildHourlySalesByRecipe, KITCHEN_OPEN_HOUR } from '@/components/Production/salesActuals';
import { unitPriceFor } from '@/components/Forecast/economics';
import { DEMO_TODAY, dayOffset, getBench } from '@/components/Production/fixtures';
import { CUTOFF, RECALL, hm, toMin } from '@/components/Pret/dayplan/planner';
import { SEED_SCHEDULES, dueFor, runsOn } from '@/components/Pret/tasks/taskStore';
import { appliesTo } from '@/components/Pret/rules/catalogue';
import { PRET_TEMPLATES } from '@/app/checklists/pretFixtures';
import { dayFor, phaseAt, type TvDay, type TvPhase } from './tvDayparts';

/**
 * Everything the kitchen screen shows at one moment, worked out from the same
 * stores as the rest of the prototype. Pure: the same clock and events always
 * give the same screen. The clock is in minutes and may carry seconds.
 */

export const TV_SHOP = 'fitzroy-espresso';
export const TV_KITCHEN = 'hub-central';
export const TV_SHOP_NAME = 'Victoria Hub kitchen';

// ── Placeholders for data the prototype doesn't have ────────────────
// Each one is a stub. Replace it when the real source exists.

/** Confirmed: everyone cleans their bench every 30 minutes. */
export const BENCH_CLEAN_EVERY = 30;
/** Open question: the design shows three minutes. Only the interval is confirmed. */
export const BENCH_CLEAN_MINUTES = 3;
/**
 * Open question: assumes each bench confirms on its tablet. Demo stub: the
 * seconds into each clean when each bench says it's done. Set
 * SHOW_BENCH_CHIPS to false to show the countdown only.
 */
export const SHOW_BENCH_CHIPS = true;
const DEMO_BENCH_CONFIRM_SECONDS = [70, 125, 150, 165];
/** Open question: Pret haven't defined kitchen pace. Stub: units per labour hour against the four-week average. */
const PACE_TARGET_FROM_AVERAGE = true;
/** Demo stub: which bench makes each on-demand job. */
const DEMO_JOB_BENCH = 'bench-sandwich-build';
/**
 * Demo stub: minutes until the manager confirms on the day plan that the
 * recalled stock is off the shelf, if nobody presses the demo trigger first.
 */
const DEMO_RECALL_CLEARED_AFTER = 15;
/** Demo stub: minutes until the recall count is submitted. Due 30 minutes after the recall. */
const DEMO_RECALL_COUNTED_AFTER = 26;
/**
 * Placeholder: the shop's BFL cut-off from the day plan. The Hub's own
 * cut-off is an open question in the scope doc.
 */
const ORDER_CUTOFF = CUTOFF;
/** How long before the cut-off the clock chip appears. */
const ORDER_HEADS_UP_MINUTES = 60;

// ── Demo events ─────────────────────────────────────────────────────

export type TvEventKind = 'catering' | 'soldout' | 'spoke' | 'fridge-missed' | 'ahead' | 'recall' | 'recall-cleared' | 'order-sent' | 'made';
/** `ref` names the on-demand job a `made` event finishes. */
export type TvEvent = { id: string; kind: TvEventKind; at: number; ref?: string };
export type TvState = { clock: number; events: TvEvent[] };

/** A normal walk: a catering order mid-morning, the tuna selling out at lunch. */
export const SEED_TV_STATE: TvState = {
  clock: 12 * 60 + 14,
  events: [
    { id: 'seed-catering', kind: 'catering', at: 9 * 60 + 50 },
    { id: 'seed-soldout', kind: 'soldout', at: 12 * 60 + 52 },
  ],
};

const happened = (events: TvEvent[], now: number, kind: TvEventKind) =>
  events.filter(e => e.kind === kind && e.at <= now).sort((a, b) => a.at - b.at);

const benchName = (id: string) => getBench(id)?.name ?? id;

// ── On demand ───────────────────────────────────────────────────────

export type OnDemandJob = {
  id: string;
  qty: number;
  name: string;
  bench: string;
  reason: string;
  arrivedAt: number;
  dueAt: number;
  doneAt: number;
};

export type OnDemandNow = {
  /** Live jobs, the one to make first at the front. */
  queue: OnDemandJob[];
  lastMade: OnDemandJob | null;
  /** Running low but not yet an alert. */
  watching: string | null;
};

type Job = { qty: number; name: string; reason: (at: number, salesPct: number) => string; dueIn: number; doneIn: number };

const JOBS: Partial<Record<TvEventKind, Job>> = {
  catering: { qty: 24, name: 'Classic club sandwiches', reason: () => 'Catering order: 3 platters, collected at 11:15.', dueIn: 70, doneIn: 66 },
  soldout: {
    qty: 10,
    name: 'Tuna & sweetcorn sandwiches',
    reason: (at, pct) => `Sold out at ${hm(at)}. Sales ${Math.abs(Math.round(pct))}% ${pct >= 0 ? 'ahead of' : 'behind'} forecast.`,
    dueIn: 15,
    doneIn: 18,
  },
  spoke: { qty: 14, name: "Sandwiches for King's Cross", reason: () => "King's Cross is busy and asked for 14 more.", dueIn: 25, doneIn: 22 },
};

function onDemand(events: TvEvent[], now: number, salesPct: number, hot: ReturnType<typeof hotLineAt>): OnDemandNow {
  const all: OnDemandJob[] = [];
  for (const e of events) {
    const job = JOBS[e.kind];
    if (!job || e.at > now) continue;
    const made = events.find(m => m.kind === 'made' && m.ref === e.id && m.at >= e.at);
    all.push({
      id: e.id,
      qty: job.qty,
      name: job.name,
      bench: benchName(DEMO_JOB_BENCH),
      reason: job.reason(e.at, salesPct),
      arrivedAt: e.at,
      dueAt: e.at + job.dueIn,
      doneAt: Math.min(e.at + job.doneIn, made?.at ?? Infinity),
    });
  }
  const queue = all.filter(j => now < j.doneAt).sort((a, b) => a.dueAt - b.dueAt);
  const lastMade = all.filter(j => j.doneAt <= now && now - j.doneAt <= 60).sort((a, b) => b.doneAt - a.doneAt)[0] ?? null;

  let watching: string | null = null;
  const soldOutSoon = events.find(e => e.kind === 'soldout' && e.at > now && e.at - now <= 30);
  if (soldOutSoon) {
    watching = `Tuna & sweetcorn sandwiches. ${Math.max(1, Math.ceil((soldOutSoon.at - now) / 5))} left.`;
  } else if (now >= 7 * 60 && now < 16 * 60 && hot.toMake.length > 0) {
    const low = [...hot.toMake].sort((a, b) => (hot.heldByRecipe[a.recipeId] ?? 0) - (hot.heldByRecipe[b.recipeId] ?? 0))[0];
    const held = hot.heldByRecipe[low.recipeId] ?? 0;
    watching = held > 0 ? `${low.name}. ${held} left on the hot shelf.` : `${low.name}. Hot shelf empty until ${hot.nextBatchHHMM}.`;
  }
  return { queue, lastMade, watching };
}

// ── Bench clean ─────────────────────────────────────────────────────

export type BenchCleanNow = {
  active: boolean;
  /** Seconds left in the current clean. */
  secondsLeft: number;
  benches: { name: string; done: boolean }[];
  /** Start of the next clean, or null when the kitchen has closed. */
  next: number | null;
};

let benchNames: string[] | undefined;

function benchClean(now: number, day: TvDay): BenchCleanNow {
  benchNames ??= allBenches(TV_KITCHEN).map(b => b.name);
  const slot = Math.floor(now / BENCH_CLEAN_EVERY) * BENCH_CLEAN_EVERY;
  const inHours = (m: number) => m >= day.firstRun && m < day.close;
  const active = inHours(slot) && now < slot + BENCH_CLEAN_MINUTES;
  let next = active ? slot + BENCH_CLEAN_EVERY : Math.ceil(now / BENCH_CLEAN_EVERY) * BENCH_CLEAN_EVERY;
  if (next < day.firstRun) next = Math.ceil(day.firstRun / BENCH_CLEAN_EVERY) * BENCH_CLEAN_EVERY;
  const elapsed = (now - slot) * 60;
  return {
    active,
    secondsLeft: active ? Math.max(0, Math.round((slot + BENCH_CLEAN_MINUTES - now) * 60)) : 0,
    benches: benchNames.map((name, i) => ({ name, done: active && elapsed >= (DEMO_BENCH_CONFIRM_SECONDS[i] ?? 170) })),
    next: inHours(next) ? next : null,
  };
}

// ── Production run ──────────────────────────────────────────────────

type TemplateBatch = { b: BatchProductivity; start: number; end: number; run: string };

let templateCache: { batches: TemplateBatch[]; teamHours: number; trend: { date: string; value: number | null }[] } | undefined;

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
  templateCache = {
    batches,
    teamHours: y.labour.teamHours,
    trend: productivityTrend(TV_KITCHEN).map(p => ({ date: p.date, value: p.unitsPerLabourHour ?? null })),
  };
  return templateCache;
}

const RUN_NAME: Record<string, string> = { P1: 'Morning run', P2: 'Lunch run' };
const BENCH_WORK: Record<string, string> = {
  'bench-bakery': 'Bakery',
  'bench-sandwich-build': 'Sandwiches',
  'bench-salad-build': 'Salads',
};

export type RunNow = {
  name: string;
  made: number;
  planned: number;
  status: 'not-started' | 'on-track' | 'late' | 'finished';
  /** Projected finish, or when it finished. */
  finishAt: number;
  startsAt: number;
  benches: { label: string; pct: number }[];
  next: string;
};

type RunGroup = { label: string; from: number; to: number; batches: TemplateBatch[] };

function runs(): RunGroup[] {
  const t = template();
  return [...new Set(t.batches.map(x => x.run))].map(label => {
    const inRun = t.batches.filter(x => x.run === label);
    return { label, from: Math.min(...inRun.map(x => x.start)), to: Math.max(...inRun.map(x => x.end)), batches: inRun };
  });
}

function runNow(now: number): RunNow {
  const all = runs();
  const current = all.find(r => now < r.to) ?? all[all.length - 1];
  const done = current.batches.filter(x => x.end <= now);
  const made = done.reduce((a, x) => a + x.b.batch.actualQty, 0);
  const planned = current.batches.reduce((a, x) => a + x.b.batch.actualQty, 0);
  const ahead = done.reduce((a, x) => a + ((x.b.targetMinutes ?? x.b.actualMinutes) - x.b.actualMinutes), 0);
  const finishAt = now >= current.to ? current.to : Math.round(current.to - ahead);
  const status: RunNow['status'] = now >= current.to ? 'finished' : now < current.from ? 'not-started' : finishAt > current.to + 5 ? 'late' : 'on-track';
  const benchIds = [...new Set(current.batches.map(x => x.b.batch.benchId))].sort((a, b) => benchName(a).localeCompare(benchName(b), 'en-GB', { numeric: true }));
  const benches = benchIds.map(id => {
    const mine = current.batches.filter(x => x.b.batch.benchId === id);
    const total = mine.reduce((a, x) => a + x.b.batch.actualQty, 0);
    const doneQty = mine.filter(x => x.end <= now).reduce((a, x) => a + x.b.batch.actualQty, 0);
    const work = BENCH_WORK[id];
    return { label: work ? `${benchName(id)} · ${work}` : benchName(id), pct: total > 0 ? (doneQty / total) * 100 : 0 };
  });
  const after = all[all.indexOf(current) + 1];
  return {
    name: RUN_NAME[current.label] ?? `${current.label} run`,
    made,
    planned,
    status,
    finishAt,
    startsAt: current.from,
    benches,
    next: after ? `Next run: ${(RUN_NAME[after.label] ?? after.label).toLowerCase()}, ${hm(after.from)}` : `Next run: tomorrow's morning run, ${hm(all[0].from)}`,
  };
}

// ── Kitchen pace ────────────────────────────────────────────────────

export type PaceNow = {
  value: number | null;
  target: number | null;
  days: { label: string; value: number | null; today: boolean }[];
};

const WEEKDAY = (offset: number) => new Date(Date.now() + offset * 86400000).toLocaleDateString('en-GB', { weekday: 'short' });

function paceNow(now: number): PaceNow {
  const t = template();
  const done = t.batches.filter(x => x.end <= now);
  const first = t.batches[0]?.start ?? 5 * 60;
  const last = Math.max(...t.batches.map(x => x.end));
  const elapsed = Math.min(1, Math.max(0, (now - first + 15) / (last - first + 30)));
  const units = done.reduce((a, x) => a + x.b.batch.actualQty, 0);
  const value = done.length >= 5 && elapsed > 0 ? units / (t.teamHours * elapsed) : null;
  const past = t.trend.map(p => p.value).filter((v): v is number => v != null);
  const average = past.length ? past.reduce((a, v) => a + v, 0) / past.length : null;
  const lastFour = t.trend.slice(-4);
  return {
    value,
    target: PACE_TARGET_FROM_AVERAGE && average != null ? Math.round(average * 10) / 10 : null,
    days: [...lastFour.map((p, i) => ({ label: WEEKDAY(i - lastFour.length), value: p.value, today: false })), { label: WEEKDAY(0), value, today: true }],
  };
}

// ── Sales ───────────────────────────────────────────────────────────

export type SalesHour = { hour: number; forecast: number; actual: number | null; isCurrent: boolean };

export type SalesNow = {
  open: boolean;
  sold: number;
  forecastSoFar: number;
  dayForecast: number;
  /** +8 means 8% ahead of forecast. */
  pct: number;
  hours: SalesHour[];
};

const AHEAD = 0.18;
let prices: Map<string, number> | undefined;

function salesNow(events: TvEvent[], now: number, open: number): SalesNow {
  const data = buildHourlySalesByRecipe(TV_KITCHEN, DEMO_TODAY, hm(Math.min(now, 23 * 60 + 59)));
  prices ??= new Map();
  const price = (sku: string) => {
    if (!prices!.has(sku)) prices!.set(sku, unitPriceFor(sku));
    return prices!.get(sku)!;
  };
  const ahead = happened(events, now, 'ahead')[0];
  const lift = (hour: number, v: number) => (ahead && hour * 60 + 60 > ahead.at ? v * (1 + AHEAD) : v);
  const hours: SalesHour[] = data.hourTotals.map((h, idx) => {
    let forecast = 0;
    let actual = 0;
    for (const r of data.rows) {
      const p = price(r.line.item.skuId);
      forecast += r.cells[idx].forecast * p;
      actual += (r.cells[idx].actual ?? 0) * p;
    }
    return { hour: h.hour, forecast, actual: h.actual == null ? null : lift(h.hour, actual), isCurrent: h.isCurrent };
  });
  let forecastSoFar = 0;
  for (const r of data.rows) forecastSoFar += r.forecastSoFar * price(r.line.item.skuId);
  const sold = hours.reduce((a, h) => a + (h.actual ?? 0), 0);
  return {
    open: now >= open,
    sold,
    forecastSoFar,
    dayForecast: hours.reduce((a, h) => a + h.forecast, 0),
    pct: forecastSoFar > 0 ? ((sold - forecastSoFar) / forecastSoFar) * 100 : 0,
    hours,
  };
}

export const SALES_FIRST_HOUR = KITCHEN_OPEN_HOUR;

// ── Duties ──────────────────────────────────────────────────────────

export type DutyStatus = 'overdue' | 'due-soon' | 'later' | 'done';

export type Duty = {
  id: string;
  title: string;
  short: string;
  /** When it's due, after any move out of a rush. */
  at: number;
  foodSafety: boolean;
  status: DutyStatus;
  doneAt?: number;
  overBy: number;
};

/**
 * Victoria Hub's own kitchen rota. Demo data: Pret's real duties would arrive
 * as checklists on schedules, like the fridge checks do. The every-30-minute
 * bench clean isn't a row: it takes over the screen instead.
 */
const KITCHEN_ROTA: { id: string; title: string; short: string; at: string; foodSafety: boolean }[] = [
  { id: 'rota-sanitise-am', title: 'Sanitise the sandwich benches', short: 'Sanitise benches', at: '05:15', foodSafety: true },
  { id: 'rota-press-am', title: 'Clean the toastie presses', short: 'Toastie presses', at: '09:45', foodSafety: false },
  { id: 'rota-probe', title: 'Sanitise probe and slicer', short: 'Probe and slicer', at: '11:50', foodSafety: true },
  { id: 'rota-bins', title: 'Empty the bins and sweep', short: 'Bins and sweep', at: '12:30', foodSafety: false },
  { id: 'rota-count-dairy', title: 'Quick count: dairy fridge', short: 'Quick count: dairy', at: '12:45', foodSafety: false },
  { id: 'rota-seals', title: 'Check fridge door seals', short: 'Fridge door seals', at: '13:00', foodSafety: false },
  { id: 'rota-press-pm', title: 'Clean the toastie presses', short: 'Toastie presses', at: '14:15', foodSafety: false },
  { id: 'rota-hot-shelf', title: 'Clean down the hot shelf', short: 'Hot shelf', at: '16:30', foodSafety: false },
  { id: 'rota-floor', title: 'Mop the kitchen floor', short: 'Mop the floor', at: '18:30', foodSafety: false },
];

/** Names that fit the narrow rail. */
const SHORT_TEMPLATE: Record<string, string> = {
  'pret-fridge-temps': 'Fridge temps',
  'pret-opening': 'Opening checks',
  'pret-closing': 'Closing checks',
};

const FOOD_SAFETY_TEMPLATES = new Set(['pret-fridge-temps', 'pret-opening', 'pret-closing']);
const DONE_AFTER = 6;
const LATE_AFTER = 10;
const DUE_SOON = 15;

function duties(events: TvEvent[], now: number, phases: TvPhase[]): Duty[] {
  const today = new Date();
  const scheduled = SEED_SCHEDULES.filter(s => runsOn(s, today) && appliesTo(s.where, TV_SHOP)).map(s => {
    const due = dueFor(s.time, TV_SHOP, today);
    const title = PRET_TEMPLATES.find(t => t.id === s.templateId)?.name ?? s.templateId;
    return {
      id: s.id,
      title,
      short: SHORT_TEMPLATE[s.templateId] ?? title,
      at: due.getHours() * 60 + due.getMinutes(),
      foodSafety: FOOD_SAFETY_TEMPLATES.has(s.templateId),
      fridge: s.templateId === 'pret-fridge-temps',
    };
  });
  const rota = KITCHEN_ROTA.map(r => ({ ...r, at: toMin(r.at), fridge: false }));
  const all = [...scheduled, ...rota].sort((a, b) => a.at - b.at);

  const missed = new Set<string>();
  for (const e of happened(events, now, 'fridge-missed')) {
    const fridge = all.filter(d => d.fridge);
    const target = [...fridge].reverse().find(d => d.at <= e.at + 15) ?? fridge[0];
    if (target) missed.add(target.id);
  }
  const rushes = phases.filter(p => p.rush);

  const out: Duty[] = all.map(d => {
    const rush = !d.foodSafety ? rushes.find(r => d.at > r.from && d.at < r.to) : undefined;
    const at = rush ? rush.to : d.at;
    const isMissed = missed.has(d.id);
    const doneMin = at + DONE_AFTER + (d.id.length % 4);
    let status: DutyStatus;
    if (!isMissed && now >= doneMin) status = 'done';
    else if (now >= at + (isMissed ? LATE_AFTER : DONE_AFTER + 10)) status = 'overdue';
    else if (now >= at - DUE_SOON) status = 'due-soon';
    else status = 'later';
    return { id: d.id, title: d.title, short: d.short, at, foodSafety: d.foodSafety, status, doneAt: status === 'done' ? doneMin : undefined, overBy: status === 'overdue' ? Math.floor(now - at) : 0 };
  });

  for (const e of happened(events, now, 'recall')) {
    const doneMin = e.at + DEMO_RECALL_COUNTED_AFTER;
    out.push({
      id: e.id,
      title: `Recall check: count the ${RECALL_PRODUCT}`,
      short: 'Recall check',
      at: e.at + 30,
      foodSafety: true,
      status: now >= doneMin ? 'done' : 'due-soon',
      doneAt: now >= doneMin ? doneMin : undefined,
      overBy: 0,
    });
  }
  return out;
}

// ── Recall ──────────────────────────────────────────────────────────

const RECALL_PRODUCT = RECALL.title.replace(/^Recall:\s*/, '');

export type RecallNow = {
  product: string;
  why: string;
  steps: string[];
  sentAt: number;
};

/**
 * A recall is "stop" before it's "do": it takes the screen until the manager
 * confirms the stock is off the shelf, then leaves the recall check in Duties.
 */
function recallNow(events: TvEvent[], now: number): RecallNow | null {
  const sent = happened(events, now, 'recall')[0];
  if (!sent) return null;
  const confirmed = events.find(e => e.kind === 'recall-cleared' && e.at >= sent.at);
  const clearsAt = Math.min(sent.at + DEMO_RECALL_CLEARED_AFTER, confirmed?.at ?? Infinity);
  if (now >= clearsAt) return null;
  return {
    product: RECALL_PRODUCT,
    why: "Batch L2304 may contain mustard. It isn't on the label.",
    steps: ['Off the shelf', 'Out of the chiller', 'Count every pack', 'Into the returns cage'],
    sentAt: sent.at,
  };
}

// ── Order cut-off ───────────────────────────────────────────────────

export type CutoffNow = { at: number; minutesLeft: number };

/** The last hour before the order closes, until the manager sends it. */
function cutoffNow(events: TvEvent[], now: number): CutoffNow | null {
  const sent = events.some(e => e.kind === 'order-sent' && e.at <= now && e.at >= ORDER_CUTOFF - ORDER_HEADS_UP_MINUTES);
  if (sent || now < ORDER_CUTOFF - ORDER_HEADS_UP_MINUTES || now >= ORDER_CUTOFF) return null;
  return { at: ORDER_CUTOFF, minutesLeft: Math.ceil(ORDER_CUTOFF - now) };
}

const ORDER: Record<DutyStatus, number> = { overdue: 0, 'due-soon': 1, later: 2, done: 3 };

/** Overdue, due soon, later, done. When there's room, the last row is the most recent done. */
export function dutyRows(list: Duty[], max: number): Duty[] {
  const open = list.filter(d => d.status !== 'done').sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.at - b.at);
  const lastDone = list.filter(d => d.status === 'done').sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0))[0];
  if (!lastDone) return open.slice(0, max);
  return [...open.slice(0, max - 1), lastDone];
}

// ── The screen ──────────────────────────────────────────────────────

/** One takeover at a time: recall, then bench clean, then on demand. */
export type TvMode = 'steady' | 'on-demand' | 'bench-clean' | 'recall';

export type TvScreen = {
  now: number;
  day: TvDay;
  phase: TvPhase | null;
  mode: TvMode;
  recall: RecallNow | null;
  cutoff: CutoffNow | null;
  onDemand: OnDemandNow;
  benchClean: BenchCleanNow;
  run: RunNow;
  sales: SalesNow;
  pace: PaceNow;
  duties: Duty[];
};

type MinuteData = Omit<TvScreen, 'now' | 'mode' | 'benchClean'>;
let minuteCache: { key: string; data: MinuteData } | undefined;

export function screenAt(state: TvState): TvScreen {
  const now = state.clock;
  const minute = Math.floor(now);
  const key = `${minute}|${JSON.stringify(state.events)}`;
  if (minuteCache?.key !== key) {
    const t = template();
    const day = dayFor(t.batches[0]?.start ?? 5 * 60 + 30);
    const hot = hotLineAt(minute);
    const sales = salesNow(state.events, minute, day.open);
    minuteCache = {
      key,
      data: {
        day,
        phase: phaseAt(day, minute),
        recall: recallNow(state.events, minute),
        cutoff: cutoffNow(state.events, minute),
        onDemand: onDemand(state.events, minute, sales.pct, hot),
        run: runNow(minute),
        sales,
        pace: paceNow(minute),
        duties: duties(state.events, minute, day.phases),
      },
    };
  }
  const data = minuteCache.data;
  const bench = benchClean(now, data.day);
  const mode: TvMode = data.recall ? 'recall' : bench.active ? 'bench-clean' : data.onDemand.queue.length > 0 ? 'on-demand' : 'steady';
  return { ...data, now, mode, benchClean: bench };
}
