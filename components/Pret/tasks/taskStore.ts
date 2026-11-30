'use client';

import { usePretState, readPretState, writePretState } from '@/components/Pret/pretStore';
import { whenDate } from '@/components/Pret/countStore';
import { addTaskRecords, getChecklistStore, findTemplateById, mergeInstances, saveTemplateOnly, updateStoreInstances } from '@/app/checklists/templatesStore';
import { PRET_SHOP_NAMES } from '@/app/checklists/pretFixtures';
import type { ChecklistAnswer, ChecklistInstance, ChecklistQuestion, ChecklistTemplate } from '@/app/checklists/types';
import { type Where, whereLabel } from '@/components/Pret/rules/catalogue';
import { eventsOn, type ShopEvent } from '@/components/Pret/shopEvents';
import { MANAGER_ROLES, TASK_SHOPS, reaches, fallbackReason, memberNamed, onShiftAt, shopName, shopOf, teamAt } from './teams';

/**
 * Tasks: anything a shop has to do by a time. A task is a checklist with one
 * or more steps, sent by a person, a schedule, a rule or Edify. Each shop gets
 * its own checklist record (in the checklist store) so the shop does it on the
 * normal checklist screen and the sender sees progress per shop.
 */

export type Recipient =
  | { kind: 'shop'; siteId: string }
  | { kind: 'person'; name: string; siteId: string }
  | { kind: 'role'; role: string; siteIds: string[] };

export type Delivery = {
  siteId: string;
  instanceId: string;
  assignee?: string;
  assigneeRole?: string;
  /** Why it went somewhere other than asked, or that it merged. */
  note?: string;
  /** It went somewhere other than asked. */
  fellBack?: boolean;
};

export type SentTask = {
  id: string;
  title: string;
  sentBy: string;
  sentByLabel: string;
  sentAt: string;
  dueAt: string;
  templateId: string;
  sourceTemplateId?: string;
  sourceVersion?: number;
  part: 'whole' | 'section' | 'step' | 'new';
  partLabel?: string;
  stepCount: number;
  recipients: Recipient[];
  deliveries: Delivery[];
  why?: string;
  needsManager?: boolean;
  status: 'open' | 'cancelled';
  nudges: { at: string; siteIds: string[] }[];
};

export type TaskTime =
  | { kind: 'clock'; at: string }
  | { kind: 'relative'; event: 'opening' | 'close' | 'cutoff'; offsetMin: number }
  | { kind: 'window'; startAt: string; hours: number };

export type TaskSchedule = {
  id: string;
  templateId: string;
  /** 'day', or weekdays where 0 is Sunday. */
  every: 'day' | number[];
  time: TaskTime;
  where: Where;
  needsManager?: boolean;
  from: string;
  to?: string;
  setBy: string;
  why?: string;
};

const CUTOFF = '15:00';

const SEED_SENT: SentTask[] = [
  {
    id: 'task-allergen-wrap',
    title: 'Allergen card change',
    sentBy: 'Leah Morgan',
    sentByLabel: 'Leah Morgan, Support Centre',
    sentAt: 'd0@06:20',
    dueAt: 'd0@11:00',
    templateId: 'pret-allergen-change',
    sourceTemplateId: 'pret-allergen-change',
    sourceVersion: 1,
    part: 'whole',
    stepCount: 3,
    recipients: [
      { kind: 'person', name: 'Priya Shah', siteId: 'fitzroy-kings-cross' },
      { kind: 'person', name: 'Jo Evans', siteId: 'fitzroy-islington' },
      { kind: 'person', name: 'Marta Silva', siteId: 'fitzroy-heathrow' },
      { kind: 'person', name: 'Tom Bailey', siteId: 'fitzroy-espresso' },
    ],
    deliveries: [
      { siteId: 'fitzroy-kings-cross', instanceId: 'pi-allergen-kx', assignee: 'Priya Shah' },
      { siteId: 'fitzroy-islington', instanceId: 'pi-allergen-is', assignee: 'Jo Evans' },
      { siteId: 'fitzroy-heathrow', instanceId: 'pi-allergen-hr', note: "Marta isn't on shift until 13:00, so it went to the shop" },
      { siteId: 'fitzroy-espresso', instanceId: 'pi-allergen-vh', assignee: 'Tom Bailey' },
    ],
    why: 'The wrap recipe changed overnight: it now contains mustard.',
    status: 'open',
    nudges: [],
  },
];

const ALL: Where = { kind: 'all' };

export const SEED_SCHEDULES: TaskSchedule[] = [
  { id: 'sch-opening', templateId: 'pret-opening', every: 'day', time: { kind: 'relative', event: 'opening', offsetMin: 30 }, where: ALL, from: '2026-09-07', setBy: 'Leah Morgan' },
  { id: 'sch-fridge-am', templateId: 'pret-fridge-temps', every: 'day', time: { kind: 'clock', at: '10:00' }, where: ALL, from: '2026-09-07', setBy: 'Leah Morgan' },
  { id: 'sch-fridge-pm', templateId: 'pret-fridge-temps', every: 'day', time: { kind: 'clock', at: '15:00' }, where: ALL, from: '2026-09-07', setBy: 'Leah Morgan' },
  { id: 'sch-closing', templateId: 'pret-closing', every: 'day', time: { kind: 'relative', event: 'close', offsetMin: 0 }, where: ALL, from: '2026-09-07', setBy: 'Leah Morgan' },
  { id: 'sch-deep-clean', templateId: 'pret-deep-clean', every: [1], time: { kind: 'clock', at: '10:00' }, where: ALL, needsManager: true, from: '2026-09-07', setBy: 'Leah Morgan' },
];

export const useSentTasks = () => usePretState<SentTask[]>('tasks-sent', SEED_SENT);
export const useTaskSchedules = () => usePretState<TaskSchedule[]>('task-schedules', SEED_SCHEDULES);

// ── Time ────────────────────────────────────────────────────────────

export function isoDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function hmToMin(hm: string): number {
  const [h, m] = hm.split(':').map(Number);
  return h * 60 + m;
}

function at(day: Date, minute: number): Date {
  const d = new Date(day);
  d.setHours(Math.floor(minute / 60), minute % 60, 0, 0);
  return d;
}

/** When a schedule's task is due at a shop on a day. */
export function dueFor(time: TaskTime, siteId: string, day: Date): Date {
  const shop = shopOf(siteId);
  if (time.kind === 'clock') return at(day, hmToMin(time.at));
  if (time.kind === 'window') return new Date(at(day, hmToMin(time.startAt)).getTime() + time.hours * 3600000);
  const base = time.event === 'opening' ? shop?.open ?? '07:00' : time.event === 'close' ? shop?.close ?? '18:00' : CUTOFF;
  return at(day, hmToMin(base) + time.offsetMin);
}

const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function timeLabel(time: TaskTime): string {
  if (time.kind === 'clock') return `by ${time.at}`;
  if (time.kind === 'window') return `from ${time.startAt}, ${time.hours} hours to finish`;
  const event = time.event === 'opening' ? 'opening' : time.event === 'close' ? 'close' : 'order cut-off';
  if (time.offsetMin === 0) return `at ${event}`;
  const mins = Math.abs(time.offsetMin);
  const span = mins % 60 === 0 ? `${mins / 60} hour${mins === 60 ? '' : 's'}` : `${mins} minutes`;
  return `${span} ${time.offsetMin > 0 ? 'after' : 'before'} ${event}`;
}

export function everyLabel(every: TaskSchedule['every']): string {
  if (every === 'day') return 'Every day';
  if (every.length === 5 && [1, 2, 3, 4, 5].every(d => every.includes(d))) return 'Every weekday';
  return `Every ${every.map(d => WEEKDAY[d]).join(' and ')}`;
}

export function scheduleLabel(s: TaskSchedule): string {
  return `${everyLabel(s.every)}, ${timeLabel(s.time)}`;
}

export function runsOn(s: TaskSchedule, day: Date): boolean {
  const iso = isoDay(day);
  if (iso < s.from || (s.to && iso > s.to)) return false;
  return s.every === 'day' || s.every.includes(day.getDay());
}

export function dueLabelOf(d: Date): string {
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const days = Math.round((new Date(d.toDateString()).getTime() - new Date(new Date().toDateString()).getTime()) / 86400000);
  if (days === 0) return `today ${time}`;
  if (days === 1) return `tomorrow ${time}`;
  if (days === -1) return `yesterday ${time}`;
  return `${d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} ${time}`;
}

// ── Schedules put today's tasks on each shop's day ──────────────────

export const PRODUCTION_SITE: Record<string, string> = {
  'fitzroy-espresso': 'hub-central',
  'fitzroy-kings-cross': 'site-spoke-south',
  'fitzroy-heathrow': 'site-hybrid-airport',
  'fitzroy-islington': 'site-standalone-north',
  'fitzroy-gatwick': 'site-hybrid-hub-gatwick',
};

/** A full closure (from Events and closures) stops a shop's scheduled tasks that day. */
export function closedOn(siteId: string, day: Date): ShopEvent | undefined {
  const events = readPretState<ShopEvent[]>('shop-events', []);
  return eventsOn(events, PRODUCTION_SITE[siteId] ?? siteId, isoDay(day)).find(e => e.kind === 'closure' && e.effectPct <= -100);
}

function rootCount(t: ChecklistTemplate): number {
  return t.questions.filter(q => !q.parentQuestionId).length;
}

/** Records a schedule would create on a day. Ids are stable, so running this twice adds nothing. */
export function scheduledRecords(schedules: TaskSchedule[], day: Date): ChecklistInstance[] {
  const out: ChecklistInstance[] = [];
  for (const s of schedules) {
    if (!runsOn(s, day)) continue;
    const template = findTemplateById(s.templateId);
    if (!template) continue;
    for (const shop of TASK_SHOPS) {
      if (!reaches(s.where, shop.siteId) || closedOn(shop.siteId, day)) continue;
      const due = dueFor(s.time, shop.siteId, day);
      out.push({
        id: `sch-${s.id}-${shop.siteId}-${isoDay(day)}`,
        templateId: template.id,
        templateName: template.name,
        site: PRET_SHOP_NAMES[shop.siteId],
        siteId: shop.siteId,
        status: 'pending',
        dueAt: due.toISOString(),
        dueLabel: `Due ${dueLabelOf(due)}`,
        assignedRole: s.needsManager ? 'manager' : 'employee',
        questionCount: rootCount(template),
        answers: [],
        taskId: s.id,
        needsManager: s.needsManager,
        fromLabel: `Schedule: ${scheduleLabel(s).toLowerCase()}`,
      });
    }
  }
  return out;
}

const FIELD_ANSWER: Record<string, string | number | boolean> = { temperature: 3.4, checkbox: true, text: 'OK' };

function plainAnswers(template: ChecklistTemplate): ChecklistAnswer[] {
  return template.questions.filter(q => !q.parentQuestionId).map(q => {
    switch (q.responseType) {
      case 'temperature': return { questionId: q.id, value: 3.4 };
      case 'number': return { questionId: q.id, value: 1 };
      case 'text': return { questionId: q.id, value: 'All fine' };
      case 'rating': return { questionId: q.id, value: 'great' };
      case 'read_confirm': return { questionId: q.id, value: true };
      case 'edify_action': return { questionId: q.id, value: 'Done in Edify' };
      case 'repeating_group':
        return {
          questionId: q.id,
          value: null,
          rows: ['Front chiller', 'Back fridge', 'Drinks fridge'].map((name, n) => ({
            id: `${q.id}-r${n}`,
            values: Object.fromEntries((q.groupFields ?? []).map((f, k) => [f.id, k === 0 ? name : FIELD_ANSWER[f.type] ?? 'OK'])),
          })),
        };
      default: return { questionId: q.id, value: true };
    }
  });
}

function amPm(d: Date): string {
  return d.toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' }).replace(/\s/g, '').toLowerCase();
}

/**
 * The shop's day so far: when today's records are first made, anything already
 * due is done by someone who was on shift, so the demo looks like a working
 * shop at any time of day. King's Cross is the shop running behind: whatever
 * fell due there in the last three hours is still open.
 */
const BEHIND_SITE = 'fitzroy-kings-cross';

function asSoFar(records: ChecklistInstance[], now: Date): ChecklistInstance[] {
  return records.map(r => {
    const due = r.dueAt ? new Date(r.dueAt) : null;
    if (!due || due.getTime() > now.getTime() || due.toDateString() !== now.toDateString()) return r;
    if (r.siteId === BEHIND_SITE && due.getTime() > now.getTime() - 3 * 3600000) return r;
    const template = findTemplateById(r.templateId);
    const doneAt = new Date(due.getTime() - 12 * 60000);
    const team = teamAt(r.siteId ?? '').filter(m => onShiftAt(m, doneAt));
    const by = (r.needsManager ? team.find(m => MANAGER_ROLES.includes(m.role)) : team.find(m => !MANAGER_ROLES.includes(m.role))) ?? team[0];
    return {
      ...r,
      status: 'complete' as const,
      answers: template ? plainAnswers(template) : [],
      completedAt: amPm(doneAt),
      completedDate: isoDay(now),
      completedBy: by?.name ?? 'Shop team',
      dueLabel: `Completed today · ${amPm(doneAt)}`,
    };
  });
}

export function materialiseSchedules(day = new Date()) {
  const schedules = readPretState<TaskSchedule[]>('task-schedules', SEED_SCHEDULES);
  addTaskRecords([], asSoFar(scheduledRecords(schedules, day), new Date()));
}

// ── Sending ─────────────────────────────────────────────────────────

export type TaskDraft = {
  title: string;
  steps: ChecklistQuestion[];
  sourceTemplateId?: string;
  part: SentTask['part'];
  partLabel?: string;
  recipients: Recipient[];
  /** ISO. */
  dueAt: string;
  /** Set to make it a schedule rather than a one-off. */
  repeat?: { every: TaskSchedule['every']; time: TaskTime };
  needsManager: boolean;
  why?: string;
  /** Shops where an existing open record takes this instead of a new one. */
  mergeInto?: Record<string, string>;
};

export type SendReceipt = { taskId?: string; scheduleId?: string; shops: number; notes: string[] };

function uid(): string {
  return Math.random().toString(36).slice(2, 9);
}

export function recipientSites(recipients: Recipient[]): string[] {
  const ids = recipients.flatMap(r => (r.kind === 'role' ? r.siteIds : [r.siteId]));
  return [...new Set(ids)];
}

export function recipientLabel(r: Recipient): string {
  if (r.kind === 'shop') return `${shopName(r.siteId)} (whoever is on shift)`;
  if (r.kind === 'person') return `${r.name} (${shopName(r.siteId)})`;
  return `${r.role}s at ${r.siteIds.length === TASK_SHOPS.length ? 'every shop' : r.siteIds.map(shopName).join(', ')}`;
}

/** Where each recipient's task actually lands, with fallbacks for people who aren't on shift. */
/** A role goes to whoever holds it on shift then. A manager covers a missing shift lead; otherwise the shop gets it. */
function roleDelivery(siteId: string, role: string, due: Date): Omit<Delivery, 'instanceId'> {
  const on = teamAt(siteId).filter(m => onShiftAt(m, due));
  const at = due.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const holders = on.filter(m => m.role === role);
  if (holders.length) return { siteId, assigneeRole: role, note: `${holders.map(m => m.name.split(' ')[0]).join(' or ')} is on then` };
  const manager = on.find(m => MANAGER_ROLES.includes(m.role));
  if (role === 'Shift lead' && manager) return { siteId, assigneeRole: role, note: `No shift lead on at ${at}, so ${manager.name.split(' ')[0]} covers it`, fellBack: true };
  return { siteId, note: `No ${role.toLowerCase()} on at ${at}, so it goes to the shop`, fellBack: true };
}

export function resolveDeliveries(recipients: Recipient[], due: Date): Omit<Delivery, 'instanceId'>[] {
  const out: Omit<Delivery, 'instanceId'>[] = [];
  for (const r of recipients) {
    if (r.kind === 'shop') out.push({ siteId: r.siteId });
    else if (r.kind === 'role') r.siteIds.forEach(siteId => out.push(roleDelivery(siteId, r.role, due)));
    else {
      const member = memberNamed(r.name);
      const reason = member ? fallbackReason(member, due) : null;
      out.push(reason ? { siteId: r.siteId, note: `${reason}, so it goes to the shop`, fellBack: true } : { siteId: r.siteId, assignee: r.name });
    }
  }
  // One record per shop. The widest recipient wins: the whole shop, then a role, then a person.
  const rank = (d: Omit<Delivery, 'instanceId'>) => (d.assignee ? 2 : d.assigneeRole ? 1 : 0);
  const bySite = new Map<string, Omit<Delivery, 'instanceId'>>();
  for (const d of out) {
    const prev = bySite.get(d.siteId);
    if (prev?.assignee && d.assignee) bySite.set(d.siteId, { ...prev, assignee: `${prev.assignee} and ${d.assignee}` });
    else if (!prev || rank(d) < rank(prev)) bySite.set(d.siteId, { ...d, note: d.note ?? prev?.note });
  }
  return [...bySite.values()];
}

export function sendTask(draft: TaskDraft, sender: { name: string; label: string }): SendReceipt {
  const due = new Date(draft.dueAt);
  const source = draft.sourceTemplateId ? findTemplateById(draft.sourceTemplateId) : undefined;

  if (draft.repeat) {
    const templateId = draft.part === 'whole' && source ? source.id : `tpl-task-${uid()}`;
    if (templateId !== source?.id) {
      saveTemplateOnly(templateFrom(draft, templateId, false));
    }
    const sites = recipientSites(draft.recipients);
    const schedule: TaskSchedule = {
      id: `sch-${uid()}`,
      templateId,
      every: draft.repeat.every,
      time: draft.repeat.time,
      where: sites.length === TASK_SHOPS.length ? { kind: 'all' } : { kind: 'shops', ids: sites },
      needsManager: draft.needsManager,
      from: isoDay(new Date()),
      setBy: sender.name,
      why: draft.why,
    };
    writePretState('task-schedules', [...readPretState<TaskSchedule[]>('task-schedules', SEED_SCHEDULES), schedule]);
    materialiseSchedules();
    return { scheduleId: schedule.id, shops: sites.length, notes: [`${everyLabel(schedule.every)}, ${timeLabel(schedule.time)}, at ${whereLabel(schedule.where).toLowerCase()}`] };
  }

  const taskId = `task-${uid()}`;
  const frozen = templateFrom(draft, `tt-${uid()}`, true, source);
  const notes: string[] = [];
  const deliveries: Delivery[] = [];
  const records: ChecklistInstance[] = [];
  for (const d of resolveDeliveries(draft.recipients, due)) {
    const merged = draft.mergeInto?.[d.siteId];
    if (merged) {
      updateStoreInstances([merged], i => ({ why: `${i.why ? `${i.why} ` : ''}Also asked by ${sender.name}: ${draft.title}.` }));
      deliveries.push({ ...d, instanceId: merged, note: 'Merged with the task already on its list' });
      notes.push(`${shopName(d.siteId)}: merged with the task already on its list`);
      continue;
    }
    const id = `ti-${uid()}`;
    records.push({
      id,
      templateId: frozen.id,
      templateName: draft.title,
      site: PRET_SHOP_NAMES[d.siteId],
      siteId: d.siteId,
      status: 'pending',
      dueAt: due.toISOString(),
      dueLabel: `Due ${dueLabelOf(due)}`,
      assignedRole: draft.needsManager ? 'manager' : 'employee',
      questionCount: rootCount(frozen),
      answers: [],
      taskId,
      assignee: d.assignee,
      assigneeRole: d.assigneeRole,
      needsManager: draft.needsManager,
      fromLabel: sender.label,
      why: [draft.why, d.note ? `${d.note}.` : ''].filter(Boolean).join(' ') || undefined,
    });
    deliveries.push({ ...d, instanceId: id });
    if (d.note) notes.push(`${shopName(d.siteId)}: ${d.note}`);
  }
  addTaskRecords([frozen], records);
  const task: SentTask = {
    id: taskId,
    title: draft.title,
    sentBy: sender.name,
    sentByLabel: sender.label,
    sentAt: new Date().toISOString(),
    dueAt: due.toISOString(),
    templateId: frozen.id,
    sourceTemplateId: source?.id,
    sourceVersion: source?.version ?? (source ? 1 : undefined),
    part: draft.part,
    partLabel: draft.partLabel,
    stepCount: rootCount(frozen),
    recipients: draft.recipients,
    deliveries,
    why: draft.why,
    needsManager: draft.needsManager,
    status: 'open',
    nudges: [],
  };
  writePretState('tasks-sent', [task, ...readPretState<SentTask[]>('tasks-sent', SEED_SENT)]);
  return { taskId, shops: deliveries.length, notes };
}

export function templateFrom(draft: TaskDraft, id: string, hidden: boolean, source?: ChecklistTemplate): ChecklistTemplate {
  const sectionIds = new Set(draft.steps.map(s => s.sectionId).filter(Boolean));
  return {
    id,
    name: draft.title,
    sites: [],
    notifyUserIds: [],
    frequency: 'once',
    timeOfDay: '',
    assignedRoles: ['employee', 'manager'],
    questions: draft.steps,
    active: true,
    version: 1,
    hidden,
    sourceTemplateId: source?.id,
    scoringEnabled: source?.scoringEnabled && draft.part === 'whole' ? true : undefined,
    passThresholdPct: source?.passThresholdPct,
    sections: source?.sections?.filter(s => sectionIds.has(s.id)),
  };
}

/** Save a typed task as a template people can send again. */
export function saveDraftAsTemplate(draft: TaskDraft): string {
  const id = `tpl-task-${uid()}`;
  saveTemplateOnly(templateFrom(draft, id, false));
  return id;
}

// ── Managing sent tasks ─────────────────────────────────────────────

function patchTask(id: string, patch: (t: SentTask) => Partial<SentTask>) {
  const list = readPretState<SentTask[]>('tasks-sent', SEED_SENT);
  writePretState('tasks-sent', list.map(t => (t.id === id ? { ...t, ...patch(t) } : t)));
}

export function nudgeTask(task: SentTask, siteIds: string[]) {
  const now = new Date().toISOString();
  updateStoreInstances(task.deliveries.filter(d => siteIds.includes(d.siteId)).map(d => d.instanceId), () => ({ nudgedAt: now }));
  patchTask(task.id, t => ({ nudges: [...t.nudges, { at: now, siteIds }] }));
}

export function changeTaskDue(task: SentTask, dueIso: string) {
  const due = new Date(dueIso);
  updateStoreInstances(task.deliveries.map(d => d.instanceId), i => (i.status === 'complete' ? {} : { dueAt: due.toISOString(), dueLabel: `Due ${dueLabelOf(due)}` }));
  patchTask(task.id, () => ({ dueAt: due.toISOString() }));
}

export function cancelTask(task: SentTask) {
  updateStoreInstances(task.deliveries.map(d => d.instanceId), i => (i.status === 'complete' ? {} : { cancelled: true }));
  patchTask(task.id, () => ({ status: 'cancelled' }));
}

// ── Reading records ─────────────────────────────────────────────────

export function recordDue(i: ChecklistInstance): Date | null {
  return i.dueAt ? whenDate(i.dueAt) : null;
}

/** Steps answered out of root steps. */
export function progressOf(i: ChecklistInstance): { done: number; total: number } {
  const template = findTemplateById(i.templateId);
  const roots = template ? template.questions.filter(q => !q.parentQuestionId).map(q => q.id) : [];
  const done = roots.filter(id => {
    const a = i.answers.find(x => x.questionId === id);
    return a && (a.value !== null && a.value !== '' || (a.rows?.length ?? 0) > 0);
  }).length;
  return { done: i.status === 'complete' ? roots.length : done, total: roots.length || i.questionCount };
}

/** Every task record across shops, for the Support Centre. */
export function allTaskRecords(): ChecklistInstance[] {
  return mergeInstances(getChecklistStore().instances).filter(i => i.siteId && !i.cancelled);
}
