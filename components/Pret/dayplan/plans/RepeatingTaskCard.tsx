'use client';

import { useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { Mic, Plus, Repeat, X } from 'lucide-react';
import CardShell, { PillRow } from '@/components/Feed/commands/cards/CardShell';
import StyledSelect from '@/components/ui/StyledSelect';
import { Section, Toggle, divider, fieldLabel, inputStyle, linkBtn, mutedStyle } from '@/components/Pret/tasks/TaskFields';
import { CHECKLISTS, ROLES, SCREENS, SMARTS, blankTask, everyLabel, listOf, rolesIn, smartsOf, whenLabel, workflowOf, type Anchor, type Kind, type Moment, type Setup, type Task } from './data';
import { ANCHORS, KINDS, OFFSETS, offsetLabel } from './TaskDrawer';
import { Check } from './ui';
import { DAILY_TASK_SEED } from './parseDailyTask';

/** A repeating task for the day plan, laid out like the other New task cards. */
export default function RepeatingTaskCard({ setup, edit, onAdded, onCancel }: {
  setup: Setup;
  edit: (fn: (s: Setup) => Setup) => void;
  onAdded: (title: string) => void;
  onCancel: () => void;
}) {
  const [t, setT] = useState<Task>(() => blankTask());
  const set = (patch: Partial<Task>) => setT(prev => ({ ...prev, ...patch }));
  const setTime = (i: number, patch: Partial<Moment>) => set({ times: t.times.map((m, j) => (j === i ? { ...m, ...patch } : m)) });
  const roleOptions = ROLES.filter(r => t.workflows.some(w => { const wf = workflowOf(setup, w); return !!wf && rolesIn(setup, wf).some(x => x.id === r.id); }) || t.roles.includes(r.id));

  const problem = !t.title.trim() ? 'Give the task a name.'
    : t.kind === 'read' && !t.body?.trim() ? 'Say what they read.'
    : !t.workflows.length ? 'Put it in at least one workflow.'
    : !t.roles.length ? 'Choose who does it.'
    : null;

  const add = () => {
    if (problem) return;
    const clean: Task = {
      ...t,
      title: t.title.trim(),
      required: t.required || t.foodSafety,
      ...(t.kind === 'checklist' ? { steps: CHECKLISTS.find(c => c.name === t.checklist)?.steps ?? t.steps } : null),
    };
    edit(s => ({ ...s, tasks: [...s.tasks, clean] }));
    onAdded(clean.title);
  };

  return (
    <CardShell
      icon={Repeat}
      title="Repeating task"
      subtitle={`${everyLabel(t)}, ${listOf(t.times.map(whenLabel))}`}
      state="pending"
      confirmLabel="Add to the day plan"
      confirmDisabled={!!problem}
      footerNote={problem ?? undefined}
      onConfirm={add}
      onCancel={onCancel}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18, padding: 4 }}>
        <Section
          title="What"
          aside={
            <Link href={`/?say=${encodeURIComponent(DAILY_TASK_SEED)}`} style={{ ...linkBtn, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Mic size={14} aria-hidden /> Say it instead
            </Link>
          }
        >
          <label style={FIELD}>
            <span style={fieldLabel}>Name</span>
            <input value={t.title} onChange={e => set({ title: e.target.value })} style={inputStyle} />
          </label>
          <PillRow
            small
            options={KINDS.map(k => ({ value: k.id, label: k.label }))}
            selected={t.kind}
            onSelect={(kind: Kind) => set({
              kind,
              ...(kind === 'checklist' && !t.checklist ? { checklist: CHECKLISTS[0].name, steps: CHECKLISTS[0].steps } : null),
              ...(kind === 'edify' && !t.screen ? { screen: SCREENS[0].id } : null),
            })}
          />
          {t.kind === 'edify' && (
            <label style={FIELD}>
              <span style={fieldLabel}>Screen it opens</span>
              <StyledSelect height={40} value={t.screen} onChange={e => set({ screen: e.target.value })}>
                {SCREENS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
              </StyledSelect>
            </label>
          )}
          {t.kind === 'checklist' && (
            <label style={FIELD}>
              <span style={fieldLabel}>Checklist</span>
              <StyledSelect height={40} value={t.checklist} onChange={e => { const c = CHECKLISTS.find(x => x.name === e.target.value)!; set({ checklist: c.name, steps: c.steps, foodSafety: t.foodSafety || !!c.foodSafety }); }}>
                {CHECKLISTS.map(c => <option key={c.name} value={c.name}>{c.name}, {c.steps} steps</option>)}
              </StyledSelect>
            </label>
          )}
          {t.kind === 'read' && (
            <label style={FIELD}>
              <span style={fieldLabel}>What they read</span>
              <textarea value={t.body ?? ''} onChange={e => set({ body: e.target.value })} rows={3} style={{ ...inputStyle, resize: 'vertical' }} />
            </label>
          )}
        </Section>

        <div style={divider} />

        <Section title="When">
          <PillRow
            small
            options={[{ value: 'day', label: 'Every day' }, { value: 'weekdays', label: 'Weekdays' }]}
            selected={t.every === 'weekdays' ? 'weekdays' : 'day'}
            onSelect={(every: 'day' | 'weekdays') => set({ every, onceOn: undefined })}
          />
          {t.times.map((m, i) => (
            <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <StyledSelect height={40} aria-label={`Time ${i + 1}: anchor`} value={m.anchor} onChange={e => {
                  const anchor = e.target.value as Anchor;
                  setTime(i, { anchor, offset: anchor === 'shift' || anchor === 'clock' ? 0 : m.offset, at: anchor === 'clock' ? m.at ?? '10:00' : undefined });
                }}>
                  {ANCHORS.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}
                </StyledSelect>
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                {m.anchor === 'clock' ? (
                  <input aria-label={`Time ${i + 1}: time`} type="time" step={900} style={inputStyle} value={m.at ?? '10:00'} onChange={e => setTime(i, { at: e.target.value })} />
                ) : m.anchor !== 'shift' ? (
                  <StyledSelect height={40} aria-label={`Time ${i + 1}: before or after`} value={m.offset} onChange={e => setTime(i, { offset: Number(e.target.value) })}>
                    {OFFSETS.map(o => <option key={o} value={o}>{offsetLabel(o)}</option>)}
                  </StyledSelect>
                ) : null}
              </div>
              {t.times.length > 1 ? (
                <button type="button" aria-label={`Remove time ${i + 1}`} onClick={() => set({ times: t.times.filter((_, j) => j !== i) })} style={ICON_BTN}>
                  <X size={16} aria-hidden />
                </button>
              ) : <span style={{ width: 40, flexShrink: 0 }} />}
            </div>
          ))}
          <button type="button" style={{ ...linkBtn, alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: 4 }} onClick={() => set({ times: [...t.times, { anchor: 'close', offset: -30 }] })}>
            <Plus size={14} aria-hidden /> Add another time
          </button>
        </Section>

        <div style={divider} />

        <Section title="Who">
          <div className="rtc-grid">
            <div>
              <span style={fieldLabel}>Workflows</span>
              {setup.workflows.map(w => (
                <Check key={w.id} checked={t.workflows.includes(w.id)} onChange={on => set({ workflows: on ? [...t.workflows, w.id] : t.workflows.filter(x => x !== w.id) })}>{w.name}</Check>
              ))}
            </div>
            <div>
              <span style={fieldLabel}>Roles</span>
              {roleOptions.map(r => (
                <Check key={r.id} checked={t.roles.includes(r.id)} onChange={on => set({ roles: on ? [...t.roles, r.id] : t.roles.filter(x => x !== r.id) })}>{r.name}</Check>
              ))}
            </div>
          </div>
        </Section>

        <div style={divider} />

        <Section title="Edify’s part">
          <PillRow small options={SMARTS.map(s => ({ value: s.id, label: s.label }))} selected={t.smarts} onSelect={smarts => set({ smarts })} />
          <p style={mutedStyle}>{smartsOf(t.smarts).line}</p>
        </Section>

        <div style={divider} />

        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <Toggle checked={t.foodSafety} onChange={foodSafety => set({ foodSafety, required: foodSafety || t.required })} label="Food safety check" />
          {t.foodSafety
            ? <p style={mutedStyle}>Food safety checks are always required, so area managers can’t move or remove it.</p>
            : <Toggle checked={t.required} onChange={required => set({ required })} label="Required: area managers can’t move or remove it" />}
        </div>
      </div>
      <style>{`.rtc-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; } @media (max-width: 520px) { .rtc-grid { grid-template-columns: 1fr; } }`}</style>
    </CardShell>
  );
}

const FIELD: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 };
const ICON_BTN: CSSProperties = { width: 40, height: 40, flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 8, border: 'none', background: 'transparent', color: 'var(--color-text-secondary)', cursor: 'pointer' };
