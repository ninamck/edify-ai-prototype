'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AlertTriangle, Check, ChevronDown, ChevronUp, Lock, Pencil } from 'lucide-react';
import EdifyMark from '@/components/EdifyMark/EdifyMark';
import * as ui from '@/components/Pret/supportCentreUi';
import {
  DAYS, TOMORROW, WIDGETS, areaOf, isOn, roleOf, ruleOn, setSetting, setWidgets, watchesFor, widgetsFor, dayFor, everyLabel, gapsOf, hm, kindLabel, listOf, lowerFirst, peopleIn, phasesFor, readContext, rolesIn, rolesText, siteOf, slotsAt, smartsOf, taskSites, toMin, viewerSites, whenLabel, whereLabel, workflowFor, workflowOf, workflowProblems, workflowTasks,
  type Moment, type Phase, type Problem, type RoleId, type Setup, type Site, type Task, type Workflow, type WorkflowId,
} from './data';
import Frame, { type Ctx } from './Frame';
import { useDayPlans } from './store';
import { lockedFor } from './TaskDrawer';
import { Choice, Switch, flag, infoLine, meta, sectionHead, sub, textarea, useNarrow } from './ui';

const pencil = { border: 'none', background: 'transparent', cursor: 'pointer', width: 44, height: 44, margin: '-6px -10px -6px 0', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: sub, borderRadius: 8, flexShrink: 0 } as const;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const alsoLabel = (m: Moment) => { const l = whenLabel(m); return /^\d\d:\d\d$/.test(l) ? `at ${l}` : lowerFirst(l); };

const noop = () => () => {};

export default function WorkflowView({ workflowId }: { workflowId: string }) {
  const { draft } = useDayPlans();
  // Saved plans load after the first render, so a workflow made in this browser isn't "not found" for a moment.
  const loaded = useSyncExternalStore(noop, () => true, () => false);
  const w = workflowOf(draft, workflowId);
  if (!loaded) return null;
  if (!w) {
    return (
      <Frame title="Workflow not found" back>
        {() => <p style={meta}>There&apos;s no workflow called &ldquo;{workflowId}&rdquo;.</p>}
      </Frame>
    );
  }
  return <Frame title={w.name} back>{ctx => <Body w={w} ctx={ctx} />}</Frame>;
}

type Row = { task: Task; moment: number; time: number };

function Body({ w: wf, ctx: frame }: { w: Workflow; ctx: Ctx }) {
  const narrow = useNarrow(1000);
  const { setup, viewer } = frame;
  const w = wf.id;
  const ctx: Ctx = { ...frame, canAdjust: viewer === 'hq' || ruleOn(setup, w, 'r-areas') };
  const [role, setRole] = useState<RoleId | 'all'>('all');
  const sites = viewerSites(setup, w, viewer);
  const roles = rolesIn(setup, wf);
  const phases = phasesFor(wf.place);
  const tasks = workflowTasks(setup, w, viewer).filter(t => role === 'all' || t.roles.includes(role));
  const problems = workflowProblems(setup, w, viewer).filter(p => tasks.some(t => t.id === p.taskId));
  const gaps = gapsOf(setup, problems);
  const notes = setup.notes.filter(n => (role === 'all' ? roles.some(r => n.perRole[r.id]) : n.perRole[role]) && (!n.until || n.until >= TOMORROW));

  const refSite = (t: Task): Site | undefined => sites.find(s => taskSites(setup, t).includes(s));
  const rows: (Row & { phase: Phase })[] = tasks.flatMap(t => t.times.map((_, i) => {
    const s = refSite(t);
    const slot = s ? slotsAt(setup, t, s, s.open).find(x => x.moment === i) : undefined;
    return { task: t, moment: i, time: slot?.time ?? 0, phase: slot?.phase ?? 'day' };
  }));
  const rowsIn = (phase: Phase): Row[] => rows.filter(r => r.phase === phase).sort((a, b) => a.time - b.time);
  const empty = tasks.length === 0;

  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <p style={{ ...meta, margin: 0, fontSize: 13 }}>{listOf(sites.map(s => s.name))}</p>
          {viewer === 'hq' && !wf.builtIn && <DeleteWorkflow wf={wf} ctx={ctx} />}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12.5, fontWeight: 700, color: sub }}>Show</span>
          <Choice label="Show tasks for" value={role} onChange={setRole} options={[{ id: 'all' as const, label: 'Everyone' }, ...roles.map(r => ({ id: r.id, label: r.name }))]} />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: narrow ? '1fr' : 'minmax(0, 1fr) 360px', gap: 16, alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
        <HowItWorks w={w} role={role} ctx={ctx} />
        {viewer === 'hq' && wf.place !== 'support-centre' && <Widgets wf={wf} roles={roles.filter(r => role === 'all' || r.id === role)} ctx={ctx} />}
        <section style={ui.card} aria-label={`${wf.name} tasks`}>
          {empty && (
            <p style={{ ...meta, margin: 0, fontSize: 13.5 }}>
              No tasks yet. {ctx.canAdjust ? 'Use Add on any part of the day below, for a new task or one you already have.' : 'Head office hasn’t added any.'}
            </p>
          )}
          {gaps.length > 0 && (
            <div role="note" style={{ background: 'var(--color-warning-light)', border: '1px solid var(--color-warning-border)', borderRadius: 10, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text-primary)' }}>Gaps in tomorrow’s rota</span>
              {gaps.map(g => <span key={g.key} style={{ fontSize: 13, lineHeight: 1.45, color: 'var(--color-text-primary)' }}>{g.text}. {g.why}.</span>)}
            </div>
          )}

          {(notes.length > 0 || viewer === 'hq') && (
            <Section
              title="From head office"
              action={viewer === 'hq' && <button type="button" style={{ ...ui.textBtn, minHeight: 32, margin: 0 }} onClick={() => ctx.openNote({ kind: 'add' })}>Add a note</button>}
            >
              {!notes.length && <li style={{ ...meta, padding: '10px 0' }}>No notes. Add one when shops need to know something.</li>}
              {notes.map(n => (
                <li key={n.id} style={{ ...ui.listRow, alignItems: 'flex-start' }}>
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                    <span style={{ fontSize: 14, fontWeight: 700 }}>{n.title}</span>
                    <span style={{ fontSize: 13, lineHeight: 1.5 }}>{role === 'all' ? `For the ${rolesText((Object.keys(n.perRole) as RoleId[]).filter(r => roles.some(x => x.id === r)), 'and')}` : n.perRole[role]}</span>
                  </span>
                  {viewer === 'hq' && <button type="button" style={pencil} aria-label={`Edit ${n.title}`} onClick={() => ctx.openNote({ kind: 'edit', noteId: n.id })}><Pencil size={16} /></button>}
                </li>
              ))}
            </Section>
          )}

          {phases.map(phase => {
            const rows = rowsIn(phase.id);
            if (!rows.length && !ctx.canAdjust) return null;
            return (
              <Section
                key={phase.id}
                title={phase.label}
                action={ctx.canAdjust && (
                  <button type="button" style={{ ...ui.textBtn, minHeight: 32, margin: 0 }} aria-label={`Add a task to ${phase.label.toLowerCase()}`} onClick={() => ctx.openTask({ kind: 'add', workflow: w, role: role === 'all' ? undefined : role, preset: phase.add })}>
                    Add
                  </button>
                )}
              >
                {rows.map(r => <TaskRow key={`${r.task.id}-${r.moment}`} row={r} w={w} ctx={ctx} problems={problems.filter(p => p.taskId === r.task.id && p.moment === r.moment)} />)}
              </Section>
            );
          })}

        </section>
        {viewer === 'hq' && <Settings wf={wf} ctx={ctx} />}
        </div>
        <Preview key={role} w={w} role={role === 'all' ? undefined : role} ctx={ctx} sticky={!narrow} />
      </div>
    </>
  );
}

/** People on a deleted workflow go back to the one they followed before. */
function DeleteWorkflow({ wf, ctx }: { wf: Workflow; ctx: Ctx }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const rest = { ...ctx.setup, workflows: ctx.setup.workflows.filter(x => x.id !== wf.id) };
  const back = Array.from(new Set(wf.roles.map(r => workflowFor(rest, r, wf.place)?.name).filter((n): n is string => !!n)));
  const remove = () => {
    ctx.edit(s => ({
      ...s,
      workflows: s.workflows.filter(x => x.id !== wf.id),
      tasks: s.tasks.map(t => ({ ...t, workflows: t.workflows.filter(x => x !== wf.id) })).filter(t => t.workflows.length),
    }));
    router.push('/checklists/day-plans');
  };
  if (!asking) return <button type="button" style={{ ...ui.textBtn, minHeight: 32, margin: 0, color: 'var(--color-error)' }} onClick={() => setAsking(true)}>Delete workflow</button>;
  return (
    <span role="group" aria-label={`Delete ${wf.name}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      <span style={{ fontSize: 13, fontWeight: 600 }}>{back.length ? `Its people go back to the ${listOf(back.map(n => n.toLowerCase()))}.` : 'Its people will have no day plan.'}</span>
      <button type="button" style={ui.ghostBtn} onClick={() => setAsking(false)}>Keep it</button>
      <button type="button" style={{ ...ui.primaryBtn, background: 'var(--color-error)' }} onClick={remove}>Delete</button>
    </span>
  );
}

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} style={{ display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 32, paddingTop: 4 }}>
        <h3 id={id} style={sectionHead}>{title}</h3>
        {action}
      </div>
      <ul className="row-list" style={ui.rowList}>{children}</ul>
    </div>
  );
}

function TaskRow({ row, w, ctx, problems }: { row: Row; w: WorkflowId; ctx: Ctx; problems: Problem[] }) {
  const { task: t, moment } = row;
  const { setup, live, viewer, mySites } = ctx;
  const m = t.times[moment];
  const was = live.tasks.find(x => x.id === t.id);
  const status = !was ? 'New, not published' : JSON.stringify(was) !== JSON.stringify(t) ? 'Changed, not published' : null;
  const here = viewerSites(setup, w, viewer).map(s => s.id);
  const moves = setup.moves
    .filter(x => x.taskId === t.id && x.moment === moment && (!mySites || x.area === viewer))
    .map(x => ({ ...x, sites: x.sites.filter(id => here.includes(id)) }))
    .filter(x => x.sites.length);
  const site = viewerSites(setup, w, viewer).find(s => taskSites(setup, t).includes(s) && !moves.some(x => x.sites.includes(s.id)));
  const rush = site ? slotsAt(setup, t, site, toMin('06:00')).find(s => s.moment === moment && s.moved) : undefined;
  const wf = workflowOf(setup, w);
  const who = rolesText(t.roles.filter(r => !!wf && rolesIn(setup, wf).some(x => x.id === r)));
  const others = t.times.filter((_, i) => i !== moment);
  const hqTask = !t.area;
  const locked = viewer !== 'hq' && hqTask && lockedFor(t, moment);
  const gapSites = Array.from(new Set(problems.map(p => p.site)));

  return (
    <li style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '11px 0' }}>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)' }}>{t.title}</span>
          {t.required && <span style={{ ...ui.pill('reporting'), fontSize: 11.5, padding: '1px 8px', display: 'inline-flex', alignItems: 'center', gap: 4 }}>{locked && <Lock size={11} aria-hidden />}{t.foodSafety ? 'Food safety' : 'Required'}</span>}
        </span>
        <span style={meta}>{[whenLabel(m), t.every !== 'day' && everyLabel(t), kindLabel(t), t.where !== 'all' && whereLabel(t.where)].filter(Boolean).join(' · ')}</span>
        <span style={meta}>{cap(who)}{others.length > 0 && ` · Also ${others.map(alsoLabel).join(' and ')}`}</span>
        {t.smarts !== 'you' && <span style={{ ...meta, display: 'inline-flex', alignItems: 'center', gap: 6 }}><EdifyMark size={12} color="currentColor" />{smartsOf(t.smarts).label}</span>}
        {t.detail && <span style={meta}>{t.detail}</span>}
        {status && <span style={infoLine}>{status}</span>}
        {t.area && <span style={infoLine}>Added by {areaOf(t.area.id).manager} for {listOf(t.area.sites.map(id => siteOf(id).name))}</span>}
        {moves.map(x => <span key={x.id} style={infoLine}>{viewer === 'hq' ? `${areaOf(x.area).manager} moved it to ${x.at}` : `You moved it to ${x.at}`} at {listOf(x.sites.map(id => siteOf(id).name))}</span>)}
        {rush && <span style={infoLine}>Edify does it at {hm(rush.time)} to keep the lunch rush clear</span>}
        {gapSites.length > 0 && <span style={flag}>No one to do it at {listOf(gapSites)}</span>}
      </span>
      {locked || !ctx.canAdjust ? null : viewer !== 'hq' && hqTask ? (
        <button type="button" style={{ ...ui.textBtn, minHeight: 32, margin: 0 }} aria-label={`Change the time of ${t.title}`} onClick={() => ctx.openTask({ kind: 'edit', taskId: t.id, workflow: w, moment })}>Change time</button>
      ) : (
        <button type="button" style={pencil} aria-label={`Edit ${t.title}`} onClick={() => ctx.openTask({ kind: 'edit', taskId: t.id, workflow: w, moment })}><Pencil size={16} /></button>
      )}
    </li>
  );
}

/** Head office's own words for how this workflow's day runs, and what Edify takes from them. */
function HowItWorks({ w, role, ctx }: { w: WorkflowId; role: RoleId | 'all'; ctx: Ctx }) {
  const id = useId();
  const hq = ctx.viewer === 'hq';
  const text = ctx.setup.context[w] ?? '';
  const [readFor, setReadFor] = useState(text);
  useEffect(() => {
    const t = setTimeout(() => setReadFor(text), 800);
    return () => clearTimeout(t);
  }, [text]);
  const reading = readFor !== text;
  const readings = useMemo(() => readContext(readFor, w).filter(r => hq || r.text), [readFor, w, hq]);
  const [toneOpen, setToneOpen] = useState(false);
  const wf = workflowOf(ctx.setup, w);
  const toneRoles = (wf ? rolesIn(ctx.setup, wf) : []).filter(r => role === 'all' || r.id === role);
  const toneLabel = toneRoles.length === 1 ? `How Edify talks to the ${toneRoles[0].name.toLowerCase()}` : 'How Edify talks to each role';

  return (
    <section style={ui.card} aria-labelledby={`${id}-h`}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h2 id={`${id}-h`} style={ui.h2}>How this plan works</h2>
        <p style={{ ...meta, margin: 0 }}>{hq ? 'How a good day runs, in your own words. Edify plans every day around it.' : 'Head office’s words. Edify plans every day around them.'}</p>
      </div>
      {hq ? (
        <>
          <label htmlFor={`${id}-t`} className="sr-only">How this plan works</label>
          <textarea id={`${id}-t`} rows={3} style={{ ...textarea, width: '100%', boxSizing: 'border-box' }} value={text} onChange={e => { const v = e.target.value; ctx.edit(s => ({ ...s, context: { ...s.context, [w]: v } })); }} />
        </>
      ) : (
        <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55 }}>{text}</p>
      )}

      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <h3 style={{ ...sectionHead, display: 'flex', alignItems: 'center', gap: 6 }} aria-live="polite">
          <EdifyMark size={12} color="currentColor" />{reading ? 'Edify is reading…' : 'Edify reads this as'}
        </h3>
        <ul className="row-list" style={{ ...ui.rowList, opacity: reading ? 0.55 : 1, transition: 'opacity 150ms ease' }}>
          {readings.map(r => {
            const rule = r.rule ? { on: ruleOn(ctx.setup, w, r.rule) } : undefined;
            return (
              <li key={r.sentence} style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '10px 0' }}>
                <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                  {r.text ? (
                    <span style={{ fontSize: 13.5, fontWeight: 600, lineHeight: 1.45 }}>{r.text}</span>
                  ) : (
                    <span style={{ fontSize: 13.5, fontWeight: 700, lineHeight: 1.45, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <AlertTriangle size={15} aria-hidden color="var(--color-warning)" />Edify can’t plan around this yet
                    </span>
                  )}
                  <span style={meta}>
                    From “{r.sentence}”
                    {rule && hq && <> · <a href="#wf-settings-h" style={{ fontWeight: 700, color: 'var(--color-text-primary)', textDecoration: 'underline' }}>See the rule<span className="sr-only"> for “{r.sentence}”</span></a></>}
                  </span>
                  {rule && !rule.on && <span style={flag}>The rule is off in this workflow’s settings, so Edify won’t do this</span>}
                </span>
                {hq && !r.text && (
                  <button type="button" style={{ ...ui.textBtn, minHeight: 32, margin: 0, whiteSpace: 'nowrap' }} onClick={() => ctx.openNote({ kind: 'add', body: r.sentence })}>
                    Make it a note
                  </button>
                )}
              </li>
            );
          })}
          {!readings.length && <li style={{ ...meta, padding: '10px 0' }}>{hq ? 'Write a sentence or two and Edify shows what it takes from them.' : 'Head office hasn’t written anything yet.'}</li>}
        </ul>
      </div>

      {hq && toneRoles.length > 0 && (
        <div style={{ borderTop: '1px solid var(--color-border-subtle)' }}>
          <button type="button" aria-expanded={toneOpen} aria-controls={`${id}-tone`} onClick={() => setToneOpen(!toneOpen)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', minHeight: 44, border: 'none', background: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13.5, fontWeight: 700, color: 'var(--color-text-primary)' }}>
            {toneLabel}
            {toneOpen ? <ChevronUp size={16} aria-hidden color={sub} /> : <ChevronDown size={16} aria-hidden color={sub} />}
          </button>
          {toneOpen && (
            <div id={`${id}-tone`} style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingBottom: 4 }}>
              {toneRoles.map(r => (
                <div key={r.id} style={ui.field}>
                  <label htmlFor={`${id}-${r.id}`} style={ui.fieldLabel}>{r.name}</label>
                  <textarea id={`${id}-${r.id}`} rows={2} style={{ ...textarea, minHeight: 60, width: '100%', boxSizing: 'border-box' }} value={ctx.setup.briefs[r.id] ?? ''} onChange={e => { const v = e.target.value; ctx.edit(s => ({ ...s, briefs: { ...s.briefs, [r.id]: v } })); }} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** The tiles at the top of each role's day plan. Head office picks them per workflow. */
function Widgets({ wf, roles, ctx }: { wf: Workflow; roles: { id: RoleId; name: string }[]; ctx: Ctx }) {
  const { setup, edit } = ctx;
  return (
    <section style={ui.card} aria-labelledby="wf-widgets-h">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h2 id="wf-widgets-h" style={ui.h2}>Widgets</h2>
        <p style={{ ...meta, margin: 0 }}>The numbers at the top of each person’s day plan. Tap one to show or hide it.</p>
      </div>
      {roles.map(r => {
        const chosen = widgetsFor(setup, wf.id, r.id);
        const toggle = (id: (typeof WIDGETS)[number]['id']) => edit(s => setWidgets(s, wf.id, r.id, chosen.includes(id) ? chosen.filter(x => x !== id) : [...chosen, id]));
        return (
          <div key={r.id} role="group" aria-label={`Widgets for the ${r.name.toLowerCase()}`} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h3 style={{ ...sectionHead, margin: 0 }}>{r.name} · {chosen.length} shown</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8 }}>
              {WIDGETS.map(x => {
                const on = chosen.includes(x.id);
                return (
                  <button
                    key={x.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(x.id)}
                    style={{ textAlign: 'left', fontFamily: 'inherit', cursor: 'pointer', minHeight: 76, padding: '10px 12px', borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 4, background: on ? '#fff' : 'var(--color-bg-hover)', border: on ? '2px solid var(--color-accent-active)' : '1px dashed var(--color-border)', color: 'var(--color-text-primary)' }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, width: '100%' }}>
                      <span style={{ fontSize: 13.5, fontWeight: 700 }}>{x.label}</span>
                      {on && <Check size={15} aria-hidden />}
                    </span>
                    <span style={{ fontSize: 12.5, lineHeight: 1.4, color: sub }}>{x.line}</span>
                  </button>
                );
              })}
            </div>
            {!chosen.length && <p style={{ ...meta, margin: 0 }}>No widgets. Their day plan starts with their jobs.</p>}
          </div>
        );
      })}
    </section>
  );
}

/** Head office's switches for this workflow only. Locked ones are the same everywhere. */
function Settings({ wf, ctx }: { wf: Workflow; ctx: Ctx }) {
  const { setup, edit } = ctx;
  const w = wf.id;
  const [confirming, setConfirming] = useState<string | null>(null);
  const set = (id: string, on: boolean) => edit((s: Setup) => setSetting(s, w, id, on));
  const watches = watchesFor(setup, wf);
  const always = <span style={{ ...meta, whiteSpace: 'nowrap' }}>Always on</span>;
  const row = { ...ui.listRow, minHeight: 32 };
  return (
    <section style={ui.card} aria-labelledby="wf-settings-h">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h2 id="wf-settings-h" style={ui.h2} tabIndex={-1}>Settings</h2>
        <p style={{ ...meta, margin: 0 }}>Only for the {wf.name.toLowerCase()}.</p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <h3 style={sectionHead}>What Edify reads</h3>
        <ul className="row-list" style={ui.rowList}>
          {setup.sources.map(s => {
            const on = isOn(setup, w, s);
            return (
              <li key={s.id} style={{ padding: '10px 0', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 32 }}>
                  <span style={{ fontSize: 13.5, fontWeight: 600 }}>{s.label}</span>
                  {s.locked ? always : <Switch label={s.label} on={on} onChange={v => (v || !s.offEffect ? set(s.id, v) : setConfirming(s.id))} />}
                </div>
                {confirming === s.id && (
                  <div role="group" aria-label={`Turn off ${s.label}?`} style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingBottom: 4 }}>
                    <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: 'var(--color-text-primary)' }}>{s.offEffect}</p>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="button" style={ui.ghostBtn} onClick={() => setConfirming(null)}>Keep it on</button>
                      <button type="button" style={{ ...ui.ghostBtn, color: 'var(--color-error)' }} onClick={() => { set(s.id, false); setConfirming(null); }}>Turn off</button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {watches.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <h3 style={sectionHead}>What Edify watches</h3>
          <ul className="row-list" style={ui.rowList}>
            {watches.map(x => (
              <li key={x.id} style={{ ...row, alignItems: 'flex-start' }}>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                  <span style={{ fontSize: 13.5, fontWeight: 600 }}>{x.name}</span>
                  <span style={meta}>Asks the {roleOf(x.role).name.toLowerCase()} to look when {x.when}</span>
                </span>
                <Switch label={`Watch ${x.name}`} on={isOn(setup, w, x)} onChange={v => set(x.id, v)} />
              </li>
            ))}
          </ul>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <h3 style={sectionHead}>Rules</h3>
        <ul className="row-list" style={ui.rowList}>
          {setup.rules.map(r => (
            <li key={r.id} style={row}>
              <span style={{ fontSize: 13.5, fontWeight: 600 }}>{r.text}</span>
              {r.locked ? always : <Switch label={r.text} on={isOn(setup, w, r)} onChange={v => set(r.id, v)} />}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Preview({ w, role, ctx, sticky }: { w: WorkflowId; role?: RoleId; ctx: Ctx; sticky: boolean }) {
  const id = useId();
  const people = peopleIn(ctx.setup, w, ctx.viewer, role);
  const phases = phasesFor(workflowOf(ctx.setup, w)?.place ?? 'shops');
  const [who, setWho] = useState(0);
  const [day, setDay] = useState(TOMORROW);
  const person = people[Math.min(who, people.length - 1)];
  const { lines, watching, notes } = person ? dayFor(ctx.setup, person, day) : { lines: [], watching: [], notes: [] };
  const site = person ? siteOf(person.siteId) : undefined;
  const first = person?.name.split(' ')[0];

  return (
    <section style={{ ...ui.card, ...(sticky ? { position: 'sticky', top: 16 } : null) }} aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} style={ui.h2}>Preview</h2>
      {!person || !site ? (
        <p style={meta}>No one has this role at {ctx.mySites ? 'your shops' : 'these shops'}.</p>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 3fr) minmax(0, 2fr)', gap: 10 }}>
            <div style={ui.field}>
              <label htmlFor={`${id}-p`} style={ui.fieldLabel}>Person</label>
              <select id={`${id}-p`} style={{ ...ui.input, width: '100%', minWidth: 0 }} value={who} onChange={e => setWho(Number(e.target.value))}>
                {people.map((p, i) => <option key={p.name} value={i}>{p.name}, {p.site}</option>)}
              </select>
            </div>
            <div style={ui.field}>
              <label htmlFor={`${id}-d`} style={ui.fieldLabel}>Day</label>
              <select id={`${id}-d`} style={{ ...ui.input, width: '100%', minWidth: 0 }} value={day} onChange={e => setDay(e.target.value)}>
                {DAYS.map(d => <option key={d.iso} value={d.iso}>{d.label}</option>)}
              </select>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={meta}>{person.role}, on {hm(person.shift[0])} to {hm(person.shift[1])}</span>
            <span style={meta}>{site.place === 'support-centre' ? `Office hours ${hm(site.open)} to ${hm(site.close)}` : `${site.name} opens ${hm(site.open)} · handover ${hm(site.handover)} · closes ${hm(site.close)}`}</span>
          </div>
          {site.place !== 'support-centre' && widgetsFor(ctx.setup, w, person.roleId).length > 0 && (
            <ul aria-label={`${first}'s widgets`} style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {widgetsFor(ctx.setup, w, person.roleId).map(id => (
                <li key={id} style={{ border: '1px solid var(--color-border)', borderRadius: 10, padding: '8px 10px', fontSize: 12.5, fontWeight: 700 }}>{WIDGETS.find(x => x.id === id)!.label}</li>
              ))}
            </ul>
          )}
          {notes.map(n => (
            <div key={n.id} style={{ display: 'flex', flexDirection: 'column', gap: 2, paddingBottom: 10, borderBottom: '1px solid var(--color-border-subtle)' }}>
              <span style={{ fontSize: 13, fontWeight: 700 }}>{n.title}</span>
              <span style={{ fontSize: 13, lineHeight: 1.5 }}>{n.text}</span>
            </div>
          ))}
          {lines.length ? phases.filter(p => lines.some(l => l.phase === p.id)).map(p => (
            <div key={p.id} style={{ display: 'flex', flexDirection: 'column' }}>
              <h3 style={{ ...sectionHead, paddingTop: 4 }}>{p.label}</h3>
              <ol className="row-list" style={ui.rowList} aria-label={`${first}'s tasks, ${p.label.toLowerCase()}`}>
                {lines.filter(l => l.phase === p.id).map(l => (
                  <li key={l.key} style={{ display: 'flex', gap: 12, padding: '9px 0' }}>
                    <span style={{ width: 44, flexShrink: 0, fontSize: 13, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{hm(l.time)}</span>
                    <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                      <span style={{ fontSize: 13.5, fontWeight: 600 }}>{l.title}</span>
                      <span style={meta}>{l.meta}{l.smarts !== 'you' && ` · ${smartsOf(l.smarts).short}`}</span>
                      {l.moved && <span style={infoLine}>{l.moved}</span>}
                      {l.movedBy && <span style={infoLine}>Time set by {l.movedBy}</span>}
                      {l.flag && <span style={flag}>{l.flag}</span>}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )) : (
            <p style={meta}>Nothing for {first} that day.</p>
          )}
          {watching.length > 0 && (
            <p style={{ ...meta, display: 'flex', gap: 6, alignItems: 'flex-start' }}><EdifyMark size={12} color="currentColor" /><span>Edify watches {listOf(watching.map(x => x.charAt(0).toLowerCase() + x.slice(1)))} and only asks {first} if something looks wrong</span></p>
          )}
        </>
      )}
    </section>
  );
}
