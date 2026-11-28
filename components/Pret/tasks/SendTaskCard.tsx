'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode, type RefObject } from 'react';
import { AlignLeft, Camera, Check, CheckSquare, ChevronDown, ChevronUp, ExternalLink, FileText, Hash, ListChecks, Pencil, Plus, Search, Thermometer, Trash2, X } from 'lucide-react';
import CardShell, { PillRow } from '@/components/Feed/commands/cards/CardShell';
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

/** The same answer types, names and icons as the checklist editor. */
const ANSWER_TYPES: { value: ResponseType; label: string; icon: ElementType }[] = [
  { value: 'checkbox', label: 'Yes / No', icon: CheckSquare },
  { value: 'temperature', label: 'Temperature', icon: Thermometer },
  { value: 'number', label: 'Number', icon: Hash },
  { value: 'text', label: 'Text', icon: AlignLeft },
  { value: 'read_confirm', label: 'Read and confirm', icon: FileText },
  { value: 'edify_action', label: 'Do it in Edify', icon: ExternalLink },
];
const answerType = (q: ChecklistQuestion) => ANSWER_TYPES.find(t => t.value === q.responseType) ?? ANSWER_TYPES[0];

const sectionLabel: CSSProperties = { margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--color-text-primary)' };
const inputStyle: CSSProperties = {
  width: '100%', minHeight: 40, padding: '9px 12px', borderRadius: 10, border: '1.5px solid var(--color-border, rgba(0,28,53,0.18))',
  fontSize: 14.5, fontWeight: 500, fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)', background: '#fff', boxSizing: 'border-box',
};
const mutedStyle: CSSProperties = { margin: 0, fontSize: 13.5, lineHeight: 1.45, fontWeight: 500, color: 'var(--color-text-secondary)' };
const warnStyle: CSSProperties = { margin: 0, fontSize: 13.5, lineHeight: 1.45, fontWeight: 600, color: '#7A3800' };
const pillBtn: CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: 5, minHeight: 36, padding: '0 14px', borderRadius: 100, border: '1.5px solid var(--color-border, rgba(0,28,53,0.18))',
  background: '#fff', fontSize: 13.5, fontWeight: 600, fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)', cursor: 'pointer', textDecoration: 'none',
};
const linkBtn: CSSProperties = {
  border: 'none', background: 'none', padding: '6px 0', fontSize: 13.5, fontWeight: 600, fontFamily: 'var(--font-primary)',
  color: 'var(--color-text-primary)', textDecoration: 'underline', textUnderlineOffset: 2, cursor: 'pointer',
};
const iconBtn: CSSProperties = {
  width: 32, height: 32, flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 8,
  border: 'none', background: 'transparent', color: 'var(--color-text-muted)', cursor: 'pointer',
};
const divider: CSSProperties = { borderTop: '1px solid var(--color-border-subtle, rgba(0,28,53,0.08))', margin: '0 -16px' };

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <h4 style={sectionLabel}>{title}</h4>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 8, border: 'none', background: 'none', padding: 0, cursor: 'pointer', fontFamily: 'var(--font-primary)', fontSize: 14.5, fontWeight: 600, color: 'var(--color-text-primary)', textAlign: 'left', minHeight: 36 }}
    >
      <span aria-hidden style={{ width: 36, height: 20, borderRadius: 100, background: checked ? 'var(--color-accent-active, #001C35)' : 'var(--color-border, rgba(0,28,53,0.18))', position: 'relative', flexShrink: 0, transition: 'background 0.2s ease' }}>
        <span style={{ position: 'absolute', top: 2, left: checked ? 18 : 2, width: 16, height: 16, borderRadius: '50%', background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,0.15)', transition: 'left 0.2s ease' }} />
      </span>
      {label}
    </button>
  );
}

/** Reads as text; click to change it. */
function EditableText({ value, onChange, label, placeholder, style }: { value: string; onChange: (v: string) => void; label: string; placeholder: string; style: CSSProperties }) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <input
        autoFocus
        aria-label={label}
        value={value}
        placeholder={placeholder}
        onChange={e => onChange(e.target.value)}
        onBlur={() => setEditing(false)}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === 'Escape') setEditing(false); }}
        style={{ ...inputStyle, ...style, padding: '4px 8px', margin: '-5px -9px' , width: 'calc(100% + 18px)' }}
      />
    );
  }
  return (
    <button
      type="button"
      aria-label={`${label}: ${value || 'not set'}. Change`}
      onClick={() => setEditing(true)}
      style={{ ...style, display: 'flex', alignItems: 'center', gap: 6, width: '100%', border: 'none', background: 'none', padding: 0, textAlign: 'left', cursor: 'text', fontFamily: 'var(--font-primary)' }}
    >
      <span style={{ flex: 1, color: value ? style.color : 'var(--color-text-muted)' }}>{value || placeholder}</span>
      <Pencil size={13} aria-hidden color="var(--color-text-muted)" style={{ flexShrink: 0 }} />
    </button>
  );
}

function localInput(iso: string): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

const sameRecipient = (a: Recipient, b: Recipient) => JSON.stringify(a) === JSON.stringify(b);

type Option = { key: string; label: string; group: 'Shops' | 'Roles' | 'People'; value: Recipient[] };

function recipientOptions(senderSite: string): Option[] {
  const shops = senderSite === 'all-sites' ? TASK_SHOPS : TASK_SHOPS.filter(s => s.siteId === senderSite);
  const out: Option[] = [];
  if (senderSite === 'all-sites') {
    out.push({ key: 'all', label: 'Every shop', group: 'Shops', value: TASK_SHOPS.map(s => ({ kind: 'shop', siteId: s.siteId })) });
    out.push({ key: 'leads', label: 'Shift leads at every shop', group: 'Roles', value: [{ kind: 'role', role: 'Shift lead', siteIds: TASK_SHOPS.map(s => s.siteId) }] });
  }
  for (const s of shops) out.push({ key: `shop-${s.siteId}`, label: senderSite === 'all-sites' ? s.short : 'Whoever is on shift', group: 'Shops', value: [{ kind: 'shop', siteId: s.siteId }] });
  for (const m of TEAM.filter(p => shops.some(s => s.siteId === p.siteId))) {
    out.push({ key: `p-${m.name}`, label: senderSite === 'all-sites' ? `${m.name}, ${shopName(m.siteId)}` : `${m.name}, ${m.role.toLowerCase()}`, group: 'People', value: [{ kind: 'person', name: m.name, siteId: m.siteId }] });
  }
  return out;
}

/** A dropdown of shops, roles and people. Ticking keeps it open so several can be added in one go. */
function RecipientPicker({ anchor, options, chosen, onToggle, onClose }: { anchor: RefObject<HTMLDivElement | null>; options: Option[]; chosen: (o: Option) => boolean; onToggle: (o: Option) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [focused, setFocused] = useState(true);
  const shown = options.filter(o => o.label.toLowerCase().includes(q.trim().toLowerCase()));
  useEffect(() => {
    const away = (e: MouseEvent) => { if (!anchor.current?.contains(e.target as Node)) onClose(); };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [anchor, onClose]);
  return (
    <div
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}
      style={{ position: 'absolute', top: 'calc(100% + 6px)', left: 0, zIndex: 5, width: 'min(340px, 100%)', display: 'flex', flexDirection: 'column', borderRadius: 12, background: '#fff', boxShadow: '0 8px 24px rgba(0,28,53,0.16), 0 0 0 1px rgba(0,28,53,0.08)', overflow: 'hidden' }}
    >
      <div style={{ padding: 8, borderBottom: '1px solid var(--color-border-subtle, rgba(0,28,53,0.12))' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 10px', minHeight: 36, borderRadius: 8, border: `1.5px solid ${focused ? 'var(--color-accent-active, #001C35)' : 'var(--color-border, rgba(0,28,53,0.18))'}` }}>
          <Search size={14} color="var(--color-text-secondary)" aria-hidden />
          <input autoFocus value={q} onChange={e => setQ(e.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} placeholder="Search people, roles or shops" aria-label="Search people, roles or shops" style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', fontSize: 13.5, fontWeight: 500, fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)' }} />
        </div>
      </div>
      <div role="listbox" aria-multiselectable aria-label="Send to" style={{ maxHeight: 260, overflowY: 'auto', padding: '4px 0' }}>
        {(['People', 'Roles', 'Shops'] as const).map(g => {
          const items = shown.filter(o => o.group === g);
          if (!items.length) return null;
          return (
            <div key={g} role="group" aria-label={g}>
              <div style={{ padding: '8px 12px 4px', fontSize: 13, fontWeight: 700, color: 'var(--color-text-secondary)' }}>{g}</div>
              {items.map(o => {
                const on = chosen(o);
                const [name, detail] = o.label.split(/, (.+)/);
                return (
                  <button
                    key={o.key}
                    type="button"
                    role="option"
                    aria-selected={on}
                    onClick={() => onToggle(o)}
                    style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', minHeight: 36, padding: '0 12px', border: 'none', background: on ? 'rgba(0,28,53,0.05)' : 'none', textAlign: 'left', cursor: 'pointer', fontFamily: 'var(--font-primary)', fontSize: 13.5 }}
                  >
                    <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      <span style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>{name}</span>
                      {detail && <span style={{ fontWeight: 500, color: 'var(--color-text-secondary)' }}> · {detail}</span>}
                    </span>
                    {on && <Check size={16} color="var(--color-accent-active, #001C35)" aria-hidden />}
                  </button>
                );
              })}
            </div>
          );
        })}
        {!shown.length && <p style={{ ...mutedStyle, padding: '8px 12px' }}>No one matches that.</p>}
      </div>
    </div>
  );
}

/** One step, shown like a question in the checklist editor: closed it reads, open it edits. */
function StepRow({ step, index, editable, onChange, onRemove }: { step: ChecklistQuestion; index: number; editable: boolean; onChange: (q: ChecklistQuestion) => void; onRemove: () => void }) {
  const [open, setOpen] = useState(false);
  const type = answerType(step);
  const Icon = step.allowPhoto ? Camera : type.icon;
  const meta = type.value === 'edify_action' && step.edifyAction ? EDIFY_ACTION[step.edifyAction].label : step.allowPhoto ? `${type.label}, with photo` : type.label;
  return (
    <li style={{ borderRadius: 10, border: '1px solid var(--color-border-subtle, rgba(0,28,53,0.12))', background: '#fff' }}>
      <button
        type="button"
        aria-expanded={editable ? open : undefined}
        disabled={!editable}
        onClick={() => setOpen(o => !o)}
        style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 48, padding: '10px 12px', border: 'none', background: 'none', textAlign: 'left', cursor: editable ? 'pointer' : 'default', fontFamily: 'var(--font-primary)' }}
      >
        <span aria-hidden style={{ width: 18, fontSize: 13.5, fontWeight: 700, color: 'var(--color-text-secondary)', textAlign: 'right', flexShrink: 0 }}>{index + 1}</span>
        <Icon size={16} color="var(--color-text-secondary)" aria-hidden style={{ flexShrink: 0 }} />
        <span style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 600, color: 'var(--color-text-primary)' }}>{step.name || `Step ${index + 1}`}</span>
        <span style={{ flexShrink: 0, padding: '3px 10px', borderRadius: 100, background: 'rgba(0,28,53,0.06)', fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>{meta}</span>
        {editable && (open ? <ChevronUp size={16} color="var(--color-text-secondary)" aria-hidden /> : <ChevronDown size={16} color="var(--color-text-secondary)" aria-hidden />)}
      </button>
      {open && editable && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '12px 12px 14px', borderTop: '1px solid var(--color-border-subtle, rgba(0,28,53,0.08))' }}>
          <input aria-label={`Step ${index + 1}`} value={step.name} onChange={e => onChange({ ...step, name: e.target.value })} style={inputStyle} />
          <PillRow
            small
            options={ANSWER_TYPES.map(t => ({ value: t.value, label: t.label }))}
            selected={step.responseType}
            onSelect={v => onChange({
              ...step,
              responseType: v,
              readBody: v === 'read_confirm' ? step.readBody ?? step.name : undefined,
              edifyAction: v === 'edify_action' ? step.edifyAction ?? 'stock-count' : undefined,
              allowPhoto: v === 'checkbox' ? step.allowPhoto : false,
            })}
          />
          {step.responseType === 'edify_action' && (
            <PillRow
              small
              options={(Object.keys(EDIFY_ACTION) as EdifyActionKind[]).map(k => ({ value: k, label: EDIFY_ACTION[k].label }))}
              selected={step.edifyAction}
              onSelect={k => onChange({ ...step, edifyAction: k })}
            />
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            {step.responseType === 'checkbox' ? <Toggle checked={!!step.allowPhoto} onChange={v => onChange({ ...step, allowPhoto: v })} label="Needs a photo" /> : <span />}
            <button type="button" onClick={onRemove} style={{ ...pillBtn, padding: '4px 10px', color: '#B01038', borderColor: 'rgba(176,16,56,0.3)' }}>
              <Trash2 size={12} aria-hidden /> Remove step
            </button>
          </div>
        </div>
      )}
    </li>
  );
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
  const [adding, setAdding] = useState(false);
  const [picking, setPicking] = useState(false);
  const whoRef = useRef<HTMLDivElement>(null);
  const [editingDue, setEditingDue] = useState(false);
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
            <p style={{ margin: 0, fontSize: 14.5, fontWeight: 500, color: 'var(--color-text-primary)' }}>
              {receipt.scheduleId
                ? `${receipt.notes[0]}. Today's is already on the list.`
                : `On the day plan at ${receipt.shops} ${receipt.shops === 1 ? 'shop' : 'shops'}, due ${dueLabelOf(new Date(receipt.draft.dueAt))}.`}
            </p>
            {!receipt.scheduleId && receipt.notes.map(n => <p key={n} style={mutedStyle}>{n}</p>)}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Link
                href={senderSite === 'all-sites' ? `/support-centre/tasks${receipt.taskId ? `?task=${receipt.taskId}` : ''}` : '/checklists/complete'}
                style={{ ...pillBtn, border: 'none', background: 'var(--color-accent-active, #001C35)', color: '#fff' }}
              >
                {senderSite === 'all-sites' ? 'See how it’s going' : 'See it on the day plan'}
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
    ? `No manager is on at ${at}${shops > 1 ? ` at ${noManagerAt.join(', ')}` : ''}. Make it earlier, or turn off "Needs a manager".`
    : undefined;
  const chipLabel = (r: Recipient) => (r.kind === 'person' && senderSite !== 'all-sites' ? r.name : r.kind === 'shop' && senderSite !== 'all-sites' ? 'Whoever is on shift' : recipientLabel(r).replace(' (whoever is on shift)', ''));
  const has = (o: Option) => o.value.every(v => recipients.some(r => sameRecipient(r, v)));
  const toggle = (o: Option) => setRecipients(has(o)
    ? recipients.filter(r => !o.value.some(v => sameRecipient(r, v)))
    : [...recipients, ...o.value.filter(v => !recipients.some(r => sameRecipient(r, v)))]);
  const dueText = dueLabelOf(dueDate);
  const sections = template?.sections ?? [];
  const partValue = part === 'whole' ? 'whole' : part === 'section' ? `section:${sections.find(x => x.name === partLabel)?.id}` : 'step';
  const editable = part === 'new';

  return (
    <CardShell
      icon={ListChecks}
      title="Send a task"
      subtitle={subtitle}
      state="pending"
      confirmLabel={repeat ? 'Set the schedule' : shops === 1 ? `Send to ${shopsLabel}` : shops ? `Send to ${shops} shops` : 'Send'}
      confirmDisabled={!canSend}
      onConfirm={send}
      onCancel={onCancel}
      warning={warning}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18, padding: 4 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <EditableText label="Task name" value={title} onChange={setTitle} placeholder="Name the task" style={{ fontSize: 20, lineHeight: 1.25, fontWeight: 700, color: 'var(--color-text-primary)' }} />
          <EditableText label="Why" value={why} onChange={setWhy} placeholder="Add why it matters (the team sees this)" style={{ fontSize: 15, lineHeight: 1.45, fontWeight: 500, color: 'var(--color-text-secondary)' }} />
        </div>

        {template && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <p style={mutedStyle}>From the checklist {template.name}{template.version ? `, version ${template.version}` : ''}</p>
            <PillRow
              small
              options={[{ value: 'whole', label: 'Whole checklist' }, ...sections.map(x => ({ value: `section:${x.id}`, label: x.name })), { value: 'step', label: 'One step' }]}
              selected={partValue}
              onSelect={v => choosePart(v === 'step' ? `step:${template.questions.find(q => !q.parentQuestionId)?.id}` : v)}
            />
            {part === 'step' && (
              <PillRow
                small
                options={template.questions.filter(q => !q.parentQuestionId).map(q => ({ value: q.id, label: q.name }))}
                selected={roots[0]?.id}
                onSelect={id => choosePart(`step:${id}`)}
              />
            )}
          </div>
        )}

        <div style={divider} />

        <Section title="Who">
          <div ref={whoRef} style={{ position: 'relative', display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            {recipients.map((r, i) => (
              <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 1, minHeight: 28, padding: '0 2px 0 10px', boxSizing: 'border-box', borderRadius: 100, background: 'var(--color-accent-active, #001C35)', color: '#fff', fontSize: 13, fontWeight: 600 }}>
                {chipLabel(r)}
                <button type="button" aria-label={`Remove ${chipLabel(r)}`} onClick={() => setRecipients(recipients.filter((_, k) => k !== i))} style={{ ...iconBtn, width: 24, height: 24, borderRadius: 100, color: 'rgba(255,255,255,0.85)' }}>
                  <X size={12} aria-hidden />
                </button>
              </span>
            ))}
            <button type="button" onClick={() => setPicking(p => !p)} style={{ ...pillBtn, minHeight: 28, padding: '0 10px', gap: 4, fontSize: 13 }} aria-expanded={picking} aria-haspopup="listbox">
              <Plus size={12} aria-hidden /> Add
            </button>
            {picking && <RecipientPicker anchor={whoRef} options={options} chosen={has} onToggle={toggle} onClose={() => setPicking(false)} />}
          </div>
          {ask.notes.map(n => <p key={n} style={warnStyle}>{n}</p>)}
          {perShop.map(d => (
            <div key={d.siteId} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <p style={mutedStyle}>
                {perShop.length > 1 && <strong style={{ fontWeight: 700, color: 'var(--color-text-primary)' }}>{shopName(d.siteId)}: </strong>}
                {d.note ? `${d.note}. ` : ''}
                {d.open === 0 ? 'Nothing else due that day.' : `${d.open} other ${d.open === 1 ? 'thing' : 'things'} due that day${d.open >= 8 ? ', a busy day' : ''}.`}
              </p>
              {d.similar && !repeat && (
                <Toggle
                  checked={merge[d.siteId] === d.similar.id}
                  onChange={v => setMerge(m => {
                    const next = { ...m };
                    if (v) next[d.siteId] = d.similar!.id; else delete next[d.siteId];
                    return next;
                  })}
                  label={`Add to ${d.similar.templateName}, it’s already on their list${d.has ? ' with this step' : ''}`}
                />
              )}
              {d.sameCount && <p style={warnStyle}>&ldquo;{d.sameCount.title}&rdquo; is already open there, from {d.sameCount.raisedBy}. If it&rsquo;s the same count, you don&rsquo;t need to send this.</p>}
            </div>
          ))}
        </Section>

        <div style={divider} />

        <Section title="Steps" aside={<span style={mutedStyle}>{roots.length} {roots.length === 1 ? 'step' : 'steps'}</span>}>
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {roots.map((step, i) => (
              <StepRow
                key={step.id}
                step={step}
                index={i}
                editable={editable}
                onChange={q => setSteps(steps.map(x => (x.id === q.id ? q : x)))}
                onRemove={() => setSteps(steps.filter(x => x.id !== step.id && x.parentQuestionId !== step.id))}
              />
            ))}
          </ol>
          {editable ? (
            adding ? (
              <form
                onSubmit={e => { e.preventDefault(); if (newStep.trim()) { setSteps([...steps, stepFrom(newStep)]); setNewStep(''); } }}
                style={{ display: 'flex', gap: 6, alignItems: 'center' }}
              >
                <input autoFocus value={newStep} onChange={e => setNewStep(e.target.value)} onBlur={() => { if (!newStep.trim()) setAdding(false); }} placeholder="e.g. Photograph the fridge" aria-label="New step" style={{ ...inputStyle, flex: 1 }} />
                <button type="submit" style={pillBtn}>Add</button>
              </form>
            ) : (
              <button type="button" onClick={() => setAdding(true)} style={{ ...pillBtn, alignSelf: 'flex-start' }}>
                <Plus size={14} aria-hidden /> Add a step
              </button>
            )
          ) : (
            <p style={mutedStyle}>Steps come from the checklist, so every shop does it the same way.</p>
          )}
        </Section>

        <div style={divider} />

        <Section title="When">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--color-text-primary)' }}>
              {repeat ? 'First one ' : 'Due '}{dueText}
            </span>
            {!editingDue && <button type="button" onClick={() => setEditingDue(true)} style={linkBtn}>Change</button>}
          </div>
          {editingDue && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input type="date" aria-label="Due date" value={due.slice(0, 10)} onChange={e => e.target.value && setDue(`${e.target.value}T${due.slice(11, 16)}`)} style={{ ...inputStyle, width: 'auto' }} />
              <input type="time" aria-label="Due time" value={due.slice(11, 16)} onChange={e => e.target.value && setDue(`${due.slice(0, 10)}T${e.target.value}`)} style={{ ...inputStyle, width: 'auto' }} />
              <button type="button" onClick={() => setEditingDue(false)} style={linkBtn}>Done</button>
            </div>
          )}
          <PillRow
            small
            options={[{ value: 'once', label: 'Once' }, { value: 'day', label: 'Every day' }, { value: 'weekdays', label: 'Weekdays' }, { value: 'weekly', label: everyLabel([weekday]) }]}
            selected={repeatValue}
            onSelect={v => {
              const time = { kind: 'clock' as const, at: due.slice(11, 16) };
              const every: TaskSchedule['every'] | null = v === 'day' ? 'day' : v === 'weekdays' ? [1, 2, 3, 4, 5] : v === 'weekly' ? [weekday] : null;
              setRepeat(every ? { every, time: repeat?.time.kind === 'relative' ? repeat.time : time } : undefined);
            }}
          />
          {repeat && <p style={mutedStyle}>{everyLabel(repeat.every)}, {timeLabel(repeat.time)}. It goes in the Playbook under Schedules.</p>}
          <div style={{ marginTop: 4 }}>
            <Toggle checked={needsManager} onChange={setNeedsManager} label="Needs a manager to do it" />
          </div>
        </Section>

        {!canSend && recipients.length > 0 && <p style={mutedStyle}>{!roots.length ? 'Add at least one step.' : 'Give it a name.'}</p>}
      </div>
    </CardShell>
  );
}
