import type { TeamMember } from '@/components/Pret/tasks/teams';
import { SITES, hm, reaches, roleIdOf, runsOn, slotsAt, smartsOf, taskSites, toMin, workflowFor, type Setup, type Slot, type Task } from './data';

/**
 * One shop's day from the published plan, for the GM running it: every task
 * head office and the area manager set for it, at the shop's own times, each
 * opening the screen or checklist where it gets done. The shop's live day
 * plan builds on this.
 */
export type Planned = {
  id: string;
  taskId: string;
  title: string;
  at: number;
  due: number;
  /** Why it's at this time, when that isn't obvious. */
  meta: string[];
  /** Edify's part, when it's more than a reminder. */
  edify?: string;
  fixed: boolean;
  screen?: string;
  /** The checklist record this task opens, made for the shop and day. */
  checklist?: { name: string; steps: number; record: string };
  href?: string;
  detail?: string;
  /** Read and confirm: ticked off in the plan. */
  read?: boolean;
  /** Only there for handing over to another manager: the same job happens again at close. */
  optional?: boolean;
};

const FIXED: string[] = ['hub', 'shift', 'handover', 'cutoff', 'close'];

const shiftOf = (m: TeamMember): [number, number] | null => (m.shift ? (m.shift.split('-').map(toMin) as [number, number]) : null);

function hrefOf(t: Task, slot: Slot): string | undefined {
  switch (t.screen) {
    case 'stock-count': return '/stock?tab=stocktake';
    case 'production': return slot.phase === 'close' ? '/production/carry-over' : slot.phase === 'handover' ? '/production/board' : '/production/amounts';
    case 'hot-production': return '/production/plan';
    case 'transfers': return '/stock?tab=transfers';
    case 'order': return '/assisted-ordering';
    case 'log-waste': return '/log-waste';
    case 'tills': return '/cash/count?kind=cash-out';
    case 'safe': return `/cash/count?kind=${slot.phase === 'close' ? 'safe-close' : 'handover'}`;
    case 'banking': return '/cash/collection';
    case 'cash-close': return '/cash/close';
    default: return undefined;
  }
}

export function plannedFor(setup: Setup, siteId: string, me: TeamMember | undefined, day: string): Planned[] {
  const s = SITES.find(x => x.id === siteId);
  if (!s) return [];
  const myShift = me ? shiftOf(me) : null;
  const myWorkflow = me ? workflowFor(setup, roleIdOf(me.role), s.place) : undefined;
  const out: Planned[] = [];

  for (const t of setup.tasks) {
    // Hub runs come in as deliveries, and watched tasks only become a job when something looks wrong.
    if (!runsOn(t, day) || t.smarts === 'watch' || t.screen === 'receive' || (myWorkflow && !t.workflows.includes(myWorkflow.id)) || !taskSites(setup, t).some(x => x.id === siteId)) continue;
    for (const slot of slotsAt(setup, t, s, myShift?.[0])) {
      const meta: string[] = [];
      if (slot.movedBy) meta.push(`Your area manager moved this to ${hm(slot.time)}`);
      else if (slot.moved) meta.push(slot.moved.replace(/^Edify moved this/, 'Moved'));
      const id = `plan:${t.id}:${slot.moment}:${slot.time}`;
      out.push({
        id,
        taskId: t.id,
        title: slot.label,
        at: slot.time,
        due: slot.time + t.minutes,
        meta,
        edify: t.smarts === 'you' ? undefined : smartsOf(t.smarts).short,
        fixed: t.required || t.foodSafety || FIXED.includes(t.times[slot.moment].anchor),
        screen: t.screen,
        checklist: t.kind === 'checklist' ? { name: t.checklist ?? t.title, steps: t.steps ?? 1, record: `${id.replace(/:/g, '-')}-${siteId}-${day}` } : undefined,
        href: hrefOf(t, slot),
        detail: t.detail ?? t.body,
        read: t.kind === 'read',
        optional: slot.phase === 'handover' && t.times.length > 1 && t.times[slot.moment].anchor === 'handover',
      });
    }
  }

  // Head office notes for the reader's role, at the start of the day.
  const role = me ? roleIdOf(me.role) : null;
  const start = myShift ? Math.max(myShift[0], s.open - 30) : s.open;
  for (const n of setup.notes) {
    const text = role && n.perRole[role];
    if (!text || !reaches(n.where, s) || n.from > day || (n.until && n.until < day)) continue;
    out.push({ id: `note:${n.id}`, taskId: n.id, title: n.title, at: start, due: start + 15, meta: ['From head office'], fixed: true, detail: text, read: true });
  }
  return out;
}
