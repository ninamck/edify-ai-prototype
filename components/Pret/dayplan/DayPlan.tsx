'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { BriefingFrame, Masthead, Part, SignOff } from '@/components/Pret/briefing/BriefingKit';
import { useApprovalAsk } from '@/components/Pret/orderDesk';
import { personFor } from '@/components/Pret/people';
import { usePretState } from '@/components/Pret/pretStore';
import { greeting } from '@/components/Pret/tasks/TaskBriefing';
import { usePendingSync } from '@/components/Pret/tasks/TaskSteps';
import { cancelTask, useSentTasks } from '@/components/Pret/tasks/taskStore';
import { firstName, memberNamed, shopName, shopOf, teamAt } from '@/components/Pret/tasks/teams';
import { useShopTodo } from '@/components/Pret/tasks/todo';
import { clearRecalls, raiseDemoRecall, recallFor, useRecalls, type Recall } from '@/components/Pret/recall/recallStore';
import DayStrip from './DayStrip';
import ShopHome from './ShopHome';
import { useTomorrowValues } from './Tomorrow';
import { CUTOFF, DAY, dayKey, FORECAST_CHECK, groupsOf, hm, PACE, planDay, toMin, type DemoEvent, type DemoState, type Plan, type PlanItem, type Reading } from './planner';
import { TOMORROW, tomorrowAt } from './tomorrowData';

const ink = 'var(--color-text-primary)';
const muted = 'var(--color-text-secondary)';
const bad = 'var(--color-error)';
const changedInk = 'var(--color-review)';
const hairline = '1px solid var(--color-border-subtle)';

const longDate = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const count = (n: number, one: string, many = `${one}s`) => `${WORDS[n] ?? n} ${n === 1 ? one : many}`;
const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
const listOf = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? '');

const TIMES = ['06:00', '09:40', '11:30', '14:15', '15:30', '18:00', '20:30'];

function seed(siteId: string): DemoState {
  const me = memberNamed(personFor(siteId).name);
  const start = me?.shift ? toMin(me.shift) : 6 * 60;
  return { clock: Math.min(start + 220, toMin(shopOf(siteId)?.close ?? '18:00') - 60), events: [], undone: [], ticked: {}, day: dayKey(new Date()) };
}

/** A live recall from the Support Centre shows as the plan's recall event, at the demo clock if it was sent "later" than that. */
function withRecall(demo: DemoState, recall: Recall | undefined, siteId: string): DemoState {
  if (!recall) return demo;
  const shop = recall.shops.find(s => s.siteId === siteId);
  const minutes = (iso: string) => new Date(iso).getHours() * 60 + new Date(iso).getMinutes();
  const sentAt = minutes(recall.raisedAt);
  const ev: DemoEvent = {
    id: `ev-recall-${recall.id}`,
    kind: 'recall',
    at: Math.min(sentAt, demo.clock),
    sentAt,
    dueAt: minutes(recall.dueAt),
    title: `Recall: ${recall.product}, batch ${recall.batch}`,
    detail: recall.why,
    href: `/stock/recall/${recall.id}`,
    doneText: shop?.doneAt ? `${hm(new Date(shop.doneAt).getHours() * 60 + new Date(shop.doneAt).getMinutes())}, ${shop.found ? `${shop.found} ${shop.found === 1 ? shop.unit.replace(/s$/, '') : shop.unit} set aside` : 'none found'}` : undefined,
  };
  return { ...demo, events: [...demo.events.filter(e => e.kind !== 'recall'), ev] };
}

// ── The page ────────────────────────────────────────────────────────

/** A shop's day plan: the To do list and the briefing in one, re-planned as the day changes. */
export default function DayPlan({ siteId }: { siteId: string }) {
  const person = personFor(siteId);
  const me = memberNamed(person.name);
  const todo = useShopTodo(siteId);
  usePendingSync(siteId);
  const [today] = useState(() => new Date());
  const [saved, setDemo] = usePretState<DemoState>(`day-plan-${siteId}`, seed(siteId));
  const [sent] = useSentTasks();
  const [recalls] = useRecalls();
  const storeRecall = recallFor(recalls, siteId);
  const demo = useMemo(() => withRecall(saved, storeRecall, siteId), [saved, storeRecall, siteId]);

  const approval = useApprovalAsk(siteId, person.name);
  const tomorrow = useMemo(() => tomorrowAt(siteId), [siteId]);
  const { changes, adjustments } = useTomorrowValues(tomorrow);
  const forecast = useMemo(() => (tomorrow ? { changes } : null), [tomorrow, changes]);
  const plan = useMemo(() => planDay({ siteId, todo, demo, me, today, approval, forecast }), [siteId, todo, demo, me, today, approval, forecast]);
  const start = me?.shift ? toMin(me.shift) : plan.open;
  const firstVersion = demo.firstVersion;
  const morning = useMemo(
    () => planDay({ siteId, todo, demo: { clock: start, events: [], undone: [], ticked: {}, firstVersion }, me, today, forecast: forecast && { ...forecast, changes: 0 } }),
    [siteId, todo, start, me, today, forecast, firstVersion],
  );

  const toggleUndo = (id: string) => setDemo(d => ({ ...d, undone: d.undone.includes(id) ? d.undone.filter(x => x !== id) : [...d.undone, id] }));
  const tick = (id: string) => setDemo(d => ({ ...d, ticked: { ...d.ticked, [id]: d.clock } }));
  const untick = (id: string) => setDemo(d => ({ ...d, ticked: Object.fromEntries(Object.entries(d.ticked).filter(([k]) => k !== id)) }));

  const cancelRecall = (ev: DemoEvent) => {
    const task = sent.find(t => t.id === ev.taskId);
    if (task && task.status === 'open') cancelTask(task);
  };

  const trigger = (kind: DemoEvent['kind']) => {
    const live = demo.events.find(e => e.kind === kind && e.at <= demo.clock);
    if (kind === 'recall') {
      demo.events.filter(e => e.kind === 'recall').forEach(cancelRecall);
      setDemo(d => ({ ...d, events: d.events.filter(e => e.kind !== 'recall') }));
      if (storeRecall) clearRecalls();
      else raiseDemoRecall(new Date(), siteId);
      return;
    }
    setDemo(d => ({
      ...d,
      events: [
        ...d.events.filter(e => e.kind === 'recall' || e.kind === 'fridge'),
        ...(live ? [] : [{ id: `ev-${kind}-${d.clock}`, kind, at: d.clock }]),
      ],
    }));
  };

  const logFridge = (readings: Reading[], recheckAt: number) => {
    const id = `ev-fridge-${demo.clock}`;
    setDemo(d => ({ ...d, events: [...d.events.filter(e => e.id !== id), { id, kind: 'fridge', at: d.clock, readings, recheckAt }] }));
    return id;
  };

  const reset = () => {
    demo.events.filter(e => e.kind === 'recall').forEach(cancelRecall);
    clearRecalls();
    setDemo(d => ({ ...seed(siteId), firstVersion: d.firstVersion }));
    for (const l of tomorrow?.lines ?? []) {
      if (adjustments.find(tomorrow!.kitchen, l.skuId, TOMORROW)) adjustments.remove(tomorrow!.kitchen, l.skuId, TOMORROW);
    }
  };

  // Reopening on a new day starts the demo again, so yesterday's recall, ticks and undos don't carry over.
  useEffect(() => {
    if (demo.day === dayKey(today)) return;
    demo.events.filter(e => e.kind === 'recall').forEach(cancelRecall);
    setDemo(d => ({ ...d, events: [], undone: [], ticked: {}, day: dayKey(today) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo.day, today]);

  const shiftStart = hm(start);
  const subjectCount = morning.items.filter(i => i.state !== 'done' && i.at < (morning.shift?.[1] ?? DAY)).length;

  return (
    <BriefingFrame
      width={1040}
      email={{ to: person.name, subject: `Your day at ${shopName(siteId)}: ${lower(count(subjectCount, 'thing'))} on your shift`, time: shiftStart }}
      phoneTime={hm(demo.clock)}
      other={{ href: '/support-centre/briefing', label: "See the Support Centre's briefing" }}
      controls={<DemoBar demo={demo} siteId={siteId} onClock={c => setDemo(d => ({ ...d, clock: c }))} onEvent={trigger} onReset={reset} onVersion={v => setDemo(d => ({ ...d, firstVersion: v }))} />}
      emailBody={<EmailSnapshot plan={morning} siteId={siteId} at={start} today={today} name={person.name} />}
      screen
    >
      <ShopHome
        plan={plan}
        siteId={siteId}
        now={demo.clock}
        today={today}
        name={person.name}
        onUndo={toggleUndo}
        onTick={tick}
        tomorrow={tomorrow}
        role={person.role}
        onCheckForecast={() => tick(FORECAST_CHECK)}
        onUncheckForecast={() => untick(FORECAST_CHECK)}
        onLogFridge={logFridge}
        onRemoveEvent={id => setDemo(d => ({ ...d, events: d.events.filter(e => e.id !== id) }))}
      />
    </BriefingFrame>
  );
}

// ── Demo controls ───────────────────────────────────────────────────

function DemoBar({ demo, siteId, onClock, onEvent, onReset, onVersion }: {
  demo: DemoState; siteId: string; onClock: (m: number) => void; onEvent: (k: DemoEvent['kind']) => void; onReset: () => void; onVersion: (firstVersion: boolean) => void;
}) {
  const shop = shopOf(siteId);
  const open = toMin(shop?.open ?? '06:00');
  const close = toMin(shop?.close ?? '18:00');
  const me = memberNamed(personFor(siteId).name);
  const start = me?.shift ? toMin(me.shift) : open;
  const times = [...new Set([start, ...TIMES.map(toMin).filter(m => m >= open && m < close)])].sort((a, b) => a - b);
  const live = (k: DemoEvent['kind']) => demo.events.some(e => e.kind === k && e.at <= demo.clock);
  const pill = (active: boolean): CSSProperties => ({
    padding: '6px 9px',
    borderRadius: 100,
    border: active ? '1px solid var(--color-accent-active)' : hairline,
    background: active ? 'var(--color-accent-active)' : '#fff',
    color: active ? '#fff' : ink,
    fontSize: 12.5,
    fontWeight: 600,
    fontFamily: 'var(--font-primary)',
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
  });
  const label: CSSProperties = { fontSize: 12, fontWeight: 600, color: muted, minWidth: 112 };

  return (
    <section aria-label="Demo controls" style={{ border: '1.5px dashed var(--color-border-subtle)', borderRadius: 14, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10, fontFamily: 'var(--font-primary)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span style={label}>Demo clock</span>
        {times.map(m => (
          <button key={m} type="button" aria-pressed={demo.clock === m} onClick={() => onClock(m)} style={pill(demo.clock === m)}>{hm(m)}</button>
        ))}
        <button type="button" aria-label="Move the clock on 15 minutes" onClick={() => onClock(Math.min(demo.clock + 15, close - 1))} style={pill(false)}>+15</button>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span style={label}>Something happens</span>
        <button type="button" aria-pressed={live('ahead')} onClick={() => onEvent('ahead')} style={pill(live('ahead'))}>Sales {PACE.ahead}% ahead</button>
        <button type="button" aria-pressed={live('behind')} onClick={() => onEvent('behind')} style={pill(live('behind'))}>Sales {-PACE.behind}% behind</button>
        <button type="button" aria-pressed={live('recall')} onClick={() => onEvent('recall')} style={pill(live('recall'))}>Leah sends a recall</button>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span style={label}>Version</span>
        <button type="button" aria-pressed={!demo.firstVersion} onClick={() => onVersion(false)} style={pill(!demo.firstVersion)}>Edify re-plans</button>
        <button type="button" aria-pressed={!!demo.firstVersion} onClick={() => onVersion(true)} style={pill(!!demo.firstVersion)}>First version: fixed plan</button>
        <button type="button" onClick={onReset} style={{ marginLeft: 'auto', border: 'none', background: 'none', padding: '6px 4px', fontSize: 12.5, fontWeight: 600, color: 'var(--color-link)', cursor: 'pointer', fontFamily: 'var(--font-primary)' }}>Reset the day</button>
      </div>
    </section>
  );
}

// ── Reading the plan ────────────────────────────────────────────────

function words(plan: Plan, now: number, siteId: string, myName: string) {
  const g = groupsOf(plan, now);
  const open = [...g.now, ...g.next, ...g.later];
  const recall = open.find(i => i.kind === 'recall');
  const lateDrops = open.filter(i => i.kind === 'delivery' && i.state === 'late');
  const lateTasks = open.filter(i => i.kind !== 'delivery' && i.kind !== 'recall' && i.state === 'late');
  const rushNow = plan.rushes.find(r => now >= r.from && now < r.to);
  const rushNext = plan.rushes.find(r => r.from > now);
  const shiftOver = !!plan.shift && now >= plan.shift[1];
  const lead = shiftOver ? teamAt(siteId).find(m => m.shift && toMin(m.shift) <= now && toMin(m.shift.slice(6)) > now && firstName(m.name) !== myName) : undefined;
  const beforeRush = rushNext ? open.filter(i => i.at < rushNext.from && i.kind !== 'delivery').length : 0;

  let headline: string;
  if (now < plan.open - 60) headline = `${shopName(siteId)} opens at ${hm(plan.open)}.`;
  else if (shiftOver) headline = lead ? `Your shift is over. ${firstName(lead.name)} has the shop.` : 'Your shift is over.';
  else if (recall) headline = 'A recall has come in. Do it first.';
  else if (lateTasks.length > 1) headline = `${count(lateTasks.length, 'thing')} from earlier are late.`;
  else if (rushNow) headline = `You're in the ${lower(rushNow.label)} until ${hm(rushNow.to)}.`;
  else if (rushNext && beforeRush) headline = `${count(beforeRush, 'thing')} to do before the ${lower(rushNext.label)}.`;
  else headline = open.length ? `${count(open.length, 'thing')} left on your shift.` : 'Nothing left on your shift.';

  const lede: string[] = [];
  if (recall && !shiftOver) lede.push(`Leah sent it at ${hm(recall.at)} and needs it done by ${hm(recall.due ?? recall.at + 30)}.`);
  if (lateDrops.length) lede.push(`${listOf(lateDrops.map(d => d.title.replace(/ hasn't arrived$/, '')))} ${lateDrops.length === 1 ? "hasn't" : "haven't"} arrived, and Edify has chased ${lateDrops.length === 1 ? 'them' : 'both'}.`);
  if (lateTasks.length === 1) lede.push(`${lateTasks[0].title} is late.`);
  if (lateTasks.length > 1 && !recall) lede.push(`Start with ${lower(lateTasks[0].title)}.`);
  const salesGroup = [...plan.log].reverse().find(l => l.id.startsWith('ev-ahead') || l.id.startsWith('ev-behind'));
  if (salesGroup) {
    const stands = salesGroup.changes.filter(c => !c.undone).length;
    lede.push(`Sales are ${Math.abs(plan.pace)}% ${plan.pace > 0 ? 'ahead of' : 'behind'} forecast${stands ? `, so Edify has changed ${lower(count(stands, 'thing'))} below` : ''}.`);
  } else if (now >= plan.open && !shiftOver) {
    lede.push(Math.abs(plan.pace) < 3 ? 'Sales are close to forecast.' : `Sales are ${Math.round(Math.abs(plan.pace))}% ${plan.pace > 0 ? 'ahead of' : 'behind'} forecast.`);
  }
  const moved = plan.log.find(l => l.id === 'plan')?.changes.filter(c => !c.undone).length ?? 0;
  if (rushNext && !headline.includes(lower(rushNext.label))) lede.push(`The ${lower(rushNext.label)} ${rushNext.label.endsWith('s') ? 'start' : 'starts'} at ${hm(rushNext.from)}.`);
  if (moved && rushNext) lede.push(`Before you started, ${salesGroup ? 'it' : 'Edify'} moved ${lower(count(moved, 'thing'))} out of the busy times.`);
  if (now < CUTOFF && !shiftOver) lede.push(`The order closes at ${hm(CUTOFF)}.`);
  return { headline, lede: lede.slice(0, 4).join(' ') };
}

const primaryBtn: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  minHeight: 34,
  padding: '6px 14px',
  borderRadius: 8,
  border: 'none',
  background: 'var(--color-accent-active)',
  color: '#fff',
  fontSize: 13,
  fontWeight: 600,
  fontFamily: 'var(--font-primary)',
  textDecoration: 'none',
  cursor: 'pointer',
};

// ── The email at the start of the shift ─────────────────────────────

function EmailSnapshot({ plan, siteId, at, today, name }: { plan: Plan; siteId: string; at: number; today: Date; name: string }) {
  const myName = firstName(name);
  const { headline, lede } = words(plan, at, siteId, myName);
  const end = plan.shift?.[1] ?? plan.close;
  const shift = plan.items.filter(i => i.state !== 'done' && i.at < end);
  const greetAt = new Date(today);
  greetAt.setHours(Math.floor(at / 60), at % 60);
  return (
    <>
      <Masthead dateline={`${greeting(greetAt)}, ${myName} · ${shopName(siteId)} · ${longDate(today)} · ${hm(at)}`} headline={headline}>
        {lede}
      </Masthead>
      <DayStrip plan={plan} now={at} siteId={siteId} me={name} />
      <Part title="Your shift" meta={`${count(shift.length, 'thing')}, in order`}>
        <ol style={{ margin: 0, padding: 0, listStyle: 'none' }}>
          {shift.map((i, k) => (
            <EmailRow key={i.id} item={i} first={k === 0} />
          ))}
        </ol>
      </Part>
      <div style={{ marginTop: 24 }}>
        <Link href="/checklists/complete" style={primaryBtn}>Open today&apos;s plan</Link>
      </div>
      <SignOff>
        This is your plan at {hm(at)}. The one in Edify keeps itself up to date: when sales run ahead or a recall comes in, it changes and tells you why.
      </SignOff>
    </>
  );
}

function EmailRow({ item, first }: { item: PlanItem; first: boolean }): ReactNode {
  const late = item.state === 'late';
  return (
    <li style={{ display: 'grid', gridTemplateColumns: '58px 1fr', gap: 4, padding: '10px 0', borderTop: first ? 'none' : hairline }}>
      <span style={{ fontSize: 14, fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: late ? bad : muted }}>{hm(item.at)}</span>
      <div style={{ minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: 15, fontWeight: 600, lineHeight: 1.4 }}>{item.title}</p>
        {item.marks[0] && <p style={{ margin: '2px 0 0', fontSize: 13, color: changedInk }}>{item.marks[0].text}</p>}
      </div>
    </li>
  );
}
