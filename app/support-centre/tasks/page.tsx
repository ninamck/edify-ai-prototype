'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import * as ui from '@/components/Pret/supportCentreUi';
import { mergeInstances, useChecklistStore } from '@/app/checklists/templatesStore';
import { useCorrectiveActions } from '@/app/checklists/correctiveActionsStore';
import type { ChecklistInstance } from '@/app/checklists/types';
import { whenDate } from '@/components/Pret/countStore';
import {
  cancelTask, changeTaskDue, dueLabelOf, materialiseSchedules, nudgeTask, progressOf, scheduleLabel, useSentTasks, useTaskSchedules,
  type SentTask,
} from '@/components/Pret/tasks/taskStore';
import { firstName, shopName, TASK_SHOPS } from '@/components/Pret/tasks/teams';
import SendChecklistDialog from '@/components/Pret/tasks/SendChecklistDialog';
import { EstateBriefing } from '@/components/Pret/tasks/TaskBriefing';
import { SUPPORT_CENTRE } from '@/components/Pret/people';

type RecordState = { label: string; tone: 'good' | 'warn' | 'bad' | 'neutral'; done: boolean; overdue: boolean };

function stateOf(i: ChecklistInstance | undefined, now: number): RecordState {
  if (!i) return { label: 'Not sent', tone: 'neutral', done: false, overdue: false };
  if (i.cancelled) return { label: 'Cancelled', tone: 'neutral', done: false, overdue: false };
  if (i.status === 'complete') return { label: `Done ${i.completedAt ?? ''}${i.completedBy ? `, ${firstName(i.completedBy)}` : ''}${i.pendingSync ? ' (still syncing)' : ''}`, tone: 'good', done: true, overdue: false };
  const p = progressOf(i);
  const overdue = !!i.dueAt && whenDate(i.dueAt).getTime() < now;
  const started = p.done > 0 ? `${p.done} of ${p.total} steps` : 'Not started';
  return { label: overdue ? `Overdue, ${started.toLowerCase()}` : started, tone: overdue ? 'bad' : p.done ? 'warn' : 'neutral', done: false, overdue };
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
  const [confirmCancel, setConfirmCancel] = useState(false);
  const rows = task.deliveries.map(d => ({ d, record: records.find(r => r.id === d.instanceId) }));
  const states = rows.map(r => stateOf(r.record, now));
  const done = states.filter(s => s.done).length;
  const overdue = states.filter(s => s.overdue).length;
  const notDone = rows.filter((_, k) => !states[k].done).map(r => r.d.siteId);
  const cancelled = task.status === 'cancelled';
  const lastNudge = task.nudges[task.nudges.length - 1];
  const kind = task.part === 'whole' ? 'Whole checklist' : task.part === 'section' ? `Section: ${task.partLabel}` : task.part === 'step' ? 'One step from a checklist' : `${task.stepCount} ${task.stepCount === 1 ? 'step' : 'steps'}`;

  return (
    <li id={`task-${task.id}`} style={{ padding: '14px 0' }}>
      <button type="button" onClick={onToggle} aria-expanded={open} style={{ all: 'unset', cursor: 'pointer', display: 'flex', gap: 12, width: '100%', alignItems: 'flex-start' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)' }}>
            {task.title} {cancelled && <span style={ui.pill('neutral')}>Cancelled</span>}
          </p>
          <p style={{ ...ui.muted, marginTop: 3 }}>
            {kind} · sent by {task.sentBy} at {time(task.sentAt)} · due {dueLabelOf(whenDate(task.dueAt))}
            {task.needsManager ? ' · needs a manager' : ''}
          </p>
          {task.why && <p style={{ ...ui.muted, marginTop: 3, color: 'var(--color-text-primary)' }}>{task.why}</p>}
        </div>
        <div style={{ textAlign: 'right', flexShrink: 0, minWidth: 150 }}>
          <p style={{ margin: 0, fontSize: 13, fontWeight: 700 }}>{done} of {rows.length} shops done</p>
          {overdue > 0 && !cancelled && <p style={{ ...ui.muted, color: 'var(--color-error)', fontWeight: 600 }}>{overdue} overdue</p>}
          <div aria-hidden style={{ marginTop: 6, height: 6, borderRadius: 99, background: 'var(--color-bg-hover)', overflow: 'hidden' }}>
            <div style={{ width: `${rows.length ? (done / rows.length) * 100 : 0}%`, height: '100%', background: 'var(--color-success)' }} />
          </div>
        </div>
      </button>

      {open && (
        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <table style={ui.table}>
            <thead>
              <tr>
                <th style={ui.th}>Shop</th>
                <th style={ui.th}>Who</th>
                <th style={ui.th}>Progress</th>
                <th style={ui.th}>Corrective actions</th>
                <th style={ui.th}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ d, record }, k) => {
                const s = states[k];
                const raised = record ? actions.filter(a => a.sourceInstanceId === record.id) : [];
                return (
                  <tr key={d.siteId}>
                    <td style={ui.td}><strong>{shopName(d.siteId)}</strong></td>
                    <td style={ui.td}>
                      {d.assignee ?? (d.assigneeRole ? `The ${d.assigneeRole.toLowerCase()}` : 'Whoever is on shift')}
                      {d.note && <div style={ui.muted}>{d.note}</div>}
                    </td>
                    <td style={ui.td}>
                      <span style={ui.pill(s.tone)}>{s.label}</span>
                      {record?.nudgedAt && !s.done && <div style={{ ...ui.muted, marginTop: 4 }}>Reminder sent {time(record.nudgedAt)}</div>}
                    </td>
                    <td style={ui.td}>
                      {raised.length ? raised.map(a => (
                        <Link key={a.id} href={`/checklists/actions/${a.id}`} style={{ display: 'block', fontSize: 12.5 }}>{a.questionText}</Link>
                      )) : <span style={ui.muted}>None</span>}
                    </td>
                    <td style={{ ...ui.td, textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {s.done && record && <Link href={`/checklists/history/${record.id}`} style={{ ...ui.ghostBtn, textDecoration: 'none', display: 'inline-block' }}>See answers</Link>}
                      {!s.done && !cancelled && (
                        <button type="button" style={ui.ghostBtn} onClick={() => nudgeTask(task, [d.siteId])}>Send a reminder</button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {!cancelled && notDone.length > 0 && (
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <button type="button" style={ui.primaryBtn} onClick={() => nudgeTask(task, notDone)}>
                Remind the {notDone.length} {notDone.length === 1 ? 'shop' : 'shops'} not done
              </button>
              <label style={ui.field}>
                <span style={ui.fieldLabel}>Change when it&rsquo;s due</span>
                <span style={{ display: 'flex', gap: 6 }}>
                  <input type="datetime-local" value={due} onChange={e => setDue(e.target.value)} style={ui.input} />
                  <button type="button" style={ui.ghostBtn} onClick={() => changeTaskDue(task, new Date(due).toISOString())}>Save</button>
                </span>
              </label>
              {confirmCancel ? (
                <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <span style={ui.muted}>Take it off every shop&rsquo;s list? Done ones stay in history.</span>
                  <button type="button" style={{ ...ui.ghostBtn, color: 'var(--color-error)', borderColor: 'var(--color-error-border)' }} onClick={() => cancelTask(task)}>Cancel the task</button>
                  <button type="button" style={ui.ghostBtn} onClick={() => setConfirmCancel(false)}>Keep it</button>
                </span>
              ) : (
                <button type="button" style={ui.ghostBtn} onClick={() => setConfirmCancel(true)}>Cancel the task</button>
              )}
            </div>
          )}
          {lastNudge && <p style={ui.muted}>Last reminder {time(lastNudge.at)} to {lastNudge.siteIds.map(shopName).join(', ')}.</p>}
        </div>
      )}
    </li>
  );
}

export default function SupportCentreTasksPage() {
  const params = useSearchParams();
  const store = useChecklistStore();
  const [sent] = useSentTasks();
  const [schedules] = useTaskSchedules();
  const [openId, setOpenId] = useState<string | null>(params.get('task') ?? sent[0]?.id ?? null);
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
          <p style={ui.lede}>
            Tasks and checklists sent to shops, and how each shop is getting on. Shops see them on their To do list.
            Repeating checklists are set on the <Link href="/support-centre/rules?area=tasks">Rules page</Link> under Schedules.
          </p>
        </div>
        <button type="button" style={ui.primaryBtn} onClick={() => setSending(true)}>Send a task</button>
      </header>

      <EstateBriefing me={SUPPORT_CENTRE.name} />

      <section style={ui.card} aria-label="Sent tasks">
        <h2 style={ui.h2}>Sent</h2>
        {sent.length ? (
          <ul className="row-list" style={ui.rowList}>
            {sent.map(t => (
              <TaskCard key={t.id} task={t} records={records} now={now} open={openId === t.id} onToggle={() => setOpenId(openId === t.id ? null : t.id)} />
            ))}
          </ul>
        ) : (
          <p style={ui.muted}>Nothing sent yet. Type &ldquo;send a task to…&rdquo; on the home screen, or use Send a task.</p>
        )}
      </section>

      <section style={ui.card} aria-label="Today's scheduled checklists">
        <h2 style={ui.h2}>Today&rsquo;s scheduled checklists</h2>
        <table style={ui.table}>
          <thead>
            <tr>
              <th style={ui.th}>Checklist</th>
              {TASK_SHOPS.map(s => <th key={s.siteId} style={ui.th}>{s.short}</th>)}
            </tr>
          </thead>
          <tbody>
            {todays.map(({ s, states }) => (
              <tr key={s.id}>
                <td style={ui.td}>
                  <strong>{states[0].r.templateName}</strong>
                  <div style={ui.muted}>{scheduleLabel(s)}</div>
                </td>
                {TASK_SHOPS.map(shop => {
                  const hit = states.find(x => x.r.siteId === shop.siteId);
                  return (
                    <td key={shop.siteId} style={ui.td}>
                      {hit ? <span style={ui.pill(hit.s.tone)}>{hit.s.done ? 'Done' : hit.s.label}</span> : <span style={ui.muted}>Not today</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {sending && <SendChecklistDialog senderSite="all-sites" onClose={() => setSending(false)} />}
    </div>
  );
}
