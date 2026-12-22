'use client';

import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { ArrowRight, ArrowUpRight, FlaskConical } from 'lucide-react';
import { PLAYBOOK_PATH, demoCustomer } from '@/lib/demoConfig';

/** The Notion guide that walks through this preview. Empty hides the link. */
const GUIDE_URL = '';

const hairline = '1px solid var(--color-border-subtle)';
const card: CSSProperties = { background: '#fff', border: hairline, borderRadius: 14, padding: '18px 20px' };
const h2: CSSProperties = { margin: 0, fontSize: 17, fontWeight: 700, color: 'var(--color-text-primary)' };
const body: CSSProperties = { margin: 0, fontSize: 14, lineHeight: 1.55, color: 'var(--color-text-secondary)' };
const kbd: CSSProperties = { display: 'inline-block', minWidth: 20, padding: '0 6px', borderRadius: 6, border: '1px solid var(--color-border)', background: 'var(--color-bg-surface)', fontFamily: 'inherit', fontSize: 12.5, fontWeight: 700, textAlign: 'center', color: 'var(--color-text-primary)' };
const linkStyle: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 4, minHeight: 44, fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)', textDecorationLine: 'underline', textUnderlineOffset: 3 };

const STEPS: { title: string; body: ReactNode; href: string; cta: string }[] = [
  {
    title: 'Open the day plan',
    body: "Day plan shows Priya's shift at King's Cross: what's on now, what's next, and how Edify has planned the jobs around deliveries, rushes and checks.",
    href: '/briefing',
    cta: 'Open the day plan',
  },
  {
    title: 'Change the day and watch it re-plan',
    body: (
      <>
        The bar under the plan moves the clock and makes things happen: sales ahead or behind, a recall, a slow morning. <strong>How it arrives</strong> shows the same plan on a phone and in an email. Press <kbd style={kbd}>D</kbd> to hide or show the bar.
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
  { label: 'Deliveries', body: 'Checking a delivery in and raising credits.', href: '/receive' },
  { label: 'Cash', body: 'Counts, closing the day, banking and history.', href: '/cash/today' },
  { label: 'Manage stock', body: 'What needs attention, counts and history.', href: '/stock' },
  { label: 'COGS', body: 'Cost of goods, theoretical against actual.', href: '/cogs' },
];

/** Pret's preview: what this is, that it's early, and where to start. */
export default function StartPage() {
  return (
    <main style={{ maxWidth: 820, margin: '0 auto', padding: '40px 32px 80px', display: 'flex', flexDirection: 'column', gap: 32, color: 'var(--color-text-primary)' }}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: demoCustomer.accent }}>
          {demoCustomer.name} preview
        </span>
        <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800, lineHeight: 1.2 }}>Welcome, Natalia. This is early thinking.</h1>
        <p style={{ ...body, fontSize: 15.5, color: 'var(--color-text-primary)' }}>
          This preview shows where we&rsquo;re taking Edify for Pret: a day plan that tells each shop what to do and when, and re-plans when the day changes. Our engineers are building the first version now. We&rsquo;ll refine it as we learn how shops use it and how much the AI should do, so a lot of what you see will change.
        </p>
        <p style={{ ...body, fontSize: 15.5 }}>
          We want you to see how much we&rsquo;re trying to handle, and to tell us where it doesn&rsquo;t fit how Pret runs a shop.
        </p>
        {GUIDE_URL && (
          <a href={GUIDE_URL} target="_blank" rel="noreferrer" style={{ ...linkStyle, alignSelf: 'flex-start', padding: '0 18px', borderRadius: 10, background: 'var(--color-text-primary)', color: '#fff', textDecorationLine: 'none' }}>
            Read the guide<ArrowUpRight size={15} aria-hidden />
            <span className="sr-only">(opens in Notion)</span>
          </a>
        )}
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
        <h2 id="also-h" style={h2}>Also in here</h2>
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
          <li>The shops, people and numbers are made up, and nothing you do here reaches a real shop. Reset on the day plan puts it back to the start.</li>
          <li>Switch shop at the top of any page to see a hub, an airport shop or a high-street shop.</li>
          <li>Come back to this page any time from Start here in the sidebar.</li>
        </ul>
      </section>
    </main>
  );
}
