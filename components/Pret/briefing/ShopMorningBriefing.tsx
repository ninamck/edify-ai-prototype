'use client';

import { useState, type ReactNode } from 'react';
import { signedMoney } from '@/components/Pret/cashFixtures';
import { allCloses, useCashCloses } from '@/components/Pret/cashStore';
import { personFor } from '@/components/Pret/people';
import { greeting } from '@/components/Pret/tasks/TaskBriefing';
import { firstName, memberNamed, shopName, teamAt } from '@/components/Pret/tasks/teams';
import { isForMe, useShopTodo } from '@/components/Pret/tasks/todo';
import { BriefingFrame, Masthead, Part, Prose, SignOff, SplitBar, Stats, TextLink, ToDoList, ToDoRow } from './BriefingKit';
import { deliveriesAt, ESTATE_WASTE_PCT, gbp, pctOff, signedPct, todayForecast, WASTE_PCT, yesterdaySales, type DeliveryDrop, type DeliveryStatus } from './briefingData';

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

type Row = { key: string; marker: string; late?: boolean; title: string; body?: ReactNode; why?: string; link?: { href: string; label: string } };

function deliveryRow(d: DeliveryDrop, status: DeliveryStatus): Row | null {
  if (status === 'missing') {
    return {
      key: d.id,
      marker: 'Now',
      late: true,
      title: `${d.from} hasn't arrived`,
      body: `It was due between ${d.window[0]} and ${d.window[1]}. Edify has chased ${d.from} and will tell you when they reply.`,
      link: { href: '/receive', label: "See what's on it" },
    };
  }
  if (status === 'short' && d.short) {
    return {
      key: d.id,
      marker: d.arrivedAt!,
      late: true,
      title: `${d.from} came in ${d.short.items} items short`,
      body: `${d.short.lines.slice(0, 2).join(', ')}${d.short.lines.length > 2 ? ` and ${d.short.lines.length - 2} more` : ''}. The Support Centre has seen it.`,
      link: { href: '/receive', label: 'See what was short' },
    };
  }
  return null;
}

function teamLine(siteId: string, me: string, at: string): string {
  const on = teamAt(siteId).filter(m => m.shift && m.name !== me).sort((a, b) => a.shift!.localeCompare(b.shift!));
  if (!on.length) return "You're on your own today.";
  const parts = on.map(m => {
    const [from, to] = m.shift!.split('-');
    return from <= at ? `${firstName(m.name)} until ${to}` : `${firstName(m.name)} from ${from}`;
  });
  return `On with you: ${parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0]}.`;
}

/** A shop manager's briefing: the shift ahead in time order, then one look back at yesterday. */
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
  const missing = drops.filter(x => x.status === 'missing').map(x => x.d);
  const deliveryRows = drops.map(x => deliveryRow(x.d, x.status)).filter((r): r is Row => !!r);
  const today = items.filter(i => i.status === 'due' || i.status === 'overdue');
  const mine = today.filter(i => isForMe(i, me)).sort((a, b) => (a.due?.getTime() ?? Infinity) - (b.due?.getTime() ?? Infinity));
  // Late as of when the briefing was prepared, not as of whenever it's read.
  const lateAtPrep = (i: (typeof mine)[number]) => !!i.due && i.due.getTime() < prepared.getTime();
  const overdue = mine.filter(lateAtPrep);
  const taskRows: Row[] = mine.slice(0, Math.max(1, 3 - deliveryRows.length)).map(i => ({
    key: i.id,
    marker: i.due ? time(i.due) : 'Today',
    late: lateAtPrep(i),
    title: i.title,
    body: i.why,
    why: `${lateAtPrep(i) ? 'Overdue. ' : ''}From ${i.from}.`,
    link: { href: i.href, label: 'Start' },
  }));
  const rows: Row[] = [
    ...deliveryRows,
    ...taskRows,
    { key: 'order', marker: ORDER_CUTOFF, title: 'Order closes', body: 'Your suggested order is ready. Check the lines Edify flagged, then send it.', link: { href: '/assisted-ordering', label: 'Check the order' } },
  ];

  const next = mine.find(i => i.due && !lateAtPrep(i));
  const lede = [
    missing.length ? `${missing.map(d => d.from).join(' and ')} ${missing.length === 1 ? "hasn't" : "haven't"} arrived, so Edify has chased ${missing.length === 1 ? 'them' : 'both'}.` : 'Your deliveries are in.',
    overdue.length ? `${overdue.length} ${overdue.length === 1 ? 'thing from earlier is' : 'things from earlier are'} overdue.` : '',
    next ? `Next up is ${next.title.charAt(0).toLowerCase()}${next.title.slice(1)}, due by ${time(next.due!)}.` : '',
    `The order closes at ${ORDER_CUTOFF}.`,
  ].filter(Boolean).join(' ');

  const forecast = todayForecast(siteId);
  const sales = yesterdaySales(siteId);
  const off = pctOff(sales);
  const close = allCloses(siteId, closes, now).find(c => c.day === -1);
  const waste = WASTE_PCT[siteId] ?? null;
  const highest = waste !== null && waste === Math.max(...Object.values(WASTE_PCT));
  const peak = (['morning', 'midday', 'afternoon'] as const).reduce((a, b) => (forecast.byPhase[b] > forecast.byPhase[a] ? b : a));
  const peakShare = Math.round((forecast.byPhase[peak] / Math.max(1, forecast.total)) * 100);

  return (
    <BriefingFrame
      width={560}
      email={{ to: person.name, subject: missing.length ? `${missing[0].from} is late. Your shift at ${shopName(siteId)}` : `Your shift at ${shopName(siteId)}`, time: at }}
      other={{ href: '/support-centre/briefing', label: "See the Support Centre's briefing" }}
    >
      <Masthead dateline={`${shopName(siteId)} · ${longDate(now)} · ${at}`} headline={`${greeting(prepared)}, ${firstName(person.name)}.`}>
        {lede}
      </Masthead>

      <Part title="Your shift" meta={`${mine.length} on your To do`}>
        <ToDoList>
          {rows.map((r, i) => (
            <ToDoRow key={r.key} first={i === 0} marker={r.marker} markerTone={r.late ? 'bad' : undefined} title={r.title} why={r.why} link={r.link}>
              {r.body}
            </ToDoRow>
          ))}
        </ToDoList>
        {mine.length > taskRows.length && (
          <div style={{ marginTop: 4 }}>
            <TextLink href="/checklists/complete">See all {mine.length} on your To do</TextLink>
          </div>
        )}
      </Part>

      <Part title="Today" meta={`Forecast ${gbp(forecast.total)}`}>
        <SplitBar
          label={`Forecast by part of the day: morning ${gbp(forecast.byPhase.morning)}, midday ${gbp(forecast.byPhase.midday)}, afternoon ${gbp(forecast.byPhase.afternoon)}`}
          parts={[
            { label: 'Morning', value: forecast.byPhase.morning, caption: gbp(forecast.byPhase.morning) },
            { label: 'Midday', value: forecast.byPhase.midday, caption: gbp(forecast.byPhase.midday) },
            { label: 'Afternoon', value: forecast.byPhase.afternoon, caption: gbp(forecast.byPhase.afternoon) },
          ]}
        />
        <Prose>
          {peak.charAt(0).toUpperCase() + peak.slice(1)} is {peakShare}% of the day. {teamLine(siteId, person.name, at)}
        </Prose>
      </Part>

      <Part title="Yesterday">
        <Stats
          items={[
            { label: 'Sales', value: gbp(sales.actual), delta: signedPct(off), tone: off < -3 ? 'bad' : off > 3 ? 'good' : undefined, note: 'on forecast' },
            ...(waste !== null
              ? [highest
                  ? { label: 'Waste', value: `${waste.toFixed(1)}%`, tone: 'bad' as const, delta: 'Highest of any shop' }
                  : { label: 'Waste', value: `${waste.toFixed(1)}%`, note: `Shops average ${ESTATE_WASTE_PCT.toFixed(1)}%` }]
              : []),
            ...(close ? [{ label: 'Banked', value: close.variance === 0 ? 'Exact' : signedMoney(close.variance), note: `by ${firstName(close.by)}` }] : []),
          ]}
        />
      </Part>

      <SignOff>Edify sends this when your shift starts. It chases late deliveries for you. Everything else waits for you.</SignOff>
    </BriefingFrame>
  );
}
