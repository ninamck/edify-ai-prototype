'use client';

import Link from 'next/link';
import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { findTemplateById } from '@/app/checklists/templatesStore';
import { BriefingFrame, Masthead, Part, SignOff, Stats, TextLink, useNarrow, type Stat } from '@/components/Pret/briefing/BriefingKit';
import { gbp, signedPct } from '@/components/Pret/briefing/briefingData';
import { useApprovalAsk } from '@/components/Pret/orderDesk';
import { personFor } from '@/components/Pret/people';
import { readPretState, usePretState } from '@/components/Pret/pretStore';
import { greeting, useStarting } from '@/components/Pret/tasks/TaskBriefing';
import { usePendingSync } from '@/components/Pret/tasks/TaskSteps';
import { cancelTask, sendTask, useSentTasks, type SentTask } from '@/components/Pret/tasks/taskStore';
import { firstName, memberNamed, senderFor, shopName, shopOf, teamAt } from '@/components/Pret/tasks/teams';
import { useShopTodo } from '@/components/Pret/tasks/todo';
import DayStrip from './DayStrip';
import { CUTOFF, DAY, forecastSoFar, hm, PACE, planDay, RECALL, toMin, type DemoEvent, type DemoState, type Plan, type PlanItem } from './planner';

const ink = 'var(--color-text-primary)';
const muted = 'var(--color-text-secondary)';
const bad = 'var(--color-error)';
const good = 'var(--color-success)';
const changedInk = 'var(--color-review)';
const hairline = '1px solid var(--color-border-subtle)';

const longDate = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const count = (n: number, one: string, many = `${one}s`) => `${WORDS[n] ?? n} ${n === 1 ? one : many}`;
const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
const listOf = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? '');

function span(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  if (!h) return `${m} min`;
  return m ? `${h}h ${String(m).padStart(2, '0')}m` : `${h}h`;
}

const TIMES = ['06:00', '09:40', '11:30', '13:15', '15:30', '18:00', '20:30'];

function seed(siteId: string): DemoState {
  const me = memberNamed(personFor(siteId).name);
  const start = me?.shift ? toMin(me.shift) : 6 * 60;
  return { clock: Math.min(start + 220, toMin(shopOf(siteId)?.close ?? '18:00') - 60), events: [], undone: [], ticked: {} };
}

// ── The page ────────────────────────────────────────────────────────

/** A shop's day plan: the To do list and the briefing in one, re-planned as the day changes. */
export default function DayPlan({ siteId }: { siteId: string }) {
  const person = personFor(siteId);
  const me = memberNamed(person.name);
  const todo = useShopTodo(siteId);
  usePendingSync(siteId);
  const [today] = useState(() => new Date());
  const [demo, setDemo] = usePretState<DemoState>(`day-plan-${siteId}`, seed(siteId));
  const [sent] = useSentTasks();

  const approval = useApprovalAsk(siteId, person.name);
  const plan = useMemo(() => planDay({ siteId, todo, demo, me, today, approval }), [siteId, todo, demo, me, today, approval]);
  const start = me?.shift ? toMin(me.shift) : plan.open;
  const morning = useMemo(() => planDay({ siteId, todo, demo: { clock: start, events: [], undone: [], ticked: {} }, me, today }), [siteId, todo, start, me, today]);

  const toggleUndo = (id: string) => setDemo(d => ({ ...d, undone: d.undone.includes(id) ? d.undone.filter(x => x !== id) : [...d.undone, id] }));
  const tick = (id: string) => setDemo(d => ({ ...d, ticked: { ...d.ticked, [id]: d.clock } }));

  const cancelRecall = (ev: DemoEvent) => {
    const task = sent.find(t => t.id === ev.taskId);
    if (task && task.status === 'open') cancelTask(task);
  };

  const trigger = (kind: DemoEvent['kind']) => {
    const live = demo.events.find(e => e.kind === kind && e.at <= demo.clock);
    if (kind === 'recall') {
      const existing = demo.events.find(e => e.kind === 'recall');
      if (live) {
        cancelRecall(live);
        setDemo(d => ({ ...d, events: d.events.filter(e => e.kind !== 'recall') }));
      } else if (existing) {
        setDemo(d => ({ ...d, events: d.events.map(e => (e.kind === 'recall' ? { ...e, at: d.clock } : e)) }));
      } else {
        const tpl = findTemplateById('pret-recall');
        const receipt = sendTask(
          {
            title: RECALL.title,
            steps: tpl?.questions ?? [],
            sourceTemplateId: 'pret-recall',
            part: 'whole',
            recipients: [{ kind: 'shop', siteId }],
            dueAt: new Date(Date.now() + 30 * 60000).toISOString(),
            needsManager: true,
            why: RECALL.why,
          },
          senderFor('all-sites'),
        );
        const recordId = readPretState<SentTask[]>('tasks-sent', []).find(t => t.id === receipt.taskId)?.deliveries[0]?.instanceId;
        setDemo(d => ({ ...d, events: [...d.events, { id: `ev-recall-${d.clock}`, kind, at: d.clock, recordId, taskId: receipt.taskId }] }));
      }
      return;
    }
    setDemo(d => ({
      ...d,
      events: [
        ...d.events.filter(e => e.kind === 'recall'),
        ...(live ? [] : [{ id: `ev-${kind}-${d.clock}`, kind, at: d.clock }]),
      ],
    }));
  };

  const reset = () => {
    demo.events.filter(e => e.kind === 'recall').forEach(cancelRecall);
    setDemo(seed(siteId));
  };

  const shiftStart = hm(start);
  const subjectCount = morning.items.filter(i => i.state !== 'done' && i.at < (morning.shift?.[1] ?? DAY)).length;

  return (
    <BriefingFrame
      width={640}
      email={{ to: person.name, subject: `Your day at ${shopName(siteId)}: ${lower(count(subjectCount, 'thing'))} on your shift`, time: shiftStart }}
      phoneTime={hm(demo.clock)}
      other={{ href: '/support-centre/briefing', label: "See the Support Centre's briefing" }}
      controls={<DemoBar demo={demo} siteId={siteId} onClock={c => setDemo(d => ({ ...d, clock: c }))} onEvent={trigger} onReset={reset} />}
      emailBody={<EmailSnapshot plan={morning} siteId={siteId} at={start} today={today} name={person.name} />}
    >
      <PlanSheet plan={plan} siteId={siteId} now={demo.clock} today={today} name={person.name} onUndo={toggleUndo} onTick={tick} />
    </BriefingFrame>
  );
}

// ── Demo controls ───────────────────────────────────────────────────

function DemoBar({ demo, siteId, onClock, onEvent, onReset }: { demo: DemoState; siteId: string; onClock: (m: number) => void; onEvent: (k: DemoEvent['kind']) => void; onReset: () => void }) {
  const shop = shopOf(siteId);
  const open = toMin(shop?.open ?? '06:00');
  const close = toMin(shop?.close ?? '18:00');
  const times = TIMES.map(toMin).filter(m => m >= open && m < close);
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
        <button type="button" onClick={onReset} style={{ marginLeft: 'auto', border: 'none', background: 'none', padding: '6px 4px', fontSize: 12.5, fontWeight: 600, color: 'var(--color-link)', cursor: 'pointer', fontFamily: 'var(--font-primary)' }}>Reset the day</button>
      </div>
    </section>
  );
}

// ── Reading the plan ────────────────────────────────────────────────

function groupsOf(plan: Plan, now: number) {
  const end = plan.shift?.[1] ?? plan.close;
  const open = plan.items.filter(i => i.state !== 'done' && i.at < DAY);
  const isNow = (i: PlanItem) => i.state === 'late' || i.urgent || i.at <= now + 30;
  const nowItems = open.filter(isNow).sort((a, b) => Number(!!b.urgent) - Number(!!a.urgent) || Number(b.state === 'late') - Number(a.state === 'late') || a.at - b.at);
  const rest = open.filter(i => !isNow(i));
  return {
    now: nowItems,
    next: rest.filter(i => i.at <= now + 180 && i.at < end),
    later: rest.filter(i => i.at > now + 180 && i.at < end),
    after: rest.filter(i => i.at >= end),
    week: plan.items.filter(i => i.state !== 'done' && i.at >= DAY),
    done: plan.items.filter(i => i.state === 'done' && i.at < DAY),
  };
}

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

function statsFor(plan: Plan, now: number, siteId: string): Stat[] {
  const out: Stat[] = [];
  if (now >= plan.open) {
    const sofar = forecastSoFar(siteId, now) * (1 + plan.pace / 100);
    out.push({ label: 'Sales so far', value: gbp(sofar), delta: signedPct(plan.pace), tone: plan.pace <= -3 ? 'bad' : plan.pace >= 3 ? 'good' : undefined, note: 'on forecast' });
  } else {
    out.push({ label: 'Opens', value: hm(plan.open), note: `in ${span(plan.open - now)}` });
  }
  const rushNow = plan.rushes.find(r => now >= r.from && now < r.to);
  const rushNext = plan.rushes.find(r => r.from > now);
  if (rushNow) out.push({ label: rushNow.label, value: 'Now', note: `until ${hm(rushNow.to)}` });
  else if (rushNext) out.push({ label: rushNext.label, value: hm(rushNext.from), note: `in ${span(rushNext.from - now)}` });
  const order = plan.items.find(i => i.kind === 'order');
  if (order?.state === 'done') out.push({ label: 'Order', value: 'Sent', note: order.doneText?.replace('Sent ', 'at ') });
  else out.push({ label: 'Order closes', value: hm(CUTOFF), note: `in ${span(CUTOFF - now)}` });
  return out;
}

// ── The sheet ───────────────────────────────────────────────────────

function PlanSheet({ plan, siteId, now, today, name, onUndo, onTick }: { plan: Plan; siteId: string; now: number; today: Date; name: string; onUndo: (id: string) => void; onTick: (id: string) => void }) {
  const [showDone, setShowDone] = useState(false);
  const myName = firstName(name);
  const g = groupsOf(plan, now);
  const { headline, lede } = words(plan, now, siteId, myName);
  const at = new Date(today);
  at.setHours(Math.floor(now / 60), now % 60, 0, 0);
  const starting = useStarting([siteId], today).filter(l => l.tag === 'Today');
  const lead = plan.shift ? teamAt(siteId).find(m => m.shift && toMin(m.shift) < plan.shift![1] && toMin(m.shift.slice(6)) > plan.shift![1] && firstName(m.name) !== myName) : undefined;
  const rowProps = { me: myName, now, onUndo, onTick };

  return (
    <>
      <Masthead dateline={`${greeting(at)}, ${myName} · ${shopName(siteId)} · ${longDate(today)} · ${hm(now)}`} headline={headline}>
        {lede}
      </Masthead>

      <Stats items={statsFor(plan, now, siteId)} />

      <div style={{ marginTop: 28 }}>
        <DayStrip plan={plan} now={now} siteId={siteId} me={name} />
      </div>

      <Group title="Now" items={g.now} empty="Nothing needs you right now." strong {...rowProps} />
      <Group title="Next" meta={`Until ${hm(now + 180)}`} items={g.next} {...rowProps} />
      <Group title="Later on your shift" meta={plan.shift ? `Until ${hm(plan.shift[1])}` : undefined} items={g.later} {...rowProps} />
      <Group
        title={plan.shift && now >= plan.shift[1] ? 'The rest of the day' : 'After you'}
        meta={lead && now < plan.shift![1] ? `${firstName(lead.name)} takes over at ${hm(plan.shift![1])}` : undefined}
        items={g.after}
        {...rowProps}
        quietWho={lead ? firstName(lead.name) : undefined}
      />
      <Group title="Later this week" items={g.week} {...rowProps} />

      {starting.length > 0 && (
        <Part title="Starting today">
          <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
            {starting.map((l, i) => (
              <li key={i} style={{ padding: '6px 0', fontSize: 14 }}>
                <Link href={l.href} style={{ color: ink, textDecoration: 'none' }}>{l.text}</Link>
              </li>
            ))}
          </ul>
        </Part>
      )}

      {plan.log.length > 0 && (
        <Part title="What Edify changed" meta={`${count(plan.log.reduce((n, l) => n + l.changes.filter(c => !c.undone).length, 0), 'change')} today`}>
          <ol style={{ margin: 0, padding: 0, listStyle: 'none' }}>
            {[...plan.log].reverse().map((l, i) => (
              <li key={l.id} style={{ display: 'grid', gridTemplateColumns: '58px 1fr', gap: 4, padding: '12px 0', borderTop: i ? hairline : 'none' }}>
                <span style={{ fontSize: 14, fontWeight: 600, color: muted, fontVariantNumeric: 'tabular-nums' }}>{hm(l.at)}</span>
                <div style={{ minWidth: 0 }}>
                  <p style={{ margin: 0, fontSize: 14.5, fontWeight: 600 }}>{l.trigger}</p>
                  <ul style={{ margin: '4px 0 0', padding: 0, listStyle: 'none' }}>
                    {l.changes.map(c => (
                      <li key={c.id} style={{ display: 'flex', gap: 12, alignItems: 'baseline', padding: '3px 0', fontSize: 14, lineHeight: 1.5 }}>
                        <span style={{ flex: 1, minWidth: 0, color: c.undone ? muted : ink, textDecoration: c.undone ? 'line-through' : 'none' }}>{c.text}</span>
                        <UndoButton undone={c.undone} onClick={() => onUndo(c.id)} label={c.text} />
                      </li>
                    ))}
                    {!l.changes.length && <li style={{ fontSize: 14, color: muted, padding: '3px 0' }}>Nothing on your plan needed to change.</li>}
                  </ul>
                </div>
              </li>
            ))}
          </ol>
        </Part>
      )}

      {g.done.length > 0 && (
        <Part title="Done" meta={<button type="button" aria-expanded={showDone} onClick={() => setShowDone(s => !s)} style={linkBtn}>{showDone ? 'Hide' : `Show all ${g.done.length}`}</button>}>
          {showDone ? (
            <ol style={{ margin: 0, padding: 0, listStyle: 'none' }}>
              {g.done.map(i => <DoneRow key={i.id} item={i} />)}
            </ol>
          ) : (
            <p style={{ margin: 0, fontSize: 14, color: muted }}>{count(g.done.length, 'thing')} done today, the last {lower(g.done[g.done.length - 1].title)}.</p>
          )}
        </Part>
      )}

      <SignOff>
        Edify plans your day before the shop opens and changes it when the day does. Every change is listed above with the reason.{' '}
        <Link href="/checklists/history" style={{ color: 'var(--color-link)', fontWeight: 600, textDecoration: 'none' }}>See past checklists</Link>
      </SignOff>
    </>
  );
}

const linkBtn: CSSProperties = { border: 'none', background: 'none', padding: '4px 0', fontSize: 13, fontWeight: 600, color: 'var(--color-link)', cursor: 'pointer', fontFamily: 'var(--font-primary)' };

function UndoButton({ undone, onClick, label }: { undone: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={`${undone ? 'Redo' : 'Undo'}: ${label}`} style={{ ...linkBtn, padding: '2px 0', flexShrink: 0 }}>
      {undone ? 'Redo' : 'Undo'}
    </button>
  );
}

type RowProps = { me: string; now: number; onUndo: (id: string) => void; onTick: (id: string) => void; quietWho?: string };

function Group({ title, meta, items, empty, strong, ...row }: { title: string; meta?: string; items: PlanItem[]; empty?: string; strong?: boolean } & RowProps) {
  if (!items.length && !empty) return null;
  return (
    <Part title={title} meta={meta}>
      {items.length ? (
        <ol style={{ margin: 0, padding: 0, listStyle: 'none' }}>
          {items.map((i, k) => <PlanRow key={i.id} item={i} first={k === 0} strong={strong} {...row} />)}
        </ol>
      ) : (
        <p style={{ margin: 0, fontSize: 14, color: muted }}>{empty}</p>
      )}
    </Part>
  );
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

function whoLabel(who: string[], me: string): string | null {
  if (!who.length) return null;
  if (who.includes(me)) return who.length === 1 ? 'For you' : `For you and ${listOf(who.filter(w => w !== me))}`;
  return `For ${listOf(who)}`;
}

function PlanRow({ item, first, strong, me, now, onUndo, onTick, quietWho }: { item: PlanItem; first: boolean; strong?: boolean } & RowProps) {
  const narrow = useNarrow();
  const late = item.state === 'late';
  const marker = item.urgent ? 'Now' : item.dayLabel ?? hm(item.at);
  const meta = [
    item.from,
    late && item.due !== undefined ? null : item.due !== undefined && item.due !== item.at && item.due < DAY ? `Due ${hm(item.due)}` : null,
    item.progress,
    item.who.length === 1 && item.who[0] === quietWho ? null : whoLabel(item.who, me),
  ].filter(Boolean) as string[];
  const lateText = !late || item.due === undefined
    ? null
    : item.due < 0
      ? `Was due ${item.due >= -DAY ? 'yesterday' : item.dayLabel} at ${hm(item.due)}`
      : `Was due ${hm(item.due)}, ${span(now - item.due)} ago`;

  const action = item.tickable ? (
    <button type="button" onClick={() => onTick(item.id)} style={primaryBtn}>Done</button>
  ) : item.href && item.cta ? (
    strong ? <Link href={item.href} style={primaryBtn}>{item.cta}</Link> : <TextLink href={item.href}>{item.cta}</TextLink>
  ) : null;

  return (
    <li style={{ display: 'grid', gridTemplateColumns: narrow ? '46px 1fr' : '58px 1fr', gap: 4, padding: '14px 0', borderTop: first ? 'none' : hairline }}>
      <span style={{ fontSize: 14, fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: late || item.urgent ? bad : muted, paddingTop: 1 }}>{marker}</span>
      <div style={{ minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: 15.5, fontWeight: 600, lineHeight: 1.4 }}>{item.title}</p>
        {item.detail && <p style={{ margin: '3px 0 0', fontSize: 14, lineHeight: 1.55, color: ink }}>{item.detail}</p>}
        {item.marks.map(m => (
          <p key={m.changeId} style={{ margin: '6px 0 0', fontSize: 13, lineHeight: 1.45, color: changedInk, display: 'flex', gap: 10, alignItems: 'baseline', flexWrap: 'wrap' }}>
            <span>{m.text}</span>
            <UndoButton undone={false} onClick={() => onUndo(m.changeId)} label={m.text} />
          </p>
        ))}
        {(meta.length > 0 || lateText || action) && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 8, flexWrap: 'wrap' }}>
            <span style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: muted }}>
              {lateText && <span style={{ color: bad, fontWeight: 600 }}>{lateText}{meta.length ? ' · ' : ''}</span>}
              {meta.join(' · ')}
            </span>
            {action}
          </div>
        )}
      </div>
    </li>
  );
}

function DoneRow({ item }: { item: PlanItem }) {
  const narrow = useNarrow();
  return (
    <li style={{ display: 'grid', gridTemplateColumns: narrow ? '46px 1fr auto' : '58px 1fr auto', gap: 4, alignItems: 'baseline', padding: '7px 0', fontSize: 14 }}>
      <span style={{ fontWeight: 600, color: muted, fontVariantNumeric: 'tabular-nums' }}>{hm(item.at)}</span>
      <span style={{ minWidth: 0, color: item.bad ? bad : muted }}>{item.title}</span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, paddingLeft: 12, fontSize: 12.5, fontWeight: 600, color: good, whiteSpace: 'nowrap' }}>
        <Check size={13} aria-hidden /> {item.doneText ?? 'Done'}
      </span>
    </li>
  );
}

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
