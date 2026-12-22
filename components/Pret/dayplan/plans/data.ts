import { TASK_SHOPS, TEAM, firstName } from '@/components/Pret/tasks/teams';
import { isPretPreview } from '@/lib/demoConfig';
import { SEED_MEMO, extractNote } from '../setup/setupData';

/* ---------- Time ---------- */

export function toMin(t: string) {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + (m || 0);
}
export const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const shiftOf = (m: { shift?: string | null }): [number, number] | null => (m.shift ? (m.shift.split('-').map(toMin) as [number, number]) : null);
/** On shift at a time: someone leaving at 13:30 can't start a 13:30 task, but a closer does the 19:00 close. */
export const onAt = (m: Member, t: number) => {
  const s = shiftOf(m);
  return !!s && t >= s[0] && (t < s[1] || (t === s[1] && t === SITES.find(x => x.id === m.siteId)?.close));
};

export const RUSH = { start: toMin('11:45'), end: toMin('14:00') };
export const CUTOFF = toMin('15:00');

export const TODAY = '2026-12-14';
export const DAYS = [
  { iso: '2026-12-14', label: 'Today, Mon 14 Dec' },
  { iso: '2026-12-15', label: 'Tue 15 Dec' },
  { iso: '2026-12-16', label: 'Wed 16 Dec' },
  { iso: '2026-12-17', label: 'Thu 17 Dec' },
  { iso: '2026-12-18', label: 'Fri 18 Dec' },
];
export const TOMORROW = DAYS[1].iso;
export const dayLabel = (iso: string) => DAYS.find(d => d.iso === iso)?.label.replace('Today, ', '') ?? new Date(`${iso}T12:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/* ---------- Roles, workflows, sites and areas ---------- */

export type RoleId = 'manager' | 'lead' | 'team' | 'hub-lead' | 'finance' | 'support' | 'area';
export type Role = string;
/** Where someone works. Each workflow is for one place. */
export type Place = 'shops' | 'hubs' | 'support-centre';
export const PLACES: { id: Place; name: string }[] = [
  { id: 'shops', name: 'Shops' },
  { id: 'hubs', name: 'Hubs' },
  { id: 'support-centre', name: 'Office' },
];
export const ROLES: { id: RoleId; name: string; role: Role; places: Place[] }[] = [
  { id: 'manager', name: 'Shop manager', role: 'Shop manager', places: ['shops'] },
  { id: 'hub-lead', name: 'Hub kitchen leader', role: 'Hub kitchen leader', places: ['hubs'] },
  { id: 'lead', name: 'Shift lead', role: 'Shift lead', places: ['shops', 'hubs'] },
  { id: 'team', name: 'Team member', role: 'Team member', places: ['shops', 'hubs'] },
  { id: 'finance', name: 'Finance lead', role: 'Finance lead', places: ['support-centre'] },
  { id: 'support', name: 'Support centre team', role: 'Support centre team', places: ['support-centre'] },
  { id: 'area', name: 'Area manager', role: 'Area manager', places: ['support-centre'] },
];
export const roleOf = (id: RoleId) => ROLES.find(r => r.id === id)!;
export const roleIdOf = (role: Role) => ROLES.find(r => r.role === role)!.id;
export const rolesText = (ids: RoleId[], joiner = 'or') => {
  const names = ROLES.filter(r => ids.includes(r.id)).map(r => r.name.toLowerCase());
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} ${joiner} ${names[names.length - 1]}` : names[0] ?? '';
};

/** A workflow is the day for one or more types of person in one place. */
export type WorkflowId = string;
export type Workflow = { id: WorkflowId; name: string; place: Place; roles: RoleId[]; builtIn?: boolean };
export const SEED_WORKFLOWS: Workflow[] = [
  { id: 'shop', name: 'Shop workflow', place: 'shops', roles: ['manager', 'lead', 'team'], builtIn: true },
  { id: 'hub', name: 'Hub workflow', place: 'hubs', roles: ['hub-lead', 'lead', 'team'], builtIn: true },
];
export const workflowOf = (setup: Setup, id: WorkflowId) => setup.workflows.find(w => w.id === id);
/** Everyone follows one workflow: the newest one for their role where they work. A new workflow for a role takes those people out of the old one. */
export const workflowFor = (setup: Setup, roleId: RoleId, place: Place) => [...setup.workflows].reverse().find(w => w.place === place && w.roles.includes(roleId));

const SENIOR: Role[] = ['Shop manager', 'Hub kitchen leader', 'Shift lead'];
/** Handover is when the first senior person on hands to the next, read from the rota. */
function handoverAt(siteId: string): number {
  const seniors = TEAM.filter(m => m.siteId === siteId && SENIOR.includes(m.role)).map(shiftOf).filter((s): s is [number, number] => !!s).sort((a, b) => a[0] - b[0]);
  const first = seniors[0];
  if (!first) return toMin('14:00');
  const next = seniors.find(s => s[0] > first[0]);
  return next ? Math.min(first[1], Math.max(next[0], first[1] - 30)) : first[1] - 30;
}

export type Site = { id: string; name: string; type: 'station' | 'airport' | 'high-street' | 'office'; place: Place; open: number; close: number; handover: number; hubRuns: number[] };
const HUB_RUNS: Record<string, string[]> = {
  'fitzroy-kings-cross': ['06:15', '10:30'],
  'fitzroy-heathrow': ['05:00', '11:00'],
  'fitzroy-islington': ['06:45', '10:45'],
};
/** Office hours stand in for opening and close. */
const SUPPORT_CENTRE: Site = { id: 'support-centre', name: 'Support Centre', type: 'office', place: 'support-centre', open: toMin('08:30'), close: toMin('17:30'), handover: toMin('13:00'), hubRuns: [] };
export const SITES: Site[] = [
  ...TASK_SHOPS.map((s): Site => ({
    id: s.siteId, name: s.short, type: s.type, place: s.hub ? 'hubs' : 'shops', open: toMin(s.open), close: toMin(s.close), handover: handoverAt(s.siteId), hubRuns: (HUB_RUNS[s.siteId] ?? []).map(toMin),
  })),
  SUPPORT_CENTRE,
];
export const siteOf = (id: string) => SITES.find(s => s.id === id)!;

/** Everyone a day plan can be for: the shop and hub rota, and the Support Centre. */
export type Member = { name: string; role: Role; roleId: RoleId; siteId: string; shift?: string | null };
const CENTRAL: Member[] = [
  { name: 'Leah Morgan', role: 'Support centre team', roleId: 'support', siteId: 'support-centre', shift: '08:30-17:30' },
  { name: 'Sam Okafor', role: 'Support centre team', roleId: 'support', siteId: 'support-centre', shift: '09:00-17:30' },
  { name: 'Hannah Price', role: 'Finance lead', roleId: 'finance', siteId: 'support-centre', shift: '08:30-17:00' },
  { name: 'Nadia Brooks', role: 'Area manager', roleId: 'area', siteId: 'support-centre', shift: '08:00-17:00' },
  { name: 'Owen Clarke', role: 'Area manager', roleId: 'area', siteId: 'support-centre', shift: '08:00-17:00' },
];
export const PEOPLE: Member[] = [...TEAM.map(m => ({ ...m, roleId: roleIdOf(m.role) })), ...CENTRAL];

export const workflowSites = (w: Workflow) => SITES.filter(s => s.place === w.place);
/** The people who follow a workflow today. */
export const followers = (setup: Setup, w: Workflow) => PEOPLE.filter(m => siteOf(m.siteId).place === w.place && workflowFor(setup, m.roleId, w.place)?.id === w.id);
export const rolesIn = (setup: Setup, w: Workflow) => ROLES.filter(r => w.roles.includes(r.id) && r.places.includes(w.place) && workflowFor(setup, r.id, w.place)?.id === w.id);

export type AreaId = 'london' | 'airports';
export const AREAS: { id: AreaId; name: string; manager: string; sites: string[] }[] = [
  { id: 'london', name: 'London', manager: 'Nadia Brooks', sites: ['fitzroy-espresso', 'fitzroy-kings-cross', 'fitzroy-islington'] },
  { id: 'airports', name: 'Airports', manager: 'Owen Clarke', sites: ['fitzroy-heathrow', 'fitzroy-gatwick'] },
];
export const areaOf = (id: AreaId) => AREAS.find(a => a.id === id)!;
export type Viewer = 'hq' | AreaId;

/* ---------- Phases and Edify's part ---------- */

export type Phase = 'open' | 'day' | 'handover' | 'close';
export type Anchor = 'opening' | 'shift' | 'clock' | 'hub' | 'rush' | 'handover' | 'cutoff' | 'close';
export const PHASES: { id: Phase; label: string; add: Moment }[] = [
  { id: 'open', label: 'Open', add: { anchor: 'opening', offset: 0 } },
  { id: 'day', label: 'Through the day', add: { anchor: 'clock', at: '10:00', offset: 0 } },
  { id: 'handover', label: 'Handover', add: { anchor: 'handover', offset: 0 } },
  { id: 'close', label: 'Close', add: { anchor: 'close', offset: -30 } },
];
export const phaseOf = (a: Anchor): Phase => (a === 'opening' || a === 'shift' ? 'open' : a === 'handover' || a === 'cutoff' ? 'handover' : a === 'close' ? 'close' : 'day');
/** The Support Centre has no opening or handover, so its day splits by the clock. */
const OFFICE_PHASES: { id: Phase; label: string; add: Moment }[] = [
  { id: 'open', label: 'Morning', add: { anchor: 'clock', at: '09:00', offset: 0 } },
  { id: 'day', label: 'Midday', add: { anchor: 'clock', at: '12:00', offset: 0 } },
  { id: 'handover', label: 'Afternoon', add: { anchor: 'clock', at: '14:00', offset: 0 } },
  { id: 'close', label: 'End of day', add: { anchor: 'clock', at: '17:00', offset: 0 } },
];
const officePhase = (time: number): Phase => (time < toMin('11:00') ? 'open' : time < toMin('13:00') ? 'day' : time < toMin('16:30') ? 'handover' : 'close');
export const phasesFor = (place: Place) => (place === 'support-centre' ? OFFICE_PHASES : PHASES);

export type Smarts = 'you' | 'prepare' | 'do' | 'watch';
export const SMARTS: { id: Smarts; label: string; short: string; line: string }[] = [
  { id: 'you', label: 'They do it', short: 'They do it', line: 'Edify reminds them when it’s due.' },
  { id: 'prepare', label: 'Edify prepares, they approve', short: 'Edify prepares it', line: 'Edify does the groundwork. A person checks it and approves.' },
  { id: 'do', label: 'Edify does it, tells them', short: 'Edify does it', line: 'Edify does it and tells them what it did.' },
  { id: 'watch', label: 'Edify watches', short: 'Edify watches', line: 'No task unless something looks wrong.' },
];
export const smartsOf = (s: Smarts) => SMARTS.find(x => x.id === s)!;

/* ---------- Tasks ---------- */

export type Kind = 'edify' | 'checklist' | 'read';
export type Every = 'day' | 'weekdays' | 'once';
/** Shop types a task or note reaches, on top of its workflows. */
export type Where = 'all' | Site['type'][];
export type Moment = { anchor: Anchor; at?: string; offset: number };

export type Task = {
  id: string;
  title: string;
  kind: Kind;
  screen?: string;
  checklist?: string;
  steps?: number;
  body?: string;
  /** Most tasks happen once a day; the safe count happens at handover and at close. */
  times: Moment[];
  minutes: number;
  every: Every;
  onceOn?: string;
  workflows: WorkflowId[];
  where: Where;
  roles: RoleId[];
  smarts: Smarts;
  required: boolean;
  foodSafety: boolean;
  detail?: string;
  fromNote?: string;
  /** Set when an area manager added it: it only reaches their shops. */
  area?: { id: AreaId; sites: string[] };
};

/** An area manager's own time for one of a head office task's times, at some of their shops. */
export type Move = { id: string; taskId: string; moment: number; area: AreaId; sites: string[]; at: string };

export const SCREENS: { id: string; label: string }[] = [
  { id: 'stock-count', label: 'Count stock' },
  { id: 'production', label: 'Production plan' },
  { id: 'hot-production', label: 'Hot production' },
  { id: 'receive', label: 'Receive the delivery' },
  { id: 'transfers', label: 'Transfers' },
  { id: 'order', label: 'Order' },
  { id: 'log-waste', label: 'Log waste' },
  { id: 'tills', label: 'Close tills' },
  { id: 'safe', label: 'Count the safe' },
  { id: 'banking', label: 'Banking' },
  { id: 'cash-close', label: 'Close the day' },
  { id: 'cash-audit', label: 'Cash audit' },
  { id: 'credits', label: 'Credits' },
  { id: 'orders-tracker', label: 'Orders tracker' },
  { id: 'recalls', label: 'Recalls' },
];
export const CHECKLISTS: { name: string; steps: number; foodSafety?: boolean }[] = [
  { name: 'Preps and weigh-ups', steps: 8 },
  { name: 'Christmas display', steps: 6 },
  { name: 'Flight delays check', steps: 2 },
];

const base = { minutes: 15, every: 'day' as Every, where: 'all' as Where, smarts: 'you' as Smarts, required: false, foodSafety: false };
const BOTH: WorkflowId[] = ['shop', 'hub'];
const at = (anchor: Anchor, offset = 0, clock?: string): Moment => ({ anchor, offset, at: clock });

export const SEED_TASKS: Task[] = [
  { ...base, id: 't-count', title: 'Daily stock count', kind: 'edify', screen: 'stock-count', times: [at('opening', 30)], minutes: 30, workflows: BOTH, roles: ['manager', 'hub-lead', 'lead'] },
  { ...base, id: 't-variable', title: 'Set variable production', kind: 'edify', screen: 'production', times: [at('opening', 45)], workflows: ['hub'], roles: ['hub-lead'], smarts: 'prepare' },
  { ...base, id: 't-receive', title: 'Receive hub run', kind: 'edify', screen: 'receive', times: [at('hub')], workflows: ['shop'], roles: ['manager', 'lead', 'team'] },
  { ...base, id: 't-benches', title: 'Set tomorrow’s production and benches', kind: 'edify', screen: 'production', times: [at('handover')], minutes: 30, workflows: ['hub'], roles: ['hub-lead'], smarts: 'prepare' },
  { ...base, id: 't-preps', title: 'Production preps and weigh-ups', kind: 'checklist', checklist: 'Preps and weigh-ups', steps: 8, times: [at('handover', 30)], minutes: 45, workflows: ['hub'], roles: ['hub-lead', 'team'] },
  { ...base, id: 't-safe', title: 'Safe count', kind: 'edify', screen: 'safe', times: [at('handover'), at('close', -15)], workflows: BOTH, roles: ['manager', 'hub-lead', 'lead'], required: true },
  { ...base, id: 't-transfers', title: 'Check transfers', kind: 'edify', screen: 'transfers', times: [at('handover', 15), at('close', -30)], workflows: BOTH, roles: ['manager', 'hub-lead', 'lead'], smarts: 'do' },
  { ...base, id: 't-ordering', title: 'Check ordering', kind: 'edify', screen: 'order', times: [at('cutoff', -60)], workflows: BOTH, roles: ['manager', 'hub-lead', 'lead'], smarts: 'prepare' },
  { ...base, id: 't-hot', title: 'Set tomorrow’s hot production', kind: 'edify', screen: 'hot-production', times: [at('handover', 15)], workflows: ['hub'], roles: ['hub-lead'], smarts: 'prepare' },
  { ...base, id: 't-waste', title: 'Waste (kitchen and shop)', kind: 'edify', screen: 'log-waste', times: [at('close', -45)], workflows: BOTH, roles: ['lead', 'team'] },
  { ...base, id: 't-carry', title: 'Production carry overs', kind: 'edify', screen: 'production', times: [at('close', -40)], workflows: ['hub'], roles: ['hub-lead', 'lead'], smarts: 'prepare' },
  { ...base, id: 't-tills', title: 'Close tills', kind: 'edify', screen: 'tills', times: [at('close', -20)], workflows: BOTH, roles: ['manager', 'lead'], required: true },
  { ...base, id: 't-banking', title: 'Banking', kind: 'edify', screen: 'banking', times: [at('close', -10)], workflows: BOTH, roles: ['manager', 'lead'], required: true },
  { ...base, id: 't-close', title: 'Daily close', kind: 'edify', screen: 'cash-close', times: [at('close')], workflows: BOTH, roles: ['manager', 'lead'], required: true, detail: 'Can’t finish until every task today is done or explained' },
];
export const SEED_MOVES: Move[] = [{ id: 'm-count-kx', taskId: 't-count', moment: 0, area: 'london', sites: ['fitzroy-kings-cross'], at: '06:30' }];

/* ---------- Notes, sources, rules and watches ---------- */

export type Note = { id: string; title: string; body: string; perRole: Partial<Record<RoleId, string>>; where: Where; from: string; until?: string };
export type Source = { id: string; label: string; on: boolean; locked?: boolean; offEffect?: string };
export type Rule = { id: 'r-food' | 'r-rush' | 'r-cutoff' | 'r-close' | 'r-tell' | 'r-areas'; text: string; on: boolean; locked?: boolean };
export type Watch = { id: string; name: string; when: string; role: RoleId; on: boolean };

export const SEED_NOTES: Note[] = [{
  id: 'n-wrap', title: 'Chicken wrap allergen change', body: 'The chicken wrap now contains mustard. Swap the allergen cards before opening and brief the team.',
  perRole: { manager: 'The chicken wrap now contains mustard. Swap the allergen cards before opening and brief the team.', lead: 'The chicken wrap now contains mustard. Check the allergen cards are the new ones.', team: 'The chicken wrap now contains mustard. Tell anyone who asks.' },
  where: 'all', from: TODAY, until: isPretPreview ? '2027-02-28' : '2026-12-20',
}];

export type Setup = {
  tasks: Task[];
  moves: Move[];
  workflows: Workflow[];
  notes: Note[];
  /** How each workflow's day runs, in head office's words. Edify plans every day around it. */
  context: Record<WorkflowId, string>;
  briefs: Partial<Record<RoleId, string>>;
  sources: Source[];
  rules: Rule[];
  watches: Watch[];
  /** Each workflow's own switches. Anything a workflow hasn't changed is the default on the list above. */
  settings?: Record<WorkflowId, Record<string, boolean>>;
  /** The tiles at the top of each role's day plan, per workflow. Unset means the role's default. */
  widgets?: Record<WorkflowId, Partial<Record<RoleId, WidgetId[]>>>;
};

export const SEED: Setup = {
  tasks: SEED_TASKS,
  moves: SEED_MOVES,
  workflows: SEED_WORKFLOWS,
  notes: SEED_NOTES,
  context: {
    shop: 'Food safety first. Keep the lunch rush clear. Anything the order needs is done before the 15:00 cut-off. The shift lead takes over at handover and closes the day.',
    hub: 'Production first. Flag anything that will make a hub run late. Food safety checks keep their time.',
  },
  briefs: {
    manager: 'Food safety first. Keep the lunch rush clear. Tell them straight away when a hub run is late.',
    'hub-lead': 'Production first. Flag anything that will make a run late.',
    lead: 'Get the shop ready for the evening and close the day properly.',
    team: 'Keep it short. Only their own tasks, and what to tell customers.',
  },
  sources: [
    { id: 'playbook', label: 'Playbook', on: true, locked: true },
    { id: 'rota', label: 'Rota', on: true, offEffect: 'Edify can’t time handover, tasks go to the shop instead of a named person, and Edify can’t tell when no one is on to do them.' },
    { id: 'forecast', label: 'Forecast and tills', on: true, offEffect: 'Edify can’t prepare production or orders, and won’t spot sales running ahead.' },
    { id: 'deliveries', label: 'Deliveries, hub runs and transfers', on: true, offEffect: 'Edify can’t check transfers, and late hub runs go unnoticed.' },
    { id: 'recalls', label: 'Recalls', on: true, locked: true },
    { id: 'weather', label: 'Weather', on: false },
  ],
  rules: [
    { id: 'r-food', text: 'Food safety checks keep their time', on: true, locked: true },
    { id: 'r-close', text: 'Daily close needs every task done or explained', on: true, locked: true },
    { id: 'r-tell', text: 'Explained tasks go to the area manager straight away, and to head office in a daily roll-up', on: true, locked: true },
    { id: 'r-rush', text: 'Nothing moves into the lunch rush', on: true },
    { id: 'r-cutoff', text: 'The 15:00 order cut-off never moves', on: true, locked: true },
    { id: 'r-areas', text: 'Area managers can add tasks and change times for their shops', on: true },
  ],
  watches: [
    { id: 'w-gp', name: 'GP Cracker', when: 'GP drops below target', role: 'manager', on: true },
    { id: 'w-pcr', name: 'PCR Audit', when: 'the audit shows a gap', role: 'manager', on: true },
    { id: 'w-unaccounted', name: 'Unaccounted Production', when: 'production doesn’t match sales and waste', role: 'hub-lead', on: true },
    { id: 'w-top40', name: 'Top 40 Stock Report', when: 'a top seller is running low or over-ordered', role: 'manager', on: true },
    { id: 'w-tills', name: 'Till Performance', when: 'a till is short or over', role: 'manager', on: true },
    { id: 'w-sales', name: 'Sales Performance', when: 'sales are well ahead of or behind forecast', role: 'manager', on: true },
  ],
  settings: {},
};

/* ---------- Settings, per workflow ---------- */

type Setting = { id: string; on: boolean; locked?: boolean };
export const isOn = (setup: Setup, w: WorkflowId, x: Setting) => (x.locked ? x.on : setup.settings?.[w]?.[x.id] ?? x.on);
export const ruleOn = (setup: Setup, w: WorkflowId, id: Rule['id']) => isOn(setup, w, setup.rules.find(r => r.id === id)!);
export const setSetting = (s: Setup, w: WorkflowId, id: string, on: boolean): Setup => ({ ...s, settings: { ...s.settings, [w]: { ...s.settings?.[w], [id]: on } } });
/* ---------- Widgets, per workflow and role ---------- */

export type WidgetId = 'sales' | 'deliveries' | 'order' | 'jobs' | 'rush' | 'team' | 'safety' | 'recalls' | 'claims' | 'progress';
export const WIDGETS: { id: WidgetId; label: string; line: string }[] = [
  { id: 'sales', label: 'Sales', line: 'Takings so far against forecast' },
  { id: 'deliveries', label: 'Deliveries', line: 'Which deliveries are in, and anything short' },
  { id: 'order', label: 'Tomorrow’s order', line: 'When it closes and whether it’s sent' },
  { id: 'jobs', label: 'Your jobs', line: 'Jobs late and left today' },
  { id: 'rush', label: 'Next rush', line: 'How long until the next rush, or when this one ends' },
  { id: 'team', label: 'Team on', line: 'Who’s on now, and the next person in or out' },
  { id: 'safety', label: 'Food safety', line: 'Fridge, probe and allergen checks done today' },
  { id: 'recalls', label: 'Recalls', line: 'Any product recall the shop has to act on' },
  { id: 'claims', label: 'Claims', line: 'Credit claims waiting on the shop' },
  { id: 'progress', label: 'Shop’s day', line: 'Everything done today, across the whole team' },
];
const BASIC: WidgetId[] = ['sales', 'deliveries', 'order', 'jobs'];
/** Team members only need what affects their own jobs. */
const DEFAULT_WIDGETS: Partial<Record<RoleId, WidgetId[]>> = { team: ['deliveries', 'jobs'] };
export const widgetsFor = (setup: Setup, w: WorkflowId, role: RoleId): WidgetId[] =>
  setup.widgets?.[w]?.[role] ?? DEFAULT_WIDGETS[role] ?? BASIC;
export const setWidgets = (s: Setup, w: WorkflowId, role: RoleId, ids: WidgetId[]): Setup => ({
  ...s, widgets: { ...s.widgets, [w]: { ...s.widgets?.[w], [role]: WIDGETS.map(x => x.id).filter(id => ids.includes(id)) } },
});
/** The published tiles for someone at a shop. Undefined when they're not on a workflow, so the shop shows them all. */
export function shopWidgets(setup: Setup, siteId: string, role: Role): WidgetId[] | undefined {
  const r = ROLES.find(x => x.role === role);
  const site = SITES.find(x => x.id === siteId);
  const wf = r && site && workflowFor(setup, r.id, site.place);
  return wf && r ? widgetsFor(setup, wf.id, r.id) : undefined;
}
const widgetNames = (ids: WidgetId[]) => listOf(ids.map(id => WIDGETS.find(x => x.id === id)!.label));

/** Watches belong to a role, so a workflow only has the ones for its people. */
export const watchesFor = (setup: Setup, w: Workflow) => setup.watches.filter(x => w.roles.includes(x.role));

/* ---------- Words ---------- */

const dur = (m: number) => (m % 60 === 0 ? `${m / 60} ${m === 60 ? 'hour' : 'hours'}` : `${m} min`);
export function whenLabel(m: Moment): string {
  const rel = (what: string) => `${dur(Math.abs(m.offset))} ${m.offset < 0 ? 'before' : 'after'} ${what}`;
  switch (m.anchor) {
    case 'shift': return 'Start of shift';
    case 'clock': return m.at ?? '09:00';
    case 'opening': return m.offset ? rel('opening') : 'When the shop opens';
    case 'hub': return m.offset ? rel('each hub run') : 'When each hub run lands';
    case 'rush': return m.offset ? rel('the lunch rush') : 'When the lunch rush starts';
    case 'handover': return m.offset ? rel('handover') : 'At handover';
    case 'cutoff': return m.offset ? rel('the order cut-off') : 'At the order cut-off';
    case 'close': return m.offset ? rel('close') : 'At close';
  }
}
export const everyLabel = (t: Pick<Task, 'every' | 'onceOn'>) => (t.every === 'day' ? 'Every day' : t.every === 'weekdays' ? 'Weekdays' : `${dayLabel(t.onceOn ?? TOMORROW)} only`);
export const screenLabel = (id?: string) => SCREENS.find(s => s.id === id)?.label;
export function kindLabel(t: Task): string {
  if (t.kind === 'edify') return `Opens ${screenLabel(t.screen) ?? 'Edify'}`;
  if (t.kind === 'checklist') return `Checklist, ${t.steps ?? 1} ${t.steps === 1 ? 'step' : 'steps'}`;
  return 'Read and confirm';
}
export function whereLabel(w: Where): string {
  if (w === 'all') return 'Every shop';
  const names = w.map(t => ({ station: 'station', airport: 'airport', 'high-street': 'high street', office: 'Support Centre' })[t]);
  const joined = listOf(names);
  return `${joined.charAt(0).toUpperCase()}${joined.slice(1)} shops`;
}
export const workflowsLabel = (setup: Setup, ws: WorkflowId[]) => listOf(ws.map(id => workflowOf(setup, id)?.name.replace(/ workflow$/i, '') ?? id));
export const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
export const listOf = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? '');
export const newId = (p: string) => `${p}-${Math.random().toString(36).slice(2, 8)}`;

/* ---------- Where and when a task happens ---------- */

export const reaches = (w: Where, s: Site) => w === 'all' || w.includes(s.type);
export const runsOn = (t: Task, day: string) => (t.every === 'once' ? t.onceOn === day : t.every === 'weekdays' ? ![0, 6].includes(new Date(`${day}T12:00`).getDay()) : true);

export function taskSites(setup: Setup, t: Task): Site[] {
  return SITES.filter(s => t.workflows.some(id => workflowOf(setup, id)?.place === s.place) && (t.area ? t.area.sites.includes(s.id) : reaches(t.where, s)));
}

export type Slot = { moment: number; phase: Phase; time: number; label: string; moved?: string; movedBy?: string };

/** When a task happens at a site, once per time it's set for. Hub run tasks happen once per run. */
export function slotsAt(setup: Setup, t: Task, s: Site, shiftStart?: number): Slot[] {
  const wf = t.workflows.find(id => workflowOf(setup, id)?.place === s.place);
  const rush = wf ? ruleOn(setup, wf, 'r-rush') : false;
  const twice = t.times.length > 1;
  const office = s.place === 'support-centre';
  return t.times.flatMap((m, i): Slot[] => {
    const time = m.anchor === 'clock' ? toMin(m.at ?? '09:00') : (m.anchor === 'opening' || m.anchor === 'shift' ? s.open : m.anchor === 'close' ? s.close : m.anchor === 'handover' ? s.handover : m.anchor === 'rush' ? RUSH.start : CUTOFF) + m.offset;
    const phase = office ? officePhase(time) : phaseOf(m.anchor);
    const label = twice ? `${t.title} (${phasesFor(s.place).find(p => p.id === phase)!.label.toLowerCase()})` : t.title;
    const move = setup.moves.find(x => x.taskId === t.id && x.moment === i && x.sites.includes(s.id));
    if (move) return [{ moment: i, phase, time: toMin(move.at), label, movedBy: areaOf(move.area).manager }];
    if (m.anchor === 'shift') return shiftStart === undefined ? [] : [{ moment: i, phase, time: shiftStart, label }];
    if (m.anchor === 'hub') return s.hubRuns.map((r, n) => ({ moment: i, phase, time: r + m.offset, label: s.hubRuns.length > 1 ? `${t.title} ${n + 1}` : t.title }));
    const flexible = rush && !office && !t.required && !t.foodSafety && m.anchor !== 'handover';
    if (!flexible || time + t.minutes <= RUSH.start || time >= RUSH.end) return [{ moment: i, phase, time, label }];
    const before = Math.floor((RUSH.start - t.minutes) / 15) * 15;
    return [{ moment: i, phase, time: before >= s.open ? before : RUSH.end, label, moved: `Edify moved this from ${hm(time)} to keep the lunch rush clear` }];
  });
}

/** The people at a site whose role and workflow a task is for. */
const rolePeople = (setup: Setup, t: Task, siteId: string) => PEOPLE.filter(m => m.siteId === siteId && t.roles.includes(m.roleId) && t.workflows.includes(workflowFor(setup, m.roleId, siteOf(siteId).place)?.id ?? ''));
const describe = (m: Member) => `${firstName(m.name)} (${m.role.toLowerCase()})`;

export type Problem = { taskId: string; moment: number; phase: Phase; siteId: string; site: string; time: number; on: string[]; firstIn?: number };

/** Tasks a person does where nobody in their roles is on, at every site, on a given day. */
export function problemsFor(setup: Setup, day: string): Problem[] {
  const out: Problem[] = [];
  for (const t of setup.tasks) {
    if (!runsOn(t, day) || t.smarts === 'watch') continue;
    for (const s of taskSites(setup, t)) {
      for (const slot of slotsAt(setup, t, s)) {
        if (rolePeople(setup, t, s.id).some(m => onAt(m, slot.time))) continue;
        const on = PEOPLE.filter(m => m.siteId === s.id && onAt(m, slot.time)).map(describe);
        const firstIn = PEOPLE.filter(m => m.siteId === s.id).map(shiftOf).filter(Boolean).map(x => x![0]).sort((a, b) => a - b)[0];
        out.push({ taskId: t.id, moment: slot.moment, phase: slot.phase, siteId: s.id, site: s.name, time: slot.time, on, firstIn: firstIn !== undefined && firstIn > slot.time ? firstIn : undefined });
      }
    }
  }
  return out;
}

export type Gap = { key: string; siteId: string; text: string; why: string; count: number };

/** Problems grouped by shop and phase, so a rota gap reads as one line. */
export function gapsOf(setup: Setup, problems: Problem[]): Gap[] {
  const keys = Array.from(new Set(problems.map(p => `${p.siteId}|${p.phase}`)));
  return keys.map(key => {
    const ps = problems.filter(p => `${p.siteId}|${p.phase}` === key);
    const last = ps.reduce((a, b) => (b.time > a.time ? b : a));
    const titles = Array.from(new Set(ps.map(p => setup.tasks.find(t => t.id === p.taskId)?.title ?? 'Task')));
    const phase = PHASES.find(x => x.id === last.phase)!.label.toLowerCase();
    const text = titles.length === 1 ? `${titles[0]} at ${last.site}, ${hm(last.time)}` : `${titles.length} ${phase} tasks at ${last.site}`;
    const why = last.on.length ? `Only ${listOf(last.on)} ${last.on.length === 1 ? 'is' : 'are'} on` : `No one is on${last.firstIn ? ` until ${hm(last.firstIn)}` : ''}`;
    return { key, siteId: last.siteId, text, why, count: titles.length };
  });
}

/** Area managers see head office tasks and their own, at their shops only. */
export function visible(setup: Setup, t: Task, viewer: Viewer): boolean {
  if (viewer === 'hq') return true;
  if (t.area && t.area.id !== viewer) return false;
  return taskSites(setup, t).some(s => areaOf(viewer).sites.includes(s.id));
}
export const viewerSites = (setup: Setup, w: WorkflowId, viewer: Viewer) => {
  const wf = workflowOf(setup, w);
  return wf ? workflowSites(wf).filter(s => viewer === 'hq' || areaOf(viewer).sites.includes(s.id)) : [];
};
export const workflowTasks = (setup: Setup, w: WorkflowId, viewer: Viewer) => setup.tasks.filter(t => t.workflows.includes(w) && visible(setup, t, viewer));
export function workflowProblems(setup: Setup, w: WorkflowId, viewer: Viewer, day = TOMORROW): Problem[] {
  const ids = viewerSites(setup, w, viewer).map(s => s.id);
  return problemsFor(setup, day).filter(p => ids.includes(p.siteId) && setup.tasks.find(t => t.id === p.taskId)?.workflows.includes(w));
}

/* ---------- One person's day ---------- */

export type Line = { key: string; taskId: string; phase: Phase; time: number; title: string; meta: string; smarts: Smarts; moved?: string; movedBy?: string; flag?: string };
export type Person = { name: string; role: Role; roleId: RoleId; siteId: string; site: string; shift: [number, number] };

export function peopleIn(setup: Setup, w: WorkflowId, viewer: Viewer, role?: RoleId): Person[] {
  const wf = workflowOf(setup, w);
  if (!wf) return [];
  const here = viewerSites(setup, w, viewer).map(s => s.id);
  return followers(setup, wf).filter(m => m.shift && here.includes(m.siteId) && (!role || m.roleId === role))
    .map(m => ({ name: m.name, role: m.role, roleId: m.roleId, siteId: m.siteId, site: siteOf(m.siteId).name, shift: shiftOf(m)! }));
}

export function dayFor(setup: Setup, person: Person, day: string): { lines: Line[]; watching: string[]; notes: { id: string; title: string; text: string }[] } {
  const s = siteOf(person.siteId);
  const lines: Line[] = [];
  const watching: string[] = [];
  const first = firstName(person.name);
  const myWorkflow = workflowFor(setup, person.roleId, s.place);
  for (const t of setup.tasks) {
    if (!runsOn(t, day) || !myWorkflow || !t.workflows.includes(myWorkflow.id) || !taskSites(setup, t).includes(s)) continue;
    const mine = t.roles.includes(person.roleId);
    if (t.smarts === 'watch') { if (mine) watching.push(t.title); continue; }
    for (const slot of slotsAt(setup, t, s, person.shift[0])) {
      const onShift = slot.time >= person.shift[0] && (slot.time < person.shift[1] || (slot.time === person.shift[1] && slot.time === s.close));
      const holders = rolePeople(setup, t, s.id).filter(m => onAt(m, slot.time));
      let flag: string | undefined;
      if (mine) {
        const anyoneOn = PEOPLE.some(m => m.siteId === s.id && onAt(m, slot.time));
        if (!onShift && (holders.length || anyoneOn)) continue;
        if (!onShift) flag = slot.time < person.shift[0] ? `Before ${first} starts at ${hm(person.shift[0])}` : `After ${first} leaves at ${hm(person.shift[1])}`;
      } else {
        if (holders.length || !onShift) continue;
        flag = `No ${rolesText(t.roles.filter(r => rolesIn(setup, myWorkflow).some(x => x.id === r)))} on, so it comes to ${first}`;
      }
      lines.push({ key: `${t.id}-${slot.moment}-${slot.time}`, taskId: t.id, phase: slot.phase, time: slot.time, title: slot.label, meta: kindLabel(t), smarts: t.smarts, moved: slot.moved, movedBy: slot.movedBy, flag });
    }
  }
  lines.sort((a, b) => a.time - b.time);
  const notes = setup.notes
    .filter(n => n.perRole[person.roleId] && reaches(n.where, s) && n.from <= day && (!n.until || n.until >= day))
    .map(n => ({ id: n.id, title: n.title, text: n.perRole[person.roleId]! }));
  return { lines, watching, notes };
}

/* ---------- Reading a note (scripted) ---------- */

export { SEED_MEMO };
export type NoteReading = { title: string; perRole: Partial<Record<RoleId, string>>; where: Where; from: string; until?: string; datesText: string; found: { task: Task; suggest: RoleId[] }[] };

export function readNote(body: string): NoteReading {
  const e = extractNote(body);
  const perRole: Partial<Record<RoleId, string>> = {};
  if (e.forRole.gm) perRole.manager = e.forRole.gm;
  if (e.forRole.lead) perRole.lead = e.forRole.lead;
  if (e.forRole.team) perRole.team = e.forRole.team;
  const found = e.jobs.map(j => {
    const task: Task = {
      ...base, id: newId('t'), title: j.title, kind: j.kind === 'read' ? 'read' : j.kind === 'checklist' ? 'checklist' : 'edify', checklist: j.checklist, steps: j.steps, body: j.body,
      times: [{ anchor: j.anchor === 'shift' ? 'shift' : 'opening', offset: 0 }], minutes: j.minutes, every: 'once', onceOn: j.onceOn, workflows: BOTH, where: j.shops, roles: [], foodSafety: j.foodSafety, required: j.foodSafety, fromNote: e.title,
    };
    return { task, suggest: (j.kind === 'read' ? ['manager', 'lead', 'team'] : ['team', 'lead']) as RoleId[] };
  });
  return { title: e.title, perRole, where: e.shops, from: e.from, until: e.until, datesText: e.datesText, found };
}

/* ---------- Reading how a plan works (scripted) ---------- */

export type ContextReading = { sentence: string; text?: string; rule?: Rule['id'] };

export function readContext(text: string, w: WorkflowId): ContextReading[] {
  const sentences = text.split(/(?<=[.!?])\s+|\n+/).map(s => s.trim()).filter(Boolean);
  return sentences.map((sentence): ContextReading => {
    const s = sentence.toLowerCase();
    if (/food safety|temperature|allergen/.test(s)) return { sentence, text: 'When two tasks are due together, the food safety one goes first, and food safety checks never move.', rule: 'r-food' };
    if (/production|bake/.test(s)) return { sentence, text: 'Production tasks lead the hub kitchen leader’s plan, and Edify fits everything else around them.' };
    if (/hub|run|deliver/.test(s)) return { sentence, text: w === 'hub' ? 'When production will make a run late, the hub kitchen leader hears first, then the shop managers on that run.' : 'When a hub run is late it leads the shop manager’s plan, and receiving moves with it.' };
    if (/rush|lunch|busy/.test(s)) return { sentence, text: 'Nothing Edify can move goes between 11:45 and 14:00.', rule: 'r-rush' };
    if (/cut-?off|order|15:00/.test(s)) return { sentence, text: 'The stock count and anything else the order needs lands before 15:00.', rule: 'r-cutoff' };
    if (/handover|shift lead|takes over/.test(s)) return { sentence, text: 'At handover the shift lead gets the rest of the day, with a note on anything unfinished.' };
    if (/close|end of (the )?day/.test(s)) return { sentence, text: 'The day only closes when every task is done or explained.', rule: 'r-close' };
    if (/chase|follow up|by \d/.test(s)) return { sentence, text: 'Edify asks the shop first, and only brings it to them if the shop hasn’t answered by then.' };
    if (/bank|cash|variance|till/.test(s)) return { sentence, text: 'Cash and banking checks lead the morning, and Edify lists any shop that’s short or hasn’t banked.' };
    if (/team member|own tasks|only see/.test(s)) return { sentence, text: 'Team members see their own tasks and head office notes, nothing else.' };
    return { sentence };
  });
}

/* ---------- What changed ---------- */

export type Change = { id: string; text: string; when: string };

export function changesOf(live: Setup, draft: Setup): Change[] {
  const out: Change[] = [];
  const later = (iso?: string) => (iso && iso > TOMORROW ? iso : TOMORROW);
  const siteNames = (ids: string[]) => listOf(ids.map(id => siteOf(id).name));
  for (const t of draft.tasks) {
    const was = live.tasks.find(x => x.id === t.id);
    const when = t.every === 'once' ? later(t.onceOn) : TOMORROW;
    if (!was) out.push({ id: t.id, text: `New task: ${t.title}${t.area ? ` at ${siteNames(t.area.sites)}` : ''}, for the ${rolesText(t.roles, 'and')}`, when });
    else if (JSON.stringify(was) !== JSON.stringify(t)) {
      const added = t.roles.filter(r => !was.roles.includes(r));
      const gone = was.roles.filter(r => !t.roles.includes(r));
      const bits = [added.length && `now for the ${rolesText(added, 'and')}`, gone.length && `no longer for the ${rolesText(gone, 'and')}`, was.smarts !== t.smarts && `${lowerFirst(smartsOf(t.smarts).label)}`].filter(Boolean);
      const rest = JSON.stringify({ ...was, roles: [], smarts: 'you' }) !== JSON.stringify({ ...t, roles: [], smarts: 'you' });
      out.push({ id: t.id, text: `${t.title}: ${[...bits, rest && 'changed'].filter(Boolean).join(', ')}`, when });
    }
  }
  for (const t of live.tasks) if (!draft.tasks.some(x => x.id === t.id)) out.push({ id: t.id, text: `Task removed: ${t.title}`, when: TOMORROW });
  for (const m of draft.moves) {
    const was = live.moves.find(x => x.id === m.id);
    const t = draft.tasks.find(x => x.id === m.taskId);
    if (!was || JSON.stringify(was) !== JSON.stringify(m)) out.push({ id: m.id, text: `${t?.title ?? 'Task'} at ${m.at} at ${siteNames(m.sites)}`, when: TOMORROW });
  }
  for (const m of live.moves) if (!draft.moves.some(x => x.id === m.id)) out.push({ id: m.id, text: `${live.tasks.find(x => x.id === m.taskId)?.title ?? 'Task'} back to the head office time`, when: TOMORROW });
  for (const n of draft.notes) {
    const was = live.notes.find(x => x.id === n.id);
    if (!was) out.push({ id: n.id, text: `New note: ${n.title}`, when: later(n.from) });
    else if (JSON.stringify(was) !== JSON.stringify(n)) out.push({ id: n.id, text: `Note changed: ${n.title}`, when: later(n.from) });
  }
  for (const n of live.notes) if (!draft.notes.some(x => x.id === n.id)) out.push({ id: n.id, text: `Note removed: ${n.title}`, when: TOMORROW });
  for (const w of draft.workflows) {
    const was = live.workflows.find(x => x.id === w.id);
    if (!was) out.push({ id: `wf-${w.id}`, text: `New workflow: ${w.name}, for the ${rolesText(w.roles, 'and')}`, when: TOMORROW });
    else if (JSON.stringify(was) !== JSON.stringify(w)) out.push({ id: `wf-${w.id}`, text: `${w.name} changed`, when: TOMORROW });
    if (was && (live.context[w.id] ?? '') !== (draft.context[w.id] ?? '')) out.push({ id: `context-${w.id}`, text: `How the ${w.name.toLowerCase()} plan works`, when: TOMORROW });
  }
  for (const w of live.workflows) if (!draft.workflows.some(x => x.id === w.id)) out.push({ id: `wf-${w.id}`, text: `Workflow removed: ${w.name}`, when: TOMORROW });
  for (const r of ROLES) if (live.briefs[r.id] !== draft.briefs[r.id]) out.push({ id: `brief-${r.id}`, text: `How Edify talks to the ${r.name.toLowerCase()}`, when: TOMORROW });
  for (const wf of draft.workflows) {
    const flip = (x: Setting) => isOn(live, wf.id, x) !== isOn(draft, wf.id, x);
    const push = (id: string, text: string) => out.push({ id: `${wf.id}-${id}`, text: `${wf.name}: ${text}`, when: TOMORROW });
    for (const s of draft.sources) if (flip(s)) push(s.id, `${isOn(draft, wf.id, s) ? 'Edify reads' : 'Edify stops reading'} ${lowerFirst(s.label)}`);
    for (const r of draft.rules) if (flip(r)) push(r.id, `${isOn(draft, wf.id, r) ? 'rule on' : 'rule off'}, ${lowerFirst(r.text)}`);
    for (const w of watchesFor(draft, wf)) if (flip(w)) push(w.id, `${isOn(draft, wf.id, w) ? 'Edify watches' : 'Edify stops watching'} ${w.name}`);
    for (const r of wf.roles) {
      const now = widgetsFor(draft, wf.id, r);
      if (now.join() !== widgetsFor(live, wf.id, r).join()) push(`widgets-${r}`, `the ${roleOf(r).name.toLowerCase()} sees ${now.length ? widgetNames(now) : 'no tiles'} at the top of their day`);
    }
  }
  return out.sort((a, b) => a.when.localeCompare(b.when));
}

export function blankTask(patch: Partial<Task> = {}): Task {
  return { ...base, id: newId('t'), title: '', kind: 'edify', screen: 'stock-count', times: [{ anchor: 'clock', at: '10:00', offset: 0 }], workflows: ['shop'], roles: [], ...patch };
}
