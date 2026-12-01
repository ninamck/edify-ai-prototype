import { arrivedBy, deliveriesAt, statusAt, todayForecast, type DeliveryStatus } from '@/components/Pret/briefing/briefingData';import type { ApprovalAsk } from '@/components/Pret/orderDesk';
import type { TodoItem } from '@/components/Pret/tasks/todo';
import { firstName, namesIn, shopOf, teamAt, type TeamMember } from '@/components/Pret/tasks/teams';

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
  why: 'BFL says batch L2304 may contain mustard, which is not on the label. Take every tub from that batch out of the walk-in, count them, and put them in the returns cage.',
  product: 'Coronation Mayo',
  productId: 'pret-coronation-mayo-chef-special-new-pack-size',
  batch: 'L2304',
  /** What the Hub makes with it, so what comes off the next run. */
  madeInto: 'Coronation Chicken',
  steps: ['Take every tub from batch L2304 out of the walk-in', 'Count them and photograph a batch label', 'Label them DO NOT USE and put them in the returns cage'],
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
export type RecallBrief = { product: string; batch: string; steps: string[]; madeInto?: string };

export type DemoEvent = {
  id: string;
  kind: 'ahead' | 'behind' | 'recall' | 'fridge';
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
};

export type Change = { id: string; text: string; undone: boolean };
export type ChangeGroup = { id: string; at: number; trigger: string; changes: Change[] };

export type Plan = {
  items: PlanItem[];
  log: ChangeGroup[];
  pace: number;
  rushes: Rush[];
  shift: [number, number] | null;
  open: number;
  close: number;
};

// ── Helpers ─────────────────────────────────────────────────────────

const PROPER = /^(Pret|Victoria|Gatwick|Heathrow|Bidfood|Arla|Fresh|King's|Islington)\b/;
const lower = (t: string) => (PROPER.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));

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

export function planDay({ siteId, todo, demo, me, today, approval, forecast }: {
  siteId: string; todo: TodoItem[]; demo: DemoState; me?: TeamMember; today: Date; approval?: ApprovalAsk | null;
  /** Pret's forecast for tomorrow, and how many lines the GM has changed. */
  forecast?: { changes: number } | null;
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

  const items: PlanItem[] = [
    ...todo.filter(t => !eventRecords.has(t.id) && !stale(t)).map(t => fromTodo(t, now, today, siteId)),
    ...deliveryItems(siteId, now),
  ];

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

  // The GM's first job: look at Pret's forecast for tomorrow. It's optional, so it never goes late;
  // if nobody checks it, Pret's figures stand at the deadline.
  let check: PlanItem | null = null;
  if (forecast) {
    const checkedAt = demo.ticked[FORECAST_CHECK];
    const checked = checkedAt !== undefined && checkedAt <= now && checkedAt < FORECAST_DUE;
    const lapsed = !checked && now >= FORECAST_DUE;
    const changes = forecast.changes === 0 ? 'no changes' : forecast.changes === 1 ? '1 change' : `${forecast.changes} changes`;
    check = {
      id: FORECAST_CHECK,
      kind: 'forecast',
      title: "Check tomorrow's forecast",
      from: 'Pret',
      at: shift ? shift[0] : open,
      due: FORECAST_DUE,
      flexible: true,
      who: myName ? [myName] : [],
      state: checked || lapsed ? 'done' : 'open',
      doneText: checked ? `${hm(checkedAt)}, ${changes}` : lapsed ? `Pret's figures used at ${hm(FORECAST_DUE)}` : undefined,
      action: 'forecast',
      cta: 'Check it',
      marks: [],
    };
    items.push(check);
    if (checked) order.detail = `${order.detail} It uses tomorrow's forecast as you checked it at ${hm(checkedAt)}.`;
    else if (lapsed) order.detail = `${order.detail} It uses Pret's forecast for tomorrow as it came in.`;
  }

  const open_ = (i: PlanItem) => i.state !== 'done';
  const movable = (i: PlanItem) => open_(i) && !i.fixed && (i.kind === 'task' || i.kind === 'order') && i.at < DAY;
  const byAt = (a: PlanItem, b: PlanItem) => a.at - b.at;
  const nextHubRun = (after: number) => items.filter(i => i.kind === 'delivery' && i.state === 'open' && i.at > after && /Hub run/.test(deliveriesAt(siteId).find(d => d.id === i.id)?.what ?? '')).sort(byAt)[0];
  const hubName = (i: PlanItem) => deliveriesAt(siteId).find(d => d.id === i.id)?.from ?? 'the hub';
  const nextRushAfter = (m: number) => rushes.find(r => r.from > m);

  // Before opening: keep the rushes clear of anything that can be done earlier.
  begin('plan', open - 30, 'Planned your day');
  const floor = shift ? Math.max(shift[0], open) : open;
  for (const item of replan ? items.filter(movable).sort(byAt) : []) {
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

  for (const ev of happened) {
    const t = ev.at;
    if (ev.kind === 'ahead' || ev.kind === 'behind') {
      const ahead = ev.kind === 'ahead';
      pace = PACE[ev.kind];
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
      const brief = ev.recall ?? { product: RECALL.product, batch: RECALL.batch, steps: RECALL.steps, madeInto: RECALL.madeInto };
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

  // A check that hasn't happened yet waits out the rush, as long as it still lands before the deadline.
  const waited = check?.state === 'open' ? rushes.filter(r => r.from <= now && r.from > check!.at && r.to + 15 < FORECAST_DUE).pop() : undefined;
  if (replan && check && waited) {
    const to = waited.to + 15;
    begin(`forecast:${waited.label}`, waited.from, `The ${lower(waited.label)} started`);
    const id = `forecast:${waited.label}:move`;
    const text = `Moved from ${hm(check.at)} to ${hm(to)}, after the ${lower(waited.label)}`;
    if (change(id, `${text.replace('Moved', "Moved check tomorrow's forecast")}. Still before ${hm(FORECAST_DUE)}`)) {
      // Once the new time comes round the move has done its job, so only the log keeps it.
      if (now < to) check.marks.push({ text, changeId: id });
      check.at = to;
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
  return { items, log: log.filter(g => g.changes.length || (replan && g.id !== 'plan')), pace, rushes, shift, open, close };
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
