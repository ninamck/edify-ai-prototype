'use client';

import Link from 'next/link';
import { useState, type CSSProperties } from 'react';
import { CalendarClock } from 'lucide-react';
import CardShell from '@/components/Feed/commands/cards/CardShell';
import { ROLES, everyLabel, rolesText, screenLabel, smartsOf, whenLabel, workflowsLabel, type RoleId, type Task, type WorkflowId } from './data';
import { useDayPlans } from './store';

const muted: CSSProperties = { margin: 0, fontSize: 13.5, lineHeight: 1.45, color: 'var(--color-text-secondary)' };
const label: CSSProperties = { fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)' };
const value: CSSProperties = { fontSize: 14.5, fontWeight: 500, color: 'var(--color-text-primary)' };
const input: CSSProperties = {
  width: '100%', boxSizing: 'border-box', minHeight: 40, padding: '6px 10px', borderRadius: 8, border: '1.5px solid var(--color-border, rgba(0,28,53,0.18))',
  fontSize: 15, fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)', background: '#fff',
};
const pill = (on: boolean): CSSProperties => ({
  minHeight: 36, padding: '0 14px', borderRadius: 100, cursor: 'pointer', fontSize: 13.5, fontWeight: 600, fontFamily: 'var(--font-primary)',
  border: on ? '1.5px solid #001C35' : '1.5px solid var(--color-border, rgba(0,28,53,0.18))', background: on ? '#001C35' : '#fff', color: on ? '#fff' : 'var(--color-text-primary)',
});
const linkPill: CSSProperties = { ...pill(false), display: 'inline-flex', alignItems: 'center', textDecoration: 'none' };

const doesLabel = (t: Task) => (t.kind === 'checklist' ? `Checklist: ${t.checklist}` : t.kind === 'read' ? 'Read and tick off' : `Opens ${screenLabel(t.screen)}`);

function Row({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', columnGap: 12, rowGap: 6, alignItems: 'baseline' }}>
      <span style={{ ...label, flex: '0 0 110px' }}>{name}</span>
      <div style={{ ...value, flex: '1 1 240px', minWidth: 0 }}>{children}</div>
    </div>
  );
}

/** A daily task Edify read from a sentence, ready to add to the Tasks and checklists draft. */
export default function AddDailyTaskCard({ task: parsed, notes, state, onAdded, onCancel }: {
  task: Task;
  notes: string[];
  state: string;
  onAdded: (summary: { title: string; subtitle: string }) => void;
  onCancel: () => void;
}) {
  const { draft, edit } = useDayPlans();
  const [task, setTask] = useState(parsed);
  const added = draft.tasks.some(t => t.id === task.id);
  const set = (patch: Partial<Task>) => setTask(t => ({ ...t, ...patch }));
  const toggleRole = (id: RoleId) => set({ roles: task.roles.includes(id) ? task.roles.filter(r => r !== id) : [...task.roles, id] });
  const toggleWorkflow = (id: WorkflowId) => set({ workflows: task.workflows.includes(id) ? task.workflows.filter(w => w !== id) : [...task.workflows, id] });
  const time = task.times[0];
  const when = `${whenLabel(time)}${task.every === 'day' ? '' : ` · ${everyLabel(task)}`}`;

  if (state === 'cancelled') {
    return <CardShell icon={CalendarClock} title={task.title || 'Daily task'} subtitle="Not added" state="cancelled"><p style={muted}>Nothing changed.</p></CardShell>;
  }

  if (state === 'confirmed' || added) {
    return (
      <CardShell icon={CalendarClock} title={task.title} subtitle="Added to your tasks" state="confirmed">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <p style={{ ...value, margin: 0 }}>{when}, {workflowsLabel(draft, task.workflows).toLowerCase()}, for the {rolesText(task.roles)}.</p>
          <p style={muted}>It’s in your draft. Shops get it from tomorrow once you publish.</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Link href="/checklists" style={{ ...linkPill, border: 'none', background: 'var(--color-accent-active, #001C35)', color: '#fff' }}>Review and publish</Link>
            <Link href={`/checklists?task=${task.id}`} style={linkPill}>Change the details</Link>
          </div>
        </div>
      </CardShell>
    );
  }

  const canAdd = task.title.trim() && task.roles.length > 0 && task.workflows.length > 0;
  function add() {
    edit(s => ({ ...s, tasks: [...s.tasks, { ...task, title: task.title.trim() }] }));
    onAdded({ title: `Added: ${task.title.trim()}`, subtitle: when });
  }

  return (
    <CardShell icon={CalendarClock} title="Add a daily task" subtitle={when} state="pending" confirmLabel="Add to tasks" confirmDisabled={!canAdd} onConfirm={add} onCancel={onCancel}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: 4 }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={label}>Task</span>
          <input style={{ ...input, fontSize: 17, fontWeight: 700 }} value={task.title} onChange={e => set({ title: e.target.value })} />
        </label>
        <Row name="When">
          {time.anchor === 'clock' ? (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <input type="time" aria-label="Time" style={{ ...input, width: 140 }} value={time.at ?? '10:00'} onChange={e => e.target.value && set({ times: [{ ...time, at: e.target.value }] })} />
              {everyLabel(task)}
            </span>
          ) : when}
        </Row>
        <Row name="Who does it">
          <div role="group" aria-label="Who does it" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {ROLES.filter(r => task.roles.includes(r.id) || task.workflows.some(w => draft.workflows.find(x => x.id === w)?.roles.includes(r.id))).map(r => <button key={r.id} type="button" aria-pressed={task.roles.includes(r.id)} style={pill(task.roles.includes(r.id))} onClick={() => toggleRole(r.id)}>{r.name}</button>)}
          </div>
        </Row>
        <Row name="Where">
          <div role="group" aria-label="Where" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {draft.workflows.map(w => <button key={w.id} type="button" aria-pressed={task.workflows.includes(w.id)} style={pill(task.workflows.includes(w.id))} onClick={() => toggleWorkflow(w.id)}>{w.name}</button>)}
          </div>
        </Row>
        <Row name="What it is">{doesLabel(task)}</Row>
        <Row name="Edify’s part">{smartsOf(task.smarts).label}</Row>
        {task.foodSafety && <Row name="Rules">Food safety. Its time never moves.</Row>}
        {notes.length > 0 && <p style={muted}>{notes.join(' ')}</p>}
      </div>
    </CardShell>
  );
}
