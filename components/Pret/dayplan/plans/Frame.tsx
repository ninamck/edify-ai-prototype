'use client';

import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import * as ui from '@/components/Pret/supportCentreUi';
import { areaOf, listOf, ruleOn, siteOf, type AreaId, type Setup, type Viewer } from './data';
import { useDayPlans } from './store';
import TaskDrawer, { type TaskDrawerMode } from './TaskDrawer';
import NoteDrawer, { type NoteDrawerMode } from './NoteDrawer';
import PublishDrawer from './PublishDrawer';
import { DayPlanStyles, PublishBar, ViewerSelect, sub } from './ui';

export type Ctx = {
  setup: Setup;
  live: Setup;
  edit: (fn: (s: Setup) => Setup) => void;
  viewer: Viewer;
  /** The area manager's shops, or null for head office. */
  mySites: string[] | null;
  canAdjust: boolean;
  openTask: (m: TaskDrawerMode) => void;
  openNote: (m: NoteDrawerMode) => void;
};

export default function Frame({ title, back, children }: { title: string; back?: boolean; children: (ctx: Ctx) => ReactNode }) {
  const { live, draft, edit, changes, publish, discard, viewer, setViewer } = useDayPlans();
  const [task, setTask] = useState<TaskDrawerMode | null>(null);
  const [note, setNote] = useState<NoteDrawerMode | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(null), 5000);
    return () => clearTimeout(t);
  }, [done]);

  const mySites = viewer === 'hq' ? null : areaOf(viewer as AreaId).sites;
  const canAdjust = viewer === 'hq' || draft.workflows.some(w => ruleOn(draft, w.id, 'r-areas'));
  const ctx: Ctx = { setup: draft, live, edit, viewer, mySites, canAdjust, openTask: m => { setNote(null); setTask(m); }, openNote: m => { setTask(null); setNote(m); } };

  return (
    <div style={ui.page}>
      <DayPlanStyles />
      <header style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {back && (
            <Link href="/checklists/day-plans" style={{ display: 'inline-flex', alignItems: 'center', gap: 2, minHeight: 32, fontSize: 13, fontWeight: 700, color: sub, textDecoration: 'none' }}>
              <ChevronLeft size={16} aria-hidden /> Day plans
            </Link>
          )}
          <h1 style={ui.h1}>{title}</h1>
          {viewer !== 'hq' && (
            <p style={{ ...ui.muted, fontSize: 13, color: sub }}>
              {canAdjust ? `Your shops: ${listOf(areaOf(viewer as AreaId).sites.map(id => siteOf(id).name))}` : 'Head office has turned off changes by area managers'}
            </p>
          )}
        </div>
        <ViewerSelect value={viewer} onChange={v => { setTask(null); setNote(null); setViewer(v); }} />
      </header>

      {children(ctx)}

      <PublishBar count={changes.length} forMyShops={viewer !== 'hq'} done={done} onDiscard={discard} onReview={() => { setTask(null); setNote(null); setReviewing(true); }} />

      <TaskDrawer mode={task} setup={draft} viewer={viewer} edit={edit} onClose={() => setTask(null)} />
      <NoteDrawer mode={note} setup={draft} edit={edit} onClose={() => setNote(null)} />
      <PublishDrawer
        open={reviewing}
        onClose={() => setReviewing(false)}
        draft={draft}
        changes={changes}
        viewer={viewer}
        onPublish={() => { publish(); setReviewing(false); setDone('Published. Shops get the new plans from tomorrow.'); }}
      />
    </div>
  );
}
