import type { EdifyActionKind } from '@/app/checklists/types';
import { EDIFY_ACTION } from '@/components/Pret/tasks/TaskSteps';
import { TASK_SHOPS, firstName, teamAt, type TeamMember } from '@/components/Pret/tasks/teams';

/**
 * Mock-up only: how head office sets up the shop day plan, like configuring an
 * AI skill. Edify's readings are scripted, and `previewFor` is a simple stand-in
 * for the real planner.
 */

export type Role = 'gm' | 'lead' | 'team';
export type ShopType = 'station' | 'airport' | 'high-street';
export type Shops = 'all' | ShopType[];
export type JobKind = 'edify' | 'checklist' | 'read' | 'note';
export type Who = 'anyone' | Role;
export type Anchor = 'clock' | 'opening' | 'hub' | 'rush' | 'cutoff' | 'close' | 'shift';
export type Every = 'day' | 'weekdays' | 'once';
export type EventKind = 'normal' | 'ahead' | 'late' | 'recall';

export type Job = {
  id: string;
  kind: Exclude<JobKind, 'note'>;
  title: string;
  action?: EdifyActionKind;
  checklist?: string;
  part?: 'whole' | 'section' | 'step';
  steps?: number;
  body?: string;
  anchor: Anchor;
  /** Clock time when the anchor is 'clock'. */
  at?: string;
  /** Minutes from the anchor; negative is before. */
  offset: number;
  minutes: number;
  every: Every;
  onceOn?: string;
  who: Who;
  shops: Shops;
  /** Edify may move it to keep the rush clear. */
  flexible: boolean;
  needsManager: boolean;
  foodSafety: boolean;
  why?: string;
  /** The note Edify found this task in. */
  fromNote?: string;
};

export type Note = {
  id: string;
  title: string;
  body: string;
  forRole: Partial<Record<Role, string>>;
  shops: Shops;
  from: string;
  until?: string;
};

export type Source = { id: 'playbook' | 'rota' | 'forecast' | 'deliveries' | 'recalls' | 'weather'; label: string; use: string; on: boolean; locked?: string; offEffect?: string };
export type Guardrail = { id: 'g-food' | 'g-rush' | 'g-give' | 'g-cutoff'; text: string; detail: string; on: boolean; locked?: string };

export type Setup = { brief: string; sources: Source[]; notes: Note[]; jobs: Job[]; guardrails: Guardrail[] };

export const ROLES: Role[] = ['gm', 'lead', 'team'];
export const ROLE_LABEL: Record<Role, string> = { gm: 'GMs', lead: 'Shift leads', team: 'Team members' };
export const WHO_LABEL: Record<Who, string> = { anyone: 'Anyone on shift', gm: 'The GM', lead: 'The shift lead', team: 'A team member' };
export const SHOP_TYPES: { id: ShopType; label: string }[] = [
  { id: 'station', label: 'Station' },
  { id: 'airport', label: 'Airport' },
  { id: 'high-street', label: 'High street' },
];

export const ACTIONS: { id: EdifyActionKind; label: string; href: string; ticks: string }[] = [
  { id: 'receive', ...EDIFY_ACTION.receive, ticks: 'when the delivery is received' },
  { id: 'stock-count', ...EDIFY_ACTION['stock-count'], ticks: 'when the count is saved' },
  { id: 'log-waste', ...EDIFY_ACTION['log-waste'], ticks: 'when waste is logged' },
  { id: 'cash-safe-float', ...EDIFY_ACTION['cash-safe-float'], ticks: 'when the safe count is saved' },
  { id: 'cash-close', ...EDIFY_ACTION['cash-close'], ticks: 'when the day is closed' },
];
export const actionOf = (id?: EdifyActionKind) => ACTIONS.find(a => a.id === id);

export const CHECKLISTS: { name: string; steps: number; foodSafety?: boolean }[] = [
  { name: 'Opening checks', steps: 18, foodSafety: true },
  { name: 'Fridge temperatures', steps: 3, foodSafety: true },
  { name: 'Clean the coffee machine', steps: 6 },
  { name: 'Christmas display', steps: 6 },
  { name: 'Closing checks', steps: 14, foodSafety: true },
];

/** Today in the demo is Monday 14 December. */
export const TODAY = '2026-12-14';
export const DAYS = [
  { iso: '2026-12-15', label: 'Tue 15 Dec' },
  { iso: '2026-12-16', label: 'Wed 16 Dec' },
  { iso: '2026-12-17', label: 'Thu 17 Dec' },
  { iso: '2026-12-18', label: 'Fri 18 Dec' },
];
export const PREVIEW_DAYS = [{ iso: TODAY, label: 'Today, Mon 14 Dec' }, ...DAYS];
export const dayLabel = (iso: string) => DAYS.find(d => d.iso === iso)?.label ?? new Date(`${iso}T12:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/** The shops the preview can show, with their hub runs. */
export const PREVIEW_SHOPS: { id: string; type: ShopType; hubRuns: string[] }[] = [
  { id: 'fitzroy-kings-cross', type: 'station', hubRuns: ['06:15', '10:30'] },
  { id: 'fitzroy-heathrow', type: 'airport', hubRuns: ['05:00', '11:00'] },
  { id: 'fitzroy-islington', type: 'high-street', hubRuns: ['06:45', '10:45'] },
];

export const RUSH = { start: toMin('11:45'), end: toMin('14:00') };
export const CUTOFF = toMin('15:00');
const LATE_BY = 45;

export function toMin(hm: string): number {
  const [h, m] = hm.split(':').map(Number);
  return h * 60 + m;
}
export function hm(min: number): string {
  const m = ((min % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
const dur = (min: number) => (min % 60 === 0 ? `${min / 60} ${min === 60 ? 'hour' : 'hours'}` : min > 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`);

export const newId = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 8)}`;

export function shopsLabel(s: Shops): string {
  if (s === 'all' || s.length === 3) return 'Every shop';
  const names = s.map(t => SHOP_TYPES.find(x => x.id === t)!.label.toLowerCase());
  const joined = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
  return `${joined.charAt(0).toUpperCase()}${joined.slice(1)} shops`;
}
const reachesType = (s: Shops, t: ShopType) => s === 'all' || s.includes(t);

/** "30 min before opening", in the words Leah would use. */
export function whenLabel(j: Pick<Job, 'anchor' | 'at' | 'offset'>): string {
  const off = Math.abs(j.offset);
  const rel = (thing: string) => (j.offset === 0 ? `${thing}` : `${dur(off)} ${j.offset < 0 ? 'before' : 'after'} ${thing.replace(/^When /, '').replace(/^At /, '')}`);
  switch (j.anchor) {
    case 'clock': return `At ${j.at ?? '09:00'}`;
    case 'opening': return j.offset === 0 ? 'When the shop opens' : rel('opening');
    case 'hub': return j.offset === 0 ? 'When each hub run lands' : rel('each hub run lands');
    case 'rush': return j.offset === 0 ? 'When the lunch rush starts' : rel('the lunch rush');
    case 'cutoff': return j.offset === 0 ? 'When the order closes' : rel('the order closes');
    case 'close': return j.offset === 0 ? 'At close' : rel('close');
    case 'shift': return "At the start of each person's shift";
  }
}
export function everyLabel(j: Pick<Job, 'every' | 'onceOn'>): string {
  return j.every === 'day' ? 'Every day' : j.every === 'weekdays' ? 'Weekdays' : `Once, ${dayLabel(j.onceOn ?? DAYS[2].iso)}`;
}
/** What the row says under its title on the day plan. */
export function jobMeta(j: Job): string {
  if (j.kind === 'edify') {
    const a = actionOf(j.action);
    return a ? `Opens ${a.label}. Ticks itself ${a.ticks}` : 'Opens a screen in Edify';
  }
  if (j.kind === 'checklist') return j.part && j.part !== 'whole' ? `One ${j.part} of ${j.checklist ?? 'a checklist'}` : `${j.steps ?? 1} ${j.steps === 1 ? 'step' : 'steps'}`;
  return 'Read and confirm';
}

export const SEED_BRIEF = 'Food safety first. Keep the lunch rush clear. Tell the GM about anything late from the hub. Team members only see their own tasks.';

const ALL: Shops = 'all';
const base = { offset: 0, minutes: 15, every: 'day' as Every, shops: ALL, needsManager: false, foodSafety: false, flexible: false };

export const SEED: Setup = {
  brief: SEED_BRIEF,
  sources: [
    { id: 'playbook', label: 'Playbook', use: 'The tasks, rules and values every shop works to', on: true, locked: 'The day plan is built from it' },
    { id: 'rota', label: 'Rota', use: 'Who is on, so each task goes to a named person', on: true, offEffect: "Tasks go to the shop, not a named person, and Edify can't tell when no one is on to do them." },
    { id: 'forecast', label: 'Forecast and tills', use: 'When the rush comes, and whether sales are running ahead', on: true, offEffect: "Edify can't spot sales running ahead, so it won't add bakes or move the rush." },
    { id: 'deliveries', label: 'Deliveries and hub runs', use: 'When each run lands, and when one is late', on: true, offEffect: 'Hub run tasks use the first run only, and late runs go unnoticed.' },
    { id: 'recalls', label: 'Recalls', use: 'Puts a recall at the top of every plan it affects', on: true, locked: 'Needed for food safety' },
    { id: 'weather', label: 'Weather', use: 'Warns the GM when weather will change what sells', on: false },
  ],
  notes: [
    {
      id: 'n-wrap',
      title: 'Chicken wrap allergen change',
      body: 'The chicken wrap now contains mustard. Swap the allergen cards before opening and brief the team.',
      forRole: { gm: 'The chicken wrap now contains mustard. Swap the allergen cards before opening and brief the team.', lead: 'The chicken wrap now contains mustard. Check the new cards are out.', team: 'The chicken wrap now contains mustard. Tell anyone who asks.' },
      shops: ALL,
      from: '2026-12-14',
      until: '2026-12-20',
    },
  ],
  jobs: [
    { ...base, id: 'j-opening', kind: 'checklist', title: 'Opening checks', checklist: 'Opening checks', part: 'whole', steps: 18, anchor: 'opening', offset: 0, minutes: 20, who: 'anyone', foodSafety: true },
    { ...base, id: 'j-receive', kind: 'edify', title: 'Receive hub run', action: 'receive', anchor: 'hub', offset: 0, who: 'anyone', why: 'Edify checks the run against what the shop ordered' },
    { ...base, id: 'j-safe', kind: 'edify', title: 'Count the safe', action: 'cash-safe-float', anchor: 'opening', offset: 60, minutes: 10, who: 'gm', needsManager: true, flexible: true },
    { ...base, id: 'j-fridge', kind: 'checklist', title: 'Fridge temperatures', checklist: 'Fridge temperatures', part: 'whole', steps: 3, anchor: 'clock', at: '09:30', minutes: 10, who: 'gm', foodSafety: true },
    { ...base, id: 'j-count', kind: 'edify', title: 'Count stock for the order', action: 'stock-count', anchor: 'cutoff', offset: -120, minutes: 30, who: 'gm', flexible: true, why: 'The order uses the count, so it has to land before 15:00' },
    { ...base, id: 'j-clean', kind: 'checklist', title: 'Clean the coffee machine', checklist: 'Clean the coffee machine', part: 'whole', steps: 6, anchor: 'clock', at: '15:30', minutes: 20, every: 'weekdays', who: 'team', flexible: true },
    { ...base, id: 'j-waste', kind: 'edify', title: 'Log waste', action: 'log-waste', anchor: 'close', offset: -30, minutes: 15, who: 'anyone', flexible: true },
    { ...base, id: 'j-close', kind: 'edify', title: 'Close the day', action: 'cash-close', anchor: 'close', offset: 0, minutes: 15, who: 'lead', needsManager: true },
  ],
  guardrails: [
    { id: 'g-food', text: 'Food safety checks keep their time', detail: 'Edify never moves them to make room.', on: true, locked: 'Food safety law: checks happen when they are set' },
    { id: 'g-rush', text: 'Nothing moves into the lunch rush', detail: 'Tasks Edify can move go before 11:45 or after 14:00.', on: true },
    { id: 'g-give', text: 'Edify can give a task to someone else on shift', detail: "When the person it's for isn't on, or is dealing with a recall.", on: true },
    { id: 'g-cutoff', text: 'The 15:00 order cut-off never moves', detail: 'Anything the order needs lands before it.', on: true, locked: 'Hub production plans around it' },
  ],
};

/* ---------- Reading the brief (scripted) ---------- */

export type ReadingKey = 'food' | 'rush' | 'hub' | 'team' | 'unknown';
export type Reading = { key: ReadingKey; sentence: string; text: string; guardrail?: Guardrail['id'] };

export function readBrief(brief: string): Reading[] {
  const sentences = brief.split(/(?<=[.!?])\s+|\n+/).map(s => s.trim()).filter(Boolean);
  return sentences.map((sentence): Reading => {
    const s = sentence.toLowerCase();
    if (/food safety|temperature|allergen/.test(s)) return { key: 'food', sentence, text: 'When two tasks are due together, the food safety one comes first and is marked Food safety.' };
    if (/rush|busy|lunch/.test(s)) return { key: 'rush', sentence, text: 'Nothing moves into the lunch rush, 11:45 to 14:00.', guardrail: 'g-rush' };
    if (/late|hub|deliver/.test(s)) return { key: 'hub', sentence, text: 'When a hub run is late, it leads the GM\'s plan, and tasks that depend on it move with it.' };
    if (/team member|own (jobs|tasks)|only see/.test(s)) return { key: 'team', sentence, text: "Team members see their own tasks and head office notes, nothing else." };
    return { key: 'unknown', sentence, text: "Edify can't plan around this. Edit it, or make it a note for shops." };
  });
}

/* ---------- Drafted context (scripted) ---------- */

export const SEED_MEMO = "Christmas menu launches Thursday 17 December in every station and high street shop. Swap the counter display to the Christmas set before opening on Thursday; the display kit comes on Wednesday's last hub run. The turkey and stuffing baguette contains celery and mustard, so everyone needs to read the new allergen card before their first shift on Thursday. Expect breakfast to be busier than usual for the first week.";

export type Extraction = Omit<Note, 'id' | 'body'> & { datesText: string; also?: string; jobs: Job[]; jobsNote?: string; leftOut?: string };

export function extractNote(body: string): Extraction {
  const t = body.toLowerCase();
  if (/christmas/.test(t)) {
    return {
      title: 'Christmas menu launch',
      forRole: {
        gm: "Christmas menu launches Thursday. Swap the counter display before opening; the kit comes on Wednesday's last hub run. Breakfast will be busier for the first week.",
        lead: 'Christmas menu launches Thursday. Check the counter display is the Christmas set.',
        team: 'Christmas menu from Thursday. Read the new allergen card before your first shift.',
      },
      shops: /airport/.test(t) ? 'all' : ['station', 'high-street'],
      from: '2026-12-17',
      until: '2026-12-23',
      datesText: 'From Thu 17 Dec. Busier breakfasts until Wed 23 Dec.',
      also: 'Edify will plan breakfast as busier at these shops until Wed 23 Dec.',
      leftOut: 'Airport shops: the memo names station and high street shops only.',
      jobs: [
        { ...base, id: newId('j'), kind: 'read', title: 'Read the new allergen card', body: 'The turkey and stuffing baguette contains celery and mustard.', anchor: 'shift', offset: 0, minutes: 5, every: 'once', onceOn: '2026-12-17', who: 'anyone', shops: ['station', 'high-street'], foodSafety: true, why: 'The Christmas baguette contains celery and mustard' },
        { ...base, id: newId('j'), kind: 'checklist', title: 'Set up the Christmas display', checklist: 'Christmas display', part: 'whole', steps: 6, anchor: 'opening', offset: 0, minutes: 30, every: 'once', onceOn: '2026-12-17', who: 'anyone', shops: ['station', 'high-street'], why: 'The Christmas menu launches today' },
      ],
      jobsNote: "The memo says before opening, but the rota has nobody in before opening at King's Cross or Islington. Edify set the display for whoever opens, as the shop opens.",
    };
  }
  const words = body.trim().split(/\s+/);
  const title = words.slice(0, 6).join(' ').replace(/[.,;:]$/, '') || 'New note';
  const text = body.trim();
  return { title, forRole: { gm: text, lead: text, team: text }, shops: 'all', from: DAYS[0].iso, datesText: 'Edify found no dates, so it starts tomorrow.', jobs: [] };
}

/* ---------- Asking for a task (scripted) ---------- */

export function parseJobAsk(text: string): Partial<Job> {
  const t = text.toLowerCase();
  const out: Partial<Job> = {};
  if (/count/.test(t) && !/safe/.test(t)) Object.assign(out, { kind: 'edify', action: 'stock-count' });
  else if (/receive|delivery|hub run/.test(t)) Object.assign(out, { kind: 'edify', action: 'receive' });
  else if (/waste/.test(t)) Object.assign(out, { kind: 'edify', action: 'log-waste' });
  else if (/safe/.test(t)) Object.assign(out, { kind: 'edify', action: 'cash-safe-float' });
  else if (/close the day|cash up/.test(t)) Object.assign(out, { kind: 'edify', action: 'cash-close' });
  else if (/read/.test(t)) Object.assign(out, { kind: 'read' });
  else Object.assign(out, { kind: 'checklist' });
  const what = text.replace(/\b(at|in|for)\s+(every\s+)?(station|airport|high street)\s+shops?\b/i, '').replace(/\b(before|by|at|after)\s+\d{1,2}(:\d{2})?\s*(am|pm)?\b/i, '').replace(/\s+/g, ' ').trim();
  if (what) out.title = what.charAt(0).toUpperCase() + what.slice(1);
  const shops = SHOP_TYPES.filter(s => t.includes(s.label.toLowerCase())).map(s => s.id);
  if (shops.length) out.shops = shops;
  const time = t.match(/\b(before|by|at|after)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/);
  if (time) {
    let h = Number(time[2]);
    if (time[4] === 'pm' && h < 12) h += 12;
    if (!time[4] && h < 6) h += 12;
    const at = `${String(h).padStart(2, '0')}:${time[3] ?? '00'}`;
    const before = time[1] === 'before' || time[1] === 'by';
    Object.assign(out, { anchor: 'clock', at: before ? hm(toMin(at) - 30) : at, flexible: before });
  }
  if (/manager|gm\b/.test(t)) Object.assign(out, { who: 'gm', needsManager: true });
  return out;
}

export function blankJob(): Job {
  return { ...base, id: newId('j'), kind: 'edify', title: '', action: 'stock-count', anchor: 'clock', at: '10:00', offset: 0, minutes: 15, who: 'anyone', flexible: true };
}

/* ---------- What changed ---------- */

export const lowerFirst = (s: string) => (s.startsWith('Edify') ? s : s.charAt(0).toLowerCase() + s.slice(1));

/** `when` is the first day shops see the change. Anything without its own date starts with tomorrow's plan. */
export type Change = { id: string; text: string; section: 'Tasks' | 'Notes' | 'Rules' | 'Day plan'; when: string };

export function changesOf(live: Setup, draft: Setup): Change[] {
  const out: Change[] = [];
  const next = DAYS[0].iso;
  const later = (iso: string) => (iso > next ? iso : next);
  if (live.brief.trim() !== draft.brief.trim()) out.push({ id: 'brief', text: 'The brief is rewritten.', section: 'Day plan', when: next });
  for (const s of draft.sources) {
    const was = live.sources.find(x => x.id === s.id);
    if (was && was.on !== s.on) out.push({ id: `s-${s.id}`, text: s.on ? `Edify starts reading ${s.label.toLowerCase()}.` : `Edify stops reading ${s.label.toLowerCase()}.`, section: 'Day plan', when: next });
  }
  for (const g of draft.guardrails) {
    const was = live.guardrails.find(x => x.id === g.id);
    if (was && was.on !== g.on) out.push({ id: g.id, text: g.on ? `Rule on: ${lowerFirst(g.text)}.` : `Rule off: ${lowerFirst(g.text)}.`, section: 'Rules', when: next });
  }
  for (const n of draft.notes) {
    const was = live.notes.find(x => x.id === n.id);
    const until = n.until ? `, until ${dayLabel(n.until)}` : '';
    if (!was) out.push({ id: n.id, text: `New note: ${n.title}, for ${shopsLabel(n.shops).toLowerCase()}${until}.`, section: 'Notes', when: later(n.from) });
    else if (JSON.stringify(was) !== JSON.stringify(n)) out.push({ id: n.id, text: `Note changed: ${n.title}${until}.`, section: 'Notes', when: later(n.from) });
  }
  for (const n of live.notes) if (!draft.notes.some(x => x.id === n.id)) out.push({ id: n.id, text: `Note removed: ${n.title}.`, section: 'Notes', when: next });
  for (const j of draft.jobs) {
    const was = live.jobs.find(x => x.id === j.id);
    const when = j.every === 'once' && j.onceOn ? later(j.onceOn) : next;
    const how = j.every === 'once' ? 'that day only' : lowerFirst(everyLabel(j));
    if (!was) out.push({ id: j.id, text: `New task: ${j.title}, ${lowerFirst(whenLabel(j))}, ${how}.`, section: 'Tasks', when });
    else if (JSON.stringify(was) !== JSON.stringify(j)) out.push({ id: j.id, text: `Task changed: ${j.title}.`, section: 'Tasks', when });
  }
  for (const j of live.jobs) if (!draft.jobs.some(x => x.id === j.id)) out.push({ id: j.id, text: `Task removed: ${j.title}.`, section: 'Tasks', when: next });
  return out.sort((a, b) => a.when.localeCompare(b.when));
}

/* ---------- The preview ---------- */

export type Person = { name: string; role: Role; shift: [number, number] | null };

const roleOf = (m: TeamMember): Role => (m.role === 'Team member' ? 'team' : m.role === 'Shift lead' ? 'lead' : 'gm');
export function peopleAt(siteId: string): Person[] {
  return teamAt(siteId).map(m => ({ name: m.name, role: roleOf(m), shift: m.shift ? (m.shift.split('-').map(toMin) as [number, number]) : null }));
}
export function shopFacts(siteId: string) {
  const shop = TASK_SHOPS.find(s => s.siteId === siteId)!;
  const extra = PREVIEW_SHOPS.find(s => s.id === siteId)!;
  return { name: shop.short, type: extra.type, open: toMin(shop.open), close: toMin(shop.close), hubRuns: extra.hubRuns.map(toMin) };
}

export type Line = {
  key: string;
  time: number;
  minutes: number;
  title: string;
  meta?: string;
  kind: Job['kind'] | 'event' | 'fixed' | 'recall';
  source: { label: string; target?: string };
  moved?: string;
  foodSafety?: boolean;
  assignee?: string | null;
  mine: boolean;
  unassigned?: boolean;
};
export type Preview = {
  headline: string;
  notes: { key: string; title: string; text: string; target?: string }[];
  lines: Line[];
  leftOut: { key: string; title: string; why: string; target?: string }[];
  /** Jobs nobody on shift can do at this shop. */
  unassigned: string[];
  rush: [number, number];
};

const onAt = (p: Person, t: number) => !!p.shift && t >= p.shift[0] && t <= p.shift[1];
const inRange = (n: Note, day: string) => n.from <= day && (!n.until || n.until >= day);

/** The day plan one person would see, at one time, on the day the setup starts. */
export function previewFor(setup: Setup, siteId: string, personName: string, now: number, event: EventKind, day: string): Preview {
  const shop = shopFacts(siteId);
  const people = peopleAt(siteId);
  const me = people.find(p => p.name === personName) ?? people[0];
  const src = (id: Source['id']) => setup.sources.find(s => s.id === id)!.on;
  const guard = (id: Guardrail['id']) => setup.guardrails.find(g => g.id === id)!.on;
  const readings = readBrief(setup.brief);
  const reads = (k: ReadingKey) => readings.some(r => r.key === k);
  const leadsView = me.role !== 'team' || !reads('team');
  const first = firstName(me.name);

  const leftOut: Preview['leftOut'] = [];
  const lines: Line[] = [];
  const unassigned: string[] = [];

  const ahead = event === 'ahead' && src('forecast');
  if (event === 'ahead' && !src('forecast')) leftOut.push({ key: 'ev-ahead', title: 'Sales running 18% ahead', why: "Edify can't see the tills: Forecast and tills is off.", target: 'src-forecast' });
  const rush: [number, number] = ahead ? [RUSH.start - 15, RUSH.end + 15] : [RUSH.start, RUSH.end];

  const hubRuns = src('deliveries') ? [...shop.hubRuns] : [shop.hubRuns[0]];
  let lateRun = -1;
  if (event === 'late') {
    if (!src('deliveries')) leftOut.push({ key: 'ev-late', title: 'Hub run 45 minutes late', why: "Edify can't see deliveries: Deliveries and hub runs is off.", target: 'src-deliveries' });
    else {
      const next = hubRuns.findIndex(t => t >= now - 15);
      lateRun = next === -1 ? hubRuns.length - 1 : next;
      hubRuns[lateRun] += LATE_BY;
    }
  }

  const pick = (who: Who, needsManager: boolean, t: number): { person: Person | null; gave?: string } => {
    if (!src('rota')) return { person: null };
    const on = people.filter(p => onAt(p, t));
    const order: Role[] = who === 'anyone' ? (needsManager ? ['gm', 'lead'] : ['team', 'lead', 'gm']) : [who];
    for (const r of order) {
      const p = on.find(x => x.role === r);
      if (p) return { person: p };
    }
    if (!guard('g-give')) return { person: null };
    const fallback = on.find(p => !needsManager || p.role !== 'team');
    if (!fallback) return { person: null };
    const word = { anyone: 'one', gm: 'GM', lead: 'shift lead', team: 'team member' }[who];
    return { person: fallback, gave: `No ${word} on at ${hm(t)}, so Edify gave this to ${firstName(fallback.name)}` };
  };

  for (const job of setup.jobs) {
    if (!reachesType(job.shops, shop.type)) continue;
    const target = `job-${job.id}`;
    if (job.every === 'once' && job.onceOn !== day) {
      if (leadsView && job.onceOn && job.onceOn > day) leftOut.push({ key: job.id, title: job.title, why: `Runs once, on ${dayLabel(job.onceOn)}.`, target });
      continue;
    }
    if (job.every === 'weekdays' && [0, 6].includes(new Date(`${day}T12:00`).getDay())) continue;
    const source = { label: `Task: ${job.title}`, target };
    const meta = jobMeta(job);

    if (job.anchor === 'shift') {
      if (!me.shift) continue;
      lines.push({ key: `${job.id}`, time: me.shift[0], minutes: job.minutes, title: job.title, meta: `${meta}. Everyone reads it at the start of their shift`, kind: job.kind, source, foodSafety: job.foodSafety, assignee: me.name, mine: true });
      continue;
    }

    const times: { t: number; title: string; moved?: string }[] = [];
    if (job.anchor === 'hub') {
      hubRuns.forEach((t, i) => times.push({ t: t + job.offset, title: hubRuns.length > 1 ? `${job.title} ${i + 1}` : job.title, moved: i === lateRun ? `Moved to ${hm(t + job.offset)} with the hub run, which is ${LATE_BY} minutes late` : undefined }));
    } else {
      const anchorAt = { clock: toMin(job.at ?? '09:00'), opening: shop.open, rush: rush[0], cutoff: CUTOFF, close: shop.close }[job.anchor];
      times.push({ t: anchorAt + (job.anchor === 'clock' ? 0 : job.offset), title: job.title });
    }

    times.forEach((slot, i) => {
      let t = slot.t;
      let moved = slot.moved;
      const fixed = job.foodSafety && guard('g-food');
      if (job.flexible && !fixed && guard('g-rush') && t + job.minutes > rush[0] && t < rush[1]) {
        const before = Math.floor((rush[0] - job.minutes) / 15) * 15;
        const lastAllowed = job.anchor === 'cutoff' ? CUTOFF - job.minutes : Infinity;
        const to = before >= shop.open && t - before <= 150 ? before : Math.min(rush[1], lastAllowed);
        moved = `Edify moved this from ${hm(t)} to keep the lunch rush clear`;
        t = to;
      }
      const { person, gave } = pick(job.who, job.needsManager, t);
      const none = src('rota') && !person;
      if (none) unassigned.push(job.id);
      const mine = !!person && person.name === me.name;
      const key = `${job.id}-${i}`;
      if (!leadsView && !mine) {
        leftOut.push({ key, title: slot.title, why: `For ${person ? firstName(person.name) : 'someone else'}. Team members only see their own tasks (your brief).`, target });
        return;
      }
      lines.push({
        key, time: t, minutes: job.minutes, title: slot.title,
        meta: none ? `No one on shift can do this at ${hm(t)}` : person ? (mine ? meta : `${firstName(person.name)} · ${meta}`) : `For the shop · ${meta}`,
        kind: job.kind, source, moved: moved ?? gave, foodSafety: job.foodSafety, assignee: person?.name ?? null, mine, unassigned: none,
      });
    });
  }

  if (leadsView) lines.push({ key: 'cutoff', time: CUTOFF, minutes: 0, title: 'Order closes', meta: 'Anything the order needs lands before this', kind: 'fixed', source: { label: 'Rule: order cut-off', target: 'g-cutoff' }, mine: false });

  if (ahead) {
    const t = Math.ceil((now + 10) / 15) * 15;
    const { person } = pick('anyone', false, t);
    const mine = !!person && person.name === me.name;
    if (leadsView || mine) lines.push({ key: 'ev-bake', time: t, minutes: 20, title: 'Bake 2 more trays of croissants', meta: person && !mine ? `${firstName(person.name)} · Sales are 18% ahead` : 'Sales are 18% ahead', kind: 'event', source: { label: 'Forecast and tills', target: 'src-forecast' }, moved: 'Edify added this because sales are running ahead', mine, assignee: person?.name });
  }

  if (event === 'recall') {
    const runner = people.filter(p => onAt(p, now)).sort((a, b) => ['gm', 'lead', 'team'].indexOf(a.role) - ['gm', 'lead', 'team'].indexOf(b.role))[0];
    const mine = runner?.name === me.name;
    lines.push({ key: 'ev-recall', time: now, minutes: 15, title: 'Recall: take the turkey baguette off sale', meta: runner ? (mine ? 'Batch 4471. Bin it and log it as recall waste' : `${firstName(runner.name)} is dealing with it`) : 'No one on shift', kind: 'recall', source: { label: 'Recalls (always on)', target: 'src-recalls' }, mine, assignee: runner?.name });
    if (mine && guard('g-give')) {
      const next = lines.filter(l => l.mine && l.time > now && l.time < now + 120 && l.kind !== 'recall' && !l.foodSafety).sort((a, b) => a.time - b.time)[0];
      const other = people.find(p => p.name !== me.name && onAt(p, next?.time ?? now));
      if (next && other) Object.assign(next, { mine: false, assignee: other.name, meta: `${firstName(other.name)} · ${next.meta}`, moved: `Edify gave this to ${firstName(other.name)} so you can deal with the recall` });
    }
  }

  const sortKey = (l: Line) => l.time * 10 + (l.kind === 'recall' ? 0 : reads('food') && l.foodSafety ? 1 : 5);
  lines.sort((a, b) => sortKey(a) - sortKey(b));

  const notes: Preview['notes'] = [];
  for (const n of setup.notes) {
    if (!reachesType(n.shops, shop.type)) continue;
    if (!inRange(n, day)) { leftOut.push({ key: n.id, title: n.title, why: `Starts ${dayLabel(n.from)}.`, target: `note-${n.id}` }); continue; }
    const text = n.forRole[me.role];
    if (!text) { leftOut.push({ key: n.id, title: n.title, why: `Not for ${ROLE_LABEL[me.role].toLowerCase()}.`, target: `note-${n.id}` }); continue; }
    notes.push({ key: n.id, title: n.title, text, target: `note-${n.id}` });
  }
  if (src('weather') && me.role !== 'team') notes.push({ key: 'weather', title: 'Weather', text: 'Rain from 15:00, so Edify expects fewer iced drinks this afternoon.', target: 'src-weather' });

  let headline = `Morning, ${first}.`;
  if (now >= 12 * 60) headline = `Afternoon, ${first}.`;
  const nextMine = lines.find(l => l.mine && l.time + l.minutes >= now);
  headline += nextMine ? ` Next for you: ${nextMine.title.toLowerCase()} at ${hm(nextMine.time)}.` : ' Nothing else for you today.';
  if (event === 'recall') headline = `Recall: the turkey baguette, batch 4471, comes off sale now.`;
  else if (event === 'late' && lateRun >= 0) {
    if (me.role === 'gm' && reads('hub')) headline = `Hub run ${lateRun + 1} is ${LATE_BY} minutes late, now ${hm(hubRuns[lateRun])}. Edify moved the receive with it.`;
    else if (me.role === 'gm') leftOut.push({ key: 'hub-heads', title: 'Heads-up that the hub run is late', why: "Your brief doesn't ask Edify to tell the GM.", target: 'brief' });
  } else if (ahead && leadsView) headline = `Sales are 18% ahead. Edify added a bake and moved the rush to ${hm(rush[0])}.`;

  return { headline, notes, lines, leftOut, unassigned, rush };
}

/** Tasks are grouped by what they hang off, so the list reads the same for every shop. */
export const ANCHOR_GROUPS: { anchor: Anchor; label: string }[] = [
  { anchor: 'opening', label: 'Around opening' },
  { anchor: 'hub', label: 'With the hub runs' },
  { anchor: 'clock', label: 'At set times' },
  { anchor: 'rush', label: 'Around the lunch rush' },
  { anchor: 'cutoff', label: 'Before the order closes' },
  { anchor: 'close', label: 'Around close' },
  { anchor: 'shift', label: "At the start of each person's shift" },
];

/** Whether the task's set time falls in the lunch rush, so Edify moves it on the day. */
export function fallsInRush(job: Job): boolean {
  const anchor = job.anchor;
  if (!job.flexible || job.foodSafety || anchor === 'shift' || anchor === 'hub') return false;
  return PREVIEW_SHOPS.some(s => {
    const shop = shopFacts(s.id);
    const t = anchor === 'clock' ? toMin(job.at ?? '09:00') : { opening: shop.open, rush: RUSH.start, cutoff: CUTOFF, close: shop.close }[anchor] + job.offset;
    return t + job.minutes > RUSH.start && t < RUSH.end;
  });
}

export type Problem = { siteId: string; shop: string; day: string };

/** Tasks nobody on shift can do, at every shop, on the preview day or the day a one-off runs. */
export function problemsFor(setup: Setup, previewDay: string): Map<string, Problem[]> {
  const out = new Map<string, Problem[]>();
  const days = Array.from(new Set([previewDay, ...setup.jobs.filter(j => j.every === 'once' && j.onceOn).map(j => j.onceOn!)]));
  for (const s of PREVIEW_SHOPS) {
    const person = peopleAt(s.id).find(p => p.role === 'gm') ?? peopleAt(s.id)[0];
    for (const day of days) {
      for (const id of previewFor(setup, s.id, person.name, 0, 'normal', day).unassigned) {
        const job = setup.jobs.find(j => j.id === id);
        if (!job || (job.every !== 'once' && day !== previewDay)) continue;
        const list = out.get(id) ?? [];
        if (!list.some(p => p.siteId === s.id)) list.push({ siteId: s.id, shop: shopFacts(s.id).name, day });
        out.set(id, list);
      }
    }
  }
  return out;
}

export type Version = { id: string; at: string; by: string; summary: string; setup: Setup };

const BEFORE_WRAP: Setup = { ...SEED, notes: [] };
export const SEED_VERSIONS: Version[] = [
  { id: 'v2', at: 'Mon 14 Dec, 09:12', by: 'Leah Morgan', summary: 'Added the chicken wrap allergen note', setup: SEED },
  { id: 'v1', at: 'Fri 11 Dec, 16:40', by: 'Leah Morgan', summary: 'Set up the day plan for every shop', setup: BEFORE_WRAP },
];
