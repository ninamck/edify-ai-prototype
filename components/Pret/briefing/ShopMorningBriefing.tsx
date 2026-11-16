'use client';

import { useState } from 'react';
import { signedMoney } from '@/components/Pret/cashFixtures';
import { allCloses, useCashCloses } from '@/components/Pret/cashStore';
import { personFor } from '@/components/Pret/people';
import { greeting } from '@/components/Pret/tasks/TaskBriefing';
import { firstName, memberNamed, shopName, teamAt } from '@/components/Pret/tasks/teams';
import { isForMe, useShopTodo } from '@/components/Pret/tasks/todo';
import { BriefingFrame, Columns, HowItsMade, Masthead, MoreLink, NeedItem, NeedList, Section, type NeedAction } from './BriefingKit';
import { deliveriesAt, ESTATE_WASTE_PCT, gbp, pctOff, WASTE_PCT, todayForecast, yesterdaySales, type DeliveryDrop, type DeliveryStatus } from './briefingData';

const ORDER_CUTOFF = '14:00';
const time = (d: Date) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const longDate = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

/** How a delivery stood when this briefing was prepared. */
function statusAt(d: DeliveryDrop, at: string): DeliveryStatus {
  if (d.arrivedAt && d.arrivedAt <= at) return d.status;
  // The demo day stops at 08:00: anything due after that arrives on time.
  if (d.status === 'due') return d.window[1] <= at ? 'arrived' : 'due';
  return d.window[1] <= at ? 'missing' : 'due';
}

type Need = { title: string; body: string; source: string; actions: NeedAction[]; tone: 'bad' | 'neutral' };

function deliveryNeed(d: DeliveryDrop, status: DeliveryStatus): Need | null {
  if (status === 'missing') {
    return {
      title: `${d.from} hasn't arrived`,
      body: `${d.what} was due ${d.window[0]} to ${d.window[1]}. Edify has chased ${d.from} and will tell you when they reply.`,
      source: 'From the Support Centre rule: chase a supplier an hour after its window',
      actions: [{ label: "See what's on it", href: '/receive' }],
      tone: 'bad',
    };
  }
  if (status === 'short' && d.short) {
    return {
      title: `${d.from} came in ${d.short.items} items short`,
      body: `${d.short.lines.slice(0, 2).join(', ')}${d.short.lines.length > 2 ? `, and ${d.short.lines.length - 2} more` : ''}. The Support Centre can see it too.`,
      source: `Recorded when the delivery came in at ${d.arrivedAt}`,
      actions: [{ label: 'See what was short', href: '/receive' }],
      tone: 'bad',
    };
  }
  return null;
}

/** A shop manager's briefing: the few things for today, then one line on yesterday. */
export default function ShopMorningBriefing({ siteId }: { siteId: string }) {
  const person = personFor(siteId);
  const me = memberNamed(person.name);
  const items = useShopTodo(siteId);
  const [closes] = useCashCloses();
  const [now] = useState(() => new Date());
  const at = me?.shift?.split('-')[0] ?? '06:00';
  const prepared = new Date(now);
  prepared.setHours(Number(at.slice(0, 2)), Number(at.slice(3)), 0, 0);

  const drops = deliveriesAt(siteId).map(d => ({ d, status: statusAt(d, at) }));
  const deliveryNeeds = drops.map(x => deliveryNeed(x.d, x.status)).filter((n): n is Need => !!n);
  const today = items.filter(i => i.status === 'due' || i.status === 'overdue');
  const mine = today.filter(i => isForMe(i, me)).sort((a, b) => (a.due?.getTime() ?? Infinity) - (b.due?.getTime() ?? Infinity));
  const taskNeeds: Need[] = mine.map(i => ({
    title: i.title,
    body: `${i.due ? `${i.status === 'overdue' ? 'Overdue, was due by' : 'By'} ${time(i.due)}. ` : ''}${i.why ?? ''}`.trim(),
    source: `From ${i.from}`,
    actions: [{ label: 'Start', href: i.href }],
    tone: i.status === 'overdue' ? 'bad' : 'neutral',
  }));
  const needs = [...deliveryNeeds, ...taskNeeds].slice(0, 3);
  const firstDue = mine.find(i => i.due)?.due;
  const overdue = mine.filter(i => i.status === 'overdue').length;

  const forecast = todayForecast(siteId);
  const sales = yesterdaySales(siteId);
  const off = pctOff(sales);

  const myClose = allCloses(siteId, closes, now).find(c => c.day === -1);
  const myWaste = WASTE_PCT[siteId] ?? null;

  const team = teamAt(siteId).filter(m => m.shift && m.name !== person.name).sort((a, b) => a.shift!.localeCompare(b.shift!));
  const missing = drops.filter(x => x.status === 'missing');

  const headline = [
    missing.length ? `${missing.map(x => x.d.from).join(' and ')} ${missing.length === 1 ? "hasn't" : "haven't"} arrived yet.` : 'Your deliveries are on track.',
    !mine.length
      ? 'Nothing else needs you before the order.'
      : overdue
        ? `${mine.length} ${mine.length === 1 ? 'thing is' : 'things are'} on your To do today and ${overdue} ${overdue === 1 ? 'is' : 'are'} already overdue.`
        : `${mine.length} ${mine.length === 1 ? 'thing is' : 'things are'} on your To do today${firstDue ? `, the first by ${time(firstDue)}` : ''}.`,
  ].join(' ');

  return (
    <BriefingFrame
      width={520}
      email={{ to: person.name, subject: `Your morning: ${headline.split('.')[0]}`, time: at }}
      other={{ href: '/support-centre/briefing', label: "See the Support Centre's briefing" }}
    >
      <Masthead kicker={`${shopName(siteId)} · ${longDate(now)}`} title={`${greeting(prepared)}, ${firstName(person.name)}`} meta={`Prepared at ${at}, when your shift starts`}>
        {headline}
      </Masthead>

      {needs.length > 0 && (
        <Section title={needs.length === 1 ? 'One thing for you' : `${needs.length} things for you`}>
          <NeedList>
            {needs.map((n, i) => <NeedItem key={n.title} n={i + 1} {...n} />)}
          </NeedList>
          {today.length > needs.length && <MoreLink href="/checklists/complete">See all {today.length} on your To do</MoreLink>}
        </Section>
      )}

      <Section title="Today" aside={`Forecast ${gbp(forecast.total)}`}>
        <Columns
          height={64}
          label={`Forecast by part of the day: morning ${gbp(forecast.byPhase.morning)}, midday ${gbp(forecast.byPhase.midday)}, afternoon ${gbp(forecast.byPhase.afternoon)}`}
          bars={[
            { label: 'Morning', value: forecast.byPhase.morning, caption: gbp(forecast.byPhase.morning) },
            { label: 'Midday', value: forecast.byPhase.midday, caption: gbp(forecast.byPhase.midday), strong: true },
            { label: 'Afternoon', value: forecast.byPhase.afternoon, caption: gbp(forecast.byPhase.afternoon) },
          ]}
        />
        <dl style={{ margin: '14px 0 0', display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '6px 14px', fontSize: 13.5 }}>
          <dt style={{ color: 'var(--color-text-secondary)' }}>On with you</dt>
          <dd style={{ margin: 0 }}>{team.length ? team.map(m => `${firstName(m.name)} ${m.shift!.replace('-', ' to ')}`).join(', ') : 'Nobody else today'}</dd>
          <dt style={{ color: 'var(--color-text-secondary)' }}>Order closes</dt>
          <dd style={{ margin: 0 }}>{ORDER_CUTOFF}. Your suggested order is ready to check.</dd>
        </dl>
        <MoreLink href="/assisted-ordering">Check the order</MoreLink>
      </Section>

      <Section title="Yesterday">
        <ul style={{ margin: 0, padding: 0, listStyle: 'none', fontSize: 13.5, lineHeight: 1.5 }}>
          <li style={{ padding: '4px 0' }}>
            Sales {gbp(sales.actual)}, <strong style={{ color: off < -3 ? 'var(--color-error)' : 'inherit' }}>{Math.abs(off).toFixed(0)}% {off >= 0 ? 'above' : 'below'} forecast</strong>.
          </li>
          {myWaste !== null && (
            <li style={{ padding: '4px 0' }}>
              Waste <strong style={{ color: myWaste > ESTATE_WASTE_PCT + 1 ? 'var(--color-error)' : 'inherit' }}>{myWaste.toFixed(1)}%</strong> of sales. The average across shops was {ESTATE_WASTE_PCT.toFixed(1)}%.
            </li>
          )}
          {myClose && (
            <li style={{ padding: '4px 0' }}>
              Banked by {firstName(myClose.by)}, {myClose.variance === 0 ? 'exactly right' : `${signedMoney(myClose.variance)} ${myClose.variance > 0 ? 'over' : 'short'}`}.
            </li>
          )}
        </ul>
      </Section>

      <HowItsMade
        rows={[
          ['When', 'When your shift starts'],
          ['For', `${person.name}, ${person.role}`],
          ['Looks at', 'Your deliveries, your To do, the forecast and last night’s close'],
          ['Edify can', 'Chase late deliveries. Anything else waits for you.'],
        ]}
      />
    </BriefingFrame>
  );
}
