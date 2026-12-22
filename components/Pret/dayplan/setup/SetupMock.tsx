'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { AlertTriangle, Check, History, Pencil, Plus, Trash2, X } from 'lucide-react';
import AddJobPanel from './AddJobPanel';
import { PLAYBOOK_PATH } from '@/lib/demoConfig';
import NoteDrawer from './NoteDrawer';
import PublishSheet from './PublishSheet';
import SetupPreview, { type PreviewState } from './SetupPreview';
import {
  ANCHOR_GROUPS, PREVIEW_DAYS, ROLE_LABEL, ROLES, SEED, SEED_VERSIONS, TODAY, WHO_LABEL, actionOf, changesOf, dayLabel, everyLabel, fallsInRush, lowerFirst, newId, previewFor,
  problemsFor, readBrief, shopsLabel, toMin, whenLabel,
  type Guardrail, type Job, type Note, type Problem, type Reading, type Setup, type Source, type Version,
} from './setupData';
import { AlwaysOn, C, Chip, EdifyBox, FONT, JobIcon, Panel, Switch, T, arrowKeys, btn, card, h2, lede } from './setupUi';

type Tab = 'tasks' | 'planning';
type Toast = { id: number; text: string; undo?: () => void; link?: boolean };
type NotePanel = { note?: Note; startBody?: string; fromBrief?: string } | null;

const TABS: { id: Tab; label: string; sections: string[] }[] = [
  { id: 'tasks', label: 'Tasks and notes', sections: ['Tasks', 'Notes'] },
  { id: 'planning', label: 'How Edify plans', sections: ['Day plan', 'Rules'] },
];
const tabOf = (id: string): Tab => (/^(job-|note-|tasks|notes)/.test(id) ? 'tasks' : 'planning');
const join = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? '');

/** Head office sets up how Edify plans every shop's day. Mock-up only. */
export default function SetupMock() {
  const [run, setRun] = useState(0);
  return (
    <div style={{ minHeight: '100vh', background: C.page, fontFamily: FONT, color: C.ink, padding: '28px 24px 64px' }}>
      <header style={{ maxWidth: 1320, margin: '0 auto 20px' }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>Day plan setup</h1>
        <p style={{ margin: '6px 0 0', fontSize: 15, lineHeight: 1.5, maxWidth: 820 }}>
          Head office sets up how Edify plans every shop&apos;s day. Try three things: add a note with the Christmas menu memo; under How Edify plans, turn off &ldquo;Edify can give a task to someone else on shift&rdquo;; preview Ade during a recall.
        </p>
        <button type="button" onClick={() => setRun(r => r + 1)} style={{ ...btn('secondary'), marginTop: 14 }}>Start again</button>
      </header>
      <SetupScreen key={run} />
    </div>
  );
}

function SetupScreen() {
  const [live, setLive] = useState<Setup>(SEED);
  const [draft, setDraft] = useState<Setup>(SEED);
  const [versions, setVersions] = useState<Version[]>(SEED_VERSIONS);
  const [status, setStatus] = useState('Live since Mon 14 Dec');
  const [tab, setTab] = useState<Tab>('tasks');
  const [pv, setPv] = useState<PreviewState>({ siteId: 'fitzroy-kings-cross', person: 'Priya Shah', time: 9 * 60 + 40, event: 'normal', day: TODAY });
  const [jobPanel, setJobPanel] = useState<{ job?: Job } | null>(null);
  const [notePanel, setNotePanel] = useState<NotePanel>(null);
  const [publishing, setPublishing] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [confirmSource, setConfirmSource] = useState<Source | null>(null);
  const [hl, setHl] = useState<{ id: string; n: number } | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const changes = useMemo(() => changesOf(live, draft), [live, draft]);
  const preview = useMemo(() => previewFor(draft, pv.siteId, pv.person, pv.time, pv.event, pv.day), [draft, pv]);
  const problems = useMemo(() => problemsFor(draft, pv.day), [draft, pv.day]);
  const panelOpen = !!(jobPanel || notePanel || publishing || historyOpen || confirmSource);

  const say = (text: string, opts: { undo?: () => void; link?: boolean } = {}) => {
    window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), text, ...opts });
    if (!opts.undo && !opts.link) toastTimer.current = window.setTimeout(() => setToast(null), 5000);
  };
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  /** Every change to the draft can be undone from the message it shows. */
  const commit = (next: Setup, text: string) => {
    const before = draft;
    setDraft(next);
    say(text, { undo: () => { setDraft(before); say('Undone.'); } });
  };

  /** When something starts on a later day, move the preview there so the change is visible. */
  const previewOn = (iso?: string) => {
    if (!iso || iso <= pv.day || !PREVIEW_DAYS.some(d => d.iso === iso)) return '';
    setPv(p => ({ ...p, day: iso }));
    return ` The preview now shows ${dayLabel(iso)}, when it starts.`;
  };

  const show = (id: string) => {
    const target = tabOf(id);
    const switching = target !== tab;
    if (switching) setTab(target);
    window.setTimeout(() => {
      const el = document.getElementById(id);
      if (!el) return;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
      el.querySelector<HTMLElement>('button, textarea')?.focus({ preventScroll: true });
      setHl(h => ({ id, n: (h?.n ?? 0) + 1 }));
      window.setTimeout(() => setHl(h => (h?.id === id ? null : h)), 2400);
    }, switching ? 60 : 0);
  };
  const hlClass = (id: string) => (hl?.id === id ? 'dps-hl' : undefined);

  const saveJob = (job: Job) => {
    const exists = draft.jobs.some(j => j.id === job.id);
    commit({ ...draft, jobs: exists ? draft.jobs.map(j => (j.id === job.id ? job : j)) : [...draft.jobs, job] }, `${job.title} ${exists ? 'updated' : 'added'}.${previewOn(job.every === 'once' ? job.onceOn : undefined)}`);
    setJobPanel(null);
    window.setTimeout(() => show(`job-${job.id}`), 80);
  };
  const removeJob = (id: string) => {
    const j = draft.jobs.find(x => x.id === id);
    commit({ ...draft, jobs: draft.jobs.filter(x => x.id !== id) }, `${j?.title ?? 'Task'} removed.`);
    setJobPanel(null);
  };
  const saveNote = (note: Note, tasks: Job[]) => {
    const exists = draft.notes.some(n => n.id === note.id);
    const fromBrief = notePanel?.fromBrief;
    const brief = fromBrief ? draft.brief.replace(fromBrief, '').replace(/\s{2,}/g, ' ').trim() : draft.brief;
    const what = tasks.length ? `${note.title} and ${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'} added.` : `${note.title} ${exists ? 'updated' : 'added'}.`;
    commit(
      { ...draft, brief, notes: exists ? draft.notes.map(n => (n.id === note.id ? note : n)) : [...draft.notes, note], jobs: [...draft.jobs, ...tasks] },
      `${what}${fromBrief ? ' The line is out of the brief.' : ''}${previewOn(note.from)}`,
    );
    setNotePanel(null);
    if (tab !== 'tasks') setTab('tasks');
    window.setTimeout(() => show(`note-${note.id}`), 80);
  };
  const removeNote = (id: string) => {
    const n = draft.notes.find(x => x.id === id);
    const kept = draft.jobs.filter(j => j.fromNote === id).length;
    commit({ ...draft, notes: draft.notes.filter(x => x.id !== id) }, `${n?.title ?? 'Note'} removed.${kept ? ` Its ${kept === 1 ? 'task stays' : `${kept} tasks stay`} in Tasks.` : ''}`);
  };
  const setSource = (s: Source, on: boolean) => {
    commit({ ...draft, sources: draft.sources.map(x => (x.id === s.id ? { ...x, on } : x)) }, on ? `Edify reads ${s.label.toLowerCase()} again.` : `Edify stops reading ${s.label.toLowerCase()}.`);
  };
  const setRule = (g: Guardrail, on: boolean) => {
    commit({ ...draft, guardrails: draft.guardrails.map(x => (x.id === g.id ? { ...x, on } : x)) }, `Rule ${on ? 'on' : 'off'}: ${lowerFirst(g.text)}.`);
  };
  const publish = () => {
    const n = changes.length;
    setVersions(v => [{ id: newId('v'), at: 'Mon 14 Dec, just now', by: 'Leah Morgan', summary: `${changes[0].text.replace(/\.$/, '')}${n > 1 ? `, and ${n - 1} more` : ''}`, setup: draft }, ...v]);
    setLive(draft);
    setPublishing(false);
    setStatus('Published today');
    say(`Published. ${n} ${n === 1 ? 'change reaches' : 'changes reach'} shops on their dates.`, { link: true });
  };
  const restore = (v: Version) => {
    setHistoryOpen(false);
    commit(v.setup, `The version from ${v.at} is your draft now. Publish it to send it to shops.`);
  };

  return (
    <div style={{ maxWidth: 1320, margin: '0 auto', background: C.cream, borderRadius: 24, border: `1px solid ${C.divider}`, overflow: 'clip', boxShadow: '0 20px 50px rgba(8,32,94,0.10)' }}>
      <style>{CSS}</style>
      <AppBar />

      <div style={{ padding: '20px 28px 40px', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <nav aria-label="Breadcrumb" style={{ fontSize: T.sm, color: C.muted }}>
          <span>Playbook</span> <span aria-hidden>/</span> <span aria-current="page" style={{ color: C.ink, fontWeight: 600 }}>Day plan for shops</span>
        </nav>

        <header style={{ display: 'flex', gap: 16, alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800 }}>Day plan for shops</h1>
              {changes.length ? (
                <Chip tone="gold">Draft · {changes.length} {changes.length === 1 ? 'change' : 'changes'}</Chip>
              ) : (
                <Chip tone="edify" icon={<span aria-hidden style={{ width: 8, height: 8, borderRadius: 100, background: C.edify }} />}>{status}</Chip>
              )}
            </div>
            <p style={{ ...lede, maxWidth: 640 }}>How Edify plans every shop&apos;s day. Nothing reaches a shop until you publish.</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <a href="#preview" className="dps-jump" style={btn('quiet')}>Jump to the preview</a>
            <button type="button" style={btn('quiet')} onClick={() => setHistoryOpen(true)}><History size={16} aria-hidden /> History</button>
            {changes.length > 0 && <button type="button" style={btn('quiet')} onClick={() => commit(live, 'Changes discarded.')}>Discard changes</button>}
            <button
              type="button"
              aria-disabled={!changes.length}
              onClick={() => (changes.length ? setPublishing(true) : say('Nothing to publish yet.'))}
              style={{ ...btn('primary'), opacity: changes.length ? 1 : 0.45 }}
            >
              Publish
            </button>
          </div>
        </header>

        <div className="dps-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
            <div role="tablist" aria-label="Day plan setup" style={{ display: 'flex', gap: 4, borderBottom: `1px solid ${C.divider}` }}>
              {TABS.map(t => {
                const on = tab === t.id;
                const n = changes.filter(c => t.sections.includes(c.section)).length;
                return (
                  <button
                    key={t.id}
                    id={`tab-${t.id}`}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    aria-controls={`tabpanel-${t.id}`}
                    tabIndex={on ? 0 : -1}
                    onKeyDown={e => arrowKeys(e, 'tab')}
                    onClick={() => setTab(t.id)}
                    style={{ minHeight: 48, padding: '0 14px', border: 'none', background: 'transparent', borderBottom: `3px solid ${on ? C.ink : 'transparent'}`, marginBottom: -1, fontFamily: FONT, fontSize: T.md, fontWeight: on ? 700 : 500, color: on ? C.ink : C.muted, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8 }}
                  >
                    {t.label}
                    {n > 0 && <span style={{ fontSize: T.xs, fontWeight: 700, color: C.ink, background: C.goldTint, borderRadius: 100, padding: '1px 8px' }}>{n}<span className="dps-sr"> {n === 1 ? 'change' : 'changes'}</span></span>}
                  </button>
                );
              })}
            </div>

            <div id={`tabpanel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {tab === 'tasks' ? (
                <>
                  <TasksSection jobs={draft.jobs} notes={draft.notes} live={live} problems={problems} previewDay={pv.day} onAdd={() => setJobPanel({})} onEdit={job => setJobPanel({ job })} hlClass={hlClass} />
                  <NotesSection notes={draft.notes} jobs={draft.jobs} live={live} onAdd={() => setNotePanel({})} onEdit={note => setNotePanel({ note })} onRemove={removeNote} hlClass={hlClass} />
                </>
              ) : (
                <>
                  <BriefSection
                    brief={draft.brief}
                    onChange={brief => setDraft(s => ({ ...s, brief }))}
                    onShow={show}
                    onMakeNote={sentence => setNotePanel({ startBody: sentence, fromBrief: sentence })}
                    hlClass={hlClass}
                  />
                  <SourcesSection sources={draft.sources} onToggle={(s, on) => (!on && s.offEffect ? setConfirmSource(s) : setSource(s, on))} hlClass={hlClass} />
                  <RulesSection rules={draft.guardrails} onToggle={setRule} hlClass={hlClass} />
                </>
              )}
            </div>
          </div>
          <aside id="preview" className="dps-aside" aria-label="Preview">
            <SetupPreview setup={draft} preview={preview} state={pv} onChange={setPv} onShow={show} />
          </aside>
        </div>
      </div>

      {notePanel && (
        <NoteDrawer note={notePanel.note} startBody={notePanel.startBody} setup={draft} siteId={pv.siteId} day={pv.day} onClose={() => setNotePanel(null)} onSave={saveNote} />
      )}
      {jobPanel && (
        <AddJobPanel job={jobPanel.job} setup={draft} siteId={pv.siteId} day={pv.day} onClose={() => setJobPanel(null)} onSave={saveJob} onRemove={removeJob} />
      )}
      {publishing && (
        <PublishSheet
          live={live}
          draft={draft}
          changes={changes}
          problems={problems}
          siteId={pv.siteId}
          onClose={() => setPublishing(false)}
          onPublish={publish}
          onFix={id => { setPublishing(false); setTab('tasks'); setJobPanel({ job: draft.jobs.find(j => j.id === id) }); }}
        />
      )}
      {historyOpen && <HistoryPanel versions={versions} changes={changes.length} onRestore={restore} onClose={() => setHistoryOpen(false)} />}
      {confirmSource && (
        <Panel
          title={`Turn off ${confirmSource.label.toLowerCase()}?`}
          onClose={() => setConfirmSource(null)}
          side="centre"
          width={460}
          footer={
            <>
              <button type="button" data-autofocus style={btn('secondary')} onClick={() => setConfirmSource(null)}>Keep it on</button>
              <button type="button" style={btn('primary')} onClick={() => { setSource(confirmSource, false); setConfirmSource(null); }}>Turn it off</button>
            </>
          }
        >
          <p style={{ margin: 0, fontSize: T.md, lineHeight: 1.5 }}>{confirmSource.offEffect}</p>
        </Panel>
      )}

      <div role="status" aria-live="polite" style={{ position: 'fixed', left: '50%', bottom: 24, transform: 'translateX(-50%)', zIndex: 60, width: 'max-content', maxWidth: 'calc(100vw - 32px)', pointerEvents: toast ? 'auto' : 'none' }}>
        {toast && !panelOpen && (
          <div key={toast.id} style={{ display: 'flex', alignItems: 'center', gap: 10, background: C.ink, color: C.white, borderRadius: 18, padding: '8px 8px 8px 18px', fontSize: T.sm, fontWeight: 600, lineHeight: 1.4, boxShadow: '0 10px 30px rgba(8,32,94,0.3)' }}>
            <Check size={16} aria-hidden color={C.onInk} style={{ flex: 'none' }} />
            <span style={{ flex: 1 }}>{toast.text}</span>
            {toast.undo && <button type="button" onClick={toast.undo} style={{ ...btn('quiet'), color: C.white, minHeight: 40 }}>Undo</button>}
            {toast.link && <Link href={`${PLAYBOOK_PATH}?area=tasks`} style={{ ...btn('quiet'), color: C.white, minHeight: 40 }}>Open the Playbook</Link>}
            {(toast.undo || toast.link) ? (
              <button type="button" aria-label="Dismiss" onClick={() => setToast(null)} style={{ ...btn('quiet'), color: C.white, width: 40, minHeight: 40, padding: 0, textDecoration: 'none' }}><X size={18} aria-hidden /></button>
            ) : <span style={{ width: 10 }} />}
          </div>
        )}
      </div>
    </div>
  );
}

function AppBar() {
  const tabs = ['Tasks', 'Orders', 'Credits', 'Playbook'];
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 24, padding: '0 28px', minHeight: 60, background: C.white, borderBottom: `1px solid ${C.divider}`, flexWrap: 'wrap' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
        <span style={{ fontSize: 18, fontWeight: 800 }}>Edify</span>
        <span style={{ fontSize: T.sm, color: C.muted }}>Support Centre</span>
      </div>
      <nav aria-label="Support Centre" style={{ display: 'flex', gap: 4 }}>
        {tabs.map(t => (
          <span key={t} aria-current={t === 'Playbook' ? 'page' : undefined} style={{ padding: '18px 12px 16px', fontSize: T.sm, fontWeight: t === 'Playbook' ? 700 : 500, color: t === 'Playbook' ? C.ink : C.muted, borderBottom: `3px solid ${t === 'Playbook' ? C.ink : 'transparent'}` }}>{t}</span>
        ))}
      </nav>
      <span style={{ marginLeft: 'auto', fontSize: T.sm, color: C.muted }}>Leah Morgan, Ops</span>
    </div>
  );
}

function Section({ id, title, sub, action, children, className }: { id: string; title: string; sub: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className={className} style={{ ...card, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0, flex: '1 1 260px' }}>
          <h2 id={`${id}-h`} style={h2}>{title}</h2>
          <p style={lede}>{sub}</p>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

const groupHeading = { margin: '0 0 4px', fontSize: T.xs, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: C.muted } as const;

/* ---------- Tasks ---------- */

function TasksSection({ jobs, notes, live, problems, previewDay, onAdd, onEdit, hlClass }: {
  jobs: Job[]; notes: Note[]; live: Setup; problems: Map<string, Problem[]>; previewDay: string;
  onAdd: () => void; onEdit: (j: Job) => void; hlClass: (id: string) => string | undefined;
}) {
  const order = (j: Job) => (j.anchor === 'clock' ? toMin(j.at ?? '09:00') : j.offset);
  return (
    <Section
      id="tasks"
      title="Tasks"
      sub="The work that lands on each shop's day plan. Times follow each shop's hours and hub runs."
      action={<button type="button" style={btn('secondary')} onClick={onAdd}><Plus size={16} aria-hidden /> Add a task</button>}
    >
      {ANCHOR_GROUPS.map(g => {
        const list = jobs.filter(j => j.anchor === g.anchor).sort((a, b) => order(a) - order(b));
        if (!list.length) return null;
        return (
          <div key={g.anchor}>
            <h3 style={groupHeading}>{g.label}</h3>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {list.map(j => <TaskRow key={j.id} job={j} live={live} note={notes.find(n => n.id === j.fromNote)} problems={problems.get(j.id)} previewDay={previewDay} onEdit={onEdit} hlClass={hlClass} />)}
            </ul>
          </div>
        );
      })}
      {!jobs.length && <p style={{ margin: 0, fontSize: T.sm, color: C.muted }}>No tasks yet.</p>}
    </Section>
  );
}

function TaskRow({ job: j, live, note, problems, previewDay, onEdit, hlClass }: {
  job: Job; live: Setup; note?: Note; problems?: Problem[]; previewDay: string; onEdit: (j: Job) => void; hlClass: (id: string) => string | undefined;
}) {
  const wasLive = live.jobs.find(x => x.id === j.id);
  const edited = wasLive && JSON.stringify(wasLive) !== JSON.stringify(j);
  const a = j.kind === 'edify' ? actionOf(j.action) : undefined;
  const none = !!problems?.length;
  const onDay = problems?.[0] && problems[0].day !== previewDay ? ` on ${dayLabel(problems[0].day)}` : '';
  return (
    <li id={`job-${j.id}`} className={hlClass(`job-${j.id}`)} style={{ borderRadius: 12, border: `1px solid ${none ? C.pink : C.divider}`, background: none ? C.pinkWash : C.white }}>
      <button type="button" onClick={() => onEdit(j)} className="dps-rowbtn" style={{ all: 'unset', boxSizing: 'border-box', width: '100%', display: 'flex', gap: 12, alignItems: 'flex-start', padding: '12px 14px', cursor: 'pointer', borderRadius: 12 }}>
        <JobIcon kind={j.kind} />
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: T.md, fontWeight: 700 }}><span className="dps-sr">Edit </span>{j.title}</span>
            {!wasLive && <Chip tone="edify">New</Chip>}
            {edited && <Chip tone="edify">Changed</Chip>}
          </span>
          <span style={{ fontSize: T.sm, color: C.muted, lineHeight: 1.45 }}>
            {whenLabel(j)} · {everyLabel(j)} · {WHO_LABEL[j.who]}{j.shops !== 'all' && j.shops.length < 3 ? ` · ${shopsLabel(j.shops)}` : ''}
          </span>
          <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {a && <Chip tone="edify">Opens {a.label}</Chip>}
            {j.kind === 'read' && <Chip>Read and confirm</Chip>}
            {j.kind === 'checklist' && <Chip>{j.steps ?? 1} steps</Chip>}
            {j.foodSafety && <Chip>Food safety</Chip>}
            {j.needsManager && <Chip>Needs a manager</Chip>}
            {note && <Chip tone="gold">From {note.title}</Chip>}
          </span>
          {fallsInRush(j) && <span style={{ fontSize: T.sm, lineHeight: 1.45 }}>Set in the lunch rush, so Edify moves it out on the day.</span>}
          {none && (
            <span style={{ display: 'flex', alignItems: 'flex-start', gap: 6, fontSize: T.sm, fontWeight: 600, marginTop: 2 }}>
              <AlertTriangle size={16} color={C.pink} aria-hidden style={{ flex: 'none', marginTop: 2 }} />
              <span>No one on shift to do this at {join(problems!.map(p => p.shop))}{onDay}. Change who or when.</span>
            </span>
          )}
        </span>
        <Pencil size={16} color={C.muted} aria-hidden style={{ flex: 'none', marginTop: 4 }} />
      </button>
    </li>
  );
}

/* ---------- Notes ---------- */

function NotesSection({ notes, jobs, live, onAdd, onEdit, onRemove, hlClass }: {
  notes: Note[]; jobs: Job[]; live: Setup; onAdd: () => void; onEdit: (n: Note) => void; onRemove: (id: string) => void; hlClass: (id: string) => string | undefined;
}) {
  return (
    <Section
      id="notes"
      title="Notes for shops"
      sub="News from head office. Each person sees the part that matters to them."
      action={<button type="button" style={btn('secondary')} onClick={onAdd}><Plus size={16} aria-hidden /> Add a note</button>}
    >
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {notes.map(n => {
          const isNew = !live.notes.some(x => x.id === n.id);
          const roles = ROLES.filter(r => n.forRole[r]).map(r => ROLE_LABEL[r]);
          const tasks = jobs.filter(j => j.fromNote === n.id).length;
          return (
            <li key={n.id} id={`note-${n.id}`} className={hlClass(`note-${n.id}`)} style={{ border: `1px solid ${C.divider}`, borderLeft: `4px solid ${C.gold}`, borderRadius: 12, padding: '12px 14px', background: C.white }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: T.md, fontWeight: 700 }}>{n.title}</span>
                    {isNew && <Chip tone="edify">New</Chip>}
                  </div>
                  <p style={{ margin: '4px 0 8px', fontSize: T.sm, lineHeight: 1.5, color: C.muted }}>{n.body.length > 150 ? `${n.body.slice(0, 150).trim()}…` : n.body}</p>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <Chip>{shopsLabel(n.shops)}</Chip>
                    <Chip>{n.from === TODAY ? 'Today' : dayLabel(n.from)}{n.until ? ` to ${dayLabel(n.until)}` : ' onwards'}</Chip>
                    <Chip>{roles.length === 3 ? 'Everyone' : roles.join(', ')}</Chip>
                    {tasks > 0 && <Chip tone="gold">{tasks} {tasks === 1 ? 'task' : 'tasks'}</Chip>}
                  </div>
                </div>
                <button type="button" style={{ ...btn('quiet'), width: 44, padding: 0 }} onClick={() => onEdit(n)} aria-label={`Edit ${n.title}`}><Pencil size={18} aria-hidden /></button>
                <button type="button" style={{ ...btn('quiet'), width: 44, padding: 0 }} onClick={() => onRemove(n.id)} aria-label={`Remove ${n.title}`}><Trash2 size={18} aria-hidden /></button>
              </div>
            </li>
          );
        })}
        {!notes.length && <li style={{ fontSize: T.sm, color: C.muted }}>No notes. Paste a memo and Edify pulls out what each person needs.</li>}
      </ul>
    </Section>
  );
}

/* ---------- Brief ---------- */

function BriefSection({ brief, onChange, onShow, onMakeNote, hlClass }: {
  brief: string; onChange: (v: string) => void; onShow: (id: string) => void; onMakeNote: (sentence: string) => void; hlClass: (id: string) => string | undefined;
}) {
  const [readFor, setReadFor] = useState(brief);
  const readings: Reading[] = useMemo(() => readBrief(readFor), [readFor]);
  const reading = readFor !== brief;
  const area = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setReadFor(brief), 900);
    return () => window.clearTimeout(t);
  }, [brief]);

  const edit = (sentence: string) => {
    const el = area.current;
    if (!el) return;
    const at = brief.indexOf(sentence);
    el.focus();
    if (at >= 0) el.setSelectionRange(at, at + sentence.length);
  };

  return (
    <Section id="brief" className={hlClass('brief')} title="Brief" sub="What a good day looks like, in your words.">
      <label htmlFor="brief-text" className="dps-sr">The brief</label>
      <textarea
        id="brief-text"
        ref={area}
        value={brief}
        onChange={e => onChange(e.target.value)}
        rows={4}
        style={{ width: '100%', boxSizing: 'border-box', padding: '14px 16px', borderRadius: 12, border: `1.5px solid ${C.edifyTint}`, fontFamily: FONT, fontSize: T.md, lineHeight: 1.6, color: C.ink, resize: 'vertical', background: C.white }}
      />
      <EdifyBox title={reading ? 'Edify is reading your brief…' : 'Edify reads this as'} live>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8, opacity: reading ? 0.55 : 1, transition: 'opacity 0.2s' }}>
          {readings.map(r => {
            const unknown = r.key === 'unknown';
            return (
              <li key={r.sentence} style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', background: unknown ? C.pinkWash : C.white, border: `1px solid ${unknown ? C.pink : C.edifyTint}`, borderRadius: 10, padding: '10px 12px' }}>
                {unknown && <AlertTriangle size={18} color={C.pink} aria-hidden style={{ flex: 'none' }} />}
                <div style={{ flex: '1 1 240px', minWidth: 0 }}>
                  <div style={{ fontSize: T.sm, fontWeight: 600, lineHeight: 1.45 }}>{r.text}</div>
                  <div style={{ fontSize: T.xs, color: C.muted, marginTop: 2 }}>From &ldquo;{r.sentence}&rdquo;</div>
                </div>
                <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                  {r.guardrail && <button type="button" style={btn('quiet')} onClick={() => onShow(r.guardrail!)}>See the rule</button>}
                  <button type="button" style={btn('quiet')} onClick={() => edit(r.sentence)}>Edit<span className="dps-sr"> &ldquo;{r.sentence}&rdquo;</span></button>
                  {unknown && <button type="button" style={{ ...btn('secondary'), background: C.white }} onClick={() => onMakeNote(r.sentence)}>Make it a note</button>}
                </div>
              </li>
            );
          })}
          {!readings.length && <li style={{ fontSize: T.sm }}>Write a sentence or two and Edify shows what it takes from them.</li>}
        </ul>
      </EdifyBox>
    </Section>
  );
}

/* ---------- Sources and rules ---------- */

function SourcesSection({ sources, onToggle, hlClass }: { sources: Source[]; onToggle: (s: Source, on: boolean) => void; hlClass: (id: string) => string | undefined }) {
  return (
    <Section id="sources" title="Sources" sub="What Edify reads to plan each day.">
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {sources.map(s => (
          <li key={s.id} id={`src-${s.id}`} className={hlClass(`src-${s.id}`)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 4px', borderTop: `1px solid ${C.divider}`, borderRadius: 8, minHeight: 44 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: T.md, fontWeight: 600 }}>{s.label}</div>
              <div style={{ fontSize: T.sm, color: C.muted, lineHeight: 1.45 }}>{s.use}{s.locked ? `. ${s.locked}.` : ''}</div>
            </div>
            {s.locked ? <AlwaysOn why={s.locked} /> : <Switch on={s.on} onChange={v => onToggle(s, v)} label={`Edify reads ${s.label}`} />}
          </li>
        ))}
      </ul>
    </Section>
  );
}

function RulesSection({ rules, onToggle, hlClass }: { rules: Guardrail[]; onToggle: (g: Guardrail, on: boolean) => void; hlClass: (id: string) => string | undefined }) {
  return (
    <Section id="rules" title="Rules" sub="What Edify may change on the day without asking.">
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {rules.map(g => (
          <li key={g.id} id={g.id} className={hlClass(g.id)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 4px', borderTop: `1px solid ${C.divider}`, borderRadius: 8, minHeight: 44 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: T.md, fontWeight: 600 }}>{g.text}</div>
              <div style={{ fontSize: T.sm, color: C.muted, lineHeight: 1.45 }}>{g.locked ? `${g.locked}.` : g.detail}</div>
            </div>
            {g.locked ? <AlwaysOn why={g.locked} /> : <Switch on={g.on} onChange={v => onToggle(g, v)} label={g.text} />}
          </li>
        ))}
      </ul>
    </Section>
  );
}

/* ---------- History ---------- */

function HistoryPanel({ versions, changes, onRestore, onClose }: { versions: Version[]; changes: number; onRestore: (v: Version) => void; onClose: () => void }) {
  return (
    <Panel title="History" sub="Every published version. Restoring one makes it your draft." onClose={onClose} width={480}>
      <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {changes > 0 && (
          <li style={{ border: `1px dashed ${C.gold}`, background: C.goldTint, borderRadius: 12, padding: '12px 14px' }}>
            <div style={{ fontSize: T.md, fontWeight: 700 }}>Your draft</div>
            <div style={{ fontSize: T.sm }}>{changes} {changes === 1 ? 'change' : 'changes'}, not published</div>
          </li>
        )}
        {versions.map((v, i) => (
          <li key={v.id} style={{ border: `1px solid ${C.divider}`, borderRadius: 12, padding: '12px 14px', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 220px', minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: T.md, fontWeight: 700 }}>{v.at}</span>
                {i === 0 && <Chip tone="edify">Live now</Chip>}
              </div>
              <div style={{ fontSize: T.sm, lineHeight: 1.45 }}>{v.summary}</div>
              <div style={{ fontSize: T.xs, color: C.muted }}>{v.by}</div>
            </div>
            {i > 0 && <button type="button" style={btn('secondary')} onClick={() => onRestore(v)}>Restore<span className="dps-sr"> the version from {v.at}</span></button>}
          </li>
        ))}
      </ol>
    </Panel>
  );
}

const CSS = `
.dps-grid { display: grid; grid-template-columns: minmax(0, 1fr) 400px; gap: 24px; align-items: start; }
.dps-aside { position: sticky; top: 16px; max-height: calc(100dvh - 32px); overflow-y: auto; border-radius: 16px; }
@media (max-width: 1180px) { .dps-grid { grid-template-columns: minmax(0, 1fr) 360px; } }
.dps-jump { display: none !important; }
@media (max-width: 880px) { .dps-grid { grid-template-columns: 1fr; } .dps-aside { position: static; max-height: none; } .dps-jump { display: inline-flex !important; } }
.dps-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.dps-rowbtn:hover { background: rgba(8,32,94,0.04); }
.dps-hl { animation: dpsHl 2.4s ease; }
@keyframes dpsHl { 0%, 45% { background-color: #E8EEFD; box-shadow: 0 0 0 3px #4374EF; } 100% { box-shadow: 0 0 0 0 transparent; } }
.dps-fresh { animation: dpsFresh 1.8s ease; }
@keyframes dpsFresh { 0%, 40% { background-color: #E8EEFD; } 100% { } }
button:focus-visible, a:focus-visible, select:focus-visible, input:focus-visible, textarea:focus-visible, summary:focus-visible, .dps-rowbtn:focus-visible { outline: 3px solid #4374EF; outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) {
  .dps-hl, .dps-fresh { animation: none; }
  .dps-hl { outline: 3px solid #4374EF; }
}
`;
