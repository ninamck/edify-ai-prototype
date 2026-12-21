'use client';

import Link from 'next/link';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { AlertTriangle, ArrowRight, Check, ChevronDown, ChevronUp, Clock } from 'lucide-react';
import EdifyMark from '@/components/EdifyMark/EdifyMark';
import { arrivedBy, deliveriesAt, gbp, statusAt, type DeliveryStatus } from '@/components/Pret/briefing/briefingData';
import { useNarrow } from '@/components/Pret/briefing/BriefingKit';
import { firstName, MANAGER_ROLES, shopName, teamAt, type TeamMember } from '@/components/Pret/tasks/teams';
import AskEdify, { Chips, Dock, LAVENDER, NAVY, PALE, primaryBtn, recheckFor, srOnly, type AskContext, type AskStart, type OrderMove, type Short } from './AskEdify';
import { CUTOFF, DAY, FORECAST_CHECK, FRIDGE_LIMIT, groupsOf, hm, hourlyForecast, RECALL, toMin, type ChangeGroup, type Plan, type PlanItem, type Reading, type Rush } from './planner';
import { TomorrowCard, TomorrowCheck } from './Tomorrow';
import ClaimCards, { useClaimAsks } from './ClaimCards';
import type { Tomorrow } from './tomorrowData';

/**
 * The shop's day plan as an app screen: how the day is going, the one thing
 * to do now, anything late, then the rest. A recall, a busy spell and the
 * end of the shift each change the screen. Ask Edify sits at the bottom for
 * questions and for telling Edify what happened.
 */

const bad = 'var(--color-error)';
const CHANGED_BG = '#C9D5F7';
const line = '1px solid #D9E0F7';
const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const count = (n: number, one: string, many = `${one}s`) => `${WORDS[n] ?? n} ${n === 1 ? one : many}`;
const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
const listOf = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? '');

function span(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  if (!h) return `${m} minutes`;
  return m ? `${h}h ${String(m).padStart(2, '0')}m` : `${h} ${h === 1 ? 'hour' : 'hours'}`;
}

type Toast = { title: string; detail?: string; undo?: () => void };

export default function ShopHome({ plan, siteId, now, today, name, role, tomorrow, onUndo, onTick, onAssign, onCheckForecast, onUncheckForecast, onLogFridge, onRemoveEvent }: {
  plan: Plan;
  siteId: string;
  now: number;
  today: Date;
  name: string;
  role: string;
  tomorrow: Tomorrow | null;
  onUndo: (changeId: string) => void;
  onTick: (id: string) => void;
  /** Gives a task to someone, or back to the shop with null. Managers only. */
  onAssign?: (id: string, who: string | null) => void;
  onCheckForecast: () => void;
  onUncheckForecast: () => void;
  /** Saves the readings as an event on the day and returns its id. */
  onLogFridge: (readings: Reading[], recheckAt: number) => string;
  onRemoveEvent: (id: string) => void;
}) {
  const me = firstName(name);
  const wide = !useNarrow();
  const g = groupsOf(plan, now);
  const [ask, setAsk] = useState<AskStart | null>(null);
  const [checking, setChecking] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const openAsk = (s: AskStart) => { setChecking(false); setAsk(s); };
  const onAction = (a: NonNullable<PlanItem['action']>) => {
    if (a === 'forecast' && tomorrow) { setAsk(null); setChecking(true); }
  };
  const panelOpen = !!ask || checking;
  const [showChanges, setShowChanges] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const claimJobs = useClaimAsks(siteId)?.jobs ?? 0;

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 10000);
    return () => clearTimeout(t);
  }, [toast]);

  // ── The shape of the day right now ──
  const shiftEnd = plan.shift?.[1] ?? plan.close;
  const lead = plan.shift ? teamAt(siteId).find(m => m.shift && toMin(m.shift) <= shiftEnd && toMin(m.shift.slice(6)) > shiftEnd && firstName(m.name) !== me) : undefined;
  const leadName = lead ? firstName(lead.name) : null;
  const recalls = g.now.filter(i => i.kind === 'recall').sort((a, b) => (a.due ?? a.at) - (b.due ?? b.at));
  const recall = recalls[0];
  const handover = !recall && !!leadName && now >= shiftEnd - 45 && now < shiftEnd;
  const salesGroup = [...plan.log].reverse().find(l => (l.id.startsWith('ev-ahead') || l.id.startsWith('ev-behind')) && l.changes.length);

  const urgent = g.now.find(i => i.urgent);
  const late = g.now.filter(i => i.state === 'late');
  const hero = urgent ?? g.now.find(i => i.state !== 'late') ?? late[0] ?? g.next[0] ?? null;
  const lateCards = late.filter(i => i !== hero);
  const shiftItems = [...g.now, ...g.next, ...g.later].filter(i => i !== hero && !lateCards.includes(i)).sort((a, b) => a.at - b.at);

  // ── What Ask Edify knows ──
  const drops = deliveriesAt(siteId).map(d => ({ d, status: statusAt(d, hm(now)), came: arrivedBy(d, hm(now)) }));
  const shorts: Short[] = drops.filter(x => x.status === 'short' && x.d.short && x.came).map(x => ({ from: x.d.from, items: x.d.short!.items, at: x.came!, lines: x.d.short!.lines }));
  const open = plan.items.filter(i => i.state !== 'done' && i.at < DAY);
  const fridge = open.filter(i => i.kind === 'task' && /fridge temp/i.test(i.title)).sort((a, b) => a.at - b.at)[0];
  const countItem = open.find(i => i.kind === 'task' && /count/i.test(i.title));
  const orderItem = plan.items.find(i => i.kind === 'order');
  const orderChange = plan.log.find(l => l.id === 'plan')?.changes.find(c => c.id === 'plan:order');
  const orderRush = plan.rushes.find(r => CUTOFF > r.from && CUTOFF <= r.to);
  const order: OrderMove | null = orderChange && orderRush && orderItem?.state !== 'done'
    ? { changeId: orderChange.id, from: CUTOFF, to: orderRush.from - 15, undone: orderChange.undone, rush: orderRush }
    : null;
  const bars = hourlyForecast(siteId, plan);

  const suggestions: string[] = [];
  if (fridge && (fridge.state === 'late' || fridge.at <= now + 60)) suggestions.push('Log fridge temps');
  if (countItem) suggestions.push('Start the count by voice');
  if (shorts.length) suggestions.push('What came short?');
  if (order) suggestions.push('Why did you move my order?');

  const ctx: AskContext = {
    now,
    fridge: fridge ? { due: fridge.due ?? fridge.at } : null,
    order,
    shorts,
    count: countItem ? { title: countItem.title, lines: Number(countItem.progress?.split(' of ')[1]) || undefined, href: countItem.href } : null,
    bars,
    suggestions,
  };

  const pick = (t: string) => openAsk(t === 'Log fridge temps' ? { text: '', voice: true } : { text: t });

  const saveFridge = (readings: Reading[]) => {
    const recheckAt = recheckFor(now);
    const id = onLogFridge(readings, recheckAt);
    const over = readings.some(r => r.temp > FRIDGE_LIMIT);
    setToast({ title: 'Fridge temperatures saved', detail: over ? `Recheck added for ${hm(recheckAt)}` : 'All in range', undo: () => onRemoveEvent(id) });
  };

  const changes = plan.log.reduce((n, l) => n + l.changes.filter(c => !c.undone).length, 0);
  const words = headlineFor({ plan, now, siteId, me, g, lateN: late.length, claimJobs, salesGroup, handover, leadName, shiftEnd, left: shiftItems.length + (hero ? 1 : 0) + lateCards.length });
  const hidden = panelOpen && !wide ? { 'aria-hidden': true as const } : {};
  const assign: Assign | undefined = onAssign && MANAGER_ROLES.includes(role as TeamMember['role'])
    ? { people: teamAt(siteId).map(m => firstName(m.name)).filter(n => n !== me), onAssign }
    : undefined;
  const rowProps = { me, onTick, onAction, assign };

  const cards = (
    <>
      <SalesCard plan={plan} now={now} bars={bars} wide={wide} />
      <DeliveriesCard drops={drops} wide={wide} />
    </>
  );

  const heroCard = hero
    ? <HeroCard item={hero} now={now} isNow={g.now.includes(hero)} me={me} wide={wide} onTick={onTick} onUndo={onUndo} onAction={onAction} />
    : claimJobs ? null : <Card><p style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Nothing needs you right now.</p></Card>;

  let work: ReactNode;
  if (recall) {
    const lateWaiting = late.filter(i => i.kind !== 'recall');
    const waiting = [hero, ...shiftItems].filter((i): i is PlanItem => !!i && i.kind !== 'recall' && i.state !== 'late').sort((a, b) => a.at - b.at);
    const elsewhere = plan.log.filter(l => l.id.startsWith('ev-recall')).flatMap(l => l.changes.filter(c => !c.undone && !c.id.endsWith(':hand')));
    work = (
      <>
        {recalls.map(r => <RecallCard key={r.id} item={r} wide={wide} />)}
        {lateWaiting.map(i => <LateCard key={i.id} item={i} now={now} onTick={onTick} />)}
        {waiting.length > 0 && (
          <ThenCard
            title={recalls.length > 1 ? 'After the recalls' : 'After the recall'}
            items={waiting}
            after={g.after}
            shiftEnd={plan.shift ? shiftEnd : null}
            plan={plan}
            now={now}
            wide={wide}
            onUndo={onUndo}
            {...rowProps}
          />
        )}
        {elsewhere.length > 0 && <p style={{ margin: '2px 4px 0', fontSize: 14, lineHeight: 1.5 }}>{`Edify has also changed this: ${listOf(elsewhere.map(c => lower(c.text)))}.`}</p>}
      </>
    );
  } else if (handover && leadName) {
    const mine = plan.items.filter(i => i.kind !== 'delivery' && i.at < shiftEnd && i.at >= (plan.shift?.[0] ?? 0));
    const done = mine.filter(i => i.state === 'done').length;
    const tell = toldAtHandover(plan, shorts, lateCards);
    work = (
      <>
        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <h2 style={h2}>Your shift</h2>
            <span style={{ fontSize: 14, fontWeight: 700 }}>{`${done} of ${mine.length} done`}</span>
          </div>
          <div role="img" aria-label={`${done} of ${mine.length} done`} style={{ height: 8, borderRadius: 4, background: CHANGED_BG, marginTop: 10, overflow: 'hidden' }}>
            <span style={{ display: 'block', height: '100%', width: `${mine.length ? (done / mine.length) * 100 : 0}%`, background: NAVY, borderRadius: 4 }} />
          </div>
          {orderItem?.state === 'done' && (
            <p style={{ margin: '10px 0 0', fontSize: 14, display: 'flex', gap: 6, alignItems: 'center' }}>
              <Check size={15} aria-hidden /> {`Tomorrow's order sent${orderItem.doneText ? ` at ${orderItem.doneText.replace('Sent ', '')}` : ''}`}
            </p>
          )}
        </Card>
        {heroCard}
        {lateCards.map(i => <LateCard key={i.id} item={i} now={now} onTick={onTick} />)}
        {g.after.length > 0 && <HandingCard items={g.after} lead={leadName} {...rowProps} />}
        {tell && (
          <p style={{ margin: 0, background: CHANGED_BG, borderRadius: 16, padding: '12px 16px', fontSize: 14, lineHeight: 1.5 }}>
            <strong>{`Edify will tell ${leadName}:`}</strong> {tell}
          </p>
        )}
      </>
    );
  } else {
    work = (
      <>
        {salesGroup && <ChangedCard group={salesGroup} onUndo={onUndo} />}
        {heroCard}
        {lateCards.map(i => <LateCard key={i.id} item={i} now={now} onTick={onTick} />)}
        {shiftItems.length > 0 && <ThenCard items={shiftItems} after={g.after} shiftEnd={plan.shift ? shiftEnd : null} plan={plan} now={now} wide={wide} onUndo={onUndo} {...rowProps} />}
      </>
    );
  }

  work = <><ClaimCards siteId={siteId} />{work}</>;

  const record = (
    <>
      {plan.log.length > 0 && (
        <Card style={{ padding: '10px 16px' }}>
          <button type="button" aria-expanded={showChanges} onClick={() => setShowChanges(s => !s)} style={{ ...textBtn, width: '100%', display: 'flex', justifyContent: 'space-between', gap: 12, padding: '4px 0' }}>
            <span>{`Edify changed ${lower(count(changes, 'thing'))} today`}</span>
            <span>{showChanges ? 'Hide' : 'See why'}</span>
          </button>
          {showChanges && (
            <ol style={{ margin: '6px 0 0', padding: 0, listStyle: 'none' }}>
              {[...plan.log].reverse().map(l => (
                <li key={l.id} style={{ padding: '9px 0', borderTop: line }}>
                  <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>{`${hm(l.at)} · ${l.trigger}`}</p>
                  {l.changes.map(c => (
                    <p key={c.id} style={{ margin: '4px 0 0', fontSize: 13.5, lineHeight: 1.45, display: 'flex', gap: 10, alignItems: 'baseline' }}>
                      <span style={{ flex: 1, textDecoration: c.undone ? 'line-through' : 'none' }}>{c.text}</span>
                      <UndoBtn undone={c.undone} label={c.text} onClick={() => onUndo(c.id)} />
                    </p>
                  ))}
                </li>
              ))}
            </ol>
          )}
        </Card>
      )}
      {g.done.length > 0 && (
        <Card style={{ padding: '10px 16px' }}>
          <button type="button" aria-expanded={showDone} onClick={() => setShowDone(s => !s)} style={{ ...textBtn, width: '100%', display: 'flex', justifyContent: 'space-between', gap: 12, padding: '4px 0' }}>
            <span>{`${count(g.done.length, 'thing')} done today`}</span>
            <span>{showDone ? 'Hide' : 'Show'}</span>
          </button>
          {showDone && (
            <ol style={{ margin: '6px 0 0', padding: 0, listStyle: 'none' }}>
              {g.done.map(i => (
                <li key={i.id} style={{ display: 'flex', gap: 10, padding: '6px 0', borderTop: line, fontSize: 13.5 }}>
                  <span style={{ width: 42, flex: 'none', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{hm(i.at)}</span>
                  <span style={{ flex: 1, color: i.bad ? bad : NAVY }}>{i.title}</span>
                  <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center', whiteSpace: 'nowrap', color: 'var(--color-success)', fontWeight: 600, fontSize: 12.5 }}>
                    <Check size={13} aria-hidden /> {i.doneText ?? 'Done'}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Card>
      )}
    </>
  );

  // A phone drops the side cards during a recall or handover to keep the screen on the job; a desktop has room for both.
  const showCards = wide || (!recall && !handover);
  const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 };
  const check = plan.items.find(i => i.id === FORECAST_CHECK);
  const tomorrowCard = tomorrow && (wide || !recall) && (
    <TomorrowCard tomorrow={tomorrow} plan={plan} siteId={siteId} today={today} now={now} check={check} onOpen={() => onAction('forecast')} />
  );
  const checkPanel = checking && tomorrow && (
    <TomorrowCheck
      tomorrow={tomorrow}
      today={today}
      now={now}
      name={name}
      role={role}
      wide={wide}
      onClose={() => setChecking(false)}
      onSaved={n => {
        onCheckForecast();
        setChecking(false);
        setToast({
          title: "Tomorrow's forecast checked",
          detail: n ? `${n === 1 ? '1 change' : `${n} changes`} saved. The order and tomorrow's production use ${n === 1 ? 'it' : 'them'}.` : "No changes. The order and tomorrow's production use Pret's figures.",
          undo: onUncheckForecast,
        });
      }}
    />
  );

  const askPanel = ask && (
    <AskEdify
      start={ask}
      ctx={ctx}
      wide={wide}
      onClose={() => setAsk(null)}
      onSaveFridge={saveFridge}
      onUndo={onUndo}
      onToast={(title, detail, undo) => setToast({ title, detail, undo })}
    />
  );

  const screen = (
    <div style={wide
      ? { position: 'relative', background: LAVENDER, color: NAVY, fontFamily: 'var(--font-primary)', borderRadius: 24 }
      : { position: 'relative', height: '100%', display: 'flex', flexDirection: 'column', background: LAVENDER, color: NAVY, fontFamily: 'var(--font-primary)' }}
    >
      <div {...hidden} style={wide ? { padding: '22px 26px 20px' } : { flex: 1, minHeight: 0, overflowY: 'auto', padding: '14px 14px 18px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <span style={{ fontSize: 13.5, fontWeight: 700 }}>
            {`${shopName(siteId)} · ${today.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} · ${hm(now)}`}
          </span>
          <span aria-label={name} style={{ width: 38, height: 38, flex: 'none', borderRadius: '50%', background: NAVY, color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, fontWeight: 700 }}>
            {me.charAt(0)}
          </span>
        </div>

        {toast && (
          <div role="status" style={{ marginTop: 12, maxWidth: wide ? 520 : undefined, background: NAVY, color: '#fff', borderRadius: 14, padding: '10px 14px', display: 'flex', gap: 10, alignItems: 'center' }}>
            <Check size={17} aria-hidden style={{ flex: 'none' }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14.5, fontWeight: 700 }}>{toast.title}</div>
              {toast.detail && <div style={{ fontSize: 13.5, color: '#D3DBF7' }}>{toast.detail}</div>}
            </div>
            {toast.undo && (
              <button type="button" onClick={() => { toast.undo!(); setToast(null); }} style={{ border: 'none', background: 'none', color: '#fff', fontSize: 14.5, fontWeight: 700, textDecoration: 'underline', cursor: 'pointer', fontFamily: 'var(--font-primary)', padding: 4 }}>
                Undo
              </button>
            )}
          </div>
        )}

        {words && (
          <>
            <h1 style={{ margin: '12px 0 2px', fontSize: wide ? 26 : 22, lineHeight: 1.2, fontWeight: 700, letterSpacing: '-0.01em' }}>{words.head}</h1>
            <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.45 }}>{words.sub}</p>
          </>
        )}

        {wide && showCards && !panelOpen ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.7fr) minmax(250px, 1fr)', gap: 14, marginTop: 16, alignItems: 'start' }}>
            <div style={column}>{work}</div>
            <div style={column}>{cards}{tomorrowCard}{record}</div>
          </div>
        ) : (
          <div style={{ ...column, marginTop: words ? 14 : 12, maxWidth: wide && !showCards ? 640 : undefined }}>
            {showCards && <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>{cards}</div>}
            {work}
            {tomorrowCard}
            {record}
          </div>
        )}
      </div>

      {!(wide && panelOpen) && (
        <div {...hidden} style={wide
          ? { position: 'sticky', bottom: 0, zIndex: 5, background: LAVENDER, borderTop: line, borderRadius: '0 0 24px 24px', padding: '10px 16px 2px' }
          : { flex: 'none', borderTop: line, background: LAVENDER, paddingTop: 8 }}
        >
          <div style={{ padding: wide ? '0 0 8px' : '0 12px 6px' }}>
            <Chips items={suggestions} onPick={pick} />
          </div>
          <Dock placeholder="Ask, or tell Edify what happened" onAsk={t => openAsk({ text: t })} onMic={() => openAsk({ text: '', voice: true })} onPhoto={() => openAsk({ text: 'Add a photo' })} />
        </div>
      )}

      {!wide && (checkPanel || askPanel)}
    </div>
  );

  if (!wide) return screen;
  return (
    <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
      <div style={{ flex: 1, minWidth: 0 }}>{screen}</div>
      {checkPanel || askPanel}
    </div>
  );
}

// ── Words ───────────────────────────────────────────────────────────

function headlineFor({ plan, now, siteId, me, g, lateN, claimJobs, salesGroup, handover, leadName, shiftEnd, left }: {
  plan: Plan; now: number; siteId: string; me: string; g: ReturnType<typeof groupsOf>; lateN: number; claimJobs: number;
  salesGroup?: ChangeGroup; handover: boolean; leadName: string | null; shiftEnd: number; left: number;
}): { head: string; sub: string } | null {
  const order = plan.items.find(i => i.kind === 'order');
  const orderBit = order?.state === 'done'
    ? `Order sent${order.doneText ? ` at ${order.doneText.replace('Sent ', '')}` : ''}.`
    : now < CUTOFF ? `Order closes at ${hm(CUTOFF)}.` : '';
  const nowJobs = g.now.filter(i => i.state !== 'late').length + claimJobs;
  const status = `${nowJobs ? `${count(nowJobs, 'job')} now` : 'Nothing needs you now'}, ${lateN ? `${WORDS[lateN]?.toLowerCase() ?? lateN} running late` : 'nothing late'}.`;
  const urgent = g.now.find(i => i.urgent);

  if (g.now.some(i => i.kind === 'recall')) return null;
  if (now < plan.open - 60) return { head: `${shopName(siteId)} opens at ${hm(plan.open)}.`, sub: `${status} ${orderBit}` };
  if (plan.shift && now >= plan.shift[1]) {
    const on = teamAt(siteId).find(m => m.shift && toMin(m.shift) <= now && toMin(m.shift.slice(6)) > now && firstName(m.name) !== me);
    return { head: `Your shift is over, ${me}.`, sub: on ? `${firstName(on.name)} has the shop.` : 'Thanks for today.' };
  }
  if (handover && leadName) return { head: `Nearly done, ${me}.`, sub: `${count(left, 'job')} left before ${leadName} takes over at ${hm(shiftEnd)}.` };
  if (urgent) return { head: `One thing can't wait, ${me}.`, sub: `${urgent.from ? `${urgent.from} asked you to look at it.` : ''} ${orderBit}`.trim() };
  if (salesGroup) {
    const stands = salesGroup.changes.filter(c => !c.undone).length;
    const ahead = plan.pace > 0;
    return {
      head: ahead ? 'Busier than planned.' : 'Quieter than planned.',
      sub: `Sales are ${Math.abs(plan.pace)}% ${ahead ? 'ahead' : 'behind'}${stands ? `, so Edify changed ${lower(count(stands, 'thing'))}` : ''}. ${orderBit}`,
    };
  }
  if (lateN > 1) return { head: `You're running behind, ${me}.`, sub: `${status} ${orderBit}` };
  return { head: `You're on track, ${me}.`, sub: `${status} ${orderBit}` };
}

function toldAtHandover(plan: Plan, shorts: Short[], late: PlanItem[]): string {
  const bits: string[] = [];
  for (const s of shorts) bits.push(`${s.from} came in ${s.items} items short`);
  const recalled = [...new Set(plan.items.filter(i => i.kind === 'recall').map(i => i.recall?.product ?? RECALL.product))];
  if (recalled.length) bits.push(`${listOf(recalled)} ${recalled.length === 1 ? 'is' : 'are'} recalled`);
  for (const i of late) bits.push(`${lower(i.title)} is late`);
  return bits.length ? `${listOf(bits)}.` : '';
}

/** What a row's pill says: who it's from or for, or what Edify changed. */
function pillFor(item: PlanItem, me: string): { text: string; changed: boolean } | null {
  const mark = item.marks[item.marks.length - 1];
  if (mark) {
    const id = mark.changeId;
    if (id.endsWith(':hand')) return { text: `Given to ${item.who[0]}`, changed: true };
    if (id.endsWith(':order')) return { text: 'Changed', changed: true };
    if (id.endsWith(':add') || id.endsWith(':recheck')) return { text: 'Added', changed: true };
    if (id.endsWith(':run')) return { text: 'Changed', changed: true };
    return { text: 'Moved', changed: true };
  }
  const others = item.who.filter(w => w !== me);
  if (others.length) return { text: others.join(' and '), changed: false };
  if (item.needsManager) return { text: 'Needs a manager', changed: false };
  if (item.from && /^[A-Z][a-z]+$/.test(item.from) && !['Scheduled', 'Rule', 'Edify', 'Ordering'].includes(item.from)) return { text: `From ${item.from}`, changed: false };
  return null;
}

// ── Pieces ──────────────────────────────────────────────────────────

const h2: CSSProperties = { margin: 0, fontSize: 15.5, fontWeight: 700 };
const listReset: CSSProperties = { margin: '4px 0 0', padding: 0, listStyle: 'none' };
const textBtn: CSSProperties = { border: 'none', background: 'none', padding: '8px 0', fontSize: 14, fontWeight: 600, color: NAVY, cursor: 'pointer', fontFamily: 'var(--font-primary)', textAlign: 'left' };

function Card({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <section style={{ background: '#fff', borderRadius: 16, padding: 14, ...style }}>{children}</section>;
}

function UndoBtn({ undone, label, onClick }: { undone?: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={`${undone ? 'Redo' : 'Undo'}: ${label}`} style={{ ...textBtn, padding: 0, fontSize: 13.5, fontWeight: 700, textDecoration: 'underline', flex: 'none' }}>
      {undone ? 'Redo' : 'Undo'}
    </button>
  );
}

function Pill({ text, changed }: { text: string; changed: boolean }) {
  return (
    <span style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 10px', borderRadius: 100, fontSize: 12.5, fontWeight: 600, whiteSpace: 'nowrap', background: changed ? CHANGED_BG : '#fff', border: changed ? '1.5px solid transparent' : `1.5px solid ${NAVY}` }}>
      {changed && <EdifyMark size={12} />}
      {text}
    </span>
  );
}

type OnAction = (a: NonNullable<PlanItem['action']>) => void;
/** Lets a manager give a task to someone. Tasks nobody's given stay with the shop. */
export type Assign = { people: string[]; onAssign: (id: string, who: string | null) => void };

function AssignSelect({ item, assign }: { item: PlanItem; assign: Assign }) {
  const given = !!item.assignedTo;
  return (
    <select
      aria-label={`Who does ${item.title}`}
      value={item.assignedTo ?? ''}
      onChange={e => assign.onAssign(item.id, e.target.value || null)}
      style={{
        flex: 'none',
        maxWidth: 130,
        padding: '3px 8px',
        borderRadius: 100,
        border: given ? `1.5px solid ${NAVY}` : '1.5px solid #B9C3E6',
        background: given ? NAVY : '#fff',
        color: given ? '#fff' : NAVY,
        fontSize: 12.5,
        fontWeight: 600,
        fontFamily: 'var(--font-primary)',
        cursor: 'pointer',
      }}
    >
      <option value="">{given ? 'Back to the shop' : 'Assign'}</option>
      {assign.people.map(p => <option key={p} value={p}>{p}</option>)}
    </select>
  );
}

const assignable = (item: PlanItem) => item.state !== 'done' && (item.kind === 'task' || item.kind === 'added');

function Row({ item, first, me, onTick, onAction, inset, assign }: { item: PlanItem; first: boolean; me: string; onTick: (id: string) => void; onAction?: OnAction; inset?: boolean; assign?: Assign }) {
  const canAssign = !!assign && assignable(item);
  const pill = canAssign && item.assignedTo ? null : pillFor(item, me);
  const body = (
    <>
      <span style={{ fontSize: 14, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: item.state === 'late' ? bad : NAVY }}>{hm(item.at)}</span>
      <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '4px 8px', minWidth: 0 }}>
        <span style={{ fontSize: 14.5, fontWeight: inset ? 700 : 500, lineHeight: 1.35 }}>{item.title}</span>
        {item.tickable
          ? <button type="button" onClick={() => onTick(item.id)} aria-label={`Done: ${item.title}`} style={{ ...textBtn, padding: '2px 10px', fontSize: 12.5, borderRadius: 100, border: `1.5px solid ${NAVY}`, background: '#fff' }}>Done</button>
          : pill && <Pill {...pill} />}
      </span>
    </>
  );
  const style: CSSProperties = { display: 'grid', gridTemplateColumns: '46px minmax(0, 1fr)', gap: 8, alignItems: 'baseline', padding: inset ? '9px 12px' : '10px 0', color: NAVY, textDecoration: 'none', flex: 1, minWidth: 0 };
  return (
    <li style={{ display: 'flex', alignItems: 'center', gap: 8, borderTop: first || inset ? 'none' : line, background: inset ? '#fff' : undefined, borderRadius: inset ? 10 : undefined, marginTop: inset && !first ? 6 : 0, paddingRight: inset && canAssign ? 10 : 0 }}>
      {item.action && onAction
        ? <button type="button" onClick={() => onAction(item.action!)} style={{ ...style, width: '100%', border: 'none', background: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'var(--font-primary)' }}>{body}</button>
        : item.href && !item.tickable ? <Link href={item.href} style={style}>{body}</Link> : <div style={style}>{body}</div>}
      {canAssign && <AssignSelect item={item} assign={assign!} />}
    </li>
  );
}

const jobs = (n: number) => `${n} ${n === 1 ? 'job' : 'jobs'}`;

/** "14 jobs stay with the shop, 3 need a manager. You've given 1 to Grace." */
function handoverLine(after: PlanItem[]): string {
  const shop = after.filter(i => !i.assignedTo);
  const managed = shop.filter(i => i.needsManager).length;
  const given = [...new Set(after.map(i => i.assignedTo).filter((w): w is string => !!w))]
    .map(w => `${after.filter(i => i.assignedTo === w).length} to ${w}`);
  const parts = [
    shop.length ? `${jobs(shop.length)} ${shop.length === 1 ? 'stays' : 'stay'} with the shop${managed ? `, ${managed} ${managed === 1 ? 'needs' : 'need'} a manager` : ''}.` : '',
    given.length ? `You've given ${listOf(given)}.` : '',
  ];
  return parts.filter(Boolean).join(' ');
}

function ThenCard({ title = 'Then', items, after, shiftEnd, plan, now, wide, me, onTick, onUndo, onAction, assign }: {
  title?: string; items: PlanItem[]; after: PlanItem[]; shiftEnd: number | null; plan: Plan; now: number; wide: boolean; me: string;
  onTick: (id: string) => void; onUndo: (id: string) => void; onAction: OnAction; assign?: Assign;
}) {
  const rowProps = { me, onTick, onAction, assign };
  const [all, setAll] = useState(false);
  const [showAfter, setShowAfter] = useState(false);
  const rush: Rush | undefined = plan.rushes.find(r => r.to > now && (shiftEnd === null || r.from < shiftEnd));
  const before = rush ? items.filter(i => i.at < rush.from) : items;
  const inside = rush ? items.filter(i => i.at >= rush.from && i.at < rush.to) : [];
  const later = rush ? items.filter(i => i.at >= rush.to) : [];
  const limit = wide ? 5 : 4;
  const shownBefore = all ? before : before.slice(0, limit);
  const hidden = before.length - shownBefore.length + (all ? 0 : later.length);
  const moves = rush ? plan.log.find(l => l.id === 'plan')?.changes.filter(c => c.text.endsWith(`before the ${rush.label.toLowerCase()}`)) ?? [] : [];
  const standing = moves.filter(c => !c.undone);
  const afterShift = shiftEnd !== null && after.length > 0;
  const endsAt = shiftEnd !== null ? hm(shiftEnd) : '';

  return (
    <Card style={{ padding: '14px 16px 8px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <h2 style={h2}>{title}</h2>
        {!afterShift && <span style={{ fontSize: 13.5, fontWeight: 700 }}>{`${items.length} more today`}</span>}
      </div>
      <ol style={listReset}>
        {shownBefore.map((i, k) => <Row key={i.id} item={i} first={k === 0} {...rowProps} />)}
      </ol>
      {rush && (shownBefore.length === before.length || all) && (
        <div style={{ background: CHANGED_BG, borderRadius: 14, padding: '10px 12px 12px', margin: '6px 0 4px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'baseline' }}>
            <strong style={{ fontSize: 14 }}>{rush.from > now ? `${hm(rush.from)} · ${rush.label} until ${hm(rush.to)}` : `${rush.label} until ${hm(rush.to)}`}</strong>
            {moves.length > 0 && <UndoBtn undone={!standing.length} label={`Edify's moves out of the ${lower(rush.label)}`} onClick={() => (standing.length ? standing : moves).forEach(c => onUndo(c.id))} />}
          </div>
          <p style={{ margin: '2px 0 0', fontSize: 13.5 }}>
            {standing.length
              ? `Kept clear. Edify moved ${lower(count(standing.length, 'job'))} to ${hm(rush.from - 15)}.`
              : moves.length ? `You put ${lower(count(moves.length, 'job'))} back in the rush.` : 'Kept clear for the till.'}
          </p>
          {inside.length > 0 && <ol style={{ ...listReset, marginTop: 8 }}>{inside.map((i, k) => <Row key={i.id} item={i} first={k === 0} inset {...rowProps} />)}</ol>}
        </div>
      )}
      {all && later.length > 0 && <ol style={listReset}>{later.map((i, k) => <Row key={i.id} item={i} first={k === 0} {...rowProps} />)}</ol>}
      {(hidden > 0 || all) && (
        <button type="button" aria-expanded={all} onClick={() => setAll(a => !a)} style={textBtn}>{all ? 'Show fewer' : `Show ${hidden} more`}</button>
      )}
      {afterShift && (
        <div style={{ borderTop: line, marginTop: 4 }}>
          <button
            type="button"
            aria-expanded={showAfter}
            onClick={() => setShowAfter(s => !s)}
            style={{ ...textBtn, width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '10px 0', fontWeight: 500, lineHeight: 1.4 }}
          >
            <span>
              <strong style={{ fontWeight: 700 }}>{`After you leave at ${endsAt}: `}</strong>
              {handoverLine(after)}
            </span>
            {showAfter ? <ChevronUp size={16} aria-hidden style={{ flex: 'none' }} /> : <ChevronDown size={16} aria-hidden style={{ flex: 'none' }} />}
          </button>
          {showAfter && (
            <>
              <p style={{ margin: '0 0 2px', fontSize: 13, lineHeight: 1.45 }}>
                {assign ? 'Whoever is on can do these. Give one to someone if you want it to be theirs.' : 'Whoever is on can do these.'}
              </p>
              <ol style={{ ...listReset, marginBottom: 6 }}>{after.map((i, k) => <Row key={i.id} item={i} first={k === 0} {...rowProps} />)}</ol>
            </>
          )}
        </div>
      )}
    </Card>
  );
}

function HandingCard({ items, lead, me, onTick, onAction, assign }: { items: PlanItem[]; lead: string; me: string; onTick: (id: string) => void; onAction: OnAction; assign?: Assign }) {
  const [all, setAll] = useState(false);
  const rowProps = { me, onTick, onAction, assign };
  const shown = all ? items : items.slice(0, 4);
  return (
    <Card style={{ padding: '14px 16px 8px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <h2 style={h2}>{`Handing to ${lead}`}</h2>
        <span style={{ fontSize: 13.5, fontWeight: 700 }}>{`${items.length} ${items.length === 1 ? 'job' : 'jobs'}`}</span>
      </div>
      <ol style={listReset}>{shown.map((i, k) => <Row key={i.id} item={i} first={k === 0} {...rowProps} />)}</ol>
      {items.length > 4 && (
        <button type="button" aria-expanded={all} onClick={() => setAll(a => !a)} style={textBtn}>{all ? 'Show fewer' : `Show ${items.length - 4} more`}</button>
      )}
    </Card>
  );
}

function ChangedCard({ group, onUndo }: { group: ChangeGroup; onUndo: (id: string) => void }) {
  return (
    <section aria-label={`Edify changed your plan at ${hm(group.at)}`} style={{ background: CHANGED_BG, borderRadius: 16, padding: '12px 14px 6px' }}>
      <h2 style={{ ...h2, fontSize: 14.5, display: 'flex', alignItems: 'center', gap: 6 }}><EdifyMark size={15} /> {`Edify changed your plan at ${hm(group.at)}`}</h2>
      <ul style={{ margin: '6px 0 0', padding: 0, listStyle: 'none' }}>
        {group.changes.map(c => {
          const verb = /^(Added|Raised|Lowered|Moved|Asked|Cut):? /.exec(c.text);
          const label = verb?.[1] ?? 'Changed';
          const text = verb ? c.text.slice(verb[0].length) : c.text;
          return (
            <li key={c.id} style={{ display: 'grid', gridTemplateColumns: '62px minmax(0, 1fr) auto', gap: 8, alignItems: 'baseline', padding: '8px 0', borderTop: '1px solid rgba(20,32,107,0.12)', fontSize: 13.5 }}>
              <span style={{ fontWeight: 700, fontSize: 12.5 }}>{label}</span>
              <span style={{ textDecoration: c.undone ? 'line-through' : 'none', lineHeight: 1.4 }}>{text.charAt(0).toUpperCase() + text.slice(1)}</span>
              <UndoBtn undone={c.undone} label={c.text} onClick={() => onUndo(c.id)} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function SalesCard({ plan, now, bars, wide }: { plan: Plan; now: number; bars: { hour: number; value: number }[]; wide: boolean }) {
  const factor = 1 + plan.pace / 100;
  const sold = bars.reduce((s, b) => s + b.value * factor * Math.min(1, Math.max(0, (now - b.hour * 60) / 60)), 0);
  const max = Math.max(...bars.map(b => b.value * Math.max(1, factor)), 1);
  const peak = bars.reduce((a, b) => (b.value > a.value ? b : a), bars[0]);
  const peakAt = peak ? peak.hour * 60 : 0;
  const rush = plan.rushes.find(r => peakAt + 30 >= r.from && peakAt + 30 < r.to);
  const pace = Math.round(plan.pace);
  const vs = pace === 0 ? 'On plan' : `${Math.abs(pace)}% ${pace > 0 ? 'over' : 'under'} plan`;
  const value = { fontSize: wide ? 20 : 18, fontWeight: 700, lineHeight: 1.25 } as const;
  if (now < plan.open) {
    return (
      <Card>
        <div style={{ fontSize: 13 }}>Opens</div>
        <div style={value}>{hm(plan.open)}</div>
        <div style={{ fontSize: 13 }}>{`Forecast ${gbp(bars.reduce((s, b) => s + b.value, 0))}`}</div>
      </Card>
    );
  }
  return (
    <Card>
      <div style={{ fontSize: 13 }}>Sales so far</div>
      <div style={value}>{gbp(sold)}</div>
      <div style={{ fontSize: 13, color: pace <= -3 ? bad : NAVY }}>{vs}</div>
      <div aria-hidden style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: wide ? 52 : 40, marginTop: 8 }}>
        {bars.map(b => {
          const past = (b.hour + 1) * 60 <= now;
          return <span key={b.hour} style={{ flex: 1, height: `${((past ? b.value * factor : b.value) / max) * 100}%`, borderRadius: 2, background: past ? NAVY : PALE }} />;
        })}
      </div>
      <div aria-hidden style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginTop: 5 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: NAVY }} />Sold</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: PALE }} />Forecast</span>
      </div>
      {peak && (
        <div style={{ fontSize: 13, fontWeight: 700, marginTop: 6 }}>
          {`${rush ? rush.label.replace(/ rush$/, '') : 'Busiest'} peak ${peakAt + 60 <= now ? 'was' : 'at'} ${hm(peakAt)}`}
        </div>
      )}
      <p style={srOnly}>{`Sold ${gbp(sold)} so far, ${vs.toLowerCase()}. Busiest hour ${hm(peakAt)}.`}</p>
    </Card>
  );
}

const ATTENTION: Record<DeliveryStatus, number> = { short: 0, missing: 1, due: 2, late: 3, arrived: 4 };

function DeliveriesCard({ drops, wide }: { wide: boolean; drops: { d: ReturnType<typeof deliveriesAt>[number]; status: DeliveryStatus; came: string | null }[] }) {
  const inN = drops.filter(x => x.status !== 'due' && x.status !== 'missing').length;
  const shown = [...drops].sort((a, b) => ATTENTION[a.status] - ATTENTION[b.status]).slice(0, 3)
    .sort((a, b) => drops.indexOf(a) - drops.indexOf(b));
  const nameOf = (x: (typeof drops)[number]) => (/Hub run/.test(x.d.what) ? x.d.what : x.d.from);
  const row = (x: (typeof drops)[number]) => {
    const n = nameOf(x);
    switch (x.status) {
      case 'short': return { icon: <AlertTriangle size={15} color="var(--color-error)" aria-label="Problem" />, name: n, rest: 'came short' };
      case 'missing': return { icon: <AlertTriangle size={15} color="var(--color-error)" aria-label="Problem" />, name: n, rest: "hasn't come" };
      case 'late': return { icon: <Check size={15} aria-hidden />, name: n, rest: 'came late' };
      case 'arrived': return { icon: <Check size={15} aria-hidden />, name: n, rest: 'in full' };
      default: return { icon: <Clock size={15} aria-hidden />, name: n, rest: `due ${x.d.window[0]}` };
    }
  };
  return (
    <Card>
      <div style={{ fontSize: 13 }}>Deliveries</div>
      {drops.length ? (
        <>
          <div style={{ fontSize: wide ? 20 : 18, fontWeight: 700, lineHeight: 1.25 }}>{`${inN} of ${drops.length} in`}</div>
          <ul style={{ margin: '6px 0 0', padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
            {shown.map(x => {
              const r = row(x);
              return (
                <li key={x.d.id} style={{ display: 'flex', gap: 7, alignItems: 'center', fontSize: 13 }}>
                  <span style={{ flex: 'none', display: 'inline-flex' }}>{r.icon}</span>
                  <span><strong>{r.name}</strong> {r.rest}</span>
                </li>
              );
            })}
          </ul>
          <Link href="/receive" style={{ display: 'inline-block', marginTop: 10, fontSize: 13, fontWeight: 700, color: NAVY, textDecoration: 'none' }}>See deliveries</Link>
        </>
      ) : (
        <div style={{ fontSize: 14, marginTop: 4 }}>None today</div>
      )}
    </Card>
  );
}

function HeroCard({ item, now, isNow, me, wide, onTick, onUndo, onAction }: { item: PlanItem; now: number; isNow: boolean; me: string; wide: boolean; onTick: (id: string) => void; onUndo: (id: string) => void; onAction: OnAction }) {
  const late = item.state === 'late';
  const due = item.due ?? item.at;
  const withWho = item.who.filter(w => w !== me);
  const lead = isNow ? 'Do this now' : `Next · ${hm(item.at)}`;
  const tail = withWho.length ? `with ${withWho.join(' and ')}` : item.kind === 'added' ? 'added by Edify' : item.kind === 'forecast' ? `before ${hm(due)}` : `due ${hm(due)}`;
  const eyebrow = item.urgent ? `${item.from ? `From ${item.from}` : 'Now'} · due ${hm(due)}` : late ? `Late · was due ${hm(due)}` : isNow ? `${lead} · ${tail}` : lead;
  const [done, total] = (item.progress ?? '').split(' of ').map(Number);
  const whiteBtn: CSSProperties = { ...primaryBtn, width: wide ? 'auto' : '100%', minHeight: 44, padding: '0 24px', marginTop: 14, background: '#fff', color: NAVY, fontSize: 15, textDecoration: 'none' };
  return (
    <section aria-label={`Do this now: ${item.title}`} style={{ background: NAVY, color: '#fff', borderRadius: 20, padding: wide ? '18px 20px' : '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 600, color: late || item.urgent ? '#FFC9D6' : '#D3DBF7' }}>
        {late || item.urgent ? <AlertTriangle size={15} aria-hidden /> : <Clock size={15} aria-hidden />}
        {eyebrow}
      </div>
      <h2 style={{ margin: '6px 0 0', fontSize: 19, lineHeight: 1.25, fontWeight: 700 }}>{item.title}</h2>
      {item.detail && <p style={{ margin: '4px 0 0', fontSize: 14, lineHeight: 1.5, maxWidth: 560 }}>{item.detail}</p>}
      {total > 1 && (
        <div role="img" aria-label={`${done} of ${total} done`} style={{ display: 'flex', gap: 4, marginTop: 12, maxWidth: wide ? 320 : undefined }}>
          {Array.from({ length: total }, (_, k) => <span key={k} style={{ flex: 1, height: 4, borderRadius: 2, background: k < done ? '#fff' : 'rgba(255,255,255,0.25)' }} />)}
        </div>
      )}
      {item.marks.map(m => (
        <p key={m.changeId} style={{ margin: '10px 0 0', fontSize: 13.5, color: '#D3DBF7', display: 'flex', gap: 10, alignItems: 'baseline', flexWrap: 'wrap' }}>
          <span>{m.text}</span>
          <button type="button" onClick={() => onUndo(m.changeId)} aria-label={`Undo: ${m.text}`} style={{ border: 'none', background: 'none', padding: 0, color: '#fff', fontSize: 13.5, fontWeight: 700, textDecoration: 'underline', cursor: 'pointer', fontFamily: 'var(--font-primary)' }}>Undo</button>
        </p>
      ))}
      {item.tickable ? (
        <button type="button" onClick={() => onTick(item.id)} style={whiteBtn}>Done <Check size={17} aria-hidden /></button>
      ) : item.action && item.cta ? (
        <button type="button" onClick={() => onAction(item.action!)} style={{ ...whiteBtn, border: 'none', cursor: 'pointer' }}>{item.cta} <ArrowRight size={17} aria-hidden /></button>
      ) : item.href && item.cta ? (
        <Link href={item.href} style={whiteBtn}>{item.cta} <ArrowRight size={17} aria-hidden /></Link>
      ) : null}
      {late && <p style={srOnly}>{`Late by ${span(now - due)}`}</p>}
    </section>
  );
}

function RecallCard({ item, wide }: { item: PlanItem; wide: boolean }) {
  const whiteBtn: CSSProperties = { ...primaryBtn, width: wide ? 'auto' : '100%', minHeight: 44, padding: '0 24px', marginTop: 14, background: '#fff', color: NAVY, fontSize: 15, textDecoration: 'none' };
  const brief = item.recall ?? { product: RECALL.product, lot: `batch ${RECALL.batch}`, steps: RECALL.steps };
  return (
    <section aria-label={`Recall: ${brief.product}, ${brief.lot}`} style={{ background: NAVY, color: '#fff', borderRadius: 20, padding: wide ? '18px 20px' : '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, fontWeight: 600 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#FF5C7A', color: NAVY, borderRadius: 100, padding: '3px 10px', fontWeight: 700 }}>
          <AlertTriangle size={13} aria-hidden /> Recall
        </span>
        <span style={{ color: '#D3DBF7' }}>{`From Leah · ${hm(item.sentAt ?? item.at)}`}</span>
      </div>
      <h2 style={{ margin: '10px 0 0', fontSize: 19, lineHeight: 1.25, fontWeight: 700 }}>{`Stop using ${brief.product}, ${brief.lot}`}</h2>
      <p style={{ margin: '4px 0 0', fontSize: 14, lineHeight: 1.5 }}>{`${(item.detail ?? RECALL.why).split('. ')[0].replace(/\.$/, '')}. ${count(brief.steps.length, 'step')}, about 10 minutes.`}</p>
      <ol style={{ margin: '10px 0 0', padding: 0, listStyle: 'none' }}>
        {brief.steps.map((s, k) => (
          <li key={s} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '8px 0', borderTop: '1px solid rgba(255,255,255,0.18)', fontSize: 14 }}>
            <span aria-hidden style={{ width: 22, height: 22, flex: 'none', borderRadius: '50%', border: '1.5px solid #fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700 }}>{k + 1}</span>
            {s}
          </li>
        ))}
      </ol>
      {item.href && <Link href={item.href} style={whiteBtn}>{item.cta === 'Continue' ? 'Continue recall' : 'Start recall'} <ArrowRight size={17} aria-hidden /></Link>}
      <p style={{ margin: '10px 0 0', fontSize: 12.5, color: '#D3DBF7', textAlign: wide ? 'left' : 'center' }}>{`Leah sees when each shop is done${item.due !== undefined ? `. Due by ${hm(item.due)}` : ''}.`}</p>
    </section>
  );
}

function LateCard({ item, now, onTick }: { item: PlanItem; now: number; onTick: (id: string) => void }) {
  const due = item.due ?? item.at;
  const when = due < 0 ? `Was due yesterday at ${hm(due)}` : `${span(now - due)} late · was due ${hm(due)}`;
  const label = /fridge temp/i.test(item.title) ? 'Log now' : item.cta ?? 'Open';
  const btn: CSSProperties = { ...primaryBtn, minHeight: 40, padding: '0 16px', flex: 'none', textDecoration: 'none', fontSize: 14 };
  return (
    <section aria-label={`Late: ${item.title}`} style={{ background: 'var(--color-error-light)', border: '1.5px solid var(--color-error-border)', borderRadius: 16, padding: '10px 12px', display: 'flex', gap: 10, alignItems: 'center' }}>
      <AlertTriangle size={19} color="var(--color-error)" aria-hidden style={{ flex: 'none' }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 700 }}>{item.title}</div>
        <div style={{ fontSize: 13 }}>{when}</div>
      </div>
      {item.tickable ? <button type="button" onClick={() => onTick(item.id)} style={btn}>Done</button>
        : item.href ? <Link href={item.href} style={btn}>{label}</Link> : null}
    </section>
  );
}
