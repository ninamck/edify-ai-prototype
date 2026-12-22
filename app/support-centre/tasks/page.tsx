'use client';

import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import * as ui from '@/components/Pret/supportCentreUi';
import { mergeInstances, useChecklistStore } from '@/app/checklists/templatesStore';
import { useCorrectiveActions } from '@/app/checklists/correctiveActionsStore';
import type { ChecklistInstance } from '@/app/checklists/types';
import { whenDate } from '@/components/Pret/countStore';
import {
  cancelTask, changeTaskDue, materialiseSchedules, nudgeTask, progressOf, scheduleLabel, useSentTasks, useTaskSchedules,
  type SentTask,
} from '@/components/Pret/tasks/taskStore';
import { firstName, shopName } from '@/components/Pret/tasks/teams';
import SendChecklistDialog from '@/components/Pret/tasks/SendChecklistDialog';
import { EstateComingUp, EstateNeedsYou, Status } from '@/components/Pret/tasks/TaskBriefing';
import { RowNote, SentHeader, ShopList, chaseOf, linkBtn, shopCount, type ShopRow, type ShopState } from '@/components/Pret/tasks/SentToShops';
import { LiftedRecalls, LiveRecalls } from '@/components/Pret/recall/RecallDesk';
import { Ended75Bs, Live75Bs } from '@/components/Pret/credits/Sent75Bs';

type RecordState = { label: string; detail?: string; tone: 'good' | 'warn' | 'bad' | 'neutral'; done: boolean; overdue: boolean; state: ShopState };

function stateOf(i: ChecklistInstance | undefined, now: number): RecordState {
  if (!i) return { label: 'Not sent', tone: 'neutral', done: false, overdue: false, state: 'off' };
  if (i.cancelled) return { label: 'Cancelled', tone: 'neutral', done: false, overdue: false, state: 'off' };
  if (i.status === 'complete') {
    return {
      label: `Done${i.completedBy ? ` by ${firstName(i.completedBy)}` : ''}${i.completedAt ? `, ${i.completedAt}` : ''}`,
      detail: i.pendingSync ? 'Still syncing' : undefined,
      tone: 'good', done: true, overdue: false, state: 'done',
    };
  }
  const p = progressOf(i);
  const overdue = !!i.dueAt && whenDate(i.dueAt).getTime() < now;
  const started = p.done > 0 ? `${p.done} of ${p.total} steps done` : undefined;
  if (overdue) return { label: `Late since ${time(i.dueAt!)}`, detail: started ?? 'Not started', tone: 'bad', done: false, overdue, state: 'late' };
  return { label: i.dueAt ? `Waiting, due ${time(i.dueAt)}` : 'Not started', detail: started, tone: 'neutral', done: false, overdue, state: 'waiting' };
}

function time(iso: string): string {
  return whenDate(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function localInput(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function TaskCard({ task, records, open, onToggle, now }: { task: SentTask; records: ChecklistInstance[]; open: boolean; onToggle: () => void; now: number }) {
  const actions = useCorrectiveActions();
  const [due, setDue] = useState(() => localInput(whenDate(task.dueAt)));
  const [changingDue, setChangingDue] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const cancelled = task.status === 'cancelled';
  const lastNudge = task.nudges[task.nudges.length - 1];
  const rows: ShopRow[] = task.deliveries.map(d => {
    const record = records.find(r => r.id === d.instanceId);
    const s = stateOf(record, now);
    const raised = record ? actions.filter(a => a.sourceInstanceId === record.id) : [];
    return {
      id: d.siteId,
      name: shopName(d.siteId),
      sub: (
        <>
          <RowNote>{d.assignee ?? (d.assigneeRole ? `The ${d.assigneeRole.toLowerCase()}` : 'Whoever is on shift')}</RowNote>
          {d.note && <RowNote>{d.note}</RowNote>}
        </>
      ),
      state: s.state,
      status: <Status tone={s.tone} strong={s.overdue}>{s.label}</Status>,
      detail: (
        <>
          {s.detail && <RowNote>{s.detail}</RowNote>}
          {record?.nudgedAt && !s.done && <RowNote>Reminder sent {time(record.nudgedAt)}</RowNote>}
          {raised.map(a => (
            <Link key={a.id} href={`/checklists/actions/${a.id}`} style={{ display: 'block', marginTop: 3, fontSize: 12.5 }}>Corrective action: {a.questionText}</Link>
          ))}
        </>
      ),
      action: s.done && record
        ? <Link href={`/checklists/history/${record.id}`} style={{ ...ui.textBtn, display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>See answers</Link>
        : !s.done && !cancelled
          ? <button type="button" style={ui.textBtn} onClick={() => nudgeTask(task, [d.siteId])} aria-label={`Send ${shopName(d.siteId)} a reminder`}>Remind</button>
          : null,
    };
  });
  const chase = chaseOf(rows);

  return (
    <li id={`task-${task.id}`} style={{ padding: '14px 0' }}>
      <SentHeader
        title={task.title}
        badge={cancelled && <span style={ui.pill('neutral')}>Cancelled</span>}
        lines={[task.why]}
        rows={rows}
        open={open}
        onToggle={onToggle}
      />

      {open && (
        <div style={{ marginTop: 12, marginLeft: 22, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {!cancelled && chase.ids.length > 0 && (
            <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'center' }}>
              <button type="button" style={ui.primaryBtn} onClick={() => nudgeTask(task, chase.ids)}>{chase.label}</button>
              {changingDue ? (
                <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <input type="datetime-local" aria-label="New due time" value={due} onChange={e => setDue(e.target.value)} style={ui.input} />
                  <button type="button" style={ui.ghostBtn} onClick={() => { changeTaskDue(task, new Date(due).toISOString()); setChangingDue(false); }}>Save</button>
                  <button type="button" style={linkBtn} onClick={() => setChangingDue(false)}>Never mind</button>
                </span>
              ) : (
                <button type="button" style={linkBtn} onClick={() => setChangingDue(true)}>Change when it&rsquo;s due</button>
              )}
              {confirmCancel ? (
                <span style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span style={ui.muted}>Take it off every shop&rsquo;s list? Done ones stay in history.</span>
                  <button type="button" style={{ ...ui.ghostBtn, color: 'var(--color-error)', borderColor: 'var(--color-error-border)' }} onClick={() => cancelTask(task)}>Cancel the task</button>
                  <button type="button" style={linkBtn} onClick={() => setConfirmCancel(false)}>Keep it</button>
                </span>
              ) : (
                <button type="button" style={{ ...linkBtn, color: 'var(--color-text-secondary)' }} onClick={() => setConfirmCancel(true)}>Cancel the task</button>
              )}
            </div>
          )}
          {lastNudge && (
            <p style={ui.muted}>
              Last reminder {time(lastNudge.at)} to {lastNudge.siteIds.length > 3 ? shopCount(lastNudge.siteIds.length) : lastNudge.siteIds.map(shopName).join(', ')}.
            </p>
          )}
          <ShopList rows={rows} label={`Shops on ${task.title}`} />
        </div>
      )}
    </li>
  );
}

export default function SupportCentreTasksPage() {
  return (
    <Suspense>
      <TasksPage />
    </Suspense>
  );
}

function TasksPage() {
  const params = useSearchParams();
  const store = useChecklistStore();
  const [sent] = useSentTasks();
  const [schedules] = useTaskSchedules();
  const [openId, setOpenId] = useState<string | null>(params.get('task'));
  const [sending, setSending] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    materialiseSchedules();
    const t = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(t);
  }, [schedules]);

  useEffect(() => {
    const id = params.get('task');
    if (id) document.getElementById(`task-${id}`)?.scrollIntoView({ block: 'start' });
  }, [params]);

  const records = mergeInstances(store.instances).filter(i => i.siteId);
  const today = new Date(now).toDateString();
  const todays = schedules.map(s => {
    const mine = records.filter(r => r.taskId === s.id && r.dueAt && whenDate(r.dueAt).toDateString() === today && !r.cancelled);
    const states = mine.map(r => ({ r, s: stateOf(r, now) }));
    return { s, states };
  }).filter(x => x.states.length);

  return (
    <div style={ui.page}>
      <header style={{ display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div>
          <h1 style={ui.h1}>Tasks</h1>
          <p style={ui.lede}>What you&rsquo;ve sent to shops and how it&rsquo;s going. Anything late is at the top.</p>
        </div>
        <button type="button" style={ui.primaryBtn} onClick={() => setSending(true)}>New task</button>
      </header>

      <LiveRecalls />

      <Live75Bs />

      <EstateNeedsYou />

      <section style={ui.card} aria-labelledby="sent-tasks">
        <div>
          <h2 id="sent-tasks" style={ui.h2}>Sent tasks</h2>
          <p style={{ ...ui.muted, marginTop: 2 }}>Open one to see each shop and chase the ones not done.</p>
        </div>
        {sent.length ? (
          <ul className="row-list" style={ui.rowList}>
            {sent.map(t => (
              <TaskCard key={t.id} task={t} records={records} now={now} open={openId === t.id} onToggle={() => setOpenId(openId === t.id ? null : t.id)} />
            ))}
          </ul>
        ) : (
          <p style={ui.muted}>Nothing sent yet. Type &ldquo;send a task to…&rdquo; on the home screen, or use New task.</p>
        )}
      </section>

      <section id="today" style={ui.card} aria-labelledby="todays-checklists">
        <div>
          <h2 id="todays-checklists" style={ui.h2}>Today&rsquo;s checklists</h2>
          <p style={{ ...ui.muted, marginTop: 2 }}>The checklists every shop does on a schedule. Only shops that are behind are named.</p>
        </div>
        <ul className="row-list" style={ui.rowList}>
          {todays.map(({ s, states }) => {
            const behind = states.filter(x => !x.s.done);
            const tone = behind.some(x => x.s.overdue) ? 'bad' : behind.length ? 'warn' : 'good';
            return (
              <li key={s.id} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap', padding: '11px 0' }}>
                <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                  <p style={{ margin: 0, fontSize: 13.5, fontWeight: 700 }}>{states[0].r.templateName}</p>
                  <p style={ui.muted}>{scheduleLabel(s)}</p>
                </div>
                <div style={{ flex: '1 1 220px' }}>
                  <Status tone={tone} strong={tone === 'bad'}>
                    {behind.length ? `${states.length - behind.length} of ${states.length} shops done` : `Done at all ${states.length} shops`}
                  </Status>
                  {behind.map(x => (
                    <p key={x.r.id} style={{ ...ui.muted, marginTop: 3 }}>
                      {shopName(x.r.siteId ?? '')}: {x.s.label.charAt(0).toLowerCase() + x.s.label.slice(1)}{x.s.detail ? `, ${x.s.detail.toLowerCase()}` : ''}
                    </p>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <EstateComingUp />

      <Ended75Bs />

      <LiftedRecalls />

      {sending && <SendChecklistDialog senderSite="all-sites" onClose={() => setSending(false)} />}
    </div>
  );
}
