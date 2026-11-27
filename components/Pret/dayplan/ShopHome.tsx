'use client';

import Link from 'next/link';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { AlertTriangle, ArrowRight, Check, Clock } from 'lucide-react';
import { arrivedBy, deliveriesAt, gbp, statusAt, type DeliveryStatus } from '@/components/Pret/briefing/briefingData';
import { useNarrow } from '@/components/Pret/briefing/BriefingKit';
import { firstName, shopName, teamAt } from '@/components/Pret/tasks/teams';
import AskEdify, { Chips, Dock, LAVENDER, NAVY, PALE, primaryBtn, recheckFor, srOnly, type AskContext, type AskStart, type OrderMove, type Short } from './AskEdify';
import { CUTOFF, DAY, FRIDGE_LIMIT, groupsOf, hm, hourlyForecast, toMin, type Plan, type PlanItem, type Reading } from './planner';

/**
 * The shop's day plan as an app screen: how the day is going, the one thing
 * to do now, anything late, then the rest. Ask Edify sits at the bottom for
 * questions and for telling Edify what happened.
 */

const bad = 'var(--color-error)';
const changedInk = 'var(--color-review)';
const line = '1px solid #D9E0F7';
const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const count = (n: number, one: string, many = `${one}s`) => `${WORDS[n] ?? n} ${n === 1 ? one : many}`;
const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

function span(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  if (!h) return `${m} minutes`;
  return m ? `${h}h ${String(m).padStart(2, '0')}m` : `${h} ${h === 1 ? 'hour' : 'hours'}`;
}

type Toast = { title: string; detail?: string; undo?: () => void };

export default function ShopHome({ plan, siteId, now, today, name, onUndo, onTick, onLogFridge, onRemoveEvent }: {
  plan: Plan;
  siteId: string;
  now: number;
  today: Date;
  name: string;
  onUndo: (changeId: string) => void;
  onTick: (id: string) => void;
  /** Saves the readings as an event on the day and returns its id. */
  onLogFridge: (readings: Reading[], recheckAt: number) => string;
  onRemoveEvent: (id: string) => void;
}) {
  const me = firstName(name);
  const wide = !useNarrow();
  const g = groupsOf(plan, now);
  const [ask, setAsk] = useState<AskStart | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [showAllThen, setShowAllThen] = useState(false);
  const [showChanges, setShowChanges] = useState(false);
  const [showDone, setShowDone] = useState(false);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 10000);
    return () => clearTimeout(t);
  }, [toast]);

  const urgent = g.now.find(i => i.urgent);
  const late = g.now.filter(i => i.state === 'late');
  const hero = urgent ?? g.now.find(i => i.state !== 'late') ?? late[0] ?? g.next[0] ?? null;
  const lateCards = late.filter(i => i !== hero);
  const then = [...g.now, ...g.next, ...g.later, ...g.after].filter(i => i !== hero && !lateCards.includes(i));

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

  const pick = (t: string) => setAsk(t === 'Log fridge temps' ? { text: '', voice: true } : { text: t });

  const saveFridge = (readings: Reading[]) => {
    const recheckAt = recheckFor(now);
    const id = onLogFridge(readings, recheckAt);
    const over = readings.some(r => r.temp > FRIDGE_LIMIT);
    setToast({ title: 'Fridge temperatures saved', detail: over ? `Recheck added for ${hm(recheckAt)}` : 'All in range', undo: () => onRemoveEvent(id) });
  };

  const changes = plan.log.reduce((n, l) => n + l.changes.filter(c => !c.undone).length, 0);
  const { head, sub } = headlineFor(plan, now, siteId, me, g, late.length);
  const hidden = ask && !wide ? { 'aria-hidden': true as const } : {};

  const cards = (
    <>
      <SalesCard plan={plan} now={now} bars={bars} wide={wide} />
      <DeliveriesCard drops={drops} wide={wide} />
    </>
  );

  const work = (
    <>
      {hero ? <HeroCard item={hero} now={now} isNow={g.now.includes(hero)} wide={wide} onTick={onTick} onUndo={onUndo} /> : (
        <Card>
          <p style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Nothing needs you right now.</p>
        </Card>
      )}

      {lateCards.map(i => <LateCard key={i.id} item={i} now={now} onTick={onTick} />)}

      {then.length > 0 && (
        <Card style={{ padding: '16px 18px 6px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <h2 style={h2}>Then</h2>
            <span style={{ fontSize: 14.5, fontWeight: 600 }}>{`${then.length} more today`}</span>
          </div>
          <ol style={{ margin: '4px 0 0', padding: 0, listStyle: 'none' }}>
            {(showAllThen ? then : then.slice(0, wide ? 6 : 4)).map((i, k) => <ThenRow key={i.id} item={i} first={k === 0} me={me} onUndo={onUndo} onTick={onTick} />)}
          </ol>
          {then.length > (wide ? 6 : 4) && (
            <button type="button" aria-expanded={showAllThen} onClick={() => setShowAllThen(s => !s)} style={textBtn}>
              {showAllThen ? 'Show fewer' : `Show all ${then.length}`}
            </button>
          )}
        </Card>
      )}
    </>
  );

  const record = (
    <>
      {plan.log.length > 0 && (
        <Card style={{ padding: '12px 18px' }}>
          <button type="button" aria-expanded={showChanges} onClick={() => setShowChanges(s => !s)} style={{ ...textBtn, width: '100%', display: 'flex', justifyContent: 'space-between', gap: 12, padding: '4px 0' }}>
            <span>{`Edify changed ${lower(count(changes, 'thing'))} today`}</span>
            <span>{showChanges ? 'Hide' : 'See why'}</span>
          </button>
          {showChanges && (
            <ol style={{ margin: '8px 0 0', padding: 0, listStyle: 'none' }}>
              {[...plan.log].reverse().map(l => (
                <li key={l.id} style={{ padding: '10px 0', borderTop: line }}>
                  <p style={{ margin: 0, fontSize: 14.5, fontWeight: 600 }}>{`${hm(l.at)} · ${l.trigger}`}</p>
                  {l.changes.map(c => (
                    <p key={c.id} style={{ margin: '4px 0 0', fontSize: 14, lineHeight: 1.45, display: 'flex', gap: 10, alignItems: 'baseline' }}>
                      <span style={{ flex: 1, textDecoration: c.undone ? 'line-through' : 'none' }}>{c.text}</span>
                      <button type="button" onClick={() => onUndo(c.id)} aria-label={`${c.undone ? 'Redo' : 'Undo'}: ${c.text}`} style={{ ...textBtn, padding: 0, fontSize: 14 }}>{c.undone ? 'Redo' : 'Undo'}</button>
                    </p>
                  ))}
                </li>
              ))}
            </ol>
          )}
        </Card>
      )}

      {g.done.length > 0 && (
        <Card style={{ padding: '12px 18px' }}>
          <button type="button" aria-expanded={showDone} onClick={() => setShowDone(s => !s)} style={{ ...textBtn, width: '100%', display: 'flex', justifyContent: 'space-between', gap: 12, padding: '4px 0' }}>
            <span>{`${count(g.done.length, 'thing')} done today`}</span>
            <span>{showDone ? 'Hide' : 'Show'}</span>
          </button>
          {showDone && (
            <ol style={{ margin: '8px 0 0', padding: 0, listStyle: 'none' }}>
              {g.done.map(i => (
                <li key={i.id} style={{ display: 'flex', gap: 10, padding: '7px 0', borderTop: line, fontSize: 14 }}>
                  <span style={{ width: 44, flex: 'none', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{hm(i.at)}</span>
                  <span style={{ flex: 1, color: i.bad ? bad : NAVY }}>{i.title}</span>
                  <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center', whiteSpace: 'nowrap', color: 'var(--color-success)', fontWeight: 600, fontSize: 13 }}>
                    <Check size={14} aria-hidden /> {i.doneText ?? 'Done'}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Card>
      )}
    </>
  );

  const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 };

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
      <div {...hidden} style={wide ? { padding: '26px 30px 24px' } : { flex: 1, minHeight: 0, overflowY: 'auto', padding: '16px 16px 20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <span style={{ fontSize: wide ? 15 : 14, fontWeight: 700 }}>
            {`${shopName(siteId)} · ${today.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} · ${hm(now)}`}
          </span>
          <span aria-label={name} style={{ width: wide ? 44 : 40, height: wide ? 44 : 40, flex: 'none', borderRadius: '50%', background: NAVY, color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, fontWeight: 700 }}>
            {me.charAt(0)}
          </span>
        </div>

        {toast && (
          <div role="status" style={{ marginTop: 14, maxWidth: wide ? 560 : undefined, background: NAVY, color: '#fff', borderRadius: 16, padding: '12px 16px', display: 'flex', gap: 12, alignItems: 'center' }}>
            <Check size={18} aria-hidden style={{ flex: 'none' }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 15, fontWeight: 700 }}>{toast.title}</div>
              {toast.detail && <div style={{ fontSize: 14, color: '#D3DBF7' }}>{toast.detail}</div>}
            </div>
            {toast.undo && (
              <button type="button" onClick={() => { toast.undo!(); setToast(null); }} style={{ border: 'none', background: 'none', color: '#fff', fontSize: 15, fontWeight: 700, textDecoration: 'underline', cursor: 'pointer', fontFamily: 'var(--font-primary)', padding: 4 }}>
                Undo
              </button>
            )}
          </div>
        )}

        <h1 style={{ margin: wide ? '18px 0 4px' : '14px 0 4px', fontSize: wide ? 30 : 24, lineHeight: 1.2, fontWeight: 700, letterSpacing: '-0.01em' }}>{head}</h1>
        <p style={{ margin: 0, fontSize: wide ? 16 : 15, lineHeight: 1.45 }}>{sub}</p>

        {wide ? (
          ask ? (
            <div style={{ ...column, marginTop: 20 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>{cards}</div>
              {work}{record}
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.7fr) minmax(260px, 1fr)', gap: 16, marginTop: 20, alignItems: 'start' }}>
              <div style={column}>{work}</div>
              <div style={column}>{cards}{record}</div>
            </div>
          )
        ) : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 16 }}>{cards}</div>
            <div style={{ ...column, marginTop: 12 }}>{work}{record}</div>
          </>
        )}
      </div>

      {!(wide && ask) && <div {...hidden} style={wide
        ? { position: 'sticky', bottom: 0, zIndex: 5, background: LAVENDER, borderTop: line, borderRadius: '0 0 24px 24px', padding: '12px 18px 4px' }
        : { flex: 'none', borderTop: line, background: LAVENDER, paddingTop: 10 }}
      >
        <div style={{ padding: wide ? '0 0 10px' : '0 12px 8px' }}>
          <Chips items={suggestions} onPick={pick} />
        </div>
        <Dock placeholder="Ask, or tell Edify what happened" onAsk={t => setAsk({ text: t })} onMic={() => setAsk({ text: '', voice: true })} onPhoto={() => setAsk({ text: 'Add a photo' })} />
      </div>}

      {ask && !wide && askPanel}
    </div>
  );

  if (!wide) return screen;
  return (
    <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
      <div style={{ flex: 1, minWidth: 0 }}>{screen}</div>
      {ask && askPanel}
    </div>
  );
}

// ── Words ───────────────────────────────────────────────────────────

function headlineFor(plan: Plan, now: number, siteId: string, me: string, g: ReturnType<typeof groupsOf>, lateN: number): { head: string; sub: string } {
  const order = plan.items.find(i => i.kind === 'order');
  const orderBit = order?.state === 'done'
    ? `Order sent${order.doneText ? ` at ${order.doneText.replace('Sent ', '')}` : ''}.`
    : now < CUTOFF ? `Order closes at ${hm(CUTOFF)}.` : '';
  const nowJobs = g.now.filter(i => i.state !== 'late').length;
  const status = `${nowJobs ? `${count(nowJobs, 'job')} now` : 'Nothing needs you now'}, ${lateN ? `${WORDS[lateN]?.toLowerCase() ?? lateN} running late` : 'nothing late'}.`;
  const recall = g.now.find(i => i.kind === 'recall');
  const urgent = g.now.find(i => i.urgent);
  const sales = [...plan.log].reverse().find(l => l.id.startsWith('ev-ahead') || l.id.startsWith('ev-behind'));

  if (now < plan.open - 60) return { head: `${shopName(siteId)} opens at ${hm(plan.open)}.`, sub: `${status} ${orderBit}` };
  if (plan.shift && now >= plan.shift[1]) {
    const lead = teamAt(siteId).find(m => m.shift && toMin(m.shift) <= now && toMin(m.shift.slice(6)) > now && firstName(m.name) !== me);
    return { head: `Your shift is over, ${me}.`, sub: lead ? `${firstName(lead.name)} has the shop.` : 'Thanks for today.' };
  }
  if (recall) return { head: `A recall has come in, ${me}.`, sub: `Leah needs it done by ${hm(recall.due ?? recall.at + 30)}. ${orderBit}` };
  if (urgent) return { head: `One thing can't wait, ${me}.`, sub: `${urgent.from ? `${urgent.from} asked you to look at it.` : ''} ${orderBit}`.trim() };
  if (lateN > 1) return { head: `You're running behind, ${me}.`, sub: `${status} ${orderBit}` };
  if (sales) {
    const stands = sales.changes.filter(c => !c.undone).length;
    return {
      head: `Sales are ${Math.abs(plan.pace)}% ${plan.pace > 0 ? 'ahead' : 'behind'}, ${me}.`,
      sub: `${stands ? `Edify changed ${lower(count(stands, 'thing'))} to keep up. ` : ''}${status} ${orderBit}`,
    };
  }
  return { head: `You're on track, ${me}.`, sub: `${status} ${orderBit}` };
}

// ── Cards ───────────────────────────────────────────────────────────

const h2: CSSProperties = { margin: 0, fontSize: 17, fontWeight: 700 };
const textBtn: CSSProperties = { border: 'none', background: 'none', padding: '10px 0', fontSize: 15, fontWeight: 600, color: NAVY, cursor: 'pointer', fontFamily: 'var(--font-primary)', textAlign: 'left' };

function Card({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <section style={{ background: '#fff', borderRadius: 18, padding: 16, ...style }}>{children}</section>;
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
  if (now < plan.open) {
    return (
      <Card>
        <div style={{ fontSize: 14.5, fontWeight: 500 }}>Opens</div>
        <div style={{ fontSize: wide ? 24 : 20, fontWeight: 700 }}>{hm(plan.open)}</div>
        <div style={{ fontSize: 14 }}>{`Forecast ${gbp(bars.reduce((s, b) => s + b.value, 0))}`}</div>
      </Card>
    );
  }
  return (
    <Card>
      <div style={{ fontSize: 14.5, fontWeight: 500 }}>Sales so far</div>
      <div style={{ fontSize: wide ? 24 : 20, fontWeight: 700, lineHeight: 1.25 }}>{gbp(sold)}</div>
      <div style={{ fontSize: 14, color: pace <= -3 ? bad : NAVY }}>{vs}</div>
      <div aria-hidden style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: wide ? 64 : 44, marginTop: 10 }}>
        {bars.map(b => {
          const past = (b.hour + 1) * 60 <= now;
          return <span key={b.hour} style={{ flex: 1, height: `${((past ? b.value * factor : b.value) / max) * 100}%`, borderRadius: 2, background: past ? NAVY : PALE }} />;
        })}
      </div>
      <div aria-hidden style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginTop: 6 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 9, height: 9, borderRadius: 2, background: NAVY }} />Sold</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 9, height: 9, borderRadius: 2, background: PALE }} />Forecast</span>
      </div>
      {peak && (
        <div style={{ fontSize: 14, fontWeight: 700, marginTop: 8 }}>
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
      case 'short': return { icon: <AlertTriangle size={17} color="var(--color-error)" aria-label="Problem" />, name: n, rest: 'came short' };
      case 'missing': return { icon: <AlertTriangle size={17} color="var(--color-error)" aria-label="Problem" />, name: n, rest: "hasn't come" };
      case 'late': return { icon: <Check size={17} aria-hidden />, name: n, rest: 'came late' };
      case 'arrived': return { icon: <Check size={17} aria-hidden />, name: n, rest: 'in full' };
      default: return { icon: <Clock size={17} aria-hidden />, name: n, rest: `due ${x.d.window[0]}` };
    }
  };
  return (
    <Card>
      <div style={{ fontSize: 14.5, fontWeight: 500 }}>Deliveries</div>
      {drops.length ? (
        <>
          <div style={{ fontSize: wide ? 24 : 20, fontWeight: 700, lineHeight: 1.25 }}>{`${inN} of ${drops.length} in`}</div>
          <ul style={{ margin: '8px 0 0', padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {shown.map(x => {
              const r = row(x);
              return (
                <li key={x.d.id} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: wide ? 14.5 : 13.5 }}>
                  <span style={{ flex: 'none', display: 'inline-flex' }}>{r.icon}</span>
                  <span><strong>{r.name}</strong> {r.rest}</span>
                </li>
              );
            })}
          </ul>
          <Link href="/receive" style={{ display: 'inline-block', marginTop: 12, fontSize: 14.5, fontWeight: 700, color: NAVY, textDecoration: 'none' }}>See deliveries</Link>
        </>
      ) : (
        <div style={{ fontSize: 15, marginTop: 4 }}>None today</div>
      )}
    </Card>
  );
}

function HeroCard({ item, now, isNow, wide, onTick, onUndo }: { item: PlanItem; now: number; isNow: boolean; wide: boolean; onTick: (id: string) => void; onUndo: (id: string) => void }) {
  const late = item.state === 'late';
  const due = item.due ?? item.at;
  const eyebrow = item.urgent
    ? `${item.from ? `From ${item.from}` : 'Now'} · due ${hm(due)}`
    : late ? `Late · was due ${hm(due)}` : isNow ? `Do this now · due ${hm(due)}` : `Next · ${hm(item.at)}`;
  const [done, total] = (item.progress ?? '').split(' of ').map(Number);
  const whiteBtn: CSSProperties = { ...primaryBtn, width: wide ? 'auto' : '100%', minHeight: 48, padding: '0 28px', marginTop: 18, background: '#fff', color: NAVY, fontSize: 16, textDecoration: 'none' };
  return (
    <section aria-label={`Do this now: ${item.title}`} style={{ background: NAVY, color: '#fff', borderRadius: wide ? 24 : 22, padding: wide ? '22px 24px' : '18px 18px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 600, color: late || item.urgent ? '#FFC9D6' : '#D3DBF7' }}>
        {late || item.urgent ? <AlertTriangle size={16} aria-hidden /> : <Clock size={16} aria-hidden />}
        {eyebrow}
      </div>
      <h2 style={{ margin: '8px 0 0', fontSize: wide ? 22 : 20, lineHeight: 1.25, fontWeight: 700 }}>{item.title}</h2>
      {item.detail && <p style={{ margin: '6px 0 0', fontSize: 15, lineHeight: 1.5, maxWidth: 560 }}>{item.detail}</p>}
      {total > 1 && (
        <div role="img" aria-label={`${done} of ${total} done`} style={{ display: 'flex', gap: 5, marginTop: 14, maxWidth: wide ? 360 : undefined }}>
          {Array.from({ length: total }, (_, k) => <span key={k} style={{ flex: 1, height: 5, borderRadius: 3, background: k < done ? '#fff' : 'rgba(255,255,255,0.25)' }} />)}
        </div>
      )}
      {item.marks.map(m => (
        <p key={m.changeId} style={{ margin: '12px 0 0', fontSize: 14.5, color: '#D3DBF7', display: 'flex', gap: 10, alignItems: 'baseline', flexWrap: 'wrap' }}>
          <span>{m.text}</span>
          <button type="button" onClick={() => onUndo(m.changeId)} aria-label={`Undo: ${m.text}`} style={{ border: 'none', background: 'none', padding: 0, color: '#fff', fontSize: 14.5, fontWeight: 700, textDecoration: 'underline', cursor: 'pointer', fontFamily: 'var(--font-primary)' }}>Undo</button>
        </p>
      ))}
      {item.tickable ? (
        <button type="button" onClick={() => onTick(item.id)} style={whiteBtn}>Done <Check size={18} aria-hidden /></button>
      ) : item.href && item.cta ? (
        <Link href={item.href} style={whiteBtn}>{item.cta} <ArrowRight size={18} aria-hidden /></Link>
      ) : null}
      {late && <p style={srOnly}>{`Late by ${span(now - due)}`}</p>}
    </section>
  );
}

function LateCard({ item, now, onTick }: { item: PlanItem; now: number; onTick: (id: string) => void }) {
  const due = item.due ?? item.at;
  const when = due < 0 ? `Was due yesterday at ${hm(due)}` : `${span(now - due)} late · was due ${hm(due)}`;
  const label = /fridge temp/i.test(item.title) ? 'Log now' : item.cta ?? 'Open';
  const btn: CSSProperties = { ...primaryBtn, minHeight: 44, padding: '0 18px', flex: 'none', textDecoration: 'none', fontSize: 15 };
  return (
    <section aria-label={`Late: ${item.title}`} style={{ background: 'var(--color-error-light)', border: '1.5px solid var(--color-error-border)', borderRadius: 18, padding: '12px 14px', display: 'flex', gap: 12, alignItems: 'center' }}>
      <AlertTriangle size={22} color="var(--color-error)" aria-hidden style={{ flex: 'none' }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 16, fontWeight: 700 }}>{item.title}</div>
        <div style={{ fontSize: 14 }}>{when}</div>
      </div>
      {item.tickable ? <button type="button" onClick={() => onTick(item.id)} style={btn}>Done</button>
        : item.href ? <Link href={item.href} style={btn}>{label}</Link> : null}
    </section>
  );
}

function ThenRow({ item, first, me, onUndo, onTick }: { item: PlanItem; first: boolean; me: string; onUndo: (id: string) => void; onTick: (id: string) => void }) {
  const who = item.who.length && !item.who.includes(me) ? `For ${item.who.join(' and ')}` : null;
  const meta = [item.dayLabel, item.from, item.progress, who].filter(Boolean).join(' · ');
  return (
    <li style={{ display: 'grid', gridTemplateColumns: '52px 1fr', gap: 6, padding: '12px 0', borderTop: first ? 'none' : line }}>
      <span style={{ fontSize: 15, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: item.state === 'late' ? bad : NAVY }}>{hm(item.at)}</span>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 600, lineHeight: 1.35 }}>{item.title}</div>
        {meta && <div style={{ fontSize: 13.5, marginTop: 2 }}>{meta}</div>}
        {item.marks.map(m => (
          <p key={m.changeId} style={{ margin: '4px 0 0', fontSize: 13.5, color: changedInk, display: 'flex', gap: 10, alignItems: 'baseline', flexWrap: 'wrap' }}>
            <span>{m.text}</span>
            <button type="button" onClick={() => onUndo(m.changeId)} aria-label={`Undo: ${m.text}`} style={{ ...textBtn, padding: 0, fontSize: 13.5, textDecoration: 'underline' }}>Undo</button>
          </p>
        ))}
        {item.tickable ? (
          <button type="button" onClick={() => onTick(item.id)} style={{ ...textBtn, padding: '6px 0 0', textDecoration: 'underline' }}>Done</button>
        ) : item.href && item.cta ? (
          <Link href={item.href} style={{ display: 'inline-block', marginTop: 6, fontSize: 14.5, fontWeight: 700, color: NAVY }}>{item.cta}</Link>
        ) : null}
      </div>
    </li>
  );
}
