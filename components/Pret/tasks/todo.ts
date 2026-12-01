'use client';

import { useEffect, useMemo, useState } from 'react';
import { useCashClock } from '@/components/Pret/cashClock';
import { useChecklistStore, mergeInstances, mergeTemplates } from '@/app/checklists/templatesStore';
import { useCorrectiveActions } from '@/app/checklists/correctiveActionsStore';
import { PRET_SHOP_NAMES } from '@/app/checklists/pretFixtures';
import { COUNT_TASK_LABEL, useCountTasks, whenDate } from '@/components/Pret/countStore';
import {
  cashTasksFor, rulesFor, useCashCloses, useCashCollections, useCashCounts, useCashRequests, useChangeOrders, useRuleChanges, type CashTask,
} from '@/components/Pret/cashStore';
import { materialiseSchedules, progressOf, recordDue, useTaskSchedules } from './taskStore';
import { MANAGER_ROLES, namesIn, teamAt, type TeamMember } from './teams';

/** One thing on a shop's day, whatever made it. */
export type TodoItem = {
  id: string;
  kind: 'Checklist' | 'Task' | 'Count' | 'Stock check' | 'Recall check' | 'Cash' | 'Corrective action';
  title: string;
  why?: string;
  /** Who or what asked. */
  from: string;
  due: Date | null;
  /** 'later' is a sent task due after today, shown so the shop can plan. */
  status: 'overdue' | 'due' | 'done' | 'later';
  progress?: { done: number; total: number };
  href: string;
  /** Who it's for: a person's name, a role, or null for anyone at the shop. */
  forName: string | null;
  forRole: string | null;
  needsManager?: boolean;
  doneBy?: string;
  doneAt?: string;
  pendingSync?: boolean;
  nudgedAt?: string;
};

function todayAt(minute: number): Date {
  const d = new Date();
  d.setHours(Math.floor(minute / 60), minute % 60, 0, 0);
  return d;
}

function statusFor(done: boolean, due: Date | null, now: number): TodoItem['status'] {
  if (done) return 'done';
  return due && due.getTime() < now ? 'overdue' : 'due';
}

export function useCashTasksAt(siteId: string): CashTask[] {
  const [clock] = useCashClock();
  const [counts] = useCashCounts();
  const [closes] = useCashCloses();
  const [collections] = useCashCollections();
  const [requests] = useCashRequests();
  const [ruleChanges] = useRuleChanges();
  const [changeOrders] = useChangeOrders();
  return useMemo(
    () => cashTasksFor(siteId, { counts, closes, collections, requests, changeOrders, rules: rulesFor(siteId, ruleChanges) }),
    // The clock moves cashTasksFor's idea of now, so a change re-reads the tasks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [siteId, counts, closes, collections, requests, changeOrders, ruleChanges, clock],
  );
}

const isToday = (d: Date | null) => !!d && d.toDateString() === new Date().toDateString();

/** Everything on a shop's day: checklists and tasks, counts, cash and corrective actions. */
export function useShopTodo(siteId: string): TodoItem[] {
  const store = useChecklistStore();
  const [schedules] = useTaskSchedules();
  const [countTasks] = useCountTasks();
  const cashTasks = useCashTasksAt(siteId);
  const actions = useCorrectiveActions();

  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    materialiseSchedules();
  }, [schedules]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);

  return useMemo(() => {
    const items: TodoItem[] = [];
    const templates = mergeTemplates(store.templates);
    for (const i of mergeInstances(store.instances)) {
      if (i.siteId !== siteId || i.cancelled) continue;
      const due = recordDue(i);
      const done = i.status === 'complete';
      const later = !done && !!due && !isToday(due) && due.getTime() > now;
      if (later && (!i.fromLabel || due.getTime() > now + 7 * 86400000)) continue;
      if (done && i.completedDate !== new Date().toISOString().slice(0, 10)) continue;
      items.push({
        id: i.id,
        kind: templates.find(t => t.id === i.templateId)?.hidden ? 'Task' : 'Checklist',
        title: i.templateName,
        why: i.why,
        from: i.fromLabel ?? 'Schedule',
        due,
        status: later ? 'later' : statusFor(done, due, now),
        progress: progressOf(i),
        href: done ? `/checklists/history/${i.id}` : `/checklists/complete/${i.id}`,
        forName: i.assignee ?? null,
        forRole: i.assigneeRole ?? null,
        needsManager: i.needsManager,
        doneBy: i.completedBy,
        doneAt: i.completedAt,
        pendingSync: i.pendingSync,
        nudgedAt: i.nudgedAt,
      });
    }
    for (const t of countTasks) {
      if (t.siteId !== siteId) continue;
      const due = whenDate(t.dueAt);
      items.push({
        id: t.id,
        kind: COUNT_TASK_LABEL[t.kind] as TodoItem['kind'],
        title: t.title,
        why: t.why,
        from: t.raisedBy === 'Edify' ? 'Edify' : `${t.raisedBy}, Support Centre`,
        due,
        status: statusFor(t.status === 'done', due, now),
        href: t.status === 'done' ? '/stock?tab=stocktake' : `/stock?tab=stocktake&task=${t.id}`,
        forName: null,
        forRole: null,
        doneBy: t.doneBy,
        doneAt: t.doneAt ? whenDate(t.doneAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : undefined,
      });
    }
    for (const c of cashTasks) {
      const due = todayAt(c.due);
      items.push({
        id: `cash-${c.id}`,
        kind: 'Cash',
        title: c.label,
        why: c.detail,
        from: 'Schedule: cash day',
        due,
        status: c.status === 'done' ? 'done' : c.status === 'overdue' ? 'overdue' : 'due',
        href: c.status === 'done' ? '/cash/today' : c.href,
        forName: null,
        forRole: null,
        doneBy: c.doneBy,
        doneAt: c.doneAt,
      });
    }
    const shopName = PRET_SHOP_NAMES[siteId];
    for (const a of actions) {
      if (a.site !== shopName) continue;
      const due = new Date(`${a.raisedDate}T00:00:00`);
      due.setDate(due.getDate() + 2);
      due.setHours(17, 0, 0, 0);
      items.push({
        id: a.id,
        kind: 'Corrective action',
        title: a.questionText,
        why: a.issueSummary,
        from: `${a.raisedBy}, from ${a.templateName}`,
        due,
        status: statusFor(a.status === 'resolved', due, now),
        href: `/checklists/actions/${a.id}`,
        forName: a.assigneeName,
        forRole: null,
      });
    }
    return items.sort((a, b) => {
      const order = { overdue: 0, due: 1, later: 2, done: 3 };
      if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
      return (a.due?.getTime() ?? 0) - (b.due?.getTime() ?? 0);
    });
  }, [store.instances, store.templates, countTasks, cashTasks, actions, siteId, now]);
}

/** Is the item for this person: named, their role, a manager task, or anyone at the shop. */
export function isForMe(item: TodoItem, me: TeamMember | undefined): boolean {
  if (!me) return true;
  if (item.forName) return namesIn(item.forName).includes(me.name);
  if (item.forRole) return item.forRole === me.role || (MANAGER_ROLES.includes(me.role) && !teamAt(me.siteId).some(m => m.role === item.forRole && m.shift));
  if (item.needsManager) return MANAGER_ROLES.includes(me.role);
  return true;
}

export function managerAt(siteId: string): TeamMember | undefined {
  return teamAt(siteId).find(m => MANAGER_ROLES.includes(m.role));
}
