import { arrivedBy, deliveriesAt, statusAt, todayForecast, type DeliveryStatus } from '@/components/Pret/briefing/briefingData';import type { ApprovalAsk } from '@/components/Pret/orderDesk';
import type { TodoItem } from '@/components/Pret/tasks/todo';
import { firstName, namesIn, shopOf, teamAt, type TeamMember } from '@/components/Pret/tasks/teams';
import type { Planned } from './plans/shopDay';

/**
 * A shop's day plan. Edify lays the day out against the clock before the
 * shop opens, then re-plans when something happens. Every change it makes
 * is listed with the reason, and each one can be undone. The planner is a
 * pure function: the same tasks, clock, events and undos give the same plan.
 */

export const DAY = 24 * 60;
export const CUTOFF = 15 * 60;
/** Lines still waiting for the manager this long before shops close: Edify reminds her. */
export const APPROVAL_REMINDER_MIN = 30;
/** After this, the order and tomorrow's production use Pret's forecast as it stands. */
export const FORECAST_DUE = CUTOFF - 30;
export const FORECAST_CHECK = 'forecast-check';

export const toMin = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
export const hm = (m: number) => {
  const n = ((Math.round(m) % DAY) + DAY) % DAY;
  return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
};

// ── Demo data ───────────────────────────────────────────────────────

export type Rush = { label: string; from: number; to: number };

/** The busiest stretches of each shop's day. */
const RUSHES: Record<string, [string, string, string][]> = {
  'fitzroy-espresso': [['Breakfast rush', '07:30', '09:30'], ['Lunch rush', '12:00', '14:00']],
  'fitzroy-kings-cross': [['Breakfast rush', '07:00', '09:30'], ['Lunch rush', '11:45', '14:00']],
  'fitzroy-heathrow': [['First flights', '05:00', '08:00'], ['Lunch rush', '11:00', '14:00'], ['Evening flights', '17:00', '19:00']],
  'fitzroy-islington': [['Breakfast rush', '08:00', '09:30'], ['Lunch rush', '12:00', '14:00']],
  'fitzroy-gatwick': [['First flights', '05:00', '08:00'], ['Lunch rush', '11:00', '14:00']],
};

export const rushesAt = (siteId: string): Rush[] => (RUSHES[siteId] ?? []).map(([label, from, to]) => ({ label, from: toMin(from), to: toMin(to) }));

/** How far today's till is from the forecast when nothing unusual happens. */
const BASE_PACE: Record<string, number> = {
  'fitzroy-espresso': 1.2,
  'fitzroy-kings-cross': -1.8,
  'fitzroy-heathrow': 3.1,
  'fitzroy-islington': 0.8,
  'fitzroy-gatwick': 1.9,
};

export const PACE = { ahead: 18, behind: -15 };

export const RECALL = {
  title: 'Recall: Coronation Mayo, batch L2304',
  why: 'BFL says batch L2304 may contain mustard, which is not on the label.',
  product: 'Coronation Mayo',
  productId: 'pret-coronation-mayo-chef-special-new-pack-size',
  batch: 'L2304',
  /** The reference on the recall notice. */
  ref: 'RC-26-118',
  /** What the Hub makes with it, so what comes off the next run. */
  madeInto: 'Coronation Chicken',
  steps: ['Take every tub from batch L2304 out of the walk-in', 'Count them and photograph the label', 'Throw them away once you’ve sent the count'],
};

/** The forecast takings from opening up to a minute, by part of the day. */
export function forecastSoFar(siteId: string, minute: number): number {
  const shop = shopOf(siteId);
  if (!shop) return 0;
  const f = todayForecast(siteId);
  const open = toMin(shop.open);
  const close = toMin(shop.close);
  const parts: [number, number, number][] = [[open, 11 * 60, f.byPhase.morning], [11 * 60, 15 * 60, f.byPhase.midday], [15 * 60, close, f.byPhase.afternoon]];
  return parts.reduce((sum, [a, b, v]) => sum + (b > a ? v * Math.min(1, Math.max(0, (minute - a) / (b - a))) : 0), 0);
}

// ── Types ───────────────────────────────────────────────────────────

export type Reading = { name: string; temp: number };

/** What the shop is told about one recall. `madeInto` is only known for products the Hub cooks with. */
export type RecallBrief = { product: string; /** "batch L2304" or "use-by 23 Dec". */ lot: string; steps: string[]; madeInto?: string };

export type DemoEvent = {
  id: string;
  /** `slip` is a demo switch: the morning's jobs weren't done, so they stay late instead of being assumed done. */
  kind: 'ahead' | 'behind' | 'recall' | 'fridge' | 'slip';
  at: number;
  recordId?: string;
  taskId?: string;
  /** Fridge temperatures logged from Ask Edify, and when an over-limit fridge gets rechecked. */
  readings?: Reading[];
  recheckAt?: number;
  /** A recall from the Support Centre's recall store: its own check page, and how it finished. */
  title?: string;
  detail?: string;
  href?: string;
  doneText?: string;
  recall?: RecallBrief;
  /** Leah's real send and due times, in minutes, which can be ahead of the demo clock. */
  sentAt?: number;
  dueAt?: number;
};

/** Pret's limit on the fridge temperatures checklist. */
export const FRIDGE_LIMIT = 5;

/**
 * `day` is the date the demo was last played, so a new day starts clean.
 * `firstVersion` is the fixed plan shop one starts with: Edify lays the day
 * out but doesn't re-plan when something happens.
 */
export type DemoState = {
  clock: number; events: DemoEvent[]; undone: string[]; ticked: Record<string, number>; day?: string; firstVersion?: boolean;
  /** Tasks the manager gave to someone, by task id. Anything not here stays with the shop. */
  assigned?: Record<string, string>;
};

export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export type Mark = { text: string; changeId: string };

export type PlanItem = {
  id: string;
  kind: 'task' | 'delivery' | 'order' | 'recall' | 'added' | 'forecast';
  title: string;
  detail?: string;
  from?: string;
  /** When to do it, in minutes from midnight. Later days run past 1440. */
  at: number;
  due?: number;
  /** The time to show when it differs from where it sits in the plan. */
  sentAt?: number;
  dayLabel?: string;
  /** Happens at a set time, so Edify won't move it. */
  fixed?: boolean;
  /** Edify set it, so Edify can move its deadline too. */
  flexible?: boolean;
  urgent?: boolean;
  who: string[];
  /** The manager gave it to this person. */
  assignedTo?: string;
  /** Anyone can do the steps, but a manager signs it off. */
  needsManager?: boolean;
  state: 'done' | 'late' | 'open';
  doneText?: string;
  bad?: boolean;
  href?: string;
  cta?: string;
  /** Ticked off in the plan rather than in a checklist. */
  tickable?: boolean;
  /** Opens a screen inside the day plan rather than another page. */
  action?: 'forecast';
  progress?: string;
  delivery?: DeliveryStatus;
  recall?: RecallBrief;
  marks: Mark[];
  /** From the published day plan: head office already set its time, so Edify doesn't re-plan it before opening. */
  planned?: boolean;
  /** Plan notes for the row, such as who it falls to when the rota is short. */
  planMeta?: string[];
  /** Edify's part in the task, from the plan. */
  edifyPart?: string;
  /** Only needed when handing over to another manager. */
  optional?: boolean;
};

export type Change = { id: string; text: string; undone: boolean };
export type ChangeGroup = { id: string; at: number; trigger: string; changes: Change[] };

export type Plan = {
  items: PlanItem[];
  log: ChangeGroup[];
  pace: number;
  /** The shop's usual pace, and when sales moved off it to `pace`, if they did. */
  basePace?: number;
  paceFrom?: number;
  rushes: Rush[];
  shift: [number, number] | null;
  open: number;
  close: number;
  /** Handover jobs nobody has needed yet. */
  optional?: PlanItem[];
};

// ── Helpers ─────────────────────────────────────────────────────────

const PROPER = /^(Pret|Victoria|Gatwick|Heathrow|BFL|Arla|Fresh|King's|Islington)\b/;
const lower = (t: string) => (PROPER.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));
const listOf = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? '');

/** Fixtures say "7:40am", records say "07:40". */
export function clock(t: string): string {
  const m = t.match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/i);
  if (!m) return t;
  const h = (Number(m[1]) % 12) + (m[3].toLowerCase() === 'pm' ? 12 : 0);
  return `${String(h).padStart(2, '0')}:${m[2]}`;
}

/** Who or what asked, in a word or two. */
export function source(from: string): string {
  if (/^Schedule/.test(from)) return 'Scheduled';
  if (/^Rule/.test(from)) return 'Rule';
  if (/count plan/i.test(from)) return 'Count plan';
  const person = from.match(/^([A-Z][a-z]+) [A-Z][a-z'-]+(,|$)/);
  return person ? person[1] : from.split(',')[0];
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const shortDay = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'short' });

function shiftOf(m: TeamMember | undefined): [number, number] | null {
  if (!m?.shift) return null;
  const [a, b] = m.shift.split('-');
  return [toMin(a), toMin(b)];
}

function onAt(siteId: string, minute: number): TeamMember[] {
  return teamAt(siteId).filter(m => {
    const s = shiftOf(m);
    return !!s && minute >= s[0] && minute < s[1];
  });
}

/** Someone on shift who isn't the reader, team members first. */
function helperAt(siteId: string, minute: number, me: string): TeamMember | undefined {
  const on = onAt(siteId, minute).filter(m => m.name !== me);
  return on.find(m => m.role === 'Team member') ?? on[0];
}

function fromTodo(t: TodoItem, now: number, today: Date, siteId: string): PlanItem {
  let at = now;
  let dayLabel: string | undefined;
  if (t.due) {
    const days = Math.round((startOfDay(t.due) - startOfDay(today)) / 86400000);
    at = days * DAY + t.due.getHours() * 60 + t.due.getMinutes();
    if (days !== 0) dayLabel = shortDay(t.due);
  }
  // Records are completed by the real clock; on the demo clock they may not have happened yet.
  const doneLater = !!t.doneAt && !dayLabel && toMin(clock(t.doneAt)) > now;
  const done = t.status === 'done' && !doneLater;
  const who = t.forName
    ? namesIn(t.forName).map(firstName)
    : t.forRole
      ? onAt(siteId, at).filter(m => m.role === t.forRole).map(m => firstName(m.name))
      : [];
  const started = !!t.progress && t.progress.done > 0 && t.progress.total > 1;
  return {
    id: t.id,
    kind: 'task',
    title: t.title,
    detail: t.why,
    from: source(t.from),
    at,
    due: t.due ? at : undefined,
    dayLabel,
    fixed: t.kind === 'Cash' || /opening|closing|fridge|temperature/i.test(t.title),
    flexible: /^(Edify|Count plan)$/.test(source(t.from)),
    who,
    needsManager: t.needsManager,
    state: done ? 'done' : t.due && at < now ? 'late' : 'open',
    doneText: done ? [t.doneAt ? clock(t.doneAt) : 'Done', t.doneBy ? firstName(t.doneBy) : null].filter(Boolean).join(', ') : undefined,
    href: t.href,
    cta: done ? undefined : started ? 'Continue' : 'Start',
    progress: t.progress && t.progress.total > 1 ? `${t.progress.done} of ${t.progress.total}` : undefined,
    marks: [],
  };
}

function deliveryItems(siteId: string, now: number): PlanItem[] {
  return deliveriesAt(siteId).map(d => {
    const status = statusAt(d, hm(now));
    const name = /Hub run/.test(d.what) ? `${d.from} ${d.what.replace('Hub run', 'run')}` : d.from;
    const window = `${d.window[0]} to ${d.window[1]}`;
    const base = { id: d.id, kind: 'delivery' as const, who: [], marks: [], fixed: true, delivery: status, href: '/receive' };
    if (status === 'due') {
      return { ...base, title: `${name} arrives`, detail: `Due ${window}. Check it in when it lands.`, at: toMin(d.window[0]), state: 'open' as const, cta: 'Check it in' };
    }
    if (status === 'missing') {
      return { ...base, title: `${name} hasn't arrived`, detail: `It was due ${window}. Edify chased ${d.from} at ${hm(toMin(d.window[1]) + 5)}${d.note ? `. ${d.note}.` : '.'}`, at: toMin(d.window[1]), state: 'late' as const, cta: "See what's on it" };
    }
    const came = arrivedBy(d, hm(now))!;
    if (status === 'short' && d.short) {
      return { ...base, title: `${name} came in ${d.short.items} items short`, detail: d.short.lines.join(', '), at: toMin(came), state: 'done' as const, doneText: came, bad: true };
    }
    return { ...base, title: `${name} arrived${status === 'late' ? ' late' : ''}`, at: toMin(came), state: 'done' as const, doneText: came, bad: status === 'late', href: undefined };
  });
}

// ── The plan ────────────────────────────────────────────────────────

export function planDay({ siteId, todo, demo, me, today, approval, waste, planned }: {
  siteId: string; todo: TodoItem[]; demo: DemoState; me?: TeamMember; today: Date; approval?: ApprovalAsk | null;
  /** Not used: shops don't check the forecast in Edify. */
  forecast?: { changes: number } | null;
  /** Waste jobs: a prompt after each rush and a check at close. Only the refined day plan shows them so far. */
  waste?: boolean;
  /** The published day plan for this shop. It replaces the scheduled checklists and cash jobs. */
  planned?: Planned[];
}): Plan {
  const now = demo.clock;
  const replan = !demo.firstVersion;
  const shop = shopOf(siteId);
  const open = shop ? toMin(shop.open) : 6 * 60;
  const close = shop ? toMin(shop.close) : 18 * 60;
  const shift = shiftOf(me);
  const rushes = rushesAt(siteId);
  const myName = me ? firstName(me.name) : '';
  const happened = demo.events.filter(e => e.at <= now).sort((a, b) => a.at - b.at);
  const eventRecords = new Set(demo.events.map(e => e.recordId).filter(Boolean));
  const log: ChangeGroup[] = [];
  let group: ChangeGroup | null = null;

  const begin = (id: string, at: number, trigger: string) => {
    group = { id, at, trigger, changes: [] };
    log.push(group);
  };
  /** Log a change and say whether it stands, i.e. hasn't been undone. */
  const change = (id: string, text: string): boolean => {
    const undone = demo.undone.includes(id);
    group!.changes.push({ id, text, undone });
    return !undone;
  };

  // A checklist that comes round again starts fresh: yesterday's copy is missed, not late today.
  // One-off jobs, from a person or from Edify, stay until they're done.
  const repeats = (t: TodoItem) => /^(Schedule|Rule)/.test(t.from);
  const stale = (t: TodoItem) => !!t.due && startOfDay(t.due) < startOfDay(today) && t.status !== 'done' && repeats(t);

  // With a published plan, its tasks replace the scheduled records. A scheduled checklist that matches one lends it its record.
  const records = todo.filter(t => !eventRecords.has(t.id) && !stale(t));
  const scheduled = (t: TodoItem) => !!planned && /^Schedule/.test(t.from);
  // Edify's extra counts become part of the plan's stock count, and its essentials check part of the plan's order.
  const planCount = planned?.find(p => p.screen === 'stock-count');
  const planOrder = planned?.find(p => p.screen === 'order');
  // Each addition is one of Edify's planning changes, so undoing it takes it back out.
  const allCounts = planCount ? records.filter(t => t.href?.startsWith('/stock?tab=stocktake')) : [];
  const spot = allCounts.find(t => t.from === 'Edify');
  const counts = allCounts.filter(t => t !== spot || !demo.undone.includes('plan:spot'));
  const essentials = planOrder ? records.filter(t => /^Rule/.test(t.from) && /order/i.test(t.title)) : [];
  const folded = new Set([...allCounts, ...essentials].map(t => t.id));
  const countLine = (t: TodoItem) => lower(t.title.replace(/^Count /, '').replace(/ before \d\d:\d\d$/, ''));
  const countLines = counts.map(countLine);
  const spotCount = counts.find(t => t === spot && t.status !== 'done');
  // Anything well past its time was done by whoever had it: the demo clock doesn't replay the morning.
  const slipped = demo.events.some(e => e.kind === 'slip');
  const fromPlan = (p: Planned, record?: TodoItem): PlanItem => {
    const rec = record ? fromTodo(record, now, today, siteId) : null;
    const tickedAt = demo.ticked[p.id];
    const ticked = tickedAt !== undefined && tickedAt <= now;
    const done = rec?.state === 'done' || ticked || (!p.optional && !slipped && now >= p.due + 30);
    const isCount = p === planCount && countLines.length > 0;
    const href = rec?.href ?? (isCount ? counts.find(t => t.status !== 'done')?.href : undefined) ?? p.href;
    const tickable = !!p.read || !href;
    return {
      id: p.id,
      kind: 'task',
      title: p.title,
      detail: p.detail ?? rec?.detail ?? (isCount ? spotCount?.why : undefined),
      from: 'Scheduled',
      at: p.at,
      due: p.due,
      fixed: p.fixed,
      planned: true,
      optional: p.optional,
      who: [],
      state: done ? 'done' : now > p.due && !p.optional ? 'late' : 'open',
      doneText: !done ? undefined : ticked ? hm(tickedAt) : rec?.state === 'done' ? rec.doneText : hm(p.due - 5),
      href: tickable ? undefined : href,
      cta: done || tickable ? undefined : rec?.cta ?? 'Start',
      tickable,
      progress: rec?.progress,
      marks: [],
      planMeta: isCount ? [...(p.meta ?? []), `Includes ${listOf(countLines)}`] : p.meta,
      edifyPart: p.edify,
    };
  };
  const items: PlanItem[] = [
    ...records.filter(t => !scheduled(t) && !folded.has(t.id)).map(t => {
      const item = fromTodo(t, now, today, siteId);
      const ticked = demo.ticked[t.id];
      return item.state !== 'done' && ticked !== undefined && ticked <= now ? { ...item, state: 'done' as const, doneText: hm(ticked), cta: undefined } : item;
    }),
    ...deliveryItems(siteId, now),
    ...(planned ?? [])
      .filter(p => p.screen !== 'forecast' && p.screen !== 'order')
      .map(p => fromPlan(p, records.find(r => r.id === p.checklist?.record))),
  ];
  // Handover jobs wait to one side until someone uses them; once done they join the day.
  const optional = items.filter(i => i.optional && i.state !== 'done');
  for (const i of optional) items.splice(items.indexOf(i), 1);

  const orderDone = now >= CUTOFF || demo.ticked.order !== undefined;
  const order: PlanItem = {
    id: 'order',
    kind: 'order',
    title: "Check and send tomorrow's order",
    detail: 'Your suggested order is ready. Check the lines Edify flagged, then send it.',
    from: 'Ordering',
    at: CUTOFF,
    due: CUTOFF,
    who: [],
    state: orderDone ? 'done' : 'open',
    doneText: orderDone ? `Checked ${hm(Math.min(demo.ticked.order ?? CUTOFF - 8, CUTOFF - 8))}` : undefined,
    href: '/assisted-ordering',
    cta: orderDone ? undefined : 'Check the order',
    marks: [],
  };
  const essentialsOpen = essentials.filter(t => t.status !== 'done' && t.why && !demo.undone.includes('plan:essentials'));
  if (planOrder) {
    const meta = [...(planOrder.meta ?? []), ...essentialsOpen.map(t => `Essentials: ${lower(t.why!)}`)];
    Object.assign(order, { title: planOrder.title, at: planOrder.at, planned: true, planMeta: meta.length ? meta : undefined, edifyPart: planOrder.edify });
  }
  if (approval && !orderDone) {
    const asker = approval.heldBy.split(' ')[0];
    const lines = approval.lines === 1 ? '1 line is' : `${approval.lines} lines are`;
    order.title = `Approve ${asker}'s order`;
    order.detail = `${lines} over 3 times Edify's figure. If you don't approve by ${hm(CUTOFF)}, they go at Edify's figure and the rest goes as it is.`;
    order.href = '/approvals';
    order.cta = 'Review';
    if (now >= CUTOFF - APPROVAL_REMINDER_MIN) {
      order.detail = `Edify reminded you at ${hm(CUTOFF - APPROVAL_REMINDER_MIN)}. ${order.detail}`;
      order.urgent = true;
    }
  }
  items.push(order);

  // Shops don't see or check Pret's forecast in Edify, so there's no forecast job.

  // Waste gets logged as it happens. Most of it happens in a rush, so Edify asks once after each one;
  // a prompt nobody answers drops off after 45 minutes and the closing check picks up what's left.
  if (waste) {
    // A published plan has its own waste task, so Edify doesn't add prompts on top.
    for (const r of planned ? [] : rushes) {
      const id = `waste:${r.label}`;
      const tickedAt = demo.ticked[id];
      const done = tickedAt !== undefined && tickedAt <= now;
      if (!done && now > r.to + 45) continue;
      items.push({
        id,
        kind: 'task',
        title: `Log any waste from the ${lower(r.label)}`,
        detail: 'Drops, remakes and wrong orders. Tell Edify what went, or tick it if nothing did.',
        from: 'Edify',
        at: r.to,
        fixed: true,
        who: [],
        state: done ? 'done' : 'open',
        doneText: done ? hm(tickedAt) : undefined,
        tickable: true,
        marks: [],
      });
    }
    if (!planned?.some(p => p.screen === 'log-waste')) items.push({
      id: 'waste:close',
      kind: 'task',
      title: 'End-of-day waste check',
      detail: "Log anything left that can't be sold tomorrow as out of date. Edify already has what the team logged through the day.",
      from: 'Pret',
      at: close - 30,
      due: close,
      fixed: true,
      who: [],
      needsManager: true,
      state: now > close ? 'late' : 'open',
      href: '/log-waste',
      cta: 'Start',
      marks: [],
    });
  }

  const open_ = (i: PlanItem) => i.state !== 'done';
  const movable = (i: PlanItem) => open_(i) && !i.fixed && (i.kind === 'task' || i.kind === 'order') && i.at < DAY;
  const byAt = (a: PlanItem, b: PlanItem) => a.at - b.at;
  const nextHubRun = (after: number) => items.filter(i => i.kind === 'delivery' && i.state === 'open' && i.at > after && /Hub run/.test(deliveriesAt(siteId).find(d => d.id === i.id)?.what ?? '')).sort(byAt)[0];
  const hubName = (i: PlanItem) => deliveriesAt(siteId).find(d => d.id === i.id)?.from ?? 'the hub';
  const nextRushAfter = (m: number) => rushes.find(r => r.from > m);

  // Before opening: keep the rushes clear of anything that can be done earlier.
  begin('plan', open - 30, 'Planned your day');
  if (spot && spot.status !== 'done') change('plan:spot', `Added ${countLine(spot)} to the ${lower(planCount!.title)}`);
  if (essentials.some(t => t.status !== 'done' && t.why)) change('plan:essentials', `Added the essentials check to ${planOrder!.title}`);
  const floor = shift ? Math.max(shift[0], open) : open;
  for (const item of replan ? items.filter(i => movable(i) && !i.planned).sort(byAt) : []) {
    // A deadline at the end of a rush still means doing it during the rush.
    const rush = rushes.find(r => item.at > r.from && item.at <= r.to);
    if (!rush) continue;
    const to = rush.from - 15;
    if (to < floor) continue;
    const id = `plan:${item.id}`;
    if (change(id, `Moved ${lower(item.title)} from ${hm(item.at)} to ${hm(to)}, before the ${lower(rush.label)}`)) {
      item.marks.push({ text: `Moved from ${hm(item.at)} to keep the ${lower(rush.label)} clear`, changeId: id });
      item.at = to;
    }
  }

  let pace = BASE_PACE[siteId] ?? 0;
  let paceFrom: number | undefined;

  for (const ev of happened) {
    const t = ev.at;
    if (ev.kind === 'ahead' || ev.kind === 'behind') {
      const ahead = ev.kind === 'ahead';
      pace = PACE[ev.kind];
      paceFrom = t;
      if (!replan) continue;
      begin(ev.id, t, `Sales ${ahead ? `${PACE.ahead}% ahead of` : `${-PACE.behind}% behind`} forecast`);
      const run = shop?.hub ? undefined : nextHubRun(t + 20);

      if (ahead) {
        const helper = helperAt(siteId, t, me?.name ?? '');
        const bake = t < 11 * 60
          ? { title: 'Bake two more trays of croissants', detail: `At this rate croissants run out by ${hm(t + 65)}.` }
          : t < 15 * 60
            ? { title: 'Fill the sandwich shelves from the back chiller', detail: `At this rate the front runs empty by ${hm(t + 40)}.` }
            : { title: 'Bake one more tray of cookies', detail: `At this rate cookies run out by ${hm(t + 70)}.` };
        const id = `${ev.id}:add`;
        if (change(id, `Added: ${lower(bake.title)}${helper ? `, for ${firstName(helper.name)}` : ''}`)) {
          items.push({
            id,
            kind: 'added',
            ...bake,
            from: 'Edify',
            at: t + 5,
            due: t + 35,
            who: helper ? [firstName(helper.name)] : [],
            state: demo.ticked[id] !== undefined ? 'done' : now > t + 35 ? 'late' : 'open',
            doneText: demo.ticked[id] !== undefined ? hm(demo.ticked[id]) : undefined,
            tickable: true,
            cta: 'Done',
            marks: [{ text: 'Added by Edify because sales are running ahead', changeId: id }],
          });
        }
        if (run) {
          const rid = `${ev.id}:run`;
          if (change(rid, `Asked ${hubName(run)} for 14 more sandwiches on the ${hm(run.at)} run`)) {
            run.detail = `${run.detail} ${hubName(run)} is adding 14 sandwiches.`;
            run.marks.push({ text: 'Edify asked the hub for 14 more', changeId: rid });
          }
        }
        // A count Edify set can wait while the till is busy, as long as it's still done before the order.
        const count = items.filter(i => movable(i) && i.flexible && i.at >= t && i.at <= t + 60).sort(byAt)[0];
        const rush = count && nextRushAfter(count.at);
        const to = count && Math.min(rush ? rush.from - 30 : count.at + 90, CUTOFF - 45);
        if (count && to && to > count.at) {
          const mid = `${ev.id}:move`;
          if (change(mid, `Moved ${lower(count.title)} from ${hm(count.at)} to ${hm(to)}, while the till is busy`)) {
            count.marks.push({ text: `Moved from ${hm(count.at)} while you're busy on the till. Still before the order`, changeId: mid });
            count.at = to;
            if (count.due !== undefined && count.due < to) count.due = to;
            if (count.state === 'late' && (count.due ?? to) > now) count.state = 'open';
          }
        }
        const oid = `${ev.id}:order`;
        if (!orderDone && change(oid, "Raised tomorrow's suggested order by 6% on the fastest sellers")) {
          order.detail = `${order.detail} Edify has raised it by 6% on the lines selling fastest today.`;
          order.marks.push({ text: 'Raised by 6% because sales are running ahead', changeId: oid });
        }
      } else {
        if (run) {
          const rid = `${ev.id}:run`;
          if (change(rid, `Asked ${hubName(run)} to send 10 fewer sandwiches on the ${hm(run.at)} run`)) {
            run.detail = `${run.detail} ${hubName(run)} is sending 10 fewer sandwiches.`;
            run.marks.push({ text: 'Edify asked the hub for 10 fewer', changeId: rid });
          }
        } else if (shop?.hub) {
          change(`${ev.id}:bench`, 'Cut the lunch bench plan by 10 sandwiches');
        }
        // A quiet hour is a good time for work due later.
        const end = shift ? shift[1] : close;
        const pull = items.filter(i => movable(i) && i.state === 'open' && i.at > t + 45 && i.at < end).sort(byAt)[0];
        if (pull) {
          const mid = `${ev.id}:move`;
          if (change(mid, `Moved ${lower(pull.title)} from ${hm(pull.at)} to ${hm(t + 10)}, while it's quiet`)) {
            pull.marks.push({ text: `Moved from ${hm(pull.at)} because the shop is quiet now`, changeId: mid });
            pull.at = t + 10;
          }
        }
        const oid = `${ev.id}:order`;
        if (!orderDone && change(oid, "Lowered tomorrow's suggested order by 4% on the slowest lines")) {
          order.detail = `${order.detail} Edify has lowered it by 4% on the lines selling slowest today.`;
          order.marks.push({ text: 'Lowered by 4% because sales are running behind', changeId: oid });
        }
      }
    }

    if (ev.kind === 'fridge' && ev.readings) {
      begin(ev.id, t, 'You logged fridge temperatures');
      const check = items.filter(i => i.kind === 'task' && i.state !== 'done' && /fridge temp/i.test(i.title) && i.at < DAY).sort(byAt)[0];
      if (check) {
        check.state = 'done';
        check.doneText = `${hm(t)}, by voice`;
      }
      const over = ev.readings.filter(r => r.temp > FRIDGE_LIMIT);
      if (replan && over.length && ev.recheckAt !== undefined) {
        const id = `${ev.id}:recheck`;
        const names = over.map(r => lower(r.name)).join(' and ');
        if (change(id, `Added a recheck of ${names} at ${hm(ev.recheckAt)}: ${over.map(r => `${r.temp}°C`).join(', ')} is over the ${FRIDGE_LIMIT}°C limit`)) {
          items.push({
            id,
            kind: 'added',
            title: `Recheck ${names}`,
            detail: `${over.length === 1 ? 'It' : 'They'} read ${over.map(r => `${r.temp}°C`).join(' and ')} at ${hm(t)}, over the ${FRIDGE_LIMIT}°C limit. If it's still over, Edify tells Leah.`,
            from: 'Edify',
            at: ev.recheckAt,
            due: ev.recheckAt,
            fixed: true,
            who: myName ? [myName] : [],
            state: demo.ticked[id] !== undefined ? 'done' : now > ev.recheckAt ? 'late' : 'open',
            doneText: demo.ticked[id] !== undefined ? hm(demo.ticked[id]) : undefined,
            tickable: true,
            cta: 'Done',
            marks: [{ text: `Added by Edify because ${names} was too warm`, changeId: id }],
          });
        }
      }
    }

    if (ev.kind === 'recall') {
      const brief = ev.recall ?? { product: RECALL.product, lot: `batch ${RECALL.batch}`, steps: RECALL.steps, madeInto: RECALL.madeInto };
      begin(ev.id, t, `Leah sent a recall of ${brief.product}`);
      const record = todo.find(x => x.id === ev.recordId);
      const base = record ? fromTodo(record, now, today, siteId) : null;
      const done = base?.state === 'done' || ev.doneText !== undefined;
      items.push({
        id: ev.recordId ?? ev.id,
        kind: 'recall',
        title: ev.title ?? RECALL.title,
        detail: ev.detail ?? RECALL.why,
        recall: brief,
        from: 'Leah, Support Centre',
        at: t,
        due: ev.dueAt ?? t + 30,
        sentAt: ev.sentAt,
        fixed: true,
        urgent: !done,
        who: [],
        state: done ? 'done' : now > (ev.dueAt ?? t + 30) ? 'late' : 'open',
        doneText: ev.doneText ?? base?.doneText,
        href: ev.href ?? base?.href ?? '/checklists/history',
        cta: base?.cta ?? 'Start',
        progress: base?.progress,
        marks: [],
      });
      const mine = items
        .filter(i => movable(i) && i.kind === 'task' && i.at >= t - 30 && i.at <= t + 45 && (!i.who.length || i.who.includes(myName)))
        .sort(byAt)[0];
      if (mine && replan) {
        const helper = helperAt(siteId, mine.at, me?.name ?? '');
        const hid = `${ev.id}:hand`;
        if (helper) {
          const name = firstName(helper.name);
          if (change(hid, `Gave ${lower(mine.title)} to ${name}, so you can do the recall`)) {
            mine.marks.push({ text: `Given to ${name} so you can do the recall`, changeId: hid });
            mine.who = [name];
          }
        } else if (change(hid, `Moved ${lower(mine.title)} from ${hm(mine.at)} to ${hm(mine.at + 30)}, after the recall`)) {
          mine.marks.push({ text: `Moved from ${hm(mine.at)} to make room for the recall`, changeId: hid });
          mine.at += 30;
        }
      }
      const madeInto = brief.madeInto;
      if (madeInto && shop?.hub && replan) change(`${ev.id}:bench`, `Took ${madeInto} off the bench plan until the recall is lifted`);
      const run = !madeInto || shop?.hub || !replan ? undefined : nextHubRun(t);
      if (run) {
        const rid = `${ev.id}:run`;
        if (change(rid, `${hubName(run)} took ${madeInto} off the ${hm(run.at)} run`)) {
          run.detail = `${run.detail} No ${madeInto} on this run.`;
          run.marks.push({ text: `${madeInto} taken off because of the recall`, changeId: rid });
        }
      }
    }
  }

  // Tasks belong to the shop. The manager can give one to someone, and it's theirs from then on.
  for (const i of items) {
    const to = demo.assigned?.[i.id];
    if (to && i.state !== 'done') {
      i.who = [to];
      i.assignedTo = to;
    }
  }

  items.sort((a, b) => a.at - b.at || Number(!!b.urgent) - Number(!!a.urgent));
  log.sort((a, b) => a.at - b.at);
  return { items, log: log.filter(g => g.changes.length || (replan && g.id !== 'plan')), pace, basePace: BASE_PACE[siteId] ?? 0, paceFrom, rushes, shift, open, close, optional };
}

// ── Reading the plan ────────────────────────────────────────────────

export function groupsOf(plan: Plan, now: number) {
  const end = plan.shift?.[1] ?? plan.close;
  const open = plan.items.filter(i => i.state !== 'done' && i.at < DAY);
  const isNow = (i: PlanItem) => i.state === 'late' || i.urgent || i.at <= now + 30;
  const nowItems = open.filter(isNow).sort((a, b) => Number(!!b.urgent) - Number(!!a.urgent) || Number(b.state === 'late') - Number(a.state === 'late') || a.at - b.at);
  const rest = open.filter(i => !isNow(i));
  return {
    now: nowItems,
    next: rest.filter(i => i.at <= now + 180 && i.at < end),
    later: rest.filter(i => i.at > now + 180 && i.at < end),
    after: rest.filter(i => i.at >= end),
    week: plan.items.filter(i => i.state !== 'done' && i.at >= DAY),
    done: plan.items.filter(i => i.state === 'done' && i.at < DAY),
  };
}

/** Today's forecast takings by hour, shaped by the shop's rushes. */
export function hourlyForecast(siteId: string, plan: Plan): { hour: number; value: number }[] {
  const total = todayForecast(siteId).total;
  const hours: number[] = [];
  for (let h = Math.floor(plan.open / 60); h < Math.ceil(plan.close / 60); h++) hours.push(h);
  const weight = (h: number) => {
    const mid = h * 60 + 30;
    const r = plan.rushes.find(x => mid >= x.from && mid < x.to);
    if (!r) return h >= 15 ? 0.8 : 1;
    const peak = /lunch/i.test(r.label) ? 2.6 : 1.7;
    const centre = (r.from + r.to) / 2;
    return peak * (1 - 0.3 * Math.abs(mid - centre) / ((r.to - r.from) / 2));
  };
  const sum = hours.reduce((s, h) => s + weight(h), 0) || 1;
  return hours.map(h => ({ hour: h, value: (total * weight(h)) / sum }));
}

/**
 * How an hour sold against its forecast, as a multiplier. The shop's usual pace until sales moved,
 * the new pace after, and a steady wobble of a few percent so no two hours read the same.
 */
export function hourFactor(siteId: string, plan: Plan, hour: number): number {
  const mid = hour * 60 + 30;
  const pace = plan.paceFrom !== undefined && mid >= plan.paceFrom ? plan.pace : plan.basePace ?? plan.pace;
  const seed = [...`${siteId}${hour}`].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 997, 7);
  return 1 + pace / 100 + ((seed % 13) - 6) / 100;
}

export type Segment = { label: string; from: number; to: number };

/** The day in parts: before, during and between the rushes. */
export function segmentsOf(plan: Plan): Segment[] {
  const out: Segment[] = [];
  let cursor = plan.open;
  plan.rushes.forEach((r, k) => {
    if (r.from > cursor) out.push({ label: k === 0 ? 'Opening' : r.from <= 12 * 60 + 30 ? 'Mid-morning' : 'Afternoon', from: cursor, to: r.from });
    out.push({ label: r.label.replace(/ rush$/, ''), from: r.from, to: r.to });
    cursor = r.to;
  });
  if (plan.close > cursor) out.push({ label: cursor < 15 * 60 ? 'Afternoon' : 'Evening', from: cursor, to: plan.close });
  return out;
}

/** Sold against forecast for a part of the day, up to `now`, in percent. Null if it hasn't started. */
export function segmentPace(siteId: string, plan: Plan, bars: { hour: number; value: number }[], seg: Segment, now: number): number | null {
  const end = Math.min(seg.to, now);
  if (end <= seg.from) return null;
  let forecast = 0;
  let sold = 0;
  for (const b of bars) {
    const mins = Math.max(0, Math.min(end, (b.hour + 1) * 60) - Math.max(seg.from, b.hour * 60));
    forecast += (b.value * mins) / 60;
    sold += (b.value * hourFactor(siteId, plan, b.hour) * mins) / 60;
  }
  return forecast ? Math.round((sold / forecast - 1) * 100) : null;
}
