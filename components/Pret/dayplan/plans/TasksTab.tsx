'use client';

import { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import * as ui from '@/components/Pret/supportCentreUi';
import { PHASES, areaOf, everyLabel, listOf, phaseOf, rolesText, screenLabel, siteOf, smartsOf, toMin, whenLabel, workflowsLabel, type Anchor, type Moment, type Phase, type Task } from './data';
import { useDayPlans } from './store';
import TaskDrawer, { type TaskDrawerMode } from './TaskDrawer';
import PublishDrawer from './PublishDrawer';
import { DayPlanStyles, PublishBar, meta, sub, useNarrow } from './ui';
import { LiftedRecalls, LiveRecalls } from '@/components/Pret/recall/RecallDesk';

const ORDER: Anchor[] = ['opening', 'shift', 'clock', 'hub', 'rush', 'handover', 'cutoff', 'close'];
const sortKey = (m: Moment) => ORDER.indexOf(m.anchor) * 10000 + (m.anchor === 'clock' ? toMin(m.at ?? '09:00') : m.offset);

function doesLabel(t: Task): string {
  if (t.kind === 'checklist') return `Checklist: ${t.checklist}`;
  if (t.kind === 'read') return 'Read and confirm';
  return `Opens ${screenLabel(t.screen) ?? 'Edify'}`;
}

/**
 * Every task shops do, in the order of the day. The task holds the time; a
 * checklist is one thing a task can open. Includes the tasks area managers
 * added for their own shops, so head office sees everything in one list.
 */
export default function TasksTab() {
  const { draft, edit, changes, publish, discard } = useDayPlans();
  const narrow = useNarrow(640);
  const [task, setTask] = useState<TaskDrawerMode | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  // `?task=…` from the Command Centre card opens that task to change it.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('task');
    if (!id) return;
    window.history.replaceState(null, '', window.location.pathname);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTask({ kind: 'edit', taskId: id });
  }, []);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(null), 5000);
    return () => clearTimeout(t);
  }, [done]);

  // A task set for two times, like the safe count, shows in both parts of the day.
  const slots = draft.tasks.flatMap(t => t.times.map((m, moment) => ({ t, m, moment, phase: phaseOf(m.anchor) as Phase })));
  const groups = PHASES.map(p => ({ ...p, rows: slots.filter(s => s.phase === p.id).sort((a, b) => sortKey(a.m) - sortKey(b.m)) })).filter(g => g.rows.length);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <DayPlanStyles />

      <LiveRecalls />

      {groups.map(g => (
        <section key={g.id} style={ui.card} aria-labelledby={`tasks-${g.id}`}>
          <h2 id={`tasks-${g.id}`} style={ui.h2}>{g.label}</h2>
          <ul className="row-list" style={ui.rowList}>
            {g.rows.map(({ t, m, moment }) => (
              <li key={`${t.id}-${moment}`}>
                <button
                  type="button"
                  onClick={() => setTask({ kind: 'edit', taskId: t.id, moment })}
                  aria-label={`${t.title}, ${whenLabel(m)}. Edit`}
                  style={{ all: 'unset', boxSizing: 'border-box', width: '100%', cursor: 'pointer', display: 'grid', gridTemplateColumns: narrow ? 'minmax(0, 1fr) 18px' : '150px minmax(0, 1fr) auto 18px', gap: narrow ? '4px 12px' : 12, alignItems: 'center', padding: '12px 0', minHeight: 56 }}
                >
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)', lineHeight: 1.4, gridColumn: narrow ? 1 : undefined }}>
                    {whenLabel(m)}
                    {t.every !== 'day' && <span style={{ display: 'block', ...meta }}>{everyLabel(t)}</span>}
                  </span>
                  <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2, gridColumn: narrow ? 1 : undefined }}>
                    <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)' }}>{t.title}</span>
                    <span style={meta}>{`${doesLabel(t)} · ${rolesText(t.roles).replace(/^./, c => c.toUpperCase())} · ${t.area ? listOf(t.area.sites.map(id => siteOf(id).name)) : workflowsLabel(draft, t.workflows)}`}</span>
                    {t.area && <span style={meta}>{`Added by ${areaOf(t.area.id).manager}`}</span>}
                  </span>
                  {(t.smarts !== 'you' || t.required) && (
                    <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: narrow ? 'flex-start' : 'flex-end', gridColumn: narrow ? 1 : undefined, gridRow: narrow ? 3 : undefined }}>
                      {t.smarts !== 'you' && <span style={ui.pill('neutral')}>{smartsOf(t.smarts).short}</span>}
                      {t.required && <span style={ui.pill('reporting')}>{t.foodSafety ? 'Food safety' : 'Required'}</span>}
                    </span>
                  )}
                  <ChevronRight size={18} aria-hidden color={sub} style={narrow ? { gridColumn: 2, gridRow: '1 / span 3' } : { gridColumn: 4 }} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <LiftedRecalls />

      <PublishBar count={changes.length} forMyShops={false} done={done} onDiscard={discard} onReview={() => { setTask(null); setReviewing(true); }} />
      <TaskDrawer mode={task} setup={draft} viewer="hq" edit={edit} onClose={() => setTask(null)} />
      <PublishDrawer
        open={reviewing}
        onClose={() => setReviewing(false)}
        draft={draft}
        changes={changes}
        viewer="hq"
        onPublish={() => { publish(); setReviewing(false); setDone('Published. Shops get the new tasks from tomorrow.'); }}
      />
    </div>
  );
}
