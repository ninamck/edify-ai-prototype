'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowRight, ArrowUpRight, FlaskConical, PlayCircle } from 'lucide-react';
import { PLAYBOOK_PATH, demoCustomer } from '@/lib/demoConfig';
import { MarkFace } from '@/components/Pret/dayplan/EdifyBuddy';
import { body, card, eyebrow, h2, hairline, kbd, linkStyle, page } from './startStyles';

/** The Notion guide that walks through this preview. Empty hides the link. */
const GUIDE_URL = '';
const VIDEO_URL = 'https://screen.studio/share/Uy8MKbRm';

const mark = (
  <span aria-hidden style={{ display: 'inline-flex', verticalAlign: 'middle', margin: '0 2px' }}>
    <MarkFace awake height={20} />
  </span>
);

const STEPS: { title: string; body: ReactNode; href: string; cta: string }[] = [
  {
    title: 'Open the day plan',
    body: "Day plan shows Tom's shift at Victoria Hub, the kitchen that makes food for the shops around it: what's on now, what's next, and how Edify has planned production, deliveries and checks around the day.",
    href: '/briefing',
    cta: 'Open the day plan',
  },
  {
    title: 'Open it from any page',
    body: (
      <>
        The Edify mark {mark} at the top right of most pages is the day plan too. Its eyes open when something needs you. Click it and the plan opens beside whatever you&rsquo;re doing, with Ask Edify at the bottom: type, or hold the mic and talk to it.
      </>
    ),
    href: '/assisted-ordering',
    cta: 'Try it from Orders',
  },
  {
    title: 'Change the day and watch it re-plan',
    body: (
      <>
        The bar under the plan moves the clock and makes things happen: sales ahead or behind, a recall, a slow morning. <strong>How it arrives</strong> shows the same plan on a phone. Press <kbd style={kbd}>D</kbd> to hide or show the bar.
      </>
    ),
    href: '/briefing',
    cta: 'Try it on the day plan',
  },
  {
    title: 'See how a plan is built',
    body: 'Day setup, then Day plans, is where head office sets the workflow every shop follows: the jobs, when they happen and who does them.',
    href: '/checklists/day-plans',
    cta: 'Open Day plans',
  },
  {
    title: 'Read the rules behind it',
    body: 'Settings, then Playbook, lists every rule, value and schedule shops work to. Ask Edify to add or change one and it shows what would change before anything goes live.',
    href: PLAYBOOK_PATH,
    cta: 'Open the Playbook',
  },
];

const ALSO: { label: string; body: string; href: string }[] = [
  { label: 'Orders', body: 'Suggested orders, approvals and what was placed.', href: '/assisted-ordering' },
  { label: 'Deliveries', body: 'Checking the BFL delivery and hub runs in.', href: '/receive' },
  { label: 'Credit scenarios', body: 'Door claims, special credits and what BFL says back.', href: '/receive' },
  { label: 'Recalls', body: 'A recall at the top of the day plan, and the check behind it.', href: '/briefing' },
  { label: 'Cash', body: 'Counts, closing the day, banking and history.', href: '/cash/today' },
];

/** Pret's preview: what this is, that it's a prototype, and where to start. */
export default function StartPage() {
  return (
    <main style={page}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span style={{ ...eyebrow, color: demoCustomer.accent }}>{demoCustomer.name} preview</span>
        <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800, lineHeight: 1.2 }}>Welcome, Natalia. This is a prototype.</h1>
        <p style={{ ...body, fontSize: 15.5, color: 'var(--color-text-primary)' }}>
          It shows where we&rsquo;re taking Edify for Pret. It&rsquo;s built to show the idea, not to run a shop: the shops, people and numbers are made up, and some screens are mock-ups.
        </p>
        <p style={{ ...body, fontSize: 15.5, color: 'var(--color-text-primary)' }}>
          The part we most want you to try is the day plan. It tells each shop what to do and when, and re-plans when the day changes: sales run ahead, a recall comes in, a job gets missed. Nina&rsquo;s short video walks through it, including her talking to it.
        </p>
        <p style={{ ...body, fontSize: 15.5 }}>
          We&rsquo;re still refining the concept internally while our engineers build the first version, so expect a lot of this to change. This is what we&rsquo;re thinking today. If you have feedback, or something doesn&rsquo;t fit how Pret runs a shop, pass it on.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <a href={VIDEO_URL} target="_blank" rel="noreferrer" style={{ ...linkStyle, padding: '0 18px', borderRadius: 10, background: 'var(--color-text-primary)', color: '#fff', textDecorationLine: 'none' }}>
            <PlayCircle size={16} aria-hidden />Watch the walkthrough<ArrowUpRight size={15} aria-hidden />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
          {GUIDE_URL && (
            <a href={GUIDE_URL} target="_blank" rel="noreferrer" style={{ ...linkStyle, padding: '0 18px', borderRadius: 10, border: '1px solid var(--color-border)', textDecorationLine: 'none' }}>
              Read the guide<ArrowUpRight size={15} aria-hidden />
              <span className="sr-only">(opens in Notion)</span>
            </a>
          )}
        </div>
      </header>

      <section aria-labelledby="start-h" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 id="start-h" style={h2}>Start with the day plan</h2>
        <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {STEPS.map((s, i) => (
            <li key={s.title} style={{ ...card, display: 'grid', gridTemplateColumns: '32px 1fr', gap: '4px 14px' }}>
              <span aria-hidden style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--color-accent-active)', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 13.5, fontWeight: 700 }}>{i + 1}</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}><span className="sr-only">Step {i + 1}: </span>{s.title}</h3>
                <p style={body}>{s.body}</p>
                <Link href={s.href} style={{ ...linkStyle, alignSelf: 'flex-start' }}>
                  {s.cta}<ArrowRight size={14} aria-hidden />
                </Link>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="also-h" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <h2 id="also-h" style={h2}>Also in here</h2>
          <Link href="/start/areas" style={linkStyle}>
            What to look at in each<ArrowRight size={14} aria-hidden />
          </Link>
        </div>
        <ul style={{ ...card, margin: 0, padding: 0, listStyle: 'none' }}>
          {ALSO.map((a, i) => (
            <li key={a.label} style={{ borderTop: i === 0 ? 'none' : hairline }}>
              <Link href={a.href} style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, padding: '8px 20px', textDecoration: 'none', color: 'inherit' }}>
                <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span style={{ fontSize: 14, fontWeight: 700 }}>{a.label}</span>
                  <span style={{ ...body, fontSize: 13 }}>{a.body}</span>
                </span>
                <ArrowRight size={15} aria-hidden color="var(--color-text-secondary)" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="know-h" style={{ ...card, background: '#FEF3E2', border: '1px solid #F5D9A8', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h2 id="know-h" style={{ ...h2, display: 'flex', alignItems: 'center', gap: 8, color: '#5C2A00' }}>
          <FlaskConical size={16} aria-hidden /> Good to know
        </h2>
        <ul style={{ ...body, color: '#5C2A00', margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <li>The production screens are prototype only. They show early thinking and work differently from production in Edify today.</li>
          <li>Nothing you do here reaches a real shop. Reset on the day plan puts it back to the start.</li>
          <li>Switch shop at the top of any page to see a station shop like King&rsquo;s Cross, an airport shop or a high-street shop.</li>
          <li>Come back to this page any time from Start here in the sidebar.</li>
        </ul>
      </section>
    </main>
  );
}
