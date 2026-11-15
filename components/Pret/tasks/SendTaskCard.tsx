'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import * as ui from '@/components/Pret/supportCentreUi';
import type { ChecklistQuestion, EdifyActionKind, ResponseType } from '@/app/checklists/types';
import { findTemplateById, mergeInstances, useChecklistStore } from '@/app/checklists/templatesStore';
import { useCountTasks, whenDate } from '@/components/Pret/countStore';
import {
  dueLabelOf, everyLabel, recipientLabel, recipientSites, resolveDeliveries, saveDraftAsTemplate, scheduledRecords, sendTask, timeLabel, useTaskSchedules,
  type Recipient, type SendReceipt, type TaskDraft, type TaskSchedule,
} from './taskStore';
import { stepFrom, type TaskAsk } from './parseTask';
import { EDIFY_ACTION } from './TaskSteps';
import { MANAGER_ROLES, TASK_SHOPS, TEAM, onShiftAt, senderFor, shopName, teamAt } from './teams';

const STEP_TYPES: { id: string; label: string; responseType: ResponseType; photo?: boolean; edify?: EdifyActionKind }[] = [
  { id: 'tick', label: 'Tick', responseType: 'checkbox' },
  { id: 'photo', label: 'Tick and photo', responseType: 'checkbox', photo: true },
  { id: 'temperature', label: 'Temperature', responseType: 'temperature' },
  { id: 'number', label: 'Number', responseType: 'number' },
  { id: 'text', label: 'Note', responseType: 'text' },
  { id: 'read', label: 'Read and confirm', responseType: 'read_confirm' },
  ...(Object.keys(EDIFY_ACTION) as EdifyActionKind[]).map(k => ({ id: `edify-${k}`, label: `In Edify: ${EDIFY_ACTION[k].label.toLowerCase()}`, responseType: 'edify_action' as ResponseType, edify: k })),
];

function typeIdOf(q: ChecklistQuestion): string {
  if (q.responseType === 'edify_action') return `edify-${q.edifyAction}`;
  if (q.responseType === 'checkbox') return q.allowPhoto ? 'photo' : 'tick';
  if (q.responseType === 'read_confirm') return 'read';
  return STEP_TYPES.find(t => t.responseType === q.responseType)?.id ?? 'tick';
}

function localInput(iso: string): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

const sameRecipient = (a: Recipient, b: Recipient) => JSON.stringify(a) === JSON.stringify(b);

type Option = { key: string; label: string; group: string; value: Recipient[] };

function recipientOptions(senderSite: string): Option[] {
  const shops = senderSite === 'all-sites' ? TASK_SHOPS : TASK_SHOPS.filter(s => s.siteId === senderSite);
  const out: Option[] = [];
  if (senderSite === 'all-sites') {
    out.push({ key: 'all', label: 'Every shop', group: 'Shops', value: TASK_SHOPS.map(s => ({ kind: 'shop', siteId: s.siteId })) });
    out.push({ key: 'leads', label: 'Shift leads at every shop', group: 'Roles', value: [{ kind: 'role', role: 'Shift lead', siteIds: TASK_SHOPS.map(s => s.siteId) }] });
  }
  for (const s of shops) out.push({ key: `shop-${s.siteId}`, label: `${s.short} (whoever is on shift)`, group: 'Shops', value: [{ kind: 'shop', siteId: s.siteId }] });
  for (const m of TEAM.filter(p => shops.some(s => s.siteId === p.siteId))) {
    out.push({ key: `p-${m.name}`, label: `${m.name}, ${m.role.toLowerCase()} at ${shopName(m.siteId)}`, group: 'People', value: [{ kind: 'person', name: m.name, siteId: m.siteId }] });
  }
  return out;
}

/** The confirm card for a task asked for in the chat. Nothing is sent until Send. */
export default function SendTaskCard({ ask, senderSite, state, onSent, onCancel }: {
  ask: TaskAsk;
  senderSite: string;
  state: 'pending' | 'confirmed' | 'cancelled' | string;
  onSent: (summary: { title: string; subtitle: string }) => void;
  onCancel: () => void;
}) {
  const sender = senderFor(senderSite);
  const store = useChecklistStore();
  const [countTasks] = useCountTasks();
  const [schedules] = useTaskSchedules();
  const template = ask.templateId ? findTemplateById(ask.templateId) : undefined;

  const [title, setTitle] = useState(ask.title ?? '');
  const [steps, setSteps] = useState<ChecklistQuestion[]>(ask.steps);
  const [part, setPart] = useState<TaskDraft['part']>(ask.part);
  const [partLabel, setPartLabel] = useState(ask.partLabel);
  const [recipients, setRecipients] = useState<Recipient[]>(ask.recipients);
  const [due, setDue] = useState(() => localInput(ask.dueAt ?? new Date(Date.now() + 2 * 3600000).toISOString()));
  const [repeat, setRepeat] = useState<TaskDraft['repeat'] | undefined>(ask.repeat);
  const [needsManager, setNeedsManager] = useState(ask.needsManager);
  const [why, setWhy] = useState(ask.why ?? '');
  const [merge, setMerge] = useState<Record<string, string>>({});
  const [newStep, setNewStep] = useState('');
  const [receipt, setReceipt] = useState<(SendReceipt & { draft: TaskDraft }) | null>(null);
  const [savedTemplate, setSavedTemplate] = useState(false);

  const dueDate = new Date(due);
  const deliveries = resolveDeliveries(recipients, dueDate);
  const roots = steps.filter(s => !s.parentQuestionId);

  const today = dueDate.toDateString();
  const stored = mergeInstances(store.instances).filter(i => i.siteId && !i.cancelled);
  // Days ahead don't have their scheduled checklists yet, so count what the schedules will add.
  const records = [...stored, ...scheduledRecords(schedules, new Date(today)).filter(r => !stored.some(x => x.id === r.id))];

  const stepText = [title, ...roots.map(r => r.name)].join(' ');
  const isCount = /\bcount/i.test(stepText);
  const stem = (w: string) => w.replace(/s$/, '');
  const countWords = new Set(stepText.toLowerCase().split(/\W+/).filter(w => w.length > 3 && !/^count/.test(w)).map(stem));

  /** How full each shop's day already is, and anything like this already on it. */
  const perShop = deliveries.map(d => {
    const onDay = records.filter(r => r.siteId === d.siteId && r.dueAt && whenDate(r.dueAt).toDateString() === today);
    const counts = countTasks.filter(c => c.siteId === d.siteId && c.status === 'open' && whenDate(c.dueAt).toDateString() === today);
    const open = onDay.filter(r => r.status !== 'complete').length + counts.length;
    const words = new Set(title.toLowerCase().split(/\W+/).filter(w => w.length > 3));
    const similar = onDay.find(r => r.status !== 'complete' && (
      (template && r.templateId === template.id) ||
      r.templateName.toLowerCase().split(/\W+/).filter(w => words.has(w)).length >= 2
    ));
    const has = similar ? findTemplateById(similar.templateId)?.questions.some(q => roots.some(r => r.name === q.name)) : false;
    const sameCount = isCount
      ? countTasks.find(c => c.siteId === d.siteId && c.status === 'open' && c.title.toLowerCase().split(/\W+/).some(w => countWords.has(stem(w))))
      : undefined;
    const noManager = !teamAt(d.siteId).some(m => MANAGER_ROLES.includes(m.role) && onShiftAt(m, dueDate));
    return { ...d, open, similar, has, sameCount, noManager };
  });

  if (state === 'cancelled') return <p style={ui.muted}>Not sent.</p>;

  if (receipt || state === 'confirmed') {
    return (
      <div style={{ ...ui.card, maxWidth: 640 }}>
        <h3 style={ui.h2}>{receipt?.scheduleId ? 'Schedule set' : 'Sent'}</h3>
        {receipt ? (
          <>
            <p style={{ ...ui.lede, margin: 0 }}>
              {receipt.scheduleId
                ? `${receipt.draft.title}: ${receipt.notes[0]}. Today's is already on the list.`
                : `${receipt.draft.title} is on the To do list at ${receipt.shops} ${receipt.shops === 1 ? 'shop' : 'shops'}, due ${dueLabelOf(new Date(receipt.draft.dueAt))}.`}
            </p>
            {!receipt.scheduleId && receipt.notes.length > 0 && (
              <ul style={{ ...ui.list, gap: 2 }}>{receipt.notes.map(n => <li key={n} style={ui.muted}>{n}</li>)}</ul>
            )}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {receipt.draft.part === 'new' && (
                <button
                  type="button"
                  style={ui.ghostBtn}
                  disabled={savedTemplate}
                  onClick={() => { saveDraftAsTemplate(receipt.draft); setSavedTemplate(true); }}
                >
                  {savedTemplate ? 'Saved to Checklists' : 'Save as a checklist to send again'}
                </button>
              )}
              <Link
                href={senderSite === 'all-sites' ? `/support-centre/tasks${receipt.taskId ? `?task=${receipt.taskId}` : ''}` : '/checklists/complete'}
                style={{ ...ui.primaryBtn, textDecoration: 'none' }}
              >
                {senderSite === 'all-sites' ? 'See how it’s going' : 'See it on the To do list'}
              </Link>
            </div>
          </>
        ) : (
          <p style={ui.muted}>This task was sent.</p>
        )}
      </div>
    );
  }

  const canSend = title.trim() && roots.length > 0 && recipients.length > 0 && !Number.isNaN(dueDate.getTime());
  const shops = recipientSites(recipients).length;

  function send() {
    const draft: TaskDraft = {
      title: title.trim(),
      steps,
      sourceTemplateId: template?.id,
      part,
      partLabel,
      recipients,
      dueAt: dueDate.toISOString(),
      repeat,
      needsManager,
      why: why.trim() || undefined,
      mergeInto: merge,
    };
    const r = sendTask(draft, sender);
    setReceipt({ ...r, draft });
    onSent({ title: draft.repeat ? `Scheduled: ${draft.title}` : `Sent: ${draft.title}`, subtitle: `${shops} ${shops === 1 ? 'shop' : 'shops'}` });
  }

  function choosePart(value: string) {
    if (!template) return;
    if (value === 'whole') {
      setPart('whole'); setPartLabel(undefined); setSteps(template.questions); setTitle(template.name);
      return;
    }
    const [kind, id] = value.split(':');
    if (kind === 'section') {
      const section = template.sections?.find(s => s.id === id);
      const ids = new Set(template.questions.filter(q => !q.parentQuestionId && q.sectionId === id).map(q => q.id));
      setSteps(template.questions.filter(q => ids.has(q.id) || (q.parentQuestionId && ids.has(q.parentQuestionId))));
      setPart('section'); setPartLabel(section?.name); setTitle(`${template.name}: ${section?.name}`);
    } else {
      const q = template.questions.find(x => x.id === id);
      setSteps(template.questions.filter(x => x.id === id || x.parentQuestionId === id));
      setPart('step'); setPartLabel(q?.name); setTitle(q?.name ?? title);
    }
  }

  const options = recipientOptions(senderSite);
  const weekday = dueDate.getDay();
  const repeatValue = !repeat ? 'once' : repeat.every === 'day' ? 'day' : repeat.every.length === 5 ? 'weekdays' : 'weekly';

  return (
    <div style={{ ...ui.card, maxWidth: 640, gap: 16 }}>
      <div>
        <label style={ui.field}>
          <span style={ui.fieldLabel}>Task</span>
          <input value={title} onChange={e => setTitle(e.target.value)} style={{ ...ui.input, fontSize: 15, fontWeight: 700 }} aria-label="Task name" />
        </label>
        {template && (
          <label style={{ ...ui.field, marginTop: 8 }}>
            <span style={ui.fieldLabel}>From the checklist {template.name}{template.version ? `, version ${template.version}` : ''}</span>
            <select
              style={ui.input}
              value={part === 'whole' ? 'whole' : part === 'section' ? `section:${template.sections?.find(s => s.name === partLabel)?.id}` : `step:${roots[0]?.id}`}
              onChange={e => choosePart(e.target.value)}
            >
              <option value="whole">The whole checklist ({template.questions.filter(q => !q.parentQuestionId).length} steps)</option>
              {template.sections?.map(s => <option key={s.id} value={`section:${s.id}`}>Just the {s.name.toLowerCase()} section</option>)}
              {template.questions.filter(q => !q.parentQuestionId).map(q => <option key={q.id} value={`step:${q.id}`}>Just this step: {q.name}</option>)}
            </select>
          </label>
        )}
      </div>

      <section aria-label="Who" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span style={ui.fieldLabel}>Who</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {recipients.map((r, i) => (
            <span key={i} style={{ ...ui.pill('neutral'), display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              {recipientLabel(r)}
              <button type="button" aria-label={`Remove ${recipientLabel(r)}`} onClick={() => setRecipients(recipients.filter((_, k) => k !== i))} style={{ border: 'none', background: 'none', padding: 0, cursor: 'pointer', display: 'inline-flex' }}>
                <X size={13} aria-hidden />
              </button>
            </span>
          ))}
          <select
            aria-label="Add someone"
            value=""
            onChange={e => {
              const opt = options.find(o => o.key === e.target.value);
              if (opt) setRecipients([...recipients, ...opt.value.filter(v => !recipients.some(r => sameRecipient(r, v)))]);
            }}
            style={{ ...ui.input, minHeight: 30, padding: '3px 8px', fontSize: 12.5 }}
          >
            <option value="">Add someone…</option>
            {['Shops', 'Roles', 'People'].map(g => (
              <optgroup key={g} label={g}>
                {options.filter(o => o.group === g).map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
              </optgroup>
            ))}
          </select>
        </div>
        {ask.notes.map(n => <p key={n} style={{ ...ui.muted, color: 'var(--color-warning)' }}>{n}</p>)}
        {perShop.length > 0 && (
          <ul className="row-list" style={ui.rowList}>
            {perShop.map(d => (
              <li key={d.siteId} style={{ padding: '8px 0', fontSize: 13, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span>
                  <strong>{shopName(d.siteId)}</strong>: {d.assignee ? d.assignee : d.assigneeRole ? `the ${d.assigneeRole.toLowerCase()}` : 'whoever is on shift'}
                  {d.note && <span style={{ color: 'var(--color-text-secondary)' }}>. {d.note}</span>}
                </span>
                <span style={ui.muted}>
                  {d.open === 0 ? 'Nothing else open that day.' : `${d.open} other ${d.open === 1 ? 'thing' : 'things'} open that day.`}
                  {d.open >= 8 && ' A busy day: think about a later time.'}
                </span>
                {d.similar && !repeat && (
                  <label style={{ ...ui.muted, display: 'flex', gap: 6, alignItems: 'center', color: 'var(--color-text-primary)' }}>
                    <input
                      type="checkbox"
                      checked={merge[d.siteId] === d.similar.id}
                      onChange={e => setMerge(m => {
                        const next = { ...m };
                        if (e.target.checked) next[d.siteId] = d.similar!.id; else delete next[d.siteId];
                        return next;
                      })}
                    />
                    {d.has
                      ? `${d.similar.templateName} is already on their list and has this step. Add a note to it instead of sending it twice.`
                      : `${d.similar.templateName} is already on their list. Add this to it instead of sending another.`}
                  </label>
                )}
                {needsManager && d.noManager && (
                  <span style={{ ...ui.muted, color: 'var(--color-warning)', fontWeight: 600 }}>
                    No manager is on at {dueDate.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}. Make it earlier, or untick &ldquo;Needs a manager&rdquo;.
                  </span>
                )}
                {d.sameCount && (
                  <span style={{ ...ui.muted, color: 'var(--color-text-primary)' }}>
                    &ldquo;{d.sameCount.title}&rdquo; is already open there, from {d.sameCount.raisedBy}. If it&rsquo;s the same count, you don&rsquo;t need to send this.
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Steps" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={ui.fieldLabel}>Steps</span>
        <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {roots.map(s => (
            <li key={s.id} style={{ fontSize: 13 }}>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  value={s.name}
                  aria-label="Step"
                  onChange={e => setSteps(steps.map(x => (x.id === s.id ? { ...x, name: e.target.value } : x)))}
                  style={{ ...ui.input, flex: '1 1 220px', minHeight: 32 }}
                  disabled={part !== 'new'}
                />
                <select
                  aria-label="Answer type"
                  value={typeIdOf(s)}
                  disabled={part !== 'new'}
                  onChange={e => {
                    const t = STEP_TYPES.find(x => x.id === e.target.value)!;
                    setSteps(steps.map(x => (x.id === s.id ? { ...x, responseType: t.responseType, allowPhoto: !!t.photo, edifyAction: t.edify, readBody: t.responseType === 'read_confirm' ? x.readBody ?? x.name : x.readBody } : x)));
                  }}
                  style={{ ...ui.input, minHeight: 32, fontSize: 12.5 }}
                >
                  {STEP_TYPES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
                {part === 'new' && (
                  <button type="button" aria-label={`Remove step ${s.name}`} onClick={() => setSteps(steps.filter(x => x.id !== s.id))} style={{ ...ui.ghostBtn, padding: '4px 8px' }}>
                    <X size={13} aria-hidden />
                  </button>
                )}
              </div>
              {steps.some(x => x.parentQuestionId === s.id) && <p style={{ ...ui.muted, marginTop: 2 }}>Has follow-ups when the answer needs one.</p>}
            </li>
          ))}
        </ol>
        {part === 'new' ? (
          <form
            onSubmit={e => { e.preventDefault(); if (newStep.trim()) { setSteps([...steps, stepFrom(newStep)]); setNewStep(''); } }}
            style={{ display: 'flex', gap: 6 }}
          >
            <input value={newStep} onChange={e => setNewStep(e.target.value)} placeholder="Add a step" aria-label="Add a step" style={{ ...ui.input, flex: 1, minHeight: 32 }} />
            <button type="submit" style={{ ...ui.ghostBtn, display: 'inline-flex', alignItems: 'center', gap: 4 }}><Plus size={13} aria-hidden /> Add</button>
          </form>
        ) : (
          <p style={ui.muted}>Steps come from the checklist, so everyone does it the same way. Change the checklist in Checklists.</p>
        )}
      </section>

      <section aria-label="When" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <label style={ui.field}>
          <span style={ui.fieldLabel}>{repeat ? 'First one due' : 'Due by'}</span>
          <input type="datetime-local" value={due} onChange={e => setDue(e.target.value)} style={ui.input} />
        </label>
        <label style={ui.field}>
          <span style={ui.fieldLabel}>Repeat</span>
          <select
            value={repeatValue}
            onChange={e => {
              const v = e.target.value;
              const time = { kind: 'clock' as const, at: due.slice(11, 16) };
              const every: TaskSchedule['every'] | null = v === 'day' ? 'day' : v === 'weekdays' ? [1, 2, 3, 4, 5] : v === 'weekly' ? [weekday] : null;
              setRepeat(every ? { every, time: repeat?.time.kind === 'relative' ? repeat.time : time } : undefined);
            }}
            style={ui.input}
          >
            <option value="once">Just once</option>
            <option value="day">Every day</option>
            <option value="weekdays">Every weekday</option>
            <option value="weekly">{everyLabel([weekday])}</option>
          </select>
        </label>
        {repeat && <p style={{ ...ui.muted, flexBasis: '100%' }}>{everyLabel(repeat.every)}, {timeLabel(repeat.time)}. It goes on the Rules page under Schedules.</p>}
      </section>

      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
        <input type="checkbox" checked={needsManager} onChange={e => setNeedsManager(e.target.checked)} />
        Needs a manager to do it
      </label>

      <label style={ui.field}>
        <span style={ui.fieldLabel}>Why (optional, the team sees this)</span>
        <input value={why} onChange={e => setWhy(e.target.value)} placeholder="e.g. Customer complaint about warm sandwiches" style={ui.input} />
      </label>

      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap', alignItems: 'center' }}>
        {!canSend && <span style={ui.muted}>{!recipients.length ? 'Add who it’s for.' : !roots.length ? 'Add at least one step.' : 'Give it a name.'}</span>}
        <button type="button" onClick={onCancel} style={ui.ghostBtn}>Cancel</button>
        <button type="button" onClick={send} disabled={!canSend} style={{ ...ui.primaryBtn, opacity: canSend ? 1 : 0.5 }}>
          {repeat ? 'Set the schedule' : `Send to ${shops} ${shops === 1 ? 'shop' : 'shops'}`}
        </button>
      </div>
    </div>
  );
}
