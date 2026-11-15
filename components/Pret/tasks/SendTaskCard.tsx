'use client';

import Link from 'next/link';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { ListChecks, Plus, X } from 'lucide-react';
import CardShell from '@/components/Feed/commands/cards/CardShell';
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

const labelStyle: CSSProperties = { fontSize: 11, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--color-text-secondary)' };
const inputStyle: CSSProperties = {
  width: '100%', padding: '8px 10px', borderRadius: 10, border: '1.5px solid var(--color-border, rgba(0,28,53,0.18))',
  fontSize: 13, fontWeight: 600, fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)', background: '#fff', boxSizing: 'border-box',
};
const mutedStyle: CSSProperties = { margin: 0, fontSize: 12, fontWeight: 500, color: 'var(--color-text-muted)' };
const warnStyle: CSSProperties = { margin: 0, fontSize: 12, fontWeight: 500, color: '#7A3800' };
const pillBtn: CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: 4, padding: '6px 12px', borderRadius: 100, border: '1.5px solid var(--color-border, rgba(0,28,53,0.18))',
  background: '#fff', fontSize: 12, fontWeight: 600, fontFamily: 'var(--font-primary)', color: 'var(--color-text-secondary)', cursor: 'pointer', textDecoration: 'none',
};
const iconBtn: CSSProperties = {
  width: 28, height: 28, flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 100,
  border: 'none', background: 'transparent', color: 'var(--color-text-muted)', cursor: 'pointer',
};

function Field({ label, children, htmlFor }: { label: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {htmlFor ? <label htmlFor={htmlFor} style={labelStyle}>{label}</label> : <span style={labelStyle}>{label}</span>}
      {children}
    </div>
  );
}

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

  const canSend = title.trim() && roots.length > 0 && recipients.length > 0 && !Number.isNaN(dueDate.getTime());
  const shops = recipientSites(recipients).length;
  const shopsLabel = shops === 1 ? shopName(recipientSites(recipients)[0]) : `${shops} shops`;
  const subtitle = recipients.length ? `${shopsLabel} · due ${dueLabelOf(dueDate)}` : 'Who is it for?';

  if (state === 'cancelled') {
    return <CardShell icon={ListChecks} title={title || 'Send a task'} subtitle="Not sent" state="cancelled"><p style={mutedStyle}>Nothing went out.</p></CardShell>;
  }

  if (receipt || state === 'confirmed') {
    return (
      <CardShell icon={ListChecks} title={receipt?.draft.title ?? (title || 'Task')} subtitle={receipt?.scheduleId ? 'Schedule set' : 'Sent'} state="confirmed">
        {receipt ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <p style={{ margin: 0, fontSize: 13, fontWeight: 500, color: 'var(--color-text-primary)' }}>
              {receipt.scheduleId
                ? `${receipt.notes[0]}. Today's is already on the list.`
                : `On the To do list at ${receipt.shops} ${receipt.shops === 1 ? 'shop' : 'shops'}, due ${dueLabelOf(new Date(receipt.draft.dueAt))}.`}
            </p>
            {!receipt.scheduleId && receipt.notes.map(n => <p key={n} style={mutedStyle}>{n}</p>)}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Link
                href={senderSite === 'all-sites' ? `/support-centre/tasks${receipt.taskId ? `?task=${receipt.taskId}` : ''}` : '/checklists/complete'}
                style={{ ...pillBtn, border: 'none', background: 'var(--color-accent-active, #001C35)', color: '#fff' }}
              >
                {senderSite === 'all-sites' ? 'See how it’s going' : 'See it on the To do list'}
              </Link>
              {receipt.draft.part === 'new' && (
                <button
                  type="button"
                  style={{ ...pillBtn, opacity: savedTemplate ? 0.6 : 1 }}
                  disabled={savedTemplate}
                  onClick={() => { saveDraftAsTemplate(receipt.draft); setSavedTemplate(true); }}
                >
                  {savedTemplate ? 'Saved to Checklists' : 'Save as a checklist'}
                </button>
              )}
            </div>
          </div>
        ) : (
          <p style={mutedStyle}>This task was sent.</p>
        )}
      </CardShell>
    );
  }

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

  const at = dueDate.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const noManagerAt = needsManager ? perShop.filter(d => d.noManager).map(d => shopName(d.siteId)) : [];
  const warning = noManagerAt.length
    ? `No manager is on at ${at}${shops > 1 ? ` at ${noManagerAt.join(', ')}` : ''}. Make it earlier, or untick "Needs a manager".`
    : undefined;
  const chipLabel = (r: Recipient) => (r.kind === 'person' && senderSite !== 'all-sites' ? r.name : recipientLabel(r));

  return (
    <CardShell
      icon={ListChecks}
      title="Send a task"
      subtitle={subtitle}
      state="pending"
      confirmLabel={repeat ? 'Set the schedule' : shops ? `Send to ${shops} ${shops === 1 ? 'shop' : 'shops'}` : 'Send'}
      confirmDisabled={!canSend}
      onConfirm={send}
      onCancel={onCancel}
      warning={warning}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Field label="Task" htmlFor="send-task-title">
          <input id="send-task-title" value={title} onChange={e => setTitle(e.target.value)} style={{ ...inputStyle, fontSize: 14, fontWeight: 700 }} />
          {template && (
            <select
              aria-label={`Part of ${template.name}`}
              style={{ ...inputStyle, fontWeight: 500 }}
              value={part === 'whole' ? 'whole' : part === 'section' ? `section:${template.sections?.find(s => s.name === partLabel)?.id}` : `step:${roots[0]?.id}`}
              onChange={e => choosePart(e.target.value)}
            >
              <option value="whole">All of {template.name}{template.version ? ` (v${template.version})` : ''}, {template.questions.filter(q => !q.parentQuestionId).length} steps</option>
              {template.sections?.map(s => <option key={s.id} value={`section:${s.id}`}>Just the {s.name.toLowerCase()} section</option>)}
              {template.questions.filter(q => !q.parentQuestionId).map(q => <option key={q.id} value={`step:${q.id}`}>Just this step: {q.name}</option>)}
            </select>
          )}
        </Field>

        <Field label="Who">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            {recipients.map((r, i) => (
              <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 2, padding: '2px 2px 2px 10px', borderRadius: 100, background: 'rgba(0,28,53,0.06)', fontSize: 12, fontWeight: 600, color: 'var(--color-text-primary)' }}>
                {chipLabel(r)}
                <button type="button" aria-label={`Remove ${chipLabel(r)}`} onClick={() => setRecipients(recipients.filter((_, k) => k !== i))} style={{ ...iconBtn, width: 24, height: 24 }}>
                  <X size={12} aria-hidden />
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
              style={{ ...pillBtn, padding: '4px 10px', width: 84 }}
            >
              <option value="">+ Add</option>
              {['Shops', 'Roles', 'People'].map(g => (
                <optgroup key={g} label={g}>
                  {options.filter(o => o.group === g).map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
                </optgroup>
              ))}
            </select>
          </div>
          {ask.notes.map(n => <p key={n} style={warnStyle}>{n}</p>)}
          {perShop.length > 0 && (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, borderRadius: 10, background: 'rgba(0,28,53,0.03)' }}>
              {perShop.map((d, i) => (
                <li key={d.siteId} style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 4, borderTop: i ? '1px solid var(--color-border-subtle, rgba(0,28,53,0.08))' : 'none' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'baseline', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)' }}>
                      {shopName(d.siteId)}
                      {!d.assignee && (
                        <span style={{ fontWeight: 500, color: 'var(--color-text-secondary)' }}>
                          {' · '}{d.assigneeRole ? `the ${d.assigneeRole.toLowerCase()}` : 'whoever is on shift'}
                        </span>
                      )}
                    </span>
                    <span style={{ ...mutedStyle, color: d.open >= 8 ? '#7A3800' : mutedStyle.color }}>
                      {d.open === 0 ? 'Nothing else that day' : `${d.open} other ${d.open === 1 ? 'thing' : 'things'} that day`}{d.open >= 8 && ', a busy day'}
                    </span>
                  </div>
                  {d.note && <p style={mutedStyle}>{d.note}.</p>}
                  {d.similar && !repeat && (
                    <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 12, fontWeight: 500, color: 'var(--color-text-primary)' }}>
                      <input
                        type="checkbox"
                        style={{ marginTop: 2 }}
                        checked={merge[d.siteId] === d.similar.id}
                        onChange={e => setMerge(m => {
                          const next = { ...m };
                          if (e.target.checked) next[d.siteId] = d.similar!.id; else delete next[d.siteId];
                          return next;
                        })}
                      />
                      {d.has
                        ? `${d.similar.templateName} is already on their list with this step. Add a note to it instead.`
                        : `${d.similar.templateName} is already on their list. Add this to it instead.`}
                    </label>
                  )}
                  {d.sameCount && (
                    <p style={warnStyle}>&ldquo;{d.sameCount.title}&rdquo; is already open there, from {d.sameCount.raisedBy}. If it&rsquo;s the same count, you don&rsquo;t need to send this.</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Field>

        <Field label="Steps">
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {roots.map((s, i) => (
              <li key={s.id} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <span aria-hidden style={{ width: 20, flexShrink: 0, fontSize: 12, fontWeight: 700, color: 'var(--color-text-muted)', textAlign: 'right' }}>{i + 1}</span>
                  <input
                    value={s.name}
                    aria-label={`Step ${i + 1}`}
                    onChange={e => setSteps(steps.map(x => (x.id === s.id ? { ...x, name: e.target.value } : x)))}
                    style={{ ...inputStyle, flex: 1, minWidth: 0, fontWeight: 500 }}
                    disabled={part !== 'new'}
                  />
                  <select
                    aria-label={`Answer type for step ${i + 1}`}
                    value={typeIdOf(s)}
                    disabled={part !== 'new'}
                    onChange={e => {
                      const t = STEP_TYPES.find(x => x.id === e.target.value)!;
                      setSteps(steps.map(x => (x.id === s.id ? { ...x, responseType: t.responseType, allowPhoto: !!t.photo, edifyAction: t.edify, readBody: t.responseType === 'read_confirm' ? x.readBody ?? x.name : x.readBody } : x)));
                    }}
                    style={{ ...inputStyle, width: 140, flexShrink: 0, fontWeight: 500 }}
                  >
                    {STEP_TYPES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
                  </select>
                  {part === 'new' && (
                    <button type="button" aria-label={`Remove step ${i + 1}`} onClick={() => setSteps(steps.filter(x => x.id !== s.id))} style={iconBtn}>
                      <X size={14} aria-hidden />
                    </button>
                  )}
                </div>
                {steps.some(x => x.parentQuestionId === s.id) && <p style={{ ...mutedStyle, paddingLeft: 26 }}>Has follow-ups when the answer needs one.</p>}
              </li>
            ))}
          </ol>
          {part === 'new' ? (
            <form
              onSubmit={e => { e.preventDefault(); if (newStep.trim()) { setSteps([...steps, stepFrom(newStep)]); setNewStep(''); } }}
              style={{ display: 'flex', gap: 6, alignItems: 'center', paddingLeft: 26 }}
            >
              <input value={newStep} onChange={e => setNewStep(e.target.value)} placeholder="Add a step" aria-label="Add a step" style={{ ...inputStyle, flex: 1, fontWeight: 500 }} />
              <button type="submit" style={pillBtn}><Plus size={13} aria-hidden /> Add</button>
            </form>
          ) : (
            <p style={mutedStyle}>Steps come from the checklist, so everyone does it the same way.</p>
          )}
        </Field>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <Field label={repeat ? 'First one due' : 'Due by'} htmlFor="send-task-due">
            <input id="send-task-due" type="datetime-local" value={due} onChange={e => setDue(e.target.value)} style={{ ...inputStyle, fontWeight: 500 }} />
          </Field>
          <Field label="Repeat" htmlFor="send-task-repeat">
            <select
              id="send-task-repeat"
              value={repeatValue}
              onChange={e => {
                const v = e.target.value;
                const time = { kind: 'clock' as const, at: due.slice(11, 16) };
                const every: TaskSchedule['every'] | null = v === 'day' ? 'day' : v === 'weekdays' ? [1, 2, 3, 4, 5] : v === 'weekly' ? [weekday] : null;
                setRepeat(every ? { every, time: repeat?.time.kind === 'relative' ? repeat.time : time } : undefined);
              }}
              style={{ ...inputStyle, fontWeight: 500 }}
            >
              <option value="once">Just once</option>
              <option value="day">Every day</option>
              <option value="weekdays">Every weekday</option>
              <option value="weekly">{everyLabel([weekday])}</option>
            </select>
          </Field>
          {repeat && <p style={{ ...mutedStyle, gridColumn: '1 / -1' }}>{everyLabel(repeat.every)}, {timeLabel(repeat.time)}. It goes on the Rules page under Schedules.</p>}
        </div>

        <Field label="Why" htmlFor="send-task-why">
          <input id="send-task-why" value={why} onChange={e => setWhy(e.target.value)} placeholder="Optional. The team sees this." style={{ ...inputStyle, fontWeight: 500 }} />
        </Field>

        <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)' }}>
          <input type="checkbox" checked={needsManager} onChange={e => setNeedsManager(e.target.checked)} />
          Needs a manager to do it
        </label>

        {!canSend && recipients.length > 0 && <p style={mutedStyle}>{!roots.length ? 'Add at least one step.' : 'Give it a name.'}</p>}
      </div>
    </CardShell>
  );
}
