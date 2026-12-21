'use client';

import { useEffect, useRef, useState } from 'react';
import { useMockDay, type MockDay } from './mockDay';
import { AfterYou, AnswerSheet, C, Composer, DayStrip, DoneEarlier, Headline, HeroCard, RecordEntry, RowList, RushBand, SectionLabel, StatusChips, TopLine } from './parts';

/**
 * Direction A: answers land on the plan. Actions start on the job, what
 * you say changes the rows in place, and the day's record reads as a
 * conversation. On a tablet the record is the right-hand column and the
 * bar sits at its foot.
 */
export default function MixMock({ device }: { device: 'phone' | 'tablet' }) {
  const day = useMockDay();
  const scroller = useRef<HTMLDivElement>(null);
  const toHero = (where: 'plan' | 'answer') => {
    if (where === 'plan') {
      scroller.current?.querySelector('#hero-inline')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    setTimeout(() => scroller.current?.querySelector('[data-fresh]')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  if (device === 'tablet') {
    return (
      <div style={{ height: '100%', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 360px', background: C.cream, color: C.navy }}>
        <div ref={scroller} style={{ overflowY: 'auto', padding: '20px 24px 28px' }}>
          <TopLine />
          <Headline wide />
          <StatusChips />
          <DayStrip />
          <div style={{ marginTop: 16 }}><HeroCard day={day} mode="inline" wide /></div>
          <Plan day={day} />
        </div>
        <aside aria-label="Today" style={{ display: 'flex', flexDirection: 'column', minHeight: 0, background: C.card, borderLeft: `1px solid ${C.line}` }}>
          <header style={{ padding: '20px 20px 8px' }}>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Today</h2>
            <p style={{ margin: '2px 0 0', fontSize: 14, color: C.muted }}>What&apos;s happened, and what Edify did about it</p>
          </header>
          <Thread day={day} />
          <div style={{ padding: '10px 14px 14px' }}><Composer day={day} onSent={toHero} /></div>
        </aside>
      </div>
    );
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: C.cream, color: C.navy, position: 'relative' }}>
      <div ref={scroller} style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '14px 16px 24px' }}>
        <TopLine />
        <Headline />
        <StatusChips />
        <div style={{ marginTop: 16 }}><HeroCard day={day} mode="inline" /></div>
        <Plan day={day} />
        <TodayFolded day={day} />
      </div>
      <div style={{ flex: 'none', position: 'relative', padding: '18px 12px 12px', marginTop: -18, background: `linear-gradient(to bottom, rgba(252,246,232,0), ${C.cream} 18px)` }}>
        <AnswerSheet day={day} />
        <Composer day={day} onSent={toHero} />
      </div>
    </div>
  );
}

function Plan({ day }: { day: MockDay }) {
  const { plan } = day;
  return (
    <>
      <SectionLabel>Also now</SectionLabel>
      <RowList rows={plan.alsoNow} day={day} />
      <SectionLabel>{plan.sections[0].label}</SectionLabel>
      <RowList rows={plan.sections[0].rows} day={day} />
      <RushBand {...plan.rush} />
      <SectionLabel>{plan.sections[1].label}</SectionLabel>
      <RowList rows={plan.sections[1].rows} day={day} />
      <AfterYou text={plan.afterYou} />
      <div style={{ marginTop: 12 }}><DoneEarlier day={day} /></div>
    </>
  );
}

function Thread({ day }: { day: MockDay }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [day.record.length]);
  return (
    <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '8px 20px 12px', display: 'flex', flexDirection: 'column', gap: 18 }}>
      {day.record.map(e => <RecordEntry key={e.id} entry={e} day={day} />)}
      <div ref={end} />
    </div>
  );
}

/** On a phone the record folds away at the end of the plan. */
function TodayFolded({ day }: { day: MockDay }) {
  const [all, setAll] = useState(false);
  const shown = all ? day.record : day.record.slice(-2);
  return (
    <>
      <SectionLabel right={`${day.record.length} entries`}>Today, so far</SectionLabel>
      <div style={{ background: C.card, borderRadius: 16, border: `1px solid ${C.line}`, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        {day.record.length > 2 && (
          <button type="button" aria-expanded={all} onClick={() => setAll(a => !a)} style={{ border: 'none', background: 'none', padding: 0, minHeight: 32, textAlign: 'left', fontSize: 14, fontWeight: 700, color: C.navy, textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit' }}>
            {all ? 'Show less' : `Show ${day.record.length - 2} earlier`}
          </button>
        )}
        {shown.map(e => <RecordEntry key={e.id} entry={e} day={day} />)}
      </div>
    </>
  );
}
