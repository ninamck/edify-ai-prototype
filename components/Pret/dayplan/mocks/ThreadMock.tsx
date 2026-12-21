'use client';

import { useEffect, useRef, useState } from 'react';
import { Mic } from 'lucide-react';
import EdifyMark from '@/components/EdifyMark/EdifyMark';
import { useMockDay, type MockDay } from './mockDay';
import { AfterYou, C, Composer, DayStrip, DoneEarlier, Headline, HeroCard, Listening, Readings, RecordEntry, RowList, RushBand, SectionLabel, SideCard, StatusChips, TopLine } from './parts';

/**
 * Direction B: the day as one thread. What happened, what you said and
 * what Edify did run in one stream above "Now". The bar sits at Now,
 * under the job, and what's next runs below it.
 */
export default function ThreadMock({ device }: { device: 'phone' | 'tablet' }) {
  const day = useMockDay();
  const scroller = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [barVisible, setBarVisible] = useState(true);
  const toNow = () => scroller.current?.querySelector('#now-line')?.scrollIntoView({ behavior: 'smooth', block: 'center' });

  useEffect(() => {
    const root = scroller.current;
    const now = root?.querySelector<HTMLElement>('#now-line');
    if (root && now) root.scrollTop += now.getBoundingClientRect().top - root.getBoundingClientRect().top - 120;
    if (!root || !bar.current) return;
    const io = new IntersectionObserver(([e]) => setBarVisible(e.isIntersecting), { root });
    io.observe(bar.current);
    return () => io.disconnect();
  }, [device]);

  const body = (wide: boolean) => (
    <>
      <TopLine />
      <Headline wide={wide} />
      <StatusChips />
      {wide && <DayStrip />}
      <div style={{ marginTop: 16 }}><DoneEarlier day={day} /></div>
      <Stream day={day} />
      <NowLine />
      <HeroCard day={day} mode="thread" wide={wide} />
      <div ref={bar} style={{ marginTop: 10, scrollMarginBottom: 16 }}><Composer day={day} onSent={() => setTimeout(() => bar.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 50)} /></div>
      <Next day={day} />
    </>
  );

  if (device === 'tablet') {
    return (
      <div style={{ height: '100%', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 300px', background: C.cream, color: C.navy }}>
        <div ref={scroller} style={{ overflowY: 'auto', padding: '20px 24px 28px' }}>{body(true)}</div>
        <aside aria-label="Shop at a glance" style={{ overflowY: 'auto', padding: '20px 20px 20px 0', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <SideCard title="Sales so far" value="£930">18% over plan. Lunch peak at 12:00.</SideCard>
          <SideCard title="Deliveries" value="2 of 3 in">BFL came late, in full. Victoria Hub run 2 due 10:30.</SideCard>
          <SideCard title="Tomorrow" value="347 items">Not checked yet. Check by 14:30.</SideCard>
        </aside>
      </div>
    );
  }

  return (
    <div style={{ height: '100%', position: 'relative', background: C.cream, color: C.navy }}>
      <div ref={scroller} style={{ height: '100%', overflowY: 'auto', padding: '14px 16px 96px' }}>{body(false)}</div>
      {!barVisible && <button
        type="button"
        aria-label="Speak to Edify"
        onClick={() => { toNow(); if (day.phase !== 'saved') day.listen(); else day.send("The dishwasher's broken."); }}
        style={{ position: 'absolute', right: 16, bottom: 18, width: 60, height: 60, borderRadius: '50%', border: 'none', background: C.navy, color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 24px rgba(8,32,94,0.28)', cursor: 'pointer' }}
      >
        <Mic size={24} />
      </button>}
    </div>
  );
}

/** The record and anything in flight, on a thin line down the left, ending at Now. */
function Stream({ day }: { day: MockDay }) {
  return (
    <div style={{ marginTop: 18, paddingLeft: 16, borderLeft: `2px solid ${C.line}`, display: 'flex', flexDirection: 'column', gap: 18 }}>
      {day.record.map(e => <RecordEntry key={e.id} entry={e} day={day} />)}
      {day.phase === 'listening' && <Listening />}
      {day.phase === 'readings' && (
        <div style={{ background: C.card, borderRadius: 16, border: `1px solid ${C.line}`, padding: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6, fontSize: 13, fontWeight: 600, color: C.muted }}><EdifyMark size={14} color={C.edify} /> 09:41 · Fridge temperatures, not saved yet</div>
          <Readings day={day} />
        </div>
      )}
    </div>
  );
}

function NowLine() {
  return (
    <div id="now-line" style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '20px 0 12px' }}>
      <span style={{ fontSize: 14, fontWeight: 800, color: C.navy }}>Now</span>
      <span style={{ flex: 1, height: 2, background: C.navy, borderRadius: 1 }} />
    </div>
  );
}

function Next({ day }: { day: MockDay }) {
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
    </>
  );
}
