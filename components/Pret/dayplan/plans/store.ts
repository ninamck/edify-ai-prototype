'use client';

import { useCallback, useMemo } from 'react';
import { clearPretState, usePretState } from '@/components/Pret/pretStore';
import { SEED, changesOf, type Setup, type Viewer } from './data';

const KEY = 'day-plans-v3';

/** Shops don't see the forecast in Edify any more; plans saved before then drop their forecast tasks. */
const dropForecast = (s: Setup): Setup => (s.tasks.some(t => t.screen === 'forecast') ? { ...s, tasks: s.tasks.filter(t => t.screen !== 'forecast') } : s);
/** Plans saved before workflows and "How this plan works" were editable start with the seed ones. */
const upToDate = (s: Setup): Setup => dropForecast({ ...s, context: s.context ?? SEED.context, workflows: s.workflows ?? SEED.workflows });

/** Head office edits a draft; shops see the live version until it's published. */
export function useDayPlans() {
  const [savedLive, setLive] = usePretState<Setup>(`${KEY}-live`, SEED);
  const [savedDraft, setDraft] = usePretState<Setup>(`${KEY}-draft`, SEED);
  const live = useMemo(() => upToDate(savedLive), [savedLive]);
  const draft = useMemo(() => upToDate(savedDraft), [savedDraft]);
  const [viewer, setViewer] = usePretState<Viewer>(`${KEY}-viewer`, 'hq');
  const [publishedAt, setPublishedAt] = usePretState<string | null>(`${KEY}-published`, null);

  const changes = useMemo(() => changesOf(live, draft), [live, draft]);
  const edit = useCallback((fn: (s: Setup) => Setup) => setDraft(prev => fn(upToDate(prev))), [setDraft]);
  const publish = useCallback(() => {
    setLive(draft);
    setPublishedAt(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }));
  }, [draft, setLive, setPublishedAt]);
  const discard = useCallback(() => setDraft(live), [live, setDraft]);

  return { live, draft, edit, changes, publish, discard, publishedAt, viewer, setViewer };
}

/** Demo only: throws away every edit and goes back to Pret's Macromatix workflow. */
export const resetDayPlans = () => clearPretState(k => k.startsWith(`${KEY}-`));
