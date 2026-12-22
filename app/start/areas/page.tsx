'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { demoCustomer } from '@/lib/demoConfig';
import { body, card, eyebrow, h2, linkStyle, page } from '../startStyles';

type Area = { id: string; label: string; href: string; what: string; tryIt: ReactNode[]; know?: string };

const AREAS: Area[] = [
  {
    id: 'orders',
    label: 'Orders',
    href: '/assisted-ordering',
    what: "Tomorrow's suggested order for each shop, worked out by Edify from sales, the forecast, stock and what's already coming in.",
    tryIt: [
      <>Press <strong>Demo</strong> at the bottom right and choose <strong>About to close, 14:45</strong> to see an order that&rsquo;s still open.</>,
      <>Open any line to see how Edify got to the figure: what&rsquo;s coming in, daily use, and the last three same weekdays.</>,
      <>Change a quantity by a lot and it asks for a reason. Go far over the suggestion and it needs the manager&rsquo;s approval, which shows under <strong>Review approvals</strong>.</>,
    ],
    know: "At cut-off, lines nobody changed take Edify's latest figure, the Support Centre checks the order and Edify sends it to BFL. The prototype still has a Place orders step at the end. The plan is that nobody has to press it.",
  },
  {
    id: 'deliveries',
    label: 'Deliveries',
    href: '/receive',
    what: 'The BFL delivery and the hub runs arriving at the shop, and the credits that follow.',
    tryIt: [
      <>Open the BFL delivery. It&rsquo;s filled in from the delivery notice, so lines that arrived as expected need nothing.</>,
      <>Mark a line short or damaged. It becomes a claim that asks for the evidence that reason needs, and won&rsquo;t send until it&rsquo;s complete.</>,
      <>Try <strong>Walk it with Edify</strong> to check a delivery in by voice. <strong>Credit notes</strong> shows where each claim is with BFL.</>,
    ],
  },
  {
    id: 'cash',
    label: 'Cash',
    href: '/cash/today',
    what: "The tills, the safe and the banking for the day, in one place, with every count, who did it and who witnessed it.",
    tryIt: [
      <>Open a till or safe count: notes and coins, what&rsquo;s counted against what&rsquo;s expected, and a comment when it&rsquo;s out by more than the limit.</>,
      <><strong>Close the day</strong> pulls the tills, safe and banking together. Banking is one bag at close, with charity in its own bag.</>,
      <><strong>Till activity</strong> shows voids, refunds, discounts and Joy of Pret. <strong>History</strong> looks back over past days.</>,
    ],
    know: 'The tills, safe counter, bank and collections are simulated. Set-up is a mock-up of what the Support Centre would configure.',
  },
  {
    id: 'stock',
    label: 'Manage stock',
    href: '/stock',
    what: 'Counting, live stock levels, waste and transfers. Counts also arrive as jobs on the day plan, from the count schedule or when Edify thinks stock looks wrong.',
    tryIt: [
      <>Start a <strong>Quick count</strong> and count by voice or from a list. A line that&rsquo;s far out asks for a recount.</>,
      <><strong>Live levels</strong> shows what Edify estimates is on the shelf now, against the last count.</>,
      <><strong>Waste</strong> and <strong>Transfers</strong> are the same jobs the day plan sends at close.</>,
    ],
    know: "Counting units are set on each product by the Support Centre. That screen isn't in this preview.",
  },
  {
    id: 'cogs',
    label: 'COGS',
    href: '/cogs',
    what: "Edify's cost of goods reporting: a daily flash report, single shop and consolidated views, line-level detail and variance.",
    tryIt: [<>Switch between the tabs, and between full and quick counts, to see how the numbers change.</>],
    know: "This is Edify's standard reporting. It isn't shaped for Pret yet.",
  },
];

/** The second page of Start here: what to look at in each area beyond the day plan. */
export default function StartAreasPage() {
  return (
    <main style={page}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Link href="/start" style={{ ...linkStyle, alignSelf: 'flex-start', minHeight: 32, fontSize: 13.5, fontWeight: 600 }}>
          <ArrowLeft size={14} aria-hidden />Start here
        </Link>
        <span style={{ ...eyebrow, color: demoCustomer.accent }}>{demoCustomer.name} preview</span>
        <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800, lineHeight: 1.2 }}>What to look at in each area</h1>
        <p style={{ ...body, fontSize: 15.5, color: 'var(--color-text-primary)' }}>
          The day plan sends shops into each of these. They&rsquo;re prototypes too, so some parts are mock-ups and the rules behind them are our reading of Pret&rsquo;s requirements so far.
        </p>
      </header>

      {AREAS.map(a => (
        <section key={a.id} aria-labelledby={`${a.id}-h`} style={{ ...card, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2 id={`${a.id}-h`} style={h2}>{a.label}</h2>
          <p style={{ ...body, color: 'var(--color-text-primary)' }}>{a.what}</p>
          <h3 style={{ margin: '4px 0 0', fontSize: 13.5, fontWeight: 700 }}>Try</h3>
          <ul style={{ ...body, margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {a.tryIt.map((t, i) => <li key={i}>{t}</li>)}
          </ul>
          {a.know && <p style={{ ...body, fontSize: 13.5, padding: '10px 12px', borderRadius: 10, background: 'var(--color-bg-surface)' }}><strong style={{ color: 'var(--color-text-primary)' }}>Good to know: </strong>{a.know}</p>}
          <Link href={a.href} style={{ ...linkStyle, alignSelf: 'flex-start' }}>
            Open {a.label}<ArrowRight size={14} aria-hidden />
          </Link>
        </section>
      ))}
    </main>
  );
}
