'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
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
import {
  BriefingFrame,
  btn,
  Columns,
  DeliveryStrip,
  DivergingBars,
  EdifyNote,
  HowItsMade,
  KpiStrip,
  Masthead,
  MoreLink,
  NeedItem,
  NeedList,
  Section,
  StatusLegend,
  useNarrow,
  WeekColumns,
} from './BriefingKit';
import {
  countByStatus,
  DELIVERIES,
  deliveriesAt,
  DELIVERY_STATUS_LABEL,
  estateSales,
  gbp,
  pctOff,
  signedPct,
  ESTATE_WASTE_PCT,
  SUPPLIER_ON_TIME,
  WASTE_PCT,
  yesterdaySales,
  type DeliveryDrop,
} from './briefingData';

const PREPARED = '08:00';
const time = (d: Date) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const longDate = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function stripNote(drops: DeliveryDrop[]): string {
  const issues = drops.filter(d => d.status !== 'arrived' && d.status !== 'due');
  const due = drops.filter(d => d.status === 'due').length;
  const parts = issues.map(d => `${d.from} ${DELIVERY_STATUS_LABEL[d.status].toLowerCase()}`);
  if (due) parts.push(`${due} to come`);
  return parts.length ? parts.join(' · ') : 'All in';
}

type ShopRow = { siteId: string; name: string; salesPct: number; wastePct: number | null; deliveries: string; deliveriesBad: boolean; variance: number | null; alerts: number };

function useShopRows(now: Date): ShopRow[] {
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
    const drops = deliveriesAt(s.siteId);
    const c = countByStatus(drops);
    const issues = [c.missing && `${c.missing} not arrived`, c.short && `${c.short} short`, c.late && `${c.late} late`].filter(Boolean);
    return {
      siteId: s.siteId,
      name: s.short,
      salesPct: pctOff(yesterdaySales(s.siteId)),
      wastePct: WASTE_PCT[s.siteId] ?? null,
      deliveries: issues.length ? issues.join(', ') : `${drops.length - c.due} of ${drops.length} in`,
      deliveriesBad: c.missing > 0,
      variance: close ? close.variance : null,
      alerts,
    };
  });
}

function ShopsTable({ rows }: { rows: ShopRow[] }) {
  const narrow = useNarrow();
  const bad = { color: 'var(--color-error)', fontWeight: 700 } as const;
  const cells = (r: ShopRow) => [
    { label: 'Sales v forecast', value: signedPct(r.salesPct), style: r.salesPct < -5 ? bad : undefined },
    { label: 'Waste', value: r.wastePct === null ? 'Not logged' : `${r.wastePct.toFixed(1)}%`, style: r.wastePct !== null && r.wastePct > 6 ? bad : undefined },
    { label: 'Deliveries today', value: r.deliveries, style: r.deliveriesBad ? bad : undefined },
    { label: 'Banking', value: r.variance === null ? 'No cash data' : r.variance === 0 ? 'Exact' : signedMoney(r.variance), style: r.variance !== null && Math.abs(r.variance) > 5 ? bad : undefined },
    { label: 'Cash alerts', value: r.alerts ? String(r.alerts) : 'None', style: r.alerts ? bad : undefined },
  ];

  const more = (
    <div style={{ padding: narrow ? '0 14px 14px' : '0 20px 16px' }}>
      <MoreLink href="/support-centre/cash">Open the cash tracker</MoreLink>
    </div>
  );

  if (narrow) {
    return (
      <>
        <ul className="row-list" style={{ margin: 0, padding: '0 14px', listStyle: 'none' }}>
          {rows.map(r => (
            <li key={r.siteId} style={{ padding: '10px 0' }}>
              <p style={{ margin: '0 0 6px', fontSize: 14, fontWeight: 700 }}>{r.name}</p>
              <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: '1fr auto', gap: '3px 12px', fontSize: 13 }}>
                {cells(r).map(c => (
                  <div key={c.label} style={{ display: 'contents' }}>
                    <dt style={{ color: 'var(--color-text-secondary)' }}>{c.label}</dt>
                    <dd style={{ margin: 0, textAlign: 'right', fontVariantNumeric: 'tabular-nums', ...c.style }}>{c.value}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
        {more}
      </>
    );
  }

  const th = { textAlign: 'right', padding: '8px 10px', fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)', borderBottom: '1px solid var(--color-border-subtle)', whiteSpace: 'nowrap' } as const;
  const td = { textAlign: 'right', padding: '10px', fontSize: 13, borderBottom: '1px solid var(--color-border-subtle)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' } as const;
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <caption style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Every shop, yesterday and this morning</caption>
        <thead>
          <tr>
            <th scope="col" style={{ ...th, textAlign: 'left', paddingLeft: 20 }}>Shop</th>
            {cells(rows[0]).map(c => <th key={c.label} scope="col" style={th}>{c.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.siteId}>
              <th scope="row" style={{ ...td, textAlign: 'left', fontWeight: 600, paddingLeft: 20 }}>{r.name}</th>
              {cells(r).map((c, i) => <td key={c.label} style={{ ...td, ...c.style, paddingRight: i === 4 ? 20 : 10 }}>{c.value}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {more}
    </div>
  );
}

function DoneForYou({ items }: { items: { text: string; at: string }[] }) {
  const [undone, setUndone] = useState<number[]>([]);
  return (
    <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
      {items.map((it, i) => {
        const off = undone.includes(i);
        return (
          <li key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '8px 0', borderTop: i ? '1px solid var(--color-border-subtle)' : 'none' }}>
            <Check size={15} aria-hidden style={{ flexShrink: 0, marginTop: 2, color: off ? 'var(--color-text-secondary)' : 'var(--color-success)' }} />
            <span style={{ flex: 1, fontSize: 13.5, lineHeight: 1.5, textDecoration: off ? 'line-through' : 'none', color: off ? 'var(--color-text-secondary)' : 'var(--color-text-primary)' }}>
              {it.text} <span style={{ color: 'var(--color-text-secondary)' }}>{it.at}</span>
            </span>
            <button type="button" onClick={() => setUndone(u => (off ? u.filter(x => x !== i) : [...u, i]))} style={{ ...btn(false), minHeight: 30, padding: '4px 10px', fontSize: 12 }}>
              {off ? 'Redo' : 'Undo'}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Leah's 08:00 briefing: what needs her across the estate, then how the estate is doing. */
export default function EstateMorningBriefing() {
  const [now] = useState(() => new Date());
  const store = useChecklistStore();
  const [sent] = useSentTasks();
  const siteIds = TASK_SHOPS.map(s => s.siteId);
  const starting = useStarting(siteIds, now);
  const rows = useShopRows(now);

  const counts = countByStatus(DELIVERIES);
  const landed = DELIVERIES.length - counts.due;
  const sales = estateSales(1);
  const salesPct = pctOff(sales);
  const worst = [...rows].sort((a, b) => Math.abs(b.salesPct) - Math.abs(a.salesPct))[0];
  const highWaste = [...rows].sort((a, b) => (b.wastePct ?? 0) - (a.wastePct ?? 0))[0];
  const banked = rows.filter(r => r.variance !== null);
  const offBanking = banked.filter(r => Math.abs(r.variance!) > 5);

  const week = Array.from({ length: 7 }, (_, i) => 7 - i).map(daysBack => {
    const d = new Date(now);
    d.setDate(d.getDate() - daysBack);
    const s = estateSales(daysBack);
    return { label: d.toLocaleDateString('en-GB', { weekday: 'short' }), value: s.actual, target: s.forecast, strong: daysBack === 1 };
  });

  const records = mergeInstances(store.instances).filter(i => i.siteId && !i.cancelled);
  const openSent = sent.filter(t => t.status === 'open').map(t => {
    const done = t.deliveries.filter(d => records.find(r => r.id === d.instanceId)?.status === 'complete').length;
    return { id: t.id, title: t.title, done, total: t.deliveries.length, due: whenDate(t.dueAt) };
  });

  const missing = DELIVERIES.filter(d => d.status === 'missing');
  const short = DELIVERIES.filter(d => d.status === 'short');

  return (
    <BriefingFrame
      width={760}
      email={{ to: `${SUPPORT_CENTRE.name}`, subject: `Estate briefing: ${missing.length} deliveries missing, ${short.length} short`, time: PREPARED }}
      other={{ href: '/briefing', label: "See a shop manager's briefing" }}
    >
      <Masthead kicker="Estate briefing" title={longDate(now)} meta={`${TASK_SHOPS.length} shops · prepared at ${PREPARED} for ${SUPPORT_CENTRE.name}`}>
        {missing.length} deliveries haven&apos;t arrived and {short.length} came in short. Yesterday the estate sold {Math.abs(salesPct).toFixed(0)}% {salesPct >= 0 ? 'above' : 'below'} forecast.{' '}
        {Math.abs(worst.salesPct) > 5 && worst.siteId === highWaste.siteId
          ? `${worst.name} was ${Math.abs(worst.salesPct).toFixed(0)}% ${worst.salesPct < 0 ? 'under' : 'over'} and wasted ${highWaste.wastePct!.toFixed(1)}%, the most of any shop.`
          : Math.abs(worst.salesPct) > 5
            ? `${worst.name} was furthest out at ${signedPct(worst.salesPct)}.`
            : 'Every shop was within 5%.'}
      </Masthead>

      <KpiStrip
        items={[
          { label: 'Sales yesterday', value: gbp(sales.actual), sub: `${signedPct(salesPct)} on forecast`, tone: salesPct < -3 ? 'bad' : undefined },
          { label: 'Waste yesterday', value: `${ESTATE_WASTE_PCT.toFixed(1)}%`, sub: `of sales, highest ${highWaste.name}`, tone: (highWaste.wastePct ?? 0) > 6 ? 'bad' : undefined },
          { label: 'Deliveries so far', value: `${counts.arrived} of ${landed}`, sub: 'on time and in full', tone: counts.missing ? 'bad' : undefined },
          { label: 'Banking yesterday', value: `${banked.length - offBanking.length} of ${banked.length}`, sub: offBanking.length ? `${offBanking.map(r => r.name).join(', ')} over £5 out` : 'within £5 of the tills', tone: offBanking.length ? 'bad' : 'good' },
        ]}
      />

      <Section title="Needs you" aside={plural(3, 'thing')}>
        <NeedList>
          <NeedItem
            n={1}
            title="Fresh Direct hasn't reached Gatwick Hub"
            body="Due 04:00 to 05:00, and the driver now says 09:30. Gatwick makes Heathrow's 11:00 run from this produce, so salad lines at Heathrow are at risk."
            source="From your rule: tell me when a hub delivery is an hour late"
            actions={[
              { label: 'Warn Heathrow', doneText: 'Sent. Marta and Raj will see it on their To do.' },
              { label: 'See the delivery', href: '/receive' },
            ]}
          />
          <NeedItem
            n={2}
            title="Islington's Hub run came in 18 items short"
            body="Classic Super Club 9 of 24, Tuna Mayo Baguette 5 of 12, and 2 more lines. Victoria Hub's 10:30 run to King's Cross passes Islington and has room."
            source="Edify noticed at 06:24, when Jo received the run"
            actions={[
              { label: 'Add to the 10:30 run', doneText: "Added. Tom will see it on Victoria Hub's plan." },
              { label: 'See what was short', href: '/receive' },
            ]}
          />
          <NeedItem
            n={3}
            title="Bidfood hasn't reached King's Cross"
            body="Due 05:00 to 06:00 and Bidfood hasn't said why. Edify told Priya at 06:05."
            source="From your rule: chase a supplier an hour after its window"
            actions={[
              { label: 'Chase Bidfood', doneText: "Edify emailed Bidfood's depot. Their reply will show here." },
              { label: 'See the order', href: '/order-history' },
            ]}
          />
        </NeedList>
      </Section>

      <Section title="Deliveries today" aside={`As at ${PREPARED}`}>
        <StatusLegend counts={counts} />
        {TASK_SHOPS.map(s => (
          <DeliveryStrip key={s.siteId} label={s.short} statuses={deliveriesAt(s.siteId).map(d => d.status)} note={stripNote(deliveriesAt(s.siteId))} />
        ))}
        <h3 style={{ margin: '14px 0 4px', fontSize: 13, fontWeight: 700 }}>Still to come</h3>
        <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
          {DELIVERIES.filter(d => d.status === 'due')
            .sort((a, b) => a.window[0].localeCompare(b.window[0]))
            .map(d => (
              <li key={d.id} style={{ display: 'flex', gap: 10, padding: '5px 0', fontSize: 13 }}>
                <span style={{ width: 96, flexShrink: 0, fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-secondary)' }}>{d.window[0]} to {d.window[1]}</span>
                <span>{d.from} {d.what.replace('Hub run', 'run').toLowerCase()} to {TASK_SHOPS.find(s => s.siteId === d.siteId)?.short}</span>
              </li>
            ))}
        </ul>
      </Section>

      <Section title="Suppliers on time and in full" aside="Last 4 weeks">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 16 }}>
          {SUPPLIER_ON_TIME.map(s => <WeekColumns key={s.supplier} label={s.supplier} values={s.weeks} format={n => `${n}%`} low={90} />)}
        </div>
        <EdifyNote>
          Fresh Direct has slipped from 97% to 81% in four weeks. Most of its late drops were at the two hubs before 05:00, when hub production starts. Today&apos;s Gatwick drop is the third this week.
          <div style={{ marginTop: 8 }}>
            <button type="button" style={{ ...btn(false), minHeight: 32 }}>Draft a note to Fresh Direct</button>
          </div>
        </EdifyNote>
      </Section>

      <Section title="Sales against forecast" aside="Yesterday, by shop">
        <DivergingBars rows={rows.map(r => ({ label: r.name, value: r.salesPct }))} format={n => signedPct(n)} max={Math.max(10, ...rows.map(r => Math.abs(r.salesPct)))} />
        <h3 style={{ margin: '18px 0 10px', fontSize: 13, fontWeight: 700 }}>Last 7 days, all shops</h3>
        <Columns
          bars={week.map((w, i) => ({ ...w, caption: i === week.length - 1 ? gbp(w.value) : undefined }))}
          label={`Estate sales, last 7 days: ${week.map(w => `${w.label} ${gbp(w.value)} against ${gbp(w.target)} forecast`).join('; ')}`}
        />
        <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--color-text-secondary)' }}>Bars are sales. The black line is what Edify forecast.</p>
      </Section>

      <Section title="Every shop" aside="Yesterday and this morning" flush>
        <ShopsTable rows={rows} />
      </Section>

      {(openSent.length > 0 || starting.length > 0) && (
        <Section title="Tasks and changes">
          {openSent.map(t => (
            <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '6px 0' }}>
              <span style={{ flex: 1, fontSize: 13.5 }}>{t.title}, due {time(t.due)}</span>
              <span aria-hidden style={{ width: 80, height: 6, borderRadius: 3, background: 'var(--color-bg-hover)', overflow: 'hidden' }}>
                <span style={{ display: 'block', height: '100%', width: `${(t.done / t.total) * 100}%`, background: 'var(--color-success)' }} />
              </span>
              <span style={{ fontSize: 12.5, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums', minWidth: 92, textAlign: 'right' }}>{t.done} of {t.total} shops done</span>
            </div>
          ))}
          {starting.map((l, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '6px 0', borderTop: i === 0 && openSent.length ? '1px solid var(--color-border-subtle)' : 'none' }}>
              <span style={{ flex: 1, fontSize: 13.5 }}>{l.text}</span>
              <span style={{ fontSize: 12.5, color: 'var(--color-text-secondary)' }}>Starts {l.tag?.toLowerCase()}</span>
            </div>
          ))}
          <MoreLink href="/support-centre/tasks">See progress on Tasks</MoreLink>
        </Section>
      )}

      <Section title="Done for you" aside="Undo anything you'd rather not">
        <DoneForYou
          items={[
            { text: 'Told Priya at King\'s Cross that Bidfood was late.', at: '06:05' },
            { text: `Asked Arla for a credit for Victoria Hub's short dairy, 16 items, ${money(23.2)}.`, at: '06:02' },
          ]}
        />
      </Section>

      <HowItsMade
        href="/support-centre/rules"
        rows={[
          ['When', `Weekdays at ${PREPARED}`],
          ['For', `${SUPPORT_CENTRE.name}, ${SUPPORT_CENTRE.role}`],
          ['Looks at', 'Deliveries, sales, waste, banking, tasks and changes at every shop'],
          ['Edify can', 'Send heads-ups and ask suppliers for credits. Anything else waits for you.'],
        ]}
      />
    </BriefingFrame>
  );
}
