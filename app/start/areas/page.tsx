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
    what: 'The BFL delivery and the hub runs arriving at the shop.',
    tryIt: [
      <>Open the BFL delivery. It&rsquo;s filled in from the delivery notice, so lines that arrived as expected need nothing.</>,
      <>Try <strong>Walk it with Edify</strong> to check a delivery in by voice, a group at a time, saying only what&rsquo;s wrong.</>,
    ],
  },
  {
    id: 'credits',
    label: 'Credit scenarios',
    href: '/receive',
    what: "Delivery credits, built from Pret's credit scenarios: what BFL credits on its own, what the shop claims at the door before 11:00, and special credits raised after the delivery is accepted.",
    tryIt: [
      <>On the BFL delivery, lines BFL has already settled, like not available, cancelled or substituted, say so and need nothing. A claim on them would be rejected.</>,
      <>Claim a line. Each reason asks for the evidence BFL needs, like photos and a specific comment for damage, and won&rsquo;t send until it&rsquo;s complete.</>,
      <>Press <strong>Demo</strong> at the bottom right and <strong>Jump to 11:01</strong>. Door claims switch off, and a quality problem becomes a special credit from the accepted delivery.</>,
      <>Under <strong>BFL responds</strong> in the same panel, accept, reject, ask for more evidence or investigate, and follow the claim&rsquo;s status. <strong>Credit notes</strong> shows where each claim is.</>,
    ],
    know: "BFL and StarKIS are simulated: the Demo panel plays BFL. The Support Centre's view of every claim comes later.",
  },
  {
    id: 'recalls',
    label: 'Recalls',
    href: '/briefing',
    what: 'When the Support Centre recalls a product or an ingredient, it goes to the top of every affected shop\u2019s day plan, and Edify re-plans the day around it.',
    tryIt: [
      <>On the day plan, press <strong>Leah sends a recall</strong>. It lands at the top with three steps and a due time. Edify moves the next job, and at a hub takes the product off the bench plan.</>,
      <>Press <strong>Start recall</strong>, count what you have and send the count. The recall credit goes to BFL with the recall reference, with no approval step.</>,
      <>For an ingredient recall, open Deliveries, press <strong>Demo</strong>, then <strong>Start an ingredient recall</strong> and <strong>Open the check</strong>. It lists the ingredient and the products on the shelf made with it.</>,
    ],
    know: 'A recall is against the item, not a delivery, so every shop on it can claim, whichever delivery brought the stock in.',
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
          The day plan sends shops into most of these. They&rsquo;re prototypes too, so some parts are mock-ups and the rules behind them are our reading of Pret&rsquo;s requirements so far.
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
