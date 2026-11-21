'use client';

import { Part, Prose, TextLink } from '@/components/Pret/briefing/BriefingKit';
import { useCashAudience } from '@/components/Pret/cashOperators';
import { ageLabel } from './bronxData';
import { useFeedback, weekSummary } from './feedbackState';

/** The guest feedback part of the morning briefing: what explains the week, and who is waiting. */
export default function BriefingFeedback() {
  const [audience] = useCashAudience();
  const { tickets, ripples } = useFeedback();
  const s = weekSummary(tickets, ripples);
  if (audience !== 'dunkin') return null;

  return (
    <Part title="Guest feedback" meta={`${s.low.length} low ratings this week`}>
      <Prose>
        {s.headline} {s.waiting.length} {s.waiting.length === 1 ? 'guest is' : 'guests are'} waiting on a reply
        {s.oldest && `, the oldest for ${ageLabel(s.oldest.at)} at ${s.oldest.store.name}`}.
      </Prose>
      <div style={{ marginTop: 12 }}>
        <TextLink href="/feedback">Open guest feedback</TextLink>
      </div>
    </Part>
  );
}
