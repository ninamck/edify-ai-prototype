'use client';

import Link from 'next/link';
import { useId, useMemo, useState, type ReactNode } from 'react';
import { Mic, X } from 'lucide-react';
import DrawerShell from '@/components/ScheduledReports/DrawerShell';
import * as ui from '@/components/Pret/supportCentreUi';
import {
  CHECKLISTS, DAYS, ROLES, SCREENS, SMARTS, TOMORROW, areaOf, blankTask, everyLabel, hm, kindLabel, listOf, newId, rolesIn, rolesText, siteOf, slotsAt, smartsOf, taskSites, toMin, whenLabel, whereLabel, workflowOf,
  type Anchor, type AreaId, type Every, type Kind, type Moment, type RoleId, type Setup, type Task, type Viewer, type WorkflowId,
} from './data';
import { Check, Choice, Field, infoLine, meta, sub, textarea } from './ui';
import { DAILY_TASK_SEED } from './parseDailyTask';

export type TaskDrawerMode =
  | { kind: 'add'; workflow?: WorkflowId; role?: RoleId; preset?: Moment }
  | { kind: 'edit'; taskId: string; workflow?: WorkflowId; moment?: number };

export const ANCHORS: { id: Anchor; label: string }[] = [
  { id: 'opening', label: 'Shop opening' },
  { id: 'shift', label: 'Start of shift' },
  { id: 'clock', label: 'A set time' },
  { id: 'hub', label: 'Each hub run' },
  { id: 'rush', label: 'Lunch rush' },
  { id: 'handover', label: 'Handover' },
  { id: 'cutoff', label: 'Order cut-off' },
  { id: 'close', label: 'Close' },
];
export const OFFSETS = [0, -10, -15, -20, -30, -45, -60, -120, 15, 30, 45, 60, 120];
export const offsetLabel = (o: number) => (o === 0 ? 'At the time' : `${Math.abs(o) >= 60 ? `${Math.abs(o) / 60} ${Math.abs(o) === 60 ? 'hour' : 'hours'}` : `${Math.abs(o)} min`} ${o < 0 ? 'before' : 'after'}`);
export const KINDS: { id: Kind; label: string }[] = [
  { id: 'edify', label: 'Opens Edify' },
  { id: 'checklist', label: 'Checklist' },
  { id: 'read', label: 'Read and confirm' },
];
/** Times an area manager can't move: they follow the rota or the delivery. */
const FIXED: Anchor[] = ['hub', 'shift', 'handover'];
export const lockedFor = (t: Task, moment = 0) => t.required || t.smarts === 'watch' || FIXED.includes(t.times[moment]?.anchor);

type Edit = (fn: (s: Setup) => Setup) => void;

export default function TaskDrawer({ mode, setup, viewer, edit, onClose }: { mode: TaskDrawerMode | null; setup: Setup; viewer: Viewer; edit: Edit; onClose: () => void }) {
  return (
    <DrawerShell open={!!mode} onClose={onClose} title={titleFor(mode, setup, viewer)} width={500}>
      {mode && <Body key={JSON.stringify(mode)} mode={mode} setup={setup} viewer={viewer} edit={edit} onClose={onClose} />}
    </DrawerShell>
  );
}

function titleFor(mode: TaskDrawerMode | null, setup: Setup, viewer: Viewer) {
  if (!mode) return '';
  if (mode.kind === 'add') return viewer === 'hq' ? (mode.workflow ? `Add a task to the ${workflowOf(setup, mode.workflow)?.name.toLowerCase() ?? 'workflow'}` : 'New task') : 'Add a task for my shops';
  const t = setup.tasks.find(x => x.id === mode.taskId);
  if (viewer !== 'hq' && t && !t.area) return `Change the time: ${t.title}`;
  return t?.title ? `Edit ${t.title}` : 'Edit task';
}

type BodyProps = { mode: TaskDrawerMode; setup: Setup; viewer: Viewer; edit: Edit; onClose: () => void };

function Body(props: BodyProps) {
  const { mode, setup, viewer } = props;
  const existing = mode.kind === 'edit' ? setup.tasks.find(t => t.id === mode.taskId) : undefined;
  if (viewer !== 'hq' && existing && !existing.area) return <TimeChange task={existing} moment={mode.kind === 'edit' ? mode.moment ?? 0 : 0} area={viewer} setup={setup} edit={props.edit} onClose={props.onClose} />;
  return <LibraryOrNew {...props} existing={existing} />;
}

function Footer({ children, left }: { children: ReactNode; left?: ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 14, borderTop: '1px solid var(--color-border-subtle)', marginTop: 4 }}>
      <span style={{ flex: 1 }}>{left}</span>
      {children}
    </div>
  );
}

function LibraryOrNew({ mode, setup, viewer, edit, onClose, existing }: BodyProps & { existing?: Task }) {
  const w = mode.workflow;
  const role = mode.kind === 'add' ? mode.role : undefined;
  const canPick = mode.kind === 'add' && !!w && viewer === 'hq';
  const library = canPick ? setup.tasks.filter(t => !t.area && (role ? t.workflows.includes(w!) && !t.roles.includes(role) : !t.workflows.includes(w!))) : [];
  const wf = w ? workflowOf(setup, w) : undefined;
  // The library is shop and hub tasks, so a Support Centre workflow starts on a new task.
  const [source, setSource] = useState<'library' | 'new'>(canPick && library.length && wf?.place !== 'support-centre' ? 'library' : 'new');
  const [picked, setPicked] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const add = () => {
    if (!picked || !w) return setError('Choose a task');
    // A task nobody in this workflow does goes to everyone in it, to narrow down after.
    const rolesFor = (t: Task) => (role ? (t.roles.includes(role) ? t.roles : [...t.roles, role]) : wf && !t.roles.some(r => wf.roles.includes(r)) ? [...t.roles, ...wf.roles] : t.roles);
    edit(s => ({ ...s, tasks: s.tasks.map(t => (t.id === picked ? { ...t, workflows: t.workflows.includes(w) ? t.workflows : [...t.workflows, w], roles: rolesFor(t) } : t)) }));
    onClose();
  };

  return (
    <>
      {canPick && (
        <div style={{ padding: '14px 16px 0' }}>
          <Choice label="Where the task comes from" value={source} onChange={setSource} options={[{ id: 'library', label: 'One you already have' }, { id: 'new', label: 'New task' }]} />
        </div>
      )}
      {source === 'library' ? (
        <div style={{ padding: '14px 16px 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {library.length ? (
            <fieldset style={{ border: 'none', margin: 0, padding: 0 }}>
              <legend className="sr-only">Tasks you can add</legend>
              <ul className="row-list" style={ui.rowList}>
                {library.map(t => (
                  <li key={t.id}>
                    <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '10px 0', cursor: 'pointer' }}>
                      <input type="radio" name="library" checked={picked === t.id} onChange={() => { setPicked(t.id); setError(null); }} style={{ marginTop: 3, width: 16, height: 16, accentColor: 'var(--color-accent-active)' }} />
                      <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)' }}>{t.title}</span>
                        <span style={meta}>{listOf(t.times.map(whenLabel))} · {kindLabel(t)}</span>
                        <span style={meta}>{rolesText(t.roles)}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
          ) : (
            <p style={meta}>Every task you have is already here.</p>
          )}
          {error && <span role="alert" style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--color-error)' }}>{error}</span>}
          <Footer>
            <button type="button" style={ui.ghostBtn} onClick={onClose}>Cancel</button>
            <button type="button" style={ui.primaryBtn} onClick={add}>Add</button>
          </Footer>
        </div>
      ) : (
        <>
          {mode.kind === 'add' && viewer === 'hq' && (
            <div style={{ margin: '14px 16px 0', padding: '12px 14px', borderRadius: 12, background: 'var(--color-bg-subtle, #F4F6FA)', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span style={{ flex: '1 1 220px', display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)' }}>Quicker to say it?</span>
                <span style={meta}>Tell Edify what the task is, when and who. It fills this in for you to check.</span>
              </span>
              <Link href={`/?say=${encodeURIComponent(DAILY_TASK_SEED)}`} style={{ ...ui.ghostBtn, display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none' }}>
                <Mic size={15} aria-hidden /> Say or type it in Command Centre
              </Link>
            </div>
          )}
          <TaskForm mode={mode} existing={existing} setup={setup} viewer={viewer} edit={edit} onClose={onClose} />
        </>
      )}
    </>
  );
}

function TaskForm({ mode, existing, setup, viewer, edit, onClose }: BodyProps & { existing?: Task }) {
  const id = useId();
  const hq = viewer === 'hq';
  const area = hq ? null : areaOf(viewer as AreaId);
  const [t, setT] = useState<Task>(() => {
    if (existing) return existing;
    const preset = mode.kind === 'add' ? mode : null;
    return blankTask({
      ...(preset?.preset ? { times: [preset.preset] } : null),
      ...(preset?.workflow ? { workflows: [preset.workflow] } : null),
      ...(preset?.role ? { roles: [preset.role] } : preset?.workflow && workflowOf(setup, preset.workflow)?.roles.length === 1 ? { roles: workflowOf(setup, preset.workflow)!.roles } : null),
      ...(area ? { area: { id: area.id, sites: [...area.sites] }, workflows: ['shop', 'hub'] } : null),
    });
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (patch: Partial<Task>) => {
    setT(prev => ({ ...prev, ...patch }));
    const keys = Object.keys(patch).map(k => (k === 'area' ? 'sites' : k));
    setErrors(prev => Object.fromEntries(Object.entries(prev).filter(([k]) => !keys.includes(k))));
  };
  const setTime = (i: number, patch: Partial<Moment>) => set({ times: t.times.map((m, j) => (j === i ? { ...m, ...patch } : m)) });
  const moves = existing ? setup.moves.filter(m => m.taskId === existing.id) : [];
  const reachable = t.area ? areaOf(t.area.id).sites.filter(sid => t.workflows.some(w => workflowOf(setup, w)?.place === siteOf(sid).place)) : [];
  const roleOptions = ROLES.filter(r => t.workflows.some(w => { const wf = workflowOf(setup, w); return !!wf && rolesIn(setup, wf).some(x => x.id === r.id); }) || t.roles.includes(r.id));

  const save = () => {
    const e: Record<string, string> = {};
    const sites = t.area ? t.area.sites.filter(sid => reachable.includes(sid)) : [];
    if (!t.title.trim()) e.title = 'Give the task a name';
    if (!t.workflows.length) e.workflows = 'Put it in at least one workflow';
    if (!t.roles.length) e.roles = 'Choose who does it';
    if (t.kind === 'read' && !t.body?.trim()) e.body = 'Say what they read';
    if (t.area && !sites.length) e.sites = 'Choose at least one shop';
    setErrors(e);
    if (Object.keys(e).length) return;
    const clean: Task = { ...t, title: t.title.trim(), required: t.required || t.foodSafety, ...(t.area ? { area: { ...t.area, sites } } : null), ...(t.kind === 'checklist' ? { steps: CHECKLISTS.find(c => c.name === t.checklist)?.steps ?? t.steps } : null) };
    edit(s => ({ ...s, tasks: existing ? s.tasks.map(x => (x.id === clean.id ? clean : x)) : [...s.tasks, clean] }));
    onClose();
  };
  const offWorkflow = mode.workflow && t.workflows.length > 1 ? mode.workflow : null;
  const remove = () => {
    edit(s => ({
      ...s,
      tasks: offWorkflow ? s.tasks.map(x => (x.id === t.id ? { ...x, workflows: x.workflows.filter(w => w !== offWorkflow) } : x)) : s.tasks.filter(x => x.id !== t.id),
      moves: offWorkflow ? s.moves : s.moves.filter(m => m.taskId !== t.id),
    }));
    onClose();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: 16 }}>
      <Field label="Name" htmlFor={`${id}-title`} error={errors.title}>
        <input id={`${id}-title`} style={ui.input} value={t.title} onChange={e => set({ title: e.target.value })} aria-invalid={!!errors.title} />
      </Field>

      <Field label="Type">
        <Choice label="Type" value={t.kind} onChange={kind => set({ kind, ...(kind === 'checklist' && !t.checklist ? { checklist: CHECKLISTS[0].name, steps: CHECKLISTS[0].steps } : null), ...(kind === 'edify' && !t.screen ? { screen: SCREENS[0].id } : null) })} options={KINDS} />
      </Field>
      {t.kind === 'edify' && (
        <Field label="Screen it opens" htmlFor={`${id}-screen`}>
          <select id={`${id}-screen`} style={ui.input} value={t.screen} onChange={e => set({ screen: e.target.value })}>
            {SCREENS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </Field>
      )}
      {t.kind === 'checklist' && (
        <Field label="Checklist" htmlFor={`${id}-checklist`}>
          <select id={`${id}-checklist`} style={ui.input} value={t.checklist} onChange={e => { const c = CHECKLISTS.find(x => x.name === e.target.value)!; set({ checklist: c.name, steps: c.steps, foodSafety: t.foodSafety || !!c.foodSafety }); }}>
            {CHECKLISTS.map(c => <option key={c.name} value={c.name}>{c.name}, {c.steps} steps</option>)}
          </select>
        </Field>
      )}
      {t.kind === 'read' && (
        <Field label="What they read" htmlFor={`${id}-body`} error={errors.body}>
          <textarea id={`${id}-body`} style={textarea} value={t.body ?? ''} onChange={e => set({ body: e.target.value })} aria-invalid={!!errors.body} />
        </Field>
      )}

      <Field label="When">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {t.times.map((m, i) => (
            <div key={i} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) 36px', gap: 8, alignItems: 'center' }}>
              <select aria-label={`Time ${i + 1}: anchor`} style={ui.input} value={m.anchor} onChange={e => { const anchor = e.target.value as Anchor; setTime(i, { anchor, offset: anchor === 'shift' || anchor === 'clock' ? 0 : m.offset, at: anchor === 'clock' ? m.at ?? '10:00' : undefined }); }}>
                {ANCHORS.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}
              </select>
              {m.anchor === 'clock' ? (
                <input aria-label={`Time ${i + 1}: time`} type="time" step={900} style={ui.input} value={m.at ?? '10:00'} onChange={e => setTime(i, { at: e.target.value })} />
              ) : m.anchor !== 'shift' ? (
                <select aria-label={`Time ${i + 1}: before or after`} style={ui.input} value={m.offset} onChange={e => setTime(i, { offset: Number(e.target.value) })}>
                  {OFFSETS.map(o => <option key={o} value={o}>{offsetLabel(o)}</option>)}
                </select>
              ) : <span />}
              {t.times.length > 1 ? (
                <button type="button" aria-label={`Remove time ${i + 1}`} onClick={() => set({ times: t.times.filter((_, j) => j !== i) })} style={{ width: 36, height: 36, border: 'none', background: 'transparent', color: sub, cursor: 'pointer', borderRadius: 8, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><X size={16} /></button>
              ) : <span />}
            </div>
          ))}
          <button type="button" style={{ ...ui.textBtn, alignSelf: 'flex-start', padding: 0, margin: 0, minHeight: 32 }} onClick={() => set({ times: [...t.times, { anchor: 'close', offset: -30 }] })}>Add another time</button>
        </div>
      </Field>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Field label="How often" htmlFor={`${id}-every`}>
          <select id={`${id}-every`} style={ui.input} value={t.every} onChange={e => { const every = e.target.value as Every; set({ every, onceOn: every === 'once' ? t.onceOn ?? TOMORROW : undefined }); }}>
            <option value="day">Every day</option>
            <option value="weekdays">Weekdays</option>
            <option value="once">Once</option>
          </select>
        </Field>
        {t.every === 'once' && (
          <Field label="Day" htmlFor={`${id}-once`}>
            <select id={`${id}-once`} style={ui.input} value={t.onceOn} onChange={e => set({ onceOn: e.target.value })}>
              {DAYS.slice(1).map(d => <option key={d.iso} value={d.iso}>{d.label}</option>)}
            </select>
          </Field>
        )}
      </div>

      {hq ? (
        <Field label="In these workflows" error={errors.workflows}>
          <div>
            {setup.workflows.map(w => (
              <Check key={w.id} checked={t.workflows.includes(w.id)} onChange={on => set({ workflows: on ? [...t.workflows, w.id] : t.workflows.filter(x => x !== w.id) })}>{w.name}</Check>
            ))}
            {t.where !== 'all' && <span style={meta}>Only at {whereLabel(t.where).toLowerCase()}</span>}
          </div>
        </Field>
      ) : (
        <Field label="Shops" error={errors.sites}>
          <div>
            {reachable.map(sid => (
              <Check key={sid} checked={t.area!.sites.includes(sid)} onChange={on => set({ area: { ...t.area!, sites: on ? [...t.area!.sites, sid] : t.area!.sites.filter(x => x !== sid) } })}>{siteOf(sid).name}</Check>
            ))}
          </div>
        </Field>
      )}

      <Field label="Who does it" error={errors.roles}>
        <div>
          {roleOptions.map(r => (
            <Check key={r.id} checked={t.roles.includes(r.id)} onChange={on => set({ roles: on ? [...t.roles, r.id] : t.roles.filter(x => x !== r.id) })}>{r.name}</Check>
          ))}
        </div>
      </Field>

      <Field label="Edify’s part">
        <Choice label="Edify’s part" value={t.smarts} onChange={smarts => set({ smarts })} options={SMARTS.map(s => ({ id: s.id, label: s.label }))} />
        <span style={meta}>{smartsOf(t.smarts).line}</span>
      </Field>

      {hq && (
        <Field label="Rules">
          <div>
            <Check checked={t.foodSafety} onChange={foodSafety => set({ foodSafety, required: foodSafety || t.required })}>Food safety check</Check>
            <Check checked={t.required || t.foodSafety} disabled={t.foodSafety} onChange={required => set({ required })}>
              Required
              <span style={{ display: 'block', ...meta }}>{t.foodSafety ? 'Food safety checks are always required' : 'Area managers can’t move or remove it'}</span>
            </Check>
          </div>
        </Field>
      )}

      {hq && moves.length > 0 && (
        <Field label="Changed by area managers">
          <ul className="row-list" style={ui.rowList}>
            {moves.map(m => (
              <li key={m.id} style={ui.listRow}>
                <span style={infoLine}>{areaOf(m.area).manager} moved it to {m.at} at {listOf(m.sites.map(sid => siteOf(sid).name))}</span>
                <button type="button" style={ui.textBtn} onClick={() => edit(s => ({ ...s, moves: s.moves.filter(x => x.id !== m.id) }))}>Put back</button>
              </li>
            ))}
          </ul>
        </Field>
      )}

      <Footer left={existing && (
        <button type="button" style={{ ...ui.textBtn, color: 'var(--color-error)', padding: 0 }} onClick={remove}>
          {offWorkflow ? `Remove from the ${workflowOf(setup, offWorkflow)?.name.toLowerCase() ?? 'workflow'}` : 'Delete task'}
        </button>
      )}>
        <button type="button" style={ui.ghostBtn} onClick={onClose}>Cancel</button>
        <button type="button" style={ui.primaryBtn} onClick={save}>{existing ? 'Save' : 'Add task'}</button>
      </Footer>
    </div>
  );
}

/** An area manager moves one of a head office task's times at some of their shops. */
function TimeChange({ task, moment, area, setup, edit, onClose }: { task: Task; moment: number; area: AreaId; setup: Setup; edit: Edit; onClose: () => void }) {
  const id = useId();
  const mine = useMemo(() => taskSites(setup, task).filter(s => areaOf(area).sites.includes(s.id)), [setup, task, area]);
  const existing = setup.moves.find(m => m.taskId === task.id && m.moment === moment && m.area === area);
  const hqSlot = (siteId: string) => slotsAt({ ...setup, moves: [] }, task, mine.find(x => x.id === siteId)!, toMin('06:00')).find(s => s.moment === moment);
  const [at, setAt] = useState(existing?.at ?? (mine[0] ? hm(hqSlot(mine[0].id)?.time ?? toMin('10:00')) : '10:00'));
  const [sites, setSites] = useState<string[]>(existing?.sites ?? mine.map(s => s.id));
  const [error, setError] = useState<string | null>(null);

  if (lockedFor(task, moment)) {
    return (
      <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <p style={{ margin: 0, fontSize: 13.5, color: 'var(--color-text-primary)' }}>{task.required ? 'Head office made this task required, so its time can’t change.' : task.smarts === 'watch' ? 'Edify watches this one, so there’s no time to change.' : 'This time follows the rota or the delivery, so it can’t be set by hand.'}</p>
        <Footer><button type="button" style={ui.ghostBtn} onClick={onClose}>Close</button></Footer>
      </div>
    );
  }

  const save = () => {
    if (!sites.length) return setError('Choose at least one shop');
    edit(s => ({ ...s, moves: [...s.moves.filter(m => !(m.taskId === task.id && m.moment === moment && m.area === area)), { id: existing?.id ?? newId('m'), taskId: task.id, moment, area, sites, at }] }));
    onClose();
  };
  const reset = () => { edit(s => ({ ...s, moves: s.moves.filter(m => !(m.taskId === task.id && m.moment === moment && m.area === area)) })); onClose(); };

  return (
    <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={meta}>Head office time: {whenLabel(task.times[moment])}, {everyLabel(task).toLowerCase()}</span>
        <span style={meta}>{kindLabel(task)}</span>
      </div>
      <Field label="New time" htmlFor={`${id}-at`}>
        <input id={`${id}-at`} type="time" step={900} style={{ ...ui.input, maxWidth: 160 }} value={at} onChange={e => setAt(e.target.value)} />
      </Field>
      <Field label="At these shops" error={error ?? undefined}>
        <div>
          {mine.map(s => (
            <Check key={s.id} checked={sites.includes(s.id)} onChange={on => { setError(null); setSites(on ? [...sites, s.id] : sites.filter(x => x !== s.id)); }}>
              {s.name}
              <span style={{ display: 'block', fontSize: 12.5, color: sub }}>Now {hqSlot(s.id) ? hm(hqSlot(s.id)!.time) : whenLabel(task.times[moment])}</span>
            </Check>
          ))}
        </div>
      </Field>
      <Footer left={existing && <button type="button" style={{ ...ui.textBtn, padding: 0 }} onClick={reset}>Use head office time</button>}>
        <button type="button" style={ui.ghostBtn} onClick={onClose}>Cancel</button>
        <button type="button" style={ui.primaryBtn} onClick={save}>Save</button>
      </Footer>
    </div>
  );
}
