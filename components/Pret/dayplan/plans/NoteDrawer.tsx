'use client';

import { useId, useState, type ReactNode } from 'react';
import DrawerShell from '@/components/ScheduledReports/DrawerShell';
import EdifyMark from '@/components/EdifyMark/EdifyMark';
import * as ui from '@/components/Pret/supportCentreUi';
import { ROLES, SEED_MEMO, everyLabel, kindLabel, newId, readNote, rolesText, whenLabel, whereLabel, type Note, type RoleId, type Setup, type Task, type Where } from './data';
import { Check, Field, meta, sub, textarea } from './ui';

export type NoteDrawerMode = { kind: 'add'; body?: string } | { kind: 'edit'; noteId: string };

export default function NoteDrawer({ mode, setup, edit, onClose }: { mode: NoteDrawerMode | null; setup: Setup; edit: (fn: (s: Setup) => Setup) => void; onClose: () => void }) {
  const note = mode?.kind === 'edit' ? setup.notes.find(n => n.id === mode.noteId) : undefined;
  return (
    <DrawerShell open={!!mode} onClose={onClose} title={note ? `Edit ${note.title}` : 'Add a note'} width={520}>
      {mode && <Body key={JSON.stringify(mode)} note={note} startBody={mode.kind === 'add' ? mode.body : undefined} edit={edit} onClose={onClose} />}
    </DrawerShell>
  );
}

type Found = { task: Task; roles: RoleId[]; on: boolean };

function Body({ note, startBody, edit, onClose }: { note?: Note; startBody?: string; edit: (fn: (s: Setup) => Setup) => void; onClose: () => void }) {
  const id = useId();
  const [raw, setRaw] = useState(startBody ?? '');
  const [read, setRead] = useState(!!note);
  const [n, setN] = useState<Note>(() => note ?? { id: newId('n'), title: '', body: '', perRole: {}, where: 'all', from: '' });
  const [found, setFound] = useState<Found[]>([]);
  const [datesText, setDatesText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const doRead = () => {
    if (!raw.trim()) return setError('Paste or write the note first');
    const r = readNote(raw);
    setN({ id: n.id, title: r.title, body: raw.trim(), perRole: r.perRole, where: r.where, from: r.from, until: r.until });
    setFound(r.found.map(f => ({ task: f.task, roles: f.suggest, on: false })));
    setDatesText(r.datesText);
    setError(null);
    setRead(true);
  };
  const save = () => {
    if (!n.title.trim()) return setError('Give the note a title');
    if (!Object.values(n.perRole).some(v => v?.trim())) return setError('Write it for at least one role');
    const perRole = Object.fromEntries(Object.entries(n.perRole).filter(([, v]) => v?.trim())) as Note['perRole'];
    const tasks = found.filter(f => f.on && f.roles.length).map(f => ({ ...f.task, roles: f.roles }));
    edit(s => ({ ...s, notes: note ? s.notes.map(x => (x.id === n.id ? { ...n, perRole } : x)) : [...s.notes, { ...n, perRole }], tasks: [...s.tasks, ...tasks] }));
    onClose();
  };
  const remove = () => { edit(s => ({ ...s, notes: s.notes.filter(x => x.id !== n.id) })); onClose(); };

  if (!read) {
    return (
      <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Field label="The note" htmlFor={`${id}-raw`} error={error ?? undefined}>
          <textarea id={`${id}-raw`} style={{ ...textarea, minHeight: 180 }} value={raw} onChange={e => setRaw(e.target.value)} placeholder="Paste a memo or write what shops need to know" />
        </Field>
        <button type="button" style={{ ...ui.textBtn, alignSelf: 'flex-start', padding: 0 }} onClick={() => setRaw(SEED_MEMO)}>Use the Christmas memo</button>
        <Bar>
          <button type="button" style={ui.ghostBtn} onClick={onClose}>Cancel</button>
          <button type="button" style={{ ...ui.primaryBtn, display: 'inline-flex', alignItems: 'center', gap: 8 }} onClick={doRead}><EdifyMark size={14} color="currentColor" /> Read it</button>
        </Bar>
      </div>
    );
  }

  const shown = ROLES.filter(p => n.perRole[p.id] !== undefined);
  const hidden = ROLES.filter(p => n.perRole[p.id] === undefined);
  return (
    <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <Field label="Title" htmlFor={`${id}-title`}>
        <input id={`${id}-title`} style={ui.input} value={n.title} onChange={e => setN({ ...n, title: e.target.value })} />
      </Field>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span style={ui.fieldLabel}>What each role sees</span>
        {shown.map(p => (
          <Field key={p.id} label={p.name} htmlFor={`${id}-${p.id}`}>
            <textarea id={`${id}-${p.id}`} style={textarea} value={n.perRole[p.id] ?? ''} onChange={e => setN({ ...n, perRole: { ...n.perRole, [p.id]: e.target.value } })} />
          </Field>
        ))}
        {hidden.length > 0 && (
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={meta}>Not on</span>
            {hidden.map(p => (
              <button key={p.id} type="button" style={{ ...ui.textBtn, margin: 0, minHeight: 32 }} onClick={() => setN({ ...n, perRole: { ...n.perRole, [p.id]: '' } })}>Add for {p.name.toLowerCase()}</button>
            ))}
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Field label="From" htmlFor={`${id}-from`}>
          <input id={`${id}-from`} type="date" style={ui.input} value={n.from} onChange={e => setN({ ...n, from: e.target.value })} />
        </Field>
        <Field label="Until" htmlFor={`${id}-until`}>
          <input id={`${id}-until`} type="date" style={ui.input} value={n.until ?? ''} onChange={e => setN({ ...n, until: e.target.value || undefined })} />
        </Field>
      </div>
      {datesText && <p style={{ ...meta, margin: '-8px 0 0' }}>{datesText}</p>}

      <Field label="Where" htmlFor={`${id}-where`}>
        <select id={`${id}-where`} style={ui.input} value={Array.isArray(n.where) ? 'custom' : n.where} onChange={e => setN({ ...n, where: e.target.value === 'custom' ? n.where : (e.target.value as Where) })}>
          <option value="all">{whereLabel('all')}</option>
          {Array.isArray(n.where) && <option value="custom">{whereLabel(n.where)}</option>}
        </select>
      </Field>

      {found.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ ...ui.fieldLabel, display: 'inline-flex', alignItems: 'center', gap: 6 }}><EdifyMark size={12} color="currentColor" /> Tasks Edify found</span>
          <ul className="row-list" style={ui.rowList}>
            {found.map((f, i) => (
              <li key={f.task.id} style={{ padding: '8px 0' }}>
                <Check checked={f.on} onChange={on => setFound(found.map((x, j) => (j === i ? { ...x, on } : x)))}>
                  <span style={{ fontWeight: 700 }}>{f.task.title}</span>
                  <span style={{ display: 'block', ...meta }}>{whenLabel(f.task.times[0])} · {everyLabel(f.task)} · {kindLabel(f.task)}</span>
                  <span style={{ display: 'block', fontSize: 12.5, color: sub }}>For the {rolesText(f.roles, 'and')}</span>
                </Check>
              </li>
            ))}
          </ul>
        </div>
      )}

      {error && <span role="alert" style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--color-error)' }}>{error}</span>}
      <Bar left={note && <button type="button" style={{ ...ui.textBtn, color: 'var(--color-error)', padding: 0 }} onClick={remove}>Delete note</button>}>
        <button type="button" style={ui.ghostBtn} onClick={onClose}>Cancel</button>
        <button type="button" style={ui.primaryBtn} onClick={save}>{note ? 'Save' : found.some(f => f.on) ? `Add note and ${found.filter(f => f.on).length} ${found.filter(f => f.on).length === 1 ? 'task' : 'tasks'}` : 'Add note'}</button>
      </Bar>
    </div>
  );
}

function Bar({ children, left }: { children: ReactNode; left?: ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 14, borderTop: '1px solid var(--color-border-subtle)' }}>
      <span style={{ flex: 1 }}>{left}</span>
      {children}
    </div>
  );
}
