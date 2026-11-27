'use client';

import { useState } from 'react';
import { mergeInstances, useChecklistStore } from '@/app/checklists/templatesStore';
import { CASH_SHOPS, money, signedMoney } from '@/components/Pret/cashFixtures';
import {
  alertsFor,
  allCloses,
  rulesFor,
  useCashCloses,
  useCashCollections,
  useCashCorrections,
  useCashCounts,
  useRuleChanges,
} from '@/components/Pret/cashStore';
import { whenDate } from '@/components/Pret/countStore';
import { SUPPORT_CENTRE } from '@/components/Pret/people';
import { useSentTasks } from '@/components/Pret/tasks/taskStore';
import { useStarting } from '@/components/Pret/tasks/TaskBriefing';
import { TASK_SHOPS } from '@/components/Pret/tasks/teams';
import BriefingFeedback from '@/components/Feedback/BriefingFeedback';
import {
  Bad,
  BriefingFrame,
  DeliveryTimeline,
  Handled,
  Masthead,
  MiniDiverge,
  Part,
  Prose,
  SignOff,
  Spark,
  Stats,
  TextLink,
  ToDoList,
  ToDoRow,
  useNarrow,
} from './BriefingKit';
import {
  countByStatus,
  DELIVERIES,
  deliveriesAt,
  DELIVERY_STATUS_LABEL,
  ESTATE_WASTE_PCT,
  estateSales,
  gbp,
  pctOff,
  signedPct,
  SUPPLIER_ON_TIME,
  WASTE_PCT,
  yesterdaySales,
  type DeliveryDrop,
} from './briefingData';
import SupportCentreHome from './SupportCentreHome';

const PREPARED = '08:00';
const NUMBER = ['No', 'One', 'Two', 'Three', 'Four', 'Five'];
const time = (d: Date) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const longDate = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

function rowNote(drops: DeliveryDrop[]): string {
  const issues = drops.filter(d => d.status !== 'arrived' && d.status !== 'due');
  if (issues.length) return issues.map(d => `${d.from} ${DELIVERY_STATUS_LABEL[d.status].toLowerCase()}`).join(', ');
  const due = drops.filter(d => d.status === 'due').length;
  return due ? `All in so far, ${due} to come` : 'All in';
}

export type ShopRow = { siteId: string; name: string; salesPct: number; wastePct: number | null; deliveries: string; deliveriesBad: boolean; variance: number | null; alerts: number };

export function useShopRows(now: Date): ShopRow[] {
  const [counts] = useCashCounts();
  const [closes] = useCashCloses();
  const [collections] = useCashCollections();
  const [corrections] = useCashCorrections();
  const [ruleChanges] = useRuleChanges();
  return TASK_SHOPS.map(s => {
    const cash = CASH_SHOPS.find(c => c.siteId === s.siteId);
    const close = cash ? allCloses(s.siteId, closes, now).find(c => c.day === -1) : undefined;
    const alerts = cash
      ? alertsFor(cash, { counts, closes, collections, corrections, rules: rulesFor(s.siteId, ruleChanges, now) }, now).filter(a => a.day >= -1).length
      : 0;
    const c = countByStatus(deliveriesAt(s.siteId));
    const issues = [c.missing && `${c.missing} not arrived`, c.short && `${c.short} short`, c.late && `${c.late} late`].filter(Boolean);
    return {
      siteId: s.siteId,
      name: s.short,
      salesPct: pctOff(yesterdaySales(s.siteId)),
      wastePct: WASTE_PCT[s.siteId] ?? null,
      deliveries: issues.length ? issues.join(', ') : 'All in',
      deliveriesBad: c.missing > 0,
      variance: close ? close.variance : null,
      alerts,
    };
  });
}

function ShopsTable({ rows }: { rows: ShopRow[] }) {
  const narrow = useNarrow();
  const max = Math.max(10, ...rows.map(r => Math.abs(r.salesPct)));
  const red = { color: 'var(--color-error)', fontWeight: 600 } as const;
  const soft = { color: 'var(--color-text-secondary)' } as const;
  const cells = (r: ShopRow) => [
    { label: 'Sales v forecast', value: signedPct(r.salesPct), style: r.salesPct < -5 ? red : undefined, bar: true },
    { label: 'Waste', value: r.wastePct === null ? 'Not logged' : `${r.wastePct.toFixed(1)}%`, style: r.wastePct !== null && r.wastePct > 6 ? red : undefined },
    { label: 'Deliveries', value: r.deliveries, style: r.deliveriesBad ? red : r.deliveries === 'All in' ? soft : undefined },
    { label: 'Banked', value: r.variance === null ? 'Not on Edify' : r.variance === 0 ? 'Exact' : signedMoney(r.variance), style: r.variance === null ? soft : Math.abs(r.variance) > 5 ? red : undefined },
    { label: 'Cash alerts', value: r.alerts ? String(r.alerts) : 'None', style: r.alerts ? undefined : soft },
  ];

  if (narrow) {
    return (
      <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
        {rows.map((r, i) => (
          <li key={r.siteId} style={{ padding: '12px 0', borderTop: i ? '1px solid var(--color-border-subtle)' : 'none' }}>
            <p style={{ margin: '0 0 6px', fontSize: 14.5, fontWeight: 600 }}>{r.name}</p>
            <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: '1fr auto', gap: '3px 12px', fontSize: 13.5 }}>
              {cells(r).map(c => (
                <div key={c.label} style={{ display: 'contents' }}>
                  <dt style={soft}>{c.label}</dt>
                  <dd style={{ margin: 0, textAlign: 'right', fontVariantNumeric: 'tabular-nums', ...c.style }}>{c.value}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    );
  }

  const th = { textAlign: 'right', padding: '0 0 10px 16px', fontSize: 12.5, fontWeight: 500, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' } as const;
  const td = { textAlign: 'right', padding: '11px 0 11px 16px', fontSize: 14, borderTop: '1px solid var(--color-border-subtle)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' } as const;
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
      <caption style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Every shop, yesterday and this morning</caption>
      <thead>
        <tr>
          <th scope="col" style={{ ...th, textAlign: 'left', paddingLeft: 0 }}>Shop</th>
          {cells(rows[0]).map(c => <th key={c.label} scope="col" style={th}>{c.label}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map(r => (
          <tr key={r.siteId}>
            <th scope="row" style={{ ...td, textAlign: 'left', paddingLeft: 0, fontWeight: 600 }}>{r.name}</th>
            {cells(r).map(c => (
              <td key={c.label} style={{ ...td, ...c.style }}>
                {c.bar && <><MiniDiverge value={r.salesPct} max={max} />{'  '}</>}
                <span style={{ display: 'inline-block', minWidth: c.bar ? 38 : 0 }}>{c.value}</span>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Suppliers() {
  const narrow = useNarrow();
  return (
    <div>
      {SUPPLIER_ON_TIME.map((s, i) => {
        const last = s.weeks[s.weeks.length - 1];
        const change = last - s.weeks[0];
        return (
          <div key={s.supplier} style={{ display: 'grid', gridTemplateColumns: narrow ? '1fr auto auto' : '170px auto 1fr', alignItems: 'center', gap: 16, padding: '9px 0', borderTop: i ? '1px solid var(--color-border-subtle)' : 'none' }}>
            <span style={{ fontSize: 14, fontWeight: 600 }}>{s.supplier}</span>
            <Spark values={s.weeks} low={90} label={`${s.supplier} on time and in full, last four weeks: ${s.weeks.join('%, ')}%`} />
            <span style={{ fontSize: 14, fontVariantNumeric: 'tabular-nums', textAlign: narrow ? 'right' : 'left' }}>
              {last < 90 ? <Bad>{last}%</Bad> : <strong style={{ fontWeight: 600 }}>{last}%</strong>}
              {!narrow && <span style={{ color: 'var(--color-text-secondary)' }}> last week{change ? `, ${change > 0 ? 'up' : 'down'} ${Math.abs(change)} points in a month` : ''}</span>}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Leah's 08:00 briefing: what needs her across the estate, then how the estate is doing. */
export default function EstateMorningBriefing() {
  const [now] = useState(() => new Date());
  const store = useChecklistStore();
  const [sent] = useSentTasks();
  const starting = useStarting(TASK_SHOPS.map(s => s.siteId), now);
  const rows = useShopRows(now);

  const counts = countByStatus(DELIVERIES);
  const landed = DELIVERIES.length - counts.due;
  const missing = DELIVERIES.filter(d => d.status === 'missing');
  const sales = estateSales(1);
  const salesPct = pctOff(sales);
  const week = [7, 6, 5, 4, 3, 2, 1].map(d => estateSales(d).actual);
  const worst = [...rows].sort((a, b) => a.salesPct - b.salesPct)[0];
  const wasteLeader = [...rows].sort((a, b) => (b.wastePct ?? 0) - (a.wastePct ?? 0))[0];
  const banked = rows.filter(r => r.variance !== null);
  const offBanking = banked.filter(r => Math.abs(r.variance!) > 5);
  const alerts = rows.reduce((n, r) => n + r.alerts, 0);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  const records = mergeInstances(store.instances).filter(i => i.siteId && !i.cancelled);
  const openSent = sent.filter(t => t.status === 'open').map(t => ({
    id: t.id,
    title: t.title,
    done: t.deliveries.filter(d => records.find(r => r.id === d.instanceId)?.status === 'complete').length,
    total: t.deliveries.length,
    due: whenDate(t.dueAt),
  }));

  const steady = Math.abs(salesPct) < 3;
  const outlier = worst.salesPct < -5
    ? `, but ${worst.name} was ${Math.abs(worst.salesPct).toFixed(0)}% under${worst.siteId === wasteLeader.siteId ? ' and wasted more than any other shop' : ''}`
    : '';
  const lede =
    'Fresh Direct is still on its way to Gatwick Hub, which builds Heathrow’s 11:00 run. Islington’s Hub run came in 18 items short. ' +
    `Yesterday was ${steady ? 'steady' : salesPct > 0 ? 'busy' : 'quiet'}: the estate sold ${Math.abs(salesPct).toFixed(0)}% ${salesPct >= 0 ? 'over' : 'under'} forecast${outlier}.`;

  const sheet = (
    <>
      <Masthead dateline={`${longDate(now)} · ${PREPARED} · For ${SUPPORT_CENTRE.name}`} headline={<>{NUMBER[missing.length] ?? missing.length} deliveries haven&apos;t turned up, and one of them puts Heathrow&apos;s lunch at risk.</>}>
        {lede}
      </Masthead>

      <Stats
        items={[
          { label: 'Sales yesterday', value: gbp(sales.actual), delta: signedPct(salesPct), tone: salesPct < -3 ? 'bad' : undefined, note: 'on forecast', spark: week },
          { label: 'Waste yesterday', value: `${ESTATE_WASTE_PCT.toFixed(1)}%`, delta: `${wasteLeader.name} ${wasteLeader.wastePct?.toFixed(1)}%`, tone: (wasteLeader.wastePct ?? 0) > 6 ? 'bad' : undefined, note: 'the highest' },
          { label: 'Banked', value: `${banked.length - offBanking.length} of ${banked.length}`, note: offBanking.length ? `${offBanking.map(r => r.name).join(', ')} out by more than £5` : 'shops within £5 of the tills' },
          { label: 'Cash alerts', value: String(alerts), note: 'since yesterday morning' },
        ]}
      />

      <Part title="Needs you this morning">
        <ToDoList>
          <ToDoRow
            first
            marker="1"
            title="Fresh Direct hasn't reached Gatwick Hub"
            why="Your rule: tell me when a hub delivery is an hour late."
            action={{ label: 'Warn Heathrow', doneText: 'Sent to Marta and Raj' }}
            link={{ href: '/receive', label: 'See the delivery' }}
          >
            It was due between 04:00 and 05:00 and the driver now says 09:30. Gatwick builds Heathrow&apos;s 11:00 run from this produce, so expect salad lines to be short at Heathrow.
          </ToDoRow>
          <ToDoRow
            marker="2"
            title="Islington's Hub run came in 18 items short"
            why="Spotted at 06:24, when Jo received the run."
            action={{ label: 'Add to the 10:30 run', doneText: "Added to Victoria Hub's plan" }}
            link={{ href: '/receive', label: 'See what was short' }}
          >
            9 of 24 Classic Super Clubs, 5 of 12 Tuna Mayo Baguettes and two smaller lines. Victoria Hub&apos;s 10:30 run to King&apos;s Cross passes Islington and has room.
          </ToDoRow>
          <ToDoRow
            marker="3"
            title="Bidfood hasn't reached King's Cross"
            why="Your rule: chase a supplier an hour after its window."
            action={{ label: 'Chase Bidfood', doneText: "Emailed Bidfood's depot" }}
            link={{ href: '/order-history', label: 'See the order' }}
          >
            Due between 05:00 and 06:00, with no word from Bidfood. Priya knows: Edify told her at 06:05.
          </ToDoRow>
        </ToDoList>
      </Part>

      <Part title="Deliveries" meta={`${counts.arrived} of ${landed} on time and in full so far`}>
        <DeliveryTimeline
          from="03:00"
          to="12:00"
          now={PREPARED}
          rows={TASK_SHOPS.map(s => ({
            label: s.short,
            note: rowNote(deliveriesAt(s.siteId)),
            drops: deliveriesAt(s.siteId).map(d => ({ window: d.window, status: d.status, title: `${d.from} ${d.what.toLowerCase()}, ${d.window[0]} to ${d.window[1]}: ${DELIVERY_STATUS_LABEL[d.status].toLowerCase()}` })),
          }))}
        />
      </Part>

      <Part title="Suppliers" meta="On time and in full, last four weeks">
        <Suppliers />
        <Prose>
          Fresh Direct has dropped 16 points in a month. Most of its late drops were at the hubs before 05:00, just as production starts, and today&apos;s Gatwick drop is the third this week.
        </Prose>
        <div style={{ marginTop: 12 }}>
          <TextLink href="/suppliers">See Fresh Direct&apos;s deliveries</TextLink>
        </div>
      </Part>

      <Part title="Shops" meta={yesterday.toLocaleDateString('en-GB', { weekday: 'long' }) + ', and deliveries this morning'}>
        <ShopsTable rows={rows} />
        <div style={{ marginTop: 14 }}>
          <TextLink href="/support-centre/cash">Open the cash tracker</TextLink>
        </div>
      </Part>

      <BriefingFeedback />

      {(openSent.length > 0 || starting.length > 0) && (
        <Part title="Coming up">
          <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
            {openSent.map(t => (
              <li key={t.id} style={{ display: 'grid', gridTemplateColumns: '78px 1fr', gap: 4, padding: '7px 0', fontSize: 14 }}>
                <span style={{ fontWeight: 600, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums' }}>{time(t.due)}</span>
                <span>
                  {t.title} <span style={{ color: 'var(--color-text-secondary)' }}>· {t.done} of {t.total} shops done</span>
                </span>
              </li>
            ))}
            {starting.map((l, i) => (
              <li key={i} style={{ display: 'grid', gridTemplateColumns: '78px 1fr', gap: 4, padding: '7px 0', fontSize: 14 }}>
                <span style={{ fontWeight: 600, color: 'var(--color-text-secondary)' }}>{l.tag}</span>
                <span>{l.text}</span>
              </li>
            ))}
          </ul>
          <div style={{ marginTop: 10 }}>
            <TextLink href="/support-centre/tasks">See progress on Tasks</TextLink>
          </div>
        </Part>
      )}

      <Part title="Already handled">
        <Handled
          items={[
            { at: '06:02', text: `Asked Arla for a ${money(23.2)} credit for Victoria Hub's short dairy, 16 items.` },
            { at: '06:05', text: "Told Priya at King's Cross that Bidfood was late." },
          ]}
        />
      </Part>

      <SignOff href="/support-centre/rules">
        Edify sends this every weekday at {PREPARED}. It reads deliveries, sales, waste, banking and tasks at every shop. It can warn shops and ask suppliers for credits without checking with you first.
      </SignOff>
    </>
  );

  return (
    <BriefingFrame
      width={1040}
      screen
      email={{ to: SUPPORT_CENTRE.name, subject: `${NUMBER[missing.length] ?? missing.length} deliveries missing, and Heathrow's lunch is at risk`, time: PREPARED }}
      other={{ href: '/briefing', label: "See a shop's day plan" }}
      emailBody={sheet}
    >
      <SupportCentreHome now={now} rows={rows} openSent={openSent} starting={starting} />
    </BriefingFrame>
  );
}
