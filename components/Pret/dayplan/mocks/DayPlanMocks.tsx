'use client';

import { useState, type ReactNode } from 'react';
import MixMock from './MixMock';
import { C } from './parts';

type Device = 'phone' | 'tablet';

const DIRECTIONS = [
  { id: 'a', title: 'Answers land on the plan', text: "Actions start on the job. What you say or type changes the plan where you can see it, and today's record reads as a conversation. On a tablet the record is the right-hand column, with the bar at its foot.", Mock: MixMock },
];

/** Ask Edify on the day plan. Mock-up only. */
export default function DayPlanMocks() {
  const [device, setDevice] = useState<Device>('phone');
  const [run, setRun] = useState(0);
  return (
    <div style={{ minHeight: '100vh', background: '#ECE7DD', fontFamily: 'var(--font-mock-sans), Poppins, sans-serif', color: C.navy, padding: '28px 24px 48px' }}>
      <header style={{ maxWidth: 1100, margin: '0 auto 20px' }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>Ask Edify on the day plan</h1>
        <p style={{ margin: '6px 0 0', fontSize: 15, lineHeight: 1.5, maxWidth: 760 }}>
          King&apos;s Cross at 09:40, just after sales ran 18% ahead. Try three things: say the fridge temps, open a blue &ldquo;Moved by Edify&rdquo; label, then type &ldquo;the dishwasher&apos;s broken&rdquo; or ask &ldquo;what came short?&rdquo;.
        </p>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 14 }}>
          <div role="radiogroup" aria-label="Device" style={{ display: 'inline-flex', background: '#fff', borderRadius: 100, padding: 3, border: `1px solid ${C.line}` }}>
            {(['phone', 'tablet'] as Device[]).map(d => (
              <button key={d} type="button" role="radio" aria-checked={device === d} onClick={() => setDevice(d)} style={{ border: 'none', minHeight: 40, padding: '0 18px', borderRadius: 100, background: device === d ? C.navy : 'transparent', color: device === d ? '#fff' : C.navy, fontSize: 14, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                {d === 'phone' ? 'Phone' : 'Tablet'}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setRun(r => r + 1)} style={{ minHeight: 40, padding: '0 16px', borderRadius: 100, border: `1.5px solid ${C.navy}`, background: 'transparent', color: C.navy, fontSize: 14, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
            Start again
          </button>
        </div>
      </header>

      <div key={run} style={{ display: 'flex', flexDirection: device === 'phone' ? 'row' : 'column', flexWrap: 'wrap', gap: device === 'phone' ? 48 : 40, justifyContent: 'center', alignItems: device === 'phone' ? 'flex-start' : 'center' }}>
        {DIRECTIONS.map(({ id, title, text, Mock }) => (
          <figure key={id} style={{ margin: 0, width: device === 'phone' ? 410 : 1048 }}>
            <figcaption style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 18, fontWeight: 800 }}>{title}</div>
              <div style={{ fontSize: 14, lineHeight: 1.5, marginTop: 2, maxWidth: device === 'phone' ? 400 : 760 }}>{text}</div>
            </figcaption>
            {device === 'phone' ? <Phone><Mock device="phone" /></Phone> : <Tablet><Mock device="tablet" /></Tablet>}
          </figure>
        ))}
      </div>
    </div>
  );
}

function Phone({ children }: { children: ReactNode }) {
  return (
    <div style={{ width: 410, height: 864, borderRadius: 52, background: '#0B0D18', padding: 10, boxShadow: '0 20px 50px rgba(8,32,94,0.18)' }}>
      <div style={{ width: '100%', height: '100%', borderRadius: 42, overflow: 'hidden', background: C.cream, display: 'flex', flexDirection: 'column' }}>
        <div aria-hidden style={{ flex: 'none', height: 44, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 28px', fontSize: 14, fontWeight: 700, color: C.navy }}>
          <span>09:40</span>
          <span style={{ width: 96, height: 26, borderRadius: 20, background: '#0B0D18' }} />
          <span>5G</span>
        </div>
        <div style={{ flex: 1, minHeight: 0 }}>{children}</div>
      </div>
    </div>
  );
}

function Tablet({ children }: { children: ReactNode }) {
  return (
    <div style={{ width: 1048, height: 792, borderRadius: 36, background: '#0B0D18', padding: 12, boxShadow: '0 20px 50px rgba(8,32,94,0.18)' }}>
      <div style={{ width: '100%', height: '100%', borderRadius: 26, overflow: 'hidden', background: C.cream }}>{children}</div>
    </div>
  );
}
