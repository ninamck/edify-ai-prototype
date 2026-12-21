'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ChevronRight, Pencil, Plus } from 'lucide-react';
import * as ui from '@/components/Pret/supportCentreUi';
import {
  AREAS, gapsOf, listOf, peopleIn, rolesIn, rolesText, ruleOn, siteOf, viewerSites, workflowProblems, workflowTasks,
} from './data';
import Frame, { type Ctx } from './Frame';
import NewWorkflowDrawer from './NewWorkflowDrawer';
import { flag, meta, sub } from './ui';

const pencil = { border: 'none', background: 'transparent', cursor: 'pointer', width: 44, height: 44, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: sub, borderRadius: 8, flexShrink: 0 } as const;

export default function PlansHome() {
  return <Frame title="Day plans">{ctx => <WorkflowsTab ctx={ctx} />}</Frame>;
}

function WorkflowsTab({ ctx }: { ctx: Ctx }) {
  const { setup, viewer } = ctx;
  const [creating, setCreating] = useState(false);
  const workflows = setup.workflows.filter(w => viewerSites(setup, w.id, viewer).length);
  const lockedOut = setup.workflows.filter(w => !ruleOn(setup, w.id, 'r-areas'));
  const myChanges = viewer === 'hq' ? [] : [
    ...setup.moves.filter(m => m.area === viewer).map(m => ({ id: m.id, taskId: m.taskId, moment: m.moment, text: `${setup.tasks.find(t => t.id === m.taskId)?.title}: ${m.at} at ${listOf(m.sites.map(id => siteOf(id).name))}` })),
    ...setup.tasks.filter(t => t.area?.id === viewer).map(t => ({ id: t.id, taskId: t.id, moment: 0, text: `${t.title}: added for ${listOf(t.area!.sites.map(id => siteOf(id).name))}` })),
  ];

  return (
    <>
      <section style={ui.card} aria-labelledby="wf-h">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <h2 id="wf-h" style={ui.h2}>Workflows</h2>
          {viewer === 'hq' && (
            <button type="button" style={{ ...ui.ghostBtn, display: 'inline-flex', alignItems: 'center', gap: 6 }} onClick={() => setCreating(true)}>
              <Plus size={16} aria-hidden /> New workflow
            </button>
          )}
        </div>
        <ul className="row-list" style={ui.rowList}>
          {workflows.map(w => {
            const sites = viewerSites(setup, w.id, viewer);
            const people = peopleIn(setup, w.id, viewer);
            const tasks = workflowTasks(setup, w.id, viewer);
            const gaps = gapsOf(setup, workflowProblems(setup, w.id, viewer));
            const gapSites = Array.from(new Set(gaps.map(g => siteOf(g.siteId).name)));
            return (
              <li key={w.id}>
                <Link href={`/checklists/day-plans/${w.id}`} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 0', textDecoration: 'none', color: 'inherit' }}>
                  <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-text-primary)' }}>{w.name}</span>
                    <span style={meta}>{[rolesIn(setup, w).length > 0 && `For the ${rolesText(rolesIn(setup, w).map(r => r.id), 'and')}`, listOf(sites.map(s => s.name))].filter(Boolean).join(' · ')}</span>
                    <span style={meta}>{tasks.length ? `${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}` : 'No tasks yet'} · {people.length} {people.length === 1 ? 'person' : 'people'}</span>
                    {gapSites.length > 0 && <span style={flag}>Rota gaps at {listOf(gapSites)}</span>}
                  </span>
                  <ChevronRight size={18} aria-hidden color={sub} />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
      <NewWorkflowDrawer open={creating} setup={setup} edit={ctx.edit} onClose={() => setCreating(false)} />

      {viewer === 'hq' ? (
        <section style={ui.card} aria-labelledby="areas-h">
          <h2 id="areas-h" style={ui.h2}>Area managers</h2>
          <ul className="row-list" style={ui.rowList}>
            {AREAS.map(a => {
              const n = setup.moves.filter(m => m.area === a.id).length + setup.tasks.filter(t => t.area?.id === a.id).length;
              return (
                <li key={a.id} style={{ ...ui.listRow, alignItems: 'flex-start' }}>
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ fontWeight: 700 }}>{a.manager}, {a.name}</span>
                    <span style={meta}>{listOf(a.sites.map(id => siteOf(id).name))}</span>
                  </span>
                  <span style={{ ...meta, whiteSpace: 'nowrap' }}>{n ? `${n} ${n === 1 ? 'change' : 'changes'}` : 'No changes'}</span>
                </li>
              );
            })}
          </ul>
          {lockedOut.length > 0 && <p style={meta}>Area managers can’t change the {listOf(lockedOut.map(w => w.name.toLowerCase()))}. Turn it on in the workflow’s settings.</p>}
        </section>
      ) : (
        <section style={ui.card} aria-labelledby="mine-h">
          <h2 id="mine-h" style={ui.h2}>Your changes</h2>
          {myChanges.length ? (
            <ul className="row-list" style={ui.rowList}>
              {myChanges.map(c => (
                <li key={c.id} style={ui.listRow}>
                  <span style={{ fontSize: 13.5 }}>{c.text}</span>
                  {ctx.canAdjust && <button type="button" style={pencil} aria-label={`Edit ${c.text}`} onClick={() => ctx.openTask({ kind: 'edit', taskId: c.taskId, moment: c.moment })}><Pencil size={16} /></button>}
                </li>
              ))}
            </ul>
          ) : (
            <p style={meta}>None yet. Open a workflow to add a task or change a time for your shops.</p>
          )}
        </section>
      )}
    </>
  );
}
