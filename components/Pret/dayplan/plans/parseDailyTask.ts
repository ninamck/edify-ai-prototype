import { CHECKLISTS, blankTask, type Anchor, type Moment, type RoleId, type Task, type WorkflowId } from './data';

/** What the Command Centre composer starts with when you come from New task. */
export const DAILY_TASK_SEED = 'Add a daily task: ';

const LEAD = /^\s*(?:\/daily\b|(?:add|create|new)\s+(?:a\s+|another\s+)?(?:new\s+)?(?:daily\s+|everyday\s+|recurring\s+)?task\b)\s*[:,-]?\s*/i;
const EVERY = /\b(every\s?day|each day|daily|every (?:morning|afternoon|evening)|weekdays?|monday to friday)\b/i;

export function isDailyTask(text: string): boolean {
  return LEAD.test(text) || (/\b(add|create|new)\b/i.test(text) && /\btask\b/i.test(text) && EVERY.test(text));
}

const ROLE_WORDS: [RegExp, RoleId][] = [
  [/\bhub (?:kitchen )?lead(?:er)?s?\b/i, 'hub-lead'],
  [/\bshift leads?\b/i, 'lead'],
  [/\b(?:shop )?managers?\b|\bgms?\b/i, 'manager'],
  [/\bteam(?: members?)?\b|\beveryone\b|\ball staff\b/i, 'team'],
];

const SCREEN_WORDS: [RegExp, string][] = [
  [/\b(?:count (?:the )?stock|stock ?count)\b/i, 'stock-count'],
  [/\bwaste\b/i, 'log-waste'],
  [/\btransfers?\b/i, 'transfers'],
  [/\bsafe\b/i, 'safe'],
  [/\bbanking\b/i, 'banking'],
  [/\btills?\b/i, 'tills'],
  [/\border(?:ing)?\b/i, 'order'],
];

/** "checks the fridges" reads as "Check the fridges" on a task. */
const IMPERATIVE = new Set(['check', 'clean', 'count', 'log', 'wipe', 'take', 'test', 'record', 'restock', 'refill', 'empty', 'fill', 'sign', 'read', 'change', 'set', 'tidy', 'mop', 'sweep', 'probe', 'label', 'rotate', 'walk', 'do', 'make', 'put', 'turn', 'switch', 'lock', 'open', 'close']);

const ANCHOR_OF: Record<string, Anchor> = { opening: 'opening', open: 'opening', opens: 'opening', close: 'close', closing: 'close', handover: 'handover', 'cut-off': 'cutoff', cutoff: 'cutoff' };

function readWhen(s: string): { moment: Moment; rest: string } | null {
  const rel = /\b(\d+)\s*(min(?:ute)?s?|hours?|hrs?|h)\s+(after|before)\s+(?:the\s+)?(?:shop\s+)?(opening|opens|open|closing|close|handover|order cut-?off|cut-?off)\b/i.exec(s);
  if (rel) {
    const mins = Number(rel[1]) * (/^h/i.test(rel[2]) ? 60 : 1);
    const anchor = ANCHOR_OF[rel[4].toLowerCase().replace(/^order /, '').replace('cutoff', 'cut-off')] ?? 'opening';
    return { moment: { anchor, offset: rel[3].toLowerCase() === 'before' ? -mins : mins }, rest: s.replace(rel[0], ' ') };
  }
  const named = /\b(?:at|on)\s+(?:the\s+)?(?:shop\s+)?(opening|close|closing|handover)\b|\bwhen (?:the shop|we) opens?\b|\bbefore (close|closing)\b/i.exec(s);
  if (named) {
    if (/before/i.test(named[0])) return { moment: { anchor: 'close', offset: -30 }, rest: s.replace(named[0], ' ') };
    const word = (named[1] ?? 'opening').toLowerCase();
    return { moment: { anchor: ANCHOR_OF[word] ?? 'opening', offset: 0 }, rest: s.replace(named[0], ' ') };
  }
  const clock = /\b(?:at|by)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i.exec(s);
  if (clock) {
    let h = Number(clock[1]);
    const ampm = clock[3]?.toLowerCase();
    if (ampm === 'pm' && h < 12) h += 12;
    if (ampm === 'am' && h === 12) h = 0;
    if (!ampm && h < 6) h += 12;
    const at = `${String(h).padStart(2, '0')}:${clock[2] ?? '00'}`;
    return { moment: { anchor: 'clock', at, offset: 0 }, rest: s.replace(clock[0], ' ') };
  }
  return null;
}

/**
 * A daily task from a sentence, said or typed: what, when, who and where.
 * Anything it had to guess comes back as a note so Edify can say so.
 */
export function parseDailyTask(text: string): { task: Task; notes: string[] } | null {
  let s = text.replace(LEAD, '').trim();
  if (!s) return null;
  const notes: string[] = [];

  const every = /\bweekdays?\b|\bmonday to friday\b/i.test(s) ? 'weekdays' : 'day';
  s = s.replace(new RegExp(EVERY.source, 'gi'), ' ');

  const when = readWhen(s);
  if (when) s = when.rest;
  else notes.push('You didn’t say when, so I’ve put it at 10:00.');
  const times: Moment[] = [when?.moment ?? { anchor: 'clock', at: '10:00', offset: 0 }];

  const roles: RoleId[] = [];
  for (const [re, id] of ROLE_WORDS) {
    if (re.test(s)) {
      roles.push(id);
      s = s.replace(new RegExp(`\\b(?:for|by|get|ask|tell)?\\s*(?:the\\s+|a\\s+)?(?:${re.source.replace(/\\b/g, '')})(?:\\s+to)?\\b`, 'i'), ' ');
    }
  }
  if (!roles.length) {
    roles.push('lead', 'team');
    notes.push('You didn’t say who, so it’s for the shift lead or a team member.');
  }

  const hubs = /\bhubs?\b/i.test(s);
  const shops = /\bshops?\b/i.test(s);
  const workflows: WorkflowId[] = (hubs && !shops) || (!shops && roles.every(r => r === 'hub-lead')) ? ['hub'] : shops && !hubs ? ['shop'] : ['shop', 'hub'];
  s = s.replace(/\b(?:in|at|for)\s+(?:every|all|the)?\s*(?:shops?(?:\s+and\s+hubs?)?|hubs?(?:\s+and\s+shops?)?)\b/gi, ' ').replace(/\b(?:every|all)\s+(?:shops?|hubs?)\b/gi, ' ');

  const title = (s.replace(/^\s*(?:to|for|that|and|should|must|needs? to|has to)\s+/i, '').replace(/[\s.,;:]+$/g, '').replace(/\s{2,}/g, ' ').trim() || 'New task')
    .replace(/^\w+/, w => {
      const l = w.toLowerCase();
      return [l.replace(/ies$/, 'y'), l.replace(/es$/, ''), l.replace(/s$/, '')].find(x => x !== l && IMPERATIVE.has(x)) ?? w;
    })
    .replace(/^./, c => c.toUpperCase());

  const checklist = CHECKLISTS.find(c => new RegExp(c.name, 'i').test(text));
  const screen = SCREEN_WORDS.find(([re]) => re.test(title))?.[1];
  const foodSafety = /\b(fridge|freezer|temperature|temp|probe|allergen)s?\b/i.test(title);
  const kind: Task['kind'] = checklist ? 'checklist' : screen ? 'edify' : 'read';

  const task = blankTask({
    title,
    kind,
    screen: kind === 'edify' ? screen : undefined,
    checklist: checklist?.name,
    steps: checklist?.steps,
    body: kind === 'read' ? `${title}.` : undefined,
    times,
    every,
    workflows,
    roles,
    foodSafety,
    required: foodSafety,
  });
  if (foodSafety) notes.push('It’s a food safety check, so its time won’t move.');
  return { task, notes };
}
