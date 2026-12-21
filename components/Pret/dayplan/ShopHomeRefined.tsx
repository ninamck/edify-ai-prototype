'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type UIEvent } from 'react';
import { AlertTriangle, ArrowRight, Check, ChefHat, ChevronDown, ChevronRight, ChevronUp, ClipboardList, Clock, Coffee, History, Lightbulb, Mic, Package, ShieldCheck, ShoppingCart, TrendingUp, Truck, UserPlus } from 'lucide-react';
import EdifyMark from '@/components/EdifyMark/EdifyMark';
import { arrivedBy, deliveriesAt, gbp, statusAt, type DeliveryStatus } from '@/components/Pret/briefing/briefingData';
import { useNarrow } from '@/components/Pret/briefing/BriefingKit';
import { usePretState } from '@/components/Pret/pretStore';
import { firstName, MANAGER_ROLES, shopName, teamAt, type TeamMember } from '@/components/Pret/tasks/teams';
import AskEdify, { Chips, Dock, FRIDGE_VOICE, readingsIn, recheckFor, srOnly, type AskContext, type AskStart, type OrderMove, type Short } from './AskEdify';
import { CUTOFF, DAY, FRIDGE_LIMIT, groupsOf, hm, hourFactor, hourlyForecast, RECALL, toMin, type ChangeGroup, type Mark, type Plan, type PlanItem, type Reading, type Rush } from './planner';
import { TomorrowCard } from './Tomorrow';
import ClaimCards, { useClaimAsks } from './ClaimCards';
import DayStripRefined from './DayStripRefined';
import { CaughtUp, IdeasList, InnerSheet, OnTrack, OpenRow, SwipeDeck, type Idea, type SwipeRight } from './DeckParts';
import { FeedItem, FeedSection, KpiTile, SKIP_REASONS } from './FeedParts';
import { useSavedChats } from './chatHistory';
import { C, T } from './refinedTokens';
import type { Tomorrow } from './tomorrowData';
import type { WidgetId } from './plans/data';

/**
 * The refined day plan, in the Edify brand colours. Same plan as ShopHome,
 * laid out by what matters: the headline, a recall if there is one, the one
 * job to do now, anything late in one place, then the rest of the shift.
 * Pink means it needs you, blue means Edify did it, gold is context.
 */

export type Look = 'cream' | 'blue';
/** List is the day plan as it was; cards puts the jobs that matter now in a deck and the rest behind a tap; feed is one line per thing, with key numbers on top. */
export type Layout = 'list' | 'cards' | 'feed';

const LOOKS: Record<Look, { page: string; border: string; edifyCard: string }> = {
  cream: { page: '#FCF6E8', border: '#EFE5CF', edifyCard: '#E8EEFD' },
  blue: { page: '#E8EEFD', border: '#D3DEFA', edifyCard: '#C7D5FA' },
};
const Theme = createContext(LOOKS.cream);

const FOOD_SAFETY = /fridge|temperature|probe|allergen/i;
const untilText = (m: number) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m / 60}h`);
const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const count = (n: number, one: string, many = `${one}s`) => `${WORDS[n] ?? n} ${n === 1 ? one : many}`;
const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
const SPOKEN_FILLER = new Set(['done', 'finished', 'did', 'complete', 'completed', 'tick', 'ticked', 'off', 'the', 'and', 'have', 'just', 'that', 'with', 'from', 'for', "i've", 'ive']);
/** The open job whose title shares the most words with what was said. */
function jobNamed(said: string, jobs: PlanItem[]): PlanItem | undefined {
  const words = said.toLowerCase().replace(/[^a-z' ]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !SPOKEN_FILLER.has(w));
  let best: PlanItem | undefined;
  let bestN = 0;
  for (const j of [...jobs].sort(byAt)) {
    const title = j.title.toLowerCase();
    const n = words.filter(w => title.includes(w.replace(/s$/, ''))).length;
    if (n > bestN) { best = j; bestN = n; }
  }
  return best;
}
const listOf = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? '');
const byAt = (a: PlanItem, b: PlanItem) => a.at - b.at;

function span(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  if (!h) return `${m} minutes`;
  return m ? `${h}h ${String(m).padStart(2, '0')}m` : `${h} ${h === 1 ? 'hour' : 'hours'}`;
}

/** Lower comes first: a recall or a manager ask, food safety due soon, a deadline in the next half hour, late work, then the rest. */
function rank(i: PlanItem, now: number): number {
  const due = i.due ?? i.at;
  if (i.urgent) return 0;
  if (FOOD_SAFETY.test(i.title) && (i.state === 'late' || due <= now + 30)) return 1;
  if (i.state !== 'late' && i.due !== undefined && due <= now + 30) return 2;
  if (i.state === 'late') return 3;
  return 4;
}

const worstFirst = (a: PlanItem, b: PlanItem) =>
  Number(FOOD_SAFETY.test(b.title)) - Number(FOOD_SAFETY.test(a.title)) || (a.due ?? a.at) - (b.due ?? b.at);

type Toast = { title: string; detail?: string; undo?: () => void };
type Drop = { d: ReturnType<typeof deliveriesAt>[number]; status: DeliveryStatus; came: string | null };

export default function ShopHomeRefined({ look, layout = 'list', showMe = true, plan, siteId, now, today, name, role, widgets, tomorrow, onUndo, onTick: commitTick, onUntick, onAssign, onLogFridge, onRemoveEvent }: {
  look: Look;
  layout?: Layout;
  /** The GM's initial in the header. Off in the panel, where the plan is always your own. */
  showMe?: boolean;
  plan: Plan;
  siteId: string;
  now: number;
  today: Date;
  name: string;
  role: string;
  /** The tiles head office chose for this role in the feed. Undefined shows them all. */
  widgets?: WidgetId[];
  tomorrow: Tomorrow | null;
  onUndo: (changeId: string) => void;
  onTick: (id: string) => void;
  onUntick?: (id: string) => void;
  onAssign?: (id: string, who: string | null) => void;
  /** Not used: shops don't check the forecast in Edify. */
  onCheckForecast?: () => void;
  onUncheckForecast?: () => void;
  onLogFridge: (readings: Reading[], recheckAt: number) => string;
  onRemoveEvent: (id: string) => void;
}) {
  const theme = LOOKS[look];
  const me = firstName(name);
  const wide = !useNarrow();
  const g = groupsOf(plan, now);
  const [ask, setAsk] = useState<AskStart | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [chip, setChip] = useState<'sales' | 'deliveries' | null>(null);
  const [chipsHidden, setChipsHidden] = useState(false);
  const [fridgeFlow, setFridgeFlow] = useState<FridgeFlow | null>(null);
  const cards = layout === 'cards' || layout === 'feed';
  const feed = layout === 'feed';
  const router = useRouter();
  const [sheet, setSheet] = useState<'ideas' | null>(null);
  const [showDay, setShowDay] = useState(false);
  const [ahead, setAhead] = useState(false);
  const [seen, setSeen] = useState<string[]>([]);
  const [skipped, setSkipped] = useState<Record<string, string>>({});
  const [skipping, setSkipping] = useState<string | null>(null);
  const [given, setGiven] = useState<Record<string, string>>({});
  const [showMissed, setShowMissed] = useState(false);
  const [allAlerts, setAllAlerts] = useState(false);
  const changesRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const listenTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lastY = useRef(0);
  const claimJobs = useClaimAsks(siteId)?.jobs ?? 0;
  const chats = useSavedChats(siteId);
  const dayId = today.toLocaleDateString('en-CA');
  // On a tablet the chat takes the plan's place, so remember where the plan was scrolled to and go back there after.
  const rootRef = useRef<HTMLDivElement>(null);
  const planY = useRef<number | null>(null);
  const [backToDock, setBackToDock] = useState(false);
  const openAsk = (s: AskStart) => {
    if (wide && !ask) {
      const scroller = scrollerOf(rootRef.current);
      planY.current = scroller?.scrollTop ?? null;
      scroller?.scrollTo({ top: 0 });
    }
    setAsk(s);
  };
  const closeAsk = () => { setAsk(null); setBackToDock(wide); };
  useLayoutEffect(() => {
    if (ask || planY.current === null) return;
    // A chat that ended by saving something leaves a toast at the top, so show that instead.
    scrollerOf(rootRef.current)?.scrollTo({ top: toast ? 0 : planY.current });
    planY.current = null;
  }, [ask, toast]);
  const onAction: OnAction = () => {};
  const panelOpen = !!ask;

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 10000);
    return () => clearTimeout(t);
  }, [toast]);

  // ── Ticking off: the job stays where it was, ticked, so you can see what you've got through ──
  // Real time, not the demo clock, and kept across screens: opening a job and coming back still shows it ticked.
  const [tickedAt, setTickedAt] = usePretState<Record<string, number>>(`day-plan-ticked-at-${siteId}`, NO_TICKS);
  const [wallClock, setWallClock] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setWallClock(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);
  const onTick = (id: string) => {
    commitTick(id);
    setTickedAt(t => ({ ...t, [id]: Date.now() }));
  };
  const untick = (id: string) => {
    onUntick?.(id);
    setTickedAt(t => Object.fromEntries(Object.entries(t).filter(([k]) => k !== id)));
  };
  const mineDone = Object.keys(tickedAt).sort((a, b) => tickedAt[b] - tickedAt[a]);
  const settle: SettleState = { mine: mineDone, untick };

  // ── The shape of the day right now ──
  const shiftStart = plan.shift?.[0] ?? 0;
  const shiftEnd = plan.shift?.[1] ?? plan.close;
  const shiftOver = !!plan.shift && now >= shiftEnd;
  const onNow = (m: TeamMember, at: number) => !!m.shift && toMin(m.shift) <= at && toMin(m.shift.slice(6)) > at && firstName(m.name) !== me;
  const lead = plan.shift ? teamAt(siteId).find(m => onNow(m, shiftEnd)) : undefined;
  const leadName = lead ? firstName(lead.name) : null;
  const hasShop = teamAt(siteId).find(m => onNow(m, now));
  const recalls = g.now.filter(i => i.kind === 'recall').sort((a, b) => (a.due ?? a.at) - (b.due ?? b.at));
  const recall = recalls[0];
  const handover = !recall && !shiftOver && !!leadName && now >= shiftEnd - 45;
  const salesGroup = [...plan.log].reverse().find(l => (l.id.startsWith('ev-ahead') || l.id.startsWith('ev-behind')) && l.changes.length);

  // A delivery is the supplier's job, so it never leads the plan or counts as late here. The deliveries card shows it.
  const nowJobs = g.now.filter(i => i.kind !== 'delivery' && i.kind !== 'recall');
  const ranked = [...nowJobs].sort((a, b) => rank(a, now) - rank(b, now) || a.at - b.at);
  const hero = ranked[0] ?? g.next.find(i => i.kind !== 'delivery') ?? null;
  const heroIsNow = !!hero && nowJobs.includes(hero);
  const onTime = ranked.filter(i => i !== hero && i.state !== 'late');
  const alsoNow = onTime.slice(0, 2);
  const late = nowJobs.filter(i => i.state === 'late' && i !== hero).sort(worstFirst);
  const lateN = late.length + (hero?.state === 'late' ? 1 : 0);
  // Checking a delivery in is the GM's job even though the delivery isn't, so one that's landing now sits with the other jobs.
  const soonDrops = g.now.filter(i => i.kind === 'delivery' && i.state !== 'late');
  // A run is jobs no more than half an hour apart, like closing the tills, the safe count and banking.
  // Finished jobs stay in place while you're in the middle of their run, and for five minutes after you tick one.
  const runOf = new Map<string, PlanItem[]>();
  let run: PlanItem[] = [];
  for (const i of plan.items.filter(x => x.kind !== 'delivery' && x.kind !== 'recall' && x.at < DAY).sort(byAt)) {
    if (run.length && i.at - run[run.length - 1].at > RUN_GAP) run = [];
    run.push(i);
    runOf.set(i.id, run);
  }
  const stays = (i: PlanItem) => {
    const r = runOf.get(i.id);
    if (!r) return false;
    const justTicked = tickedAt[i.id] !== undefined && wallClock - tickedAt[i.id] < STAY_MS;
    const underway = r.length > 1 && r[0].at <= now + 30 && r[r.length - 1].at >= now - 30 && r.some(x => x.state !== 'done');
    return justTicked || underway;
  };
  const kept = g.done.filter(i => i.at < shiftEnd && stays(i));
  const alsoRows = [...alsoNow, ...soonDrops, ...kept.filter(i => i.at <= now + 30)].sort(byAt);
  const rest = [...onTime.slice(2), ...g.next, ...g.later, ...kept.filter(i => i.at > now + 30)].filter(i => i !== hero).sort(byAt);

  // ── What Ask Edify knows ──
  const drops: Drop[] = deliveriesAt(siteId).map(d => ({ d, status: statusAt(d, hm(now)), came: arrivedBy(d, hm(now)) }));
  const shorts: Short[] = drops.filter(x => x.status === 'short' && x.d.short && x.came).map(x => ({ from: x.d.from, items: x.d.short!.items, at: x.came!, lines: x.d.short!.lines }));
  const open = plan.items.filter(i => i.state !== 'done' && i.at < DAY);
  const fridge = open.filter(i => i.kind === 'task' && /fridge temp/i.test(i.title)).sort(byAt)[0];
  const countItem = open.find(i => i.kind === 'task' && /count/i.test(i.title) && !/safe/i.test(i.title));
  const orderItem = plan.items.find(i => i.kind === 'order');
  const orderChange = plan.log.find(l => l.id === 'plan')?.changes.find(c => c.id === 'plan:order');
  const orderRush = plan.rushes.find(r => CUTOFF > r.from && CUTOFF <= r.to);
  const order: OrderMove | null = orderChange && orderRush && orderItem?.state !== 'done'
    ? { changeId: orderChange.id, from: CUTOFF, to: orderRush.from - 15, undone: orderChange.undone, rush: orderRush }
    : null;
  const bars = hourlyForecast(siteId, plan);
  const sales = salesNow(plan, siteId, now, bars);
  const leftToday = open.filter(i => i.at < shiftEnd && i.kind !== 'delivery' && i.kind !== 'recall').sort(byAt);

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
    sales: now < plan.open
      ? `You open at ${hm(plan.open)}. The forecast for today is ${gbp(sales.total)}, busiest around ${hm(sales.peakAt)}.`
      : `You've sold ${gbp(sales.sold)} so far against a forecast of ${gbp(sales.soFar)} by now, ${sales.pace === 0 ? 'right on forecast' : `${Math.abs(sales.pace)}% ${sales.pace > 0 ? 'ahead' : 'behind'}`}. The busiest hour is ${hm(sales.peakAt)}.`,
    left: leftToday.map(i => ({ at: i.at, title: i.title })),
  };
  const saveFridge = (readings: Reading[]) => {
    const recheckAt = recheckFor(now);
    const id = onLogFridge(readings, recheckAt);
    const over = readings.some(r => r.temp > FRIDGE_LIMIT);
    setFridgeFlow(null);
    setToast({ title: 'Fridge temperatures saved', detail: over ? `Recheck added for ${hm(recheckAt)}` : 'All in range', undo: () => onRemoveEvent(id) });
  };

  // When the fridge check is the job on top, saying or typing the temps lands on it, not in a conversation.
  const fridgeHero = hero && heroIsNow && /fridge temp/i.test(hero.title) ? hero : null;
  const sayFridge = (text = FRIDGE_VOICE) => {
    const said = readingsIn(text);
    const readings = said.length ? said : readingsIn(FRIDGE_VOICE);
    setAsk(null);
    setFridgeFlow({ phase: 'listening', heard: text, readings });
    heroRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    clearTimeout(listenTimer.current);
    listenTimer.current = setTimeout(() => setFridgeFlow(f => f && { ...f, phase: 'readings' }), 1300);
  };
  const fridgeOnHero: FridgeHero | undefined = fridgeHero ? {
    flow: fridgeFlow, now,
    onSay: () => sayFridge(),
    onSave: saveFridge,
    onEdit: readings => setFridgeFlow(f => f && { ...f, readings }),
    onCancel: () => setFridgeFlow(null),
  } : undefined;
  const fridgeWords = (t: string) => /fridge|temp/i.test(t) || readingsIn(t).length > 0;
  const askBar = (t: string) => (fridgeHero && fridgeWords(t) ? sayFridge(t) : openAsk({ text: t }));
  const askMic = () => (fridgeHero && !fridgeFlow ? sayFridge() : openAsk({ text: '', voice: true }));
  const pick = (t: string) => (t === 'Log fridge temps' ? askMic() : openAsk({ text: t }));
  // Held the mic and said something: temps land on the fridge job, "done…" ticks a job off, anything else starts a chat.
  const voiceJobs = plan.items.filter(i => i.state !== 'done' && i.at < DAY && (i.kind === 'task' || i.kind === 'added') && i.tickable);
  const askVoice = (t: string) => {
    if (fridgeHero && fridgeWords(t)) return sayFridge(t);
    const job = /\b(done|finished|ticked?)\b/i.test(t) ? jobNamed(t, voiceJobs) : undefined;
    if (job) {
      onTick(job.id);
      setToast({ title: 'Ticked off', detail: job.title, undo: () => untick(job.id) });
      return;
    }
    openAsk({ text: t, voice: true });
  };

  const mine = plan.items.filter(i => i.kind !== 'delivery' && i.at < shiftEnd && i.at >= shiftStart);
  const doneN = mine.filter(i => i.state === 'done').length;
  const words = headlineFor({
    plan, now, siteId, me, recalls, nowCount: (heroIsNow ? 1 : 0) + alsoRows.filter(i => i.state !== 'done').length + claimJobs, lateN, salesGroup,
    handover, leadName, shiftEnd, shiftOver, hasShop: hasShop ? firstName(hasShop.name) : null, doneN, total: mine.length,
    left: (hero ? 1 : 0) + alsoNow.length + late.length + rest.filter(i => i.at < shiftEnd && i.kind !== 'delivery' && i.state !== 'done').length,
  });
  const hidden = panelOpen && !wide ? { 'aria-hidden': true as const } : {};
  const assign: Assign | undefined = onAssign && MANAGER_ROLES.includes(role as TeamMember['role'])
    ? { people: teamAt(siteId).map(m => firstName(m.name)).filter(n => n !== me), onAssign }
    : undefined;
  const rowProps = { me, onTick, onAction, assign };

  const heroCard = hero
    ? <div ref={heroRef} style={{ scrollMarginTop: 16 }}><HeroCard item={hero} now={now} isNow={heroIsNow} me={me} wide={wide} onTick={onTick} onUndo={onUndo} onAction={onAction} fridge={fridgeOnHero} /></div>
    : claimJobs ? null : <Card><p style={{ margin: 0, fontSize: T.md, fontWeight: 600 }}>Nothing needs you right now.</p></Card>;
  const alsoCard = alsoRows.length > 0 && <Section label="Also now"><RowCard items={alsoRows} rowProps={rowProps} /></Section>;

  let work: ReactNode;
  if (recall) {
    const lateWaiting = nowJobs.filter(i => i.state === 'late').sort(worstFirst);
    const waiting = [...nowJobs, ...soonDrops, ...g.next, ...g.later].filter(i => i.state !== 'late').sort(byAt);
    const elsewhere = plan.log.filter(l => l.id.startsWith('ev-recall')).flatMap(l => l.changes.filter(c => !c.undone && !c.id.endsWith(':hand')));
    work = (
      <>
        {recalls.map(r => <RecallCard key={r.id} item={r} wide={wide} />)}
        {lateWaiting.length > 0 && <LateCard items={lateWaiting} now={now} onTick={onTick} />}
        {waiting.length > 0 && (
          <ThenCard title={recalls.length > 1 ? 'After the recalls' : 'After the recall'} items={waiting} after={g.after} shiftEnd={plan.shift ? shiftEnd : null} plan={plan} now={now} wide={wide} onUndo={onUndo} {...rowProps} />
        )}
        {elsewhere.length > 0 && (
          <p style={{ margin: '2px 4px 0', fontSize: T.sm, lineHeight: 1.5, display: 'flex', gap: 8, alignItems: 'baseline' }}>
            <EdifyMark size={13} aria-hidden style={{ flex: 'none' }} />
            <span>{`Edify also changed this: ${listOf(elsewhere.map(c => c.text.charAt(0).toUpperCase() + c.text.slice(1)))}.`}</span>
          </p>
        )}
      </>
    );
  } else if (shiftOver) {
    const leftover = plan.items.filter(i => i.kind !== 'delivery' && i.state !== 'done' && i.at < shiftEnd && i.at < DAY).sort(worstFirst);
    work = (
      <>
        <ShiftCard done={doneN} total={mine.length} order={orderItem} />
        {leftover.length > 0 && <LeftCard items={leftover} lead={hasShop ? firstName(hasShop.name) : null} now={now} {...rowProps} />}
      </>
    );
  } else if (handover && leadName) {
    const tell = toldAtHandover(plan, shorts, [...late, ...(hero?.state === 'late' ? [hero] : [])]);
    work = (
      <>
        <ShiftCard done={doneN} total={mine.length} order={orderItem} />
        {heroCard}
        {alsoCard}
        {late.length > 0 && <LateCard items={late} now={now} onTick={onTick} />}
        {g.after.length > 0 && <HandingCard items={g.after} lead={leadName} {...rowProps} />}
        {tell.length > 0 && (
          <section aria-labelledby="dp-tell" style={{ background: theme.edifyCard, borderRadius: 16, padding: '12px 16px' }}>
            <h2 id="dp-tell" style={{ ...h2, display: 'flex', alignItems: 'center', gap: 6 }}><EdifyMark size={14} aria-hidden /> {`Edify will tell ${leadName}`}</h2>
            <ul style={{ margin: '6px 0 0', paddingLeft: 20, fontSize: T.sm, lineHeight: 1.6 }}>
              {tell.map(t => <li key={t}>{t}</li>)}
            </ul>
          </section>
        )}
      </>
    );
  } else {
    work = (
      <>
        {heroCard}
        {alsoCard}
        {late.length > 0 && <LateCard items={late} now={now} onTick={onTick} />}
        {rest.length > 0 && <ThenCard items={rest} after={g.after} shiftEnd={plan.shift ? shiftEnd : null} plan={plan} now={now} wide={wide} onUndo={onUndo} {...rowProps} />}
      </>
    );
  }
  work = <><ClaimCards siteId={siteId} />{work}{plan.optional?.length ? <HandoverOption items={plan.optional} rowProps={rowProps} /> : null}</>;

  // Newest first: what you ticked, then the rest of the day backwards. Anything still ticked in place stays out.
  const folded = g.done.filter(i => !kept.includes(i));
  const doneList = [
    ...mineDone.map(id => folded.find(i => i.id === id)).filter((i): i is PlanItem => !!i),
    ...[...folded].filter(i => !mineDone.includes(i.id)).reverse(),
  ];
  const doneCard = (
    <>
      {doneList.length > 0 && (
        <Card style={{ padding: '6px 16px' }}>
          <button type="button" aria-expanded={showDone} onClick={() => setShowDone(s => !s)} style={rowBtn}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Check size={16} aria-hidden />{`${count(doneList.length, 'thing')} done in the shop today`}</span>
            {showDone ? <ChevronUp size={18} aria-hidden /> : <ChevronDown size={18} aria-hidden />}
          </button>
          {showDone && (
            <ol style={{ margin: '0 0 8px', padding: 0, listStyle: 'none' }}>
              {doneList.map(i => (
                <li key={i.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderTop: `1px solid ${C.divider}`, fontSize: T.sm }}>
                  <span style={{ width: 44, flex: 'none', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{hm(i.at)}</span>
                  <span style={{ flex: 1 }}>{i.bad && <AlertTriangle size={14} color={C.pink} aria-label="Problem" style={{ display: 'inline-block', verticalAlign: '-2px', marginRight: 6 }} />}{i.title}</span>
                  <span style={{ whiteSpace: 'nowrap', color: C.muted, fontSize: T.xs, fontWeight: 600 }}>{mineDone.includes(i.id) && i.doneText ? `You, ${i.doneText}` : i.doneText ?? 'Done'}</span>
                  {mineDone.includes(i.id) && onUntick && <UndoBtn label={`${i.title} done`} onClick={() => untick(i.id)} />}
                </li>
              ))}
            </ol>
          )}
        </Card>
      )}
    </>
  );

  const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 };
  const tomorrowCard = tomorrow && (wide || !recall) && (
    <TomorrowCard tomorrow={tomorrow} plan={plan} siteId={siteId} today={today} now={now} />
  );

  // ── Cards: what needs you now in a deck, the rest of the day behind one tap ──
  const deckPool = plan.items
    .filter(i => i.state !== 'done' && i.kind !== 'recall' && i.at < DAY && i.at < shiftEnd && (i.kind !== 'delivery' || soonDrops.includes(i)))
    .sort((a, b) => rank(a, now) - rank(b, now) || a.at - b.at);
  const needsYou = deckPool.filter(i => g.now.includes(i) || rank(i, now) < 4);
  const leftAfterShift = plan.items.filter(i => i.kind !== 'delivery' && i.state !== 'done' && i.at < shiftEnd && i.at < DAY).sort(worstFirst);
  const comingUp = deckPool.filter(i => !needsYou.includes(i)).sort(byAt);
  const deckItems = ahead ? [...needsYou, ...comingUp.slice(0, 3)] : needsYou;
  const afterDeck = comingUp[0];
  const isFridgeNow = (item: PlanItem) => /fridge temp/i.test(item.title) && g.now.includes(item);
  const fridgeOn = (item: PlanItem): FridgeHero | undefined => (isFridgeNow(item) ? {
    flow: fridgeFlow, now,
    onSay: () => sayFridge(),
    onSave: saveFridge,
    onEdit: readings => setFridgeFlow(f => f && { ...f, readings }),
    onCancel: () => setFridgeFlow(null),
  } : undefined);
  const deckCard = (item: PlanItem) => (
    <HeroCard item={item} now={now} isNow={g.now.includes(item)} me={me} wide={false} onTick={onTick} onUndo={onUndo} onAction={onAction} fridge={fridgeOn(item)} />
  );
  const swipeRight = (item: PlanItem): SwipeRight =>
    isFridgeNow(item) ? { label: 'Say temps', finishes: false }
      : item.tickable ? { label: 'Done', finishes: true }
        : (item.action || item.href) && item.cta ? { label: item.cta, finishes: false }
          : null;
  const doIt = (item: PlanItem) => {
    if (isFridgeNow(item)) return sayFridge();
    if (item.tickable) return onTick(item.id);
    if (item.action) return onAction(item.action);
    if (item.href) {
      if (opensToDo(item)) onTick(item.id);
      router.push(item.href);
    }
  };
  const edifyChanges = plan.log.flatMap(l => l.changes).filter(c => !c.undone).length;
  const ideas: Idea[] = [
    { ask: 'Log fridge temps', what: 'Say the readings out loud. Edify saves them and adds a recheck if one is too warm.', now: !!fridge && (fridge.state === 'late' || fridge.at <= now + 60) },
    { ask: 'Start the count by voice', what: countItem ? `Count ${lower(countItem.title)} by saying what you see instead of typing.` : 'Count stock by saying what you see instead of typing.', now: !!countItem && countItem.at <= now + 60 },
    { ask: 'What came short?', what: 'See what a delivery was missing, line by line.', now: shorts.length > 0 },
    ...(order ? [{ ask: 'Why did you move my order?', what: 'Edify explains why it changed the time, and you can put it back.', now: true }] : []),
    { ask: 'How are sales against forecast?', what: 'How today is trading hour by hour, and when the busiest hour is.' },
    { ask: "What's left today?", what: 'Every job still to do on your shift, in time order.' },
    { ask: 'Add a photo', what: 'Photograph a delivery note, a label or a fridge display and Edify logs it.' },
  ].sort((a, b) => Number(!!b.now) - Number(!!a.now));
  const pickIdea = (t: string) => { setSheet(null); pick(t); };
  const seeChanges = () => {
    setShowDay(true);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(() => changesRef.current?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' }), 50);
  };
  // The whole day under the deck, as a timeline: the job on top of the deck is already a big card above it.
  const lateToday = nowJobs.filter(i => i.state === 'late').sort(worstFirst);
  const dayRows = [...nowJobs.filter(i => i.state !== 'late'), ...soonDrops, ...g.next, ...g.later, ...kept].sort(byAt);
  const timeline = (
    <>
      {lateToday.length > 0 && <LateCard items={lateToday} now={now} onTick={onTick} />}
      {dayRows.length > 0 && <ThenCard items={dayRows} after={g.after} shiftEnd={plan.shift ? shiftEnd : null} plan={plan} now={now} wide={false} onUndo={onUndo} {...rowProps} />}
      {plan.optional?.length ? <HandoverOption items={plan.optional} rowProps={rowProps} /> : null}
    </>
  );
  // On a wide screen everything in "Right now" is already in view, so the rest of the day starts after it.
  const laterRows = dayRows.filter(i => !needsYou.includes(i));
  const laterTimeline = (
    <>
      {laterRows.length > 0 && <ThenCard items={laterRows} after={g.after} shiftEnd={plan.shift ? shiftEnd : null} plan={plan} now={now} wide={false} onUndo={onUndo} {...rowProps} />}
      {plan.optional?.length ? <HandoverOption items={plan.optional} rowProps={rowProps} /> : null}
    </>
  );
  const soFar = plan.log.length > 0 && (
    <div ref={changesRef} style={{ scrollMarginTop: 12 }}>
      <Section label="Today, so far">
        <Card style={{ padding: '14px 16px' }}><TodayThread log={plan.log} onUndo={onUndo} now={wide ? now : undefined} /></Card>
      </Section>
    </div>
  );
  const wholeDay = (
    <div id="dp-whole-day" style={column}>
      {wide ? laterTimeline : timeline}
      {tomorrowCard}
      {doneCard}
      {!wide && soFar}
    </div>
  );
  // On a wide screen nothing is swiped: the first job is a big card, anything else due now sits under it.
  const tickWithUndo = (id: string) => {
    onTick(id);
    const it = plan.items.find(i => i.id === id);
    setToast({ title: 'Ticked off', detail: it?.title, undo: () => untick(id) });
  };
  const rightNowWide = (
    <section aria-labelledby="dp-now">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 36, margin: '0 2px 10px' }}>
        <h2 id="dp-now" style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Right now</h2>
        <OnTrack late={lateN} />
      </div>
      {needsYou.length > 0 ? (
        <div style={column}>
          <div ref={heroRef} style={{ scrollMarginTop: 16 }}>
            <HeroCard item={needsYou[0]} now={now} isNow={g.now.includes(needsYou[0])} me={me} wide onTick={tickWithUndo} onUndo={onUndo} onAction={onAction} fridge={fridgeOn(needsYou[0])} />
          </div>
          {needsYou.length > 1 && <Section label="Also right now"><RowCard items={needsYou.slice(1)} rowProps={{ ...rowProps, onTick: tickWithUndo }} /></Section>}
        </div>
      ) : <CaughtUp nextLater={afterDeck} />}
    </section>
  );
  const cardsTop = cards && (
    <>
      <div style={{ marginTop: 12 }}><PulseCard plan={plan} now={now} sales={sales} bars={bars} siteId={siteId} /></div>
      <div role="group" aria-label="How the day is going" style={{ display: 'flex', gap: 8, overflowX: 'auto', scrollbarWidth: 'none', marginTop: 10 }}>
        {drops.length > 0 && <StatusChip icon={<Truck size={16} aria-hidden />} value={`${drops.filter(x => x.status !== 'due' && x.status !== 'missing').length} of ${drops.length}`} label="in" alert={drops.some(x => x.status === 'short' || x.status === 'missing')} open={chip === 'deliveries'} onClick={() => setChip(c => (c === 'deliveries' ? null : 'deliveries'))} />}
        <StatusChip icon={<ShoppingCart size={16} aria-hidden />} value={orderItem?.state === 'done' ? 'Sent' : now < CUTOFF ? hm(CUTOFF) : 'Closed'} label="order" />
        {edifyChanges > 0 && <StatusChip icon={<EdifyMark size={14} aria-hidden />} value={String(edifyChanges)} label={edifyChanges === 1 ? 'Edify change' : 'Edify changes'} onClick={wide ? undefined : seeChanges} />}
      </div>
      {chip === 'deliveries' && <div style={{ marginTop: 10 }}><DeliveriesCard drops={drops} /></div>}
      <div style={{ ...column, marginTop: 18 }}>
        <ClaimCards siteId={siteId} />
        {recalls.map(r => <RecallCard key={r.id} item={r} wide={false} />)}
        {(shiftOver || (handover && leadName)) && <ShiftCard done={doneN} total={mine.length} order={orderItem} />}
        {shiftOver && leftAfterShift.length > 0 && <LeftCard items={leftAfterShift} lead={hasShop ? firstName(hasShop.name) : null} now={now} {...rowProps} />}
        {!recall && !shiftOver && wide && rightNowWide}
        {!recall && !shiftOver && !wide && (
          <SwipeDeck
            items={deckItems}
            title={needsYou.length || !ahead ? 'Right now' : 'Coming up'}
            late={lateN}
            done={doneN}
            renderCard={deckCard}
            right={swipeRight}
            onRight={doIt}
            onUndoRight={i => untick(i.id)}
            nextLater={afterDeck}
            onLookAhead={() => setAhead(true)}
          />
        )}
        <OpenRow title={wide ? (showDay ? 'Hide the rest of the day' : 'See the rest of the day') : showDay ? 'Hide the whole day' : 'See the whole day'} detail={`${leftToday.length} ${leftToday.length === 1 ? 'job' : 'jobs'} left · ${doneList.length} done${tomorrow ? ' · tomorrow' : ''}`} onClick={() => setShowDay(s => !s)} expanded={showDay} controls="dp-whole-day" />
        {showDay && wholeDay}
      </div>
    </>
  );
  const problemDrops = drops.some(x => x.status === 'short' || x.status === 'missing');
  const inN = drops.filter(x => x.status !== 'due' && x.status !== 'missing').length;
  const pace = Math.round(plan.pace);

  // ── Feed: key numbers on top, then one line per thing that needs you or that you should know ──
  const parked = (i: PlanItem) => !!skipped[i.id] || !!given[i.id];
  const feedNeeds = needsYou.filter(i => !parked(i));
  const overdue = feedNeeds.filter(i => i.state === 'late' && now - (i.due ?? i.at) >= 60 && !FOOD_SAFETY.test(i.title));
  const missed = overdue.length >= 2 ? overdue : [];
  const feedActions = feedNeeds.filter(i => !missed.includes(i));
  const because = (i: PlanItem) => {
    const m = i.marks[0]?.text.replace(/sales are running (ahead|behind)/, `sales are ${Math.abs(pace)}% $1 of forecast`);
    return m ?? i.detail?.split(/(?<=\.)\s/)[0];
  };
  const runPrimary = (i: PlanItem) => (swipeRight(i)?.finishes ? tickWithUndo(i.id) : doIt(i));
  const skip = (i: PlanItem, reason: string) => {
    setSkipped(s => ({ ...s, [i.id]: reason }));
    setSkipping(null);
    setToast({ title: 'Skipped', detail: `${i.title}. Your area manager sees why: ${lower(reason)}.`, undo: () => setSkipped(s => Object.fromEntries(Object.entries(s).filter(([k]) => k !== i.id))) });
  };
  // For the mock, giving a missed job away takes it off your feed; the real version writes the task's assignee.
  const giveAway: Assign = assign ?? {
    people: teamAt(siteId).map(m => firstName(m.name)).filter(n => n !== me),
    onAssign: (id, who) => {
      if (!who) return;
      setGiven(x => ({ ...x, [id]: who }));
      setToast({ title: `Given to ${who}`, detail: plan.items.find(i => i.id === id)?.title, undo: () => setGiven(x => Object.fromEntries(Object.entries(x).filter(([k]) => k !== id))) });
    },
  };
  // The same deck and navy card as the cards layout, smaller. Saying the fridge temps still needs the full card.
  const feedCard = (i: PlanItem) => {
    if (fridgeFlow && isFridgeNow(i)) return <div ref={heroRef} style={{ scrollMarginTop: 16 }}>{deckCard(i)}</div>;
    return <HeroCard item={i} now={now} isNow={g.now.includes(i)} me={me} wide={false} compact type={feedType(i).label} because={because(i)} onTick={onTick} onUndo={onUndo} onAction={onAction} fridge={fridgeOn(i)} />;
  };
  const partOf = new Set([...feedActions, ...missed].flatMap(i => i.marks.map(m => m.changeId)));
  const whyOf = (trigger: string) =>
    trigger === 'Planned your day' ? 'Edify did this when it planned your day this morning.'
      : trigger.startsWith('Sales ') ? `Because sales are ${trigger.slice(6)}.`
        : trigger.startsWith('You ') ? `Because you ${trigger.slice(4)}.`
          : `Because ${trigger}.`;
  const alerts: ReactNode[] = [
    ...shorts.filter(s => !seen.includes(`short:${s.from}`)).map(s => (
      <FeedItem key={`short:${s.from}`} icon={<Truck size={17} aria-hidden />} type="Delivery" tag="Alert" title={`${s.from} came ${s.items} items short`} because={`Checked in at ${s.at}.`} primary="Got it" onPrimary={() => setSeen(x => [...x, `short:${s.from}`])} secondary="See what was missing" onSecondary={() => pick('What came short?')} swipeSecondary={false} />
    )),
    ...[...plan.log].reverse().flatMap(l => l.changes.filter(c => !c.undone && !seen.includes(c.id) && !partOf.has(c.id)).map(c => (
      <FeedItem key={c.id} icon={<EdifyMark size={15} aria-hidden />} type="Edify change" tag={`Alert, ${hm(l.at)}`} title={c.text.charAt(0).toUpperCase() + c.text.slice(1)} because={whyOf(l.trigger)} primary="Got it" onPrimary={() => setSeen(x => [...x, c.id])} secondary="Undo" onSecondary={() => onUndo(c.id)} swipeSecondary={false} />
    ))),
  ];
  const shortItems = shorts.reduce((n, s) => n + s.items, 0);
  const missedWhen = missed.every(i => (i.due ?? i.at) < 720) ? 'this morning' : 'so far today';
  const missedItem = missed.length > 0 && (
    <FeedItem
      key="missed"
      icon={<Clock size={17} aria-hidden />}
      type="Missed jobs"
      tag="Late"
      late
      title={`${count(missed.length, 'job')} missed ${missedWhen}`}
      because="Do them now, give them to someone or skip with a reason."
      primary={showMissed ? 'Hide them' : 'Sort them out'}
      onPrimary={() => setShowMissed(s => !s)}
      expanded={showMissed}
      extra={showMissed && (
        <ul style={{ margin: '10px 0 0', padding: 0, listStyle: 'none' }}>
          {missed.map(i => {
            const go = swipeRight(i)?.label;
            return (
              <li key={i.id} style={{ padding: '10px 0', borderTop: `1px solid ${C.divider}` }}>
                <div style={{ fontSize: T.sm, fontWeight: 700 }}>{i.title}</div>
                <div style={{ fontSize: T.xs, fontWeight: 600, color: C.muted }}>{`Was due ${hm(i.due ?? i.at)}`}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                  {go && <button type="button" onClick={() => runPrimary(i)} style={smallBtn(true)}>{go === 'Done' ? 'Done now' : go}</button>}
                  {assignable(i) && <AssignBtn item={i} assign={giveAway} />}
                  <button type="button" aria-expanded={skipping === i.id} onClick={() => setSkipping(s => (s === i.id ? null : i.id))} style={smallBtn(false)}>Skip</button>
                </div>
                {skipping === i.id && (
                  <div role="group" aria-label={`Why skip ${i.title}?`} style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                    {SKIP_REASONS.map(r => <button key={r} type="button" onClick={() => skip(i, r)} style={smallBtn(false)}>{r}</button>)}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    />
  );
  const comingNext = comingUp.filter(i => !parked(i)).slice(0, 3);
  const shows = (id: WidgetId) => (widgets ? widgets.includes(id) : (['sales', 'deliveries', 'order', 'jobs'] as WidgetId[]).includes(id));
  const rushNow = plan.rushes.find(r => now >= r.from && now < r.to);
  const rushNext = plan.rushes.find(r => r.from > now);
  const team = teamAt(siteId).flatMap(m => (m.shift ? [{ name: firstName(m.name), from: toMin(m.shift.split('-')[0]), to: toMin(m.shift.split('-')[1]) }] : []));
  const teamOn = team.filter(m => now >= m.from && now < m.to);
  const nextMove = team.flatMap(m => [{ at: m.from, text: `${m.name} starts at ${hm(m.from)}` }, { at: m.to, text: `${m.name} leaves at ${hm(m.to)}` }]).filter(x => x.at > now).sort((a, b) => a.at - b.at)[0];
  const checks = plan.items.filter(i => i.kind === 'task' && i.at < DAY && FOOD_SAFETY.test(i.title));
  const checksDone = checks.filter(i => i.state === 'done').length;
  const checksLate = checks.filter(i => i.state === 'late').length;
  const nextCheck = checks.filter(i => i.state !== 'done').sort(byAt)[0];
  const openRecalls = plan.items.filter(i => i.kind === 'recall' && i.state !== 'done').length;
  const dayItems = plan.items.filter(i => i.kind !== 'delivery' && i.kind !== 'forecast' && i.at < DAY);
  const dayDone = dayItems.filter(i => i.state === 'done').length;
  const extras = ([
    ['rush', <KpiTile key="rush" label="Next rush" value={rushNow ? 'On now' : rushNext ? `In ${untilText(rushNext.from - now)}` : 'None left'} sub={rushNow ? `${rushNow.label} until ${hm(rushNow.to)}` : rushNext ? `${rushNext.label}, ${hm(rushNext.from)} to ${hm(rushNext.to)}` : 'No more rushes today'} />],
    ['team', <KpiTile key="team" label="Team on" value={`${teamOn.length} on now`} sub={nextMove?.text ?? 'No one else today'} alert={teamOn.length === 0 && now >= plan.open && now < plan.close} />],
    ['safety', <KpiTile key="safety" label="Food safety" value={checks.length ? `${checksDone} of ${checks.length} done` : 'None today'} sub={checksLate ? `${checksLate} late` : nextCheck ? `Next at ${hm(nextCheck.at)}` : checks.length ? 'All done' : undefined} alert={checksLate > 0} />],
    ['recalls', <KpiTile key="recalls" label="Recalls" value={openRecalls ? `${openRecalls} to act on` : 'None open'} alert={openRecalls > 0} />],
    ['claims', <KpiTile key="claims" label="Claims" value={claimJobs ? `${claimJobs} need you` : 'Nothing to do'} sub={claimJobs ? 'Credits waiting on the shop' : undefined} alert={claimJobs > 0} />],
    ['progress', <KpiTile key="progress" label="Shop’s day" value={`${dayDone} of ${dayItems.length} done`} sub="Across the whole team" />],
  ] as const).filter(([id]) => shows(id)).map(([, tile]) => tile);
  const tileCount = (['sales', 'order', 'jobs'] as const).filter(shows).length + (shows('deliveries') && drops.length > 0 ? 1 : 0) + extras.length;
  const feedTop = feed && (
    <>
      {tileCount > 0 && <div role="group" aria-label="Key numbers" style={{ display: 'grid', gridTemplateColumns: wide ? `repeat(${Math.min(tileCount, 4)}, minmax(0, 1fr))` : '1fr 1fr', gap: 8, marginTop: 12 }}>
        {shows('sales') && <KpiTile
          label="Sales"
          value={now < plan.open ? gbp(sales.total) : gbp(sales.sold)}
          sub={now < plan.open ? `Forecast. You open at ${hm(plan.open)}` : sales.pace === 0 ? 'On forecast' : `${Math.abs(sales.pace)}% ${sales.pace > 0 ? 'ahead of' : 'behind'} forecast`}
          open={chip === 'sales'}
          onClick={() => setChip(c => (c === 'sales' ? null : 'sales'))}
        />}
        {shows('deliveries') && drops.length > 0 && (
          <KpiTile
            label="Deliveries"
            value={`${inN} of ${drops.length} in`}
            sub={shortItems ? `${shortItems} items short` : problemDrops ? 'One is missing' : inN === drops.length ? 'All checked in' : `${drops.length - inN} still to come`}
            alert={problemDrops}
            open={chip === 'deliveries'}
            onClick={() => setChip(c => (c === 'deliveries' ? null : 'deliveries'))}
          />
        )}
        {shows('order') && <KpiTile label="Tomorrow's order" value={orderItem?.state === 'done' ? 'Sent' : now < CUTOFF ? `Closes ${hm(CUTOFF)}` : 'Closed'} sub={orderItem && orderItem.state !== 'done' ? `Planned for ${hm(orderItem.at)}` : undefined} />}
        {shows('jobs') && <KpiTile label="Your jobs" value={lateN ? `${lateN} late` : 'On track'} sub={`${leftToday.length} left today`} alert={lateN > 0} />}
        {extras}
      </div>}
      {chip === 'sales' && shows('sales') && <div style={{ marginTop: 10 }}><SalesCard plan={plan} siteId={siteId} now={now} bars={bars} wide={wide} /></div>}
      {chip === 'deliveries' && shows('deliveries') && <div style={{ marginTop: 10 }}><DeliveriesCard drops={drops} /></div>}
      <div style={{ ...column, gap: 18, marginTop: 18 }}>
        <ClaimCards siteId={siteId} />
        {recalls.map(r => <RecallCard key={r.id} item={r} wide={false} />)}
        {(shiftOver || (handover && leadName)) && <ShiftCard done={doneN} total={mine.length} order={orderItem} />}
        {shiftOver && leftAfterShift.length > 0 && <LeftCard items={leftAfterShift} lead={hasShop ? firstName(hasShop.name) : null} now={now} {...rowProps} />}
        {!shiftOver && (
          <SwipeDeck
            items={feedActions}
            title="Needs you now"
            done={doneN}
            renderCard={feedCard}
            right={swipeRight}
            onRight={doIt}
            onUndoRight={i => untick(i.id)}
            empty={(
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '12px 14px', borderRadius: 16, background: '#fff', border: `1px solid ${C.divider}`, fontSize: T.sm }}>
                <Check size={18} aria-hidden style={{ flex: 'none' }} />
                <span>
                  <strong>{missed.length ? 'Nothing else is due right now.' : "You're all caught up."}</strong>
                  {afterDeck ? ` Next is ${lower(afterDeck.title)} at ${hm(afterDeck.at)}.` : ''}
                </span>
              </div>
            )}
          />
        )}
        {!shiftOver && missedItem && <FeedSection id="fd-missed" title="Missed earlier">{missedItem}</FeedSection>}
        {alerts.length > 0 && (
          <FeedSection id="fd-know" title="Good to know">
            {allAlerts ? alerts : alerts.slice(0, 3)}
            {alerts.length > 3 && (
              <li style={{ listStyle: 'none' }}>
                <button type="button" aria-expanded={allAlerts} onClick={() => setAllAlerts(a => !a)} style={{ ...smallBtn(false), textDecoration: 'underline' }}>{allAlerts ? 'Show fewer' : `Show ${alerts.length - 3} more`}</button>
              </li>
            )}
          </FeedSection>
        )}
        {comingNext.length > 0 && <Section label="Coming up"><RowCard items={comingNext} rowProps={{ ...rowProps, onTick: tickWithUndo }} /></Section>}
        <OpenRow title={showDay ? 'Hide the whole day' : 'See the whole day'} detail={`${leftToday.length} ${leftToday.length === 1 ? 'job' : 'jobs'} left · ${doneList.length} done${tomorrow ? ' · tomorrow' : ''}`} onClick={() => setShowDay(s => !s)} expanded={showDay} controls="dp-whole-day" />
        {showDay && wholeDay}
      </div>
    </>
  );
  const chips = !recall && (
    <div style={{ marginTop: 14 }}>
      <div role="group" aria-label="How the day is going" style={{ display: 'flex', gap: 8, overflowX: 'auto', scrollbarWidth: 'none' }}>
        <StatusChip icon={<TrendingUp size={16} aria-hidden />} value={now < plan.open ? `Opens ${hm(plan.open)}` : pace === 0 ? 'On plan' : `${pace > 0 ? '+' : '−'}${Math.abs(pace)}%`} label="sales" open={chip === 'sales'} onClick={() => setChip(c => (c === 'sales' ? null : 'sales'))} />
        {drops.length > 0 && <StatusChip icon={<Truck size={16} aria-hidden />} value={`${inN} of ${drops.length}`} label="in" alert={problemDrops} open={chip === 'deliveries'} onClick={() => setChip(c => (c === 'deliveries' ? null : 'deliveries'))} />}
        <StatusChip icon={<ShoppingCart size={16} aria-hidden />} value={orderItem?.state === 'done' ? 'Sent' : now < CUTOFF ? hm(CUTOFF) : 'Closed'} label="order" />
      </div>
      {chip === 'sales' && <div style={{ marginTop: 10 }}><SalesCard plan={plan} siteId={siteId} now={now} bars={bars} wide={wide} /></div>}
      {chip === 'deliveries' && <div style={{ marginTop: 10 }}><DeliveriesCard drops={drops} /></div>}
    </div>
  );

  const askPanel = ask && !wide && (
    <AskEdify start={ask} ctx={ctx} siteId={siteId} day={dayId} onClose={() => setAsk(null)} onSaveFridge={saveFridge} onUndo={onUndo} onToast={(title, detail, undo) => setToast({ title, detail, undo })} />
  );

  const onScroll = (e: UIEvent<HTMLDivElement>) => {
    const y = e.currentTarget.scrollTop;
    if (Math.abs(y - lastY.current) < 8) return;
    setChipsHidden(y > lastY.current && y > 60);
    lastY.current = y;
  };

  const screen = (
    <div style={wide
      ? { position: 'relative', background: theme.page, color: C.ink, fontFamily: 'var(--font-primary)', borderRadius: 24 }
      : { position: 'relative', height: '100%', display: 'flex', flexDirection: 'column', background: theme.page, color: C.ink, fontFamily: 'var(--font-primary)' }}
    >
      <style>{'.dp-assign:focus-within{outline:2px solid #4374EF;outline-offset:2px}.dp-listen{animation:dpListen .9s infinite ease-in-out}@keyframes dpListen{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}@media (prefers-reduced-motion:reduce){.dp-listen{animation:none}}'}</style>
      <div {...hidden} onScroll={wide ? undefined : onScroll} style={wide ? { padding: '22px 26px 20px' } : { flex: 1, minHeight: 0, overflowY: 'auto', padding: '14px 14px 18px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <span style={{ fontSize: T.sm, fontWeight: 600 }}>
            {`${shopName(siteId)} · ${today.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} · ${hm(now)}`}
          </span>
          {showMe && (
            <span aria-label={name} style={{ width: 40, height: 40, flex: 'none', borderRadius: '50%', background: C.ink, color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: T.md, fontWeight: 700 }}>
              {me.charAt(0)}
            </span>
          )}
        </div>

        {toast && (
          <div role="status" style={{ marginTop: 12, maxWidth: wide ? 520 : undefined, background: C.ink, color: '#fff', borderRadius: 14, padding: '10px 14px', display: 'flex', gap: 10, alignItems: 'center' }}>
            <Check size={18} aria-hidden style={{ flex: 'none' }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: T.md, fontWeight: 700 }}>{toast.title}</div>
              {toast.detail && <div style={{ fontSize: T.sm, color: C.onInk }}>{toast.detail}</div>}
            </div>
            {toast.undo && (
              <button type="button" onClick={() => { toast.undo!(); setToast(null); }} style={{ border: 'none', background: 'none', color: '#fff', fontSize: T.md, fontWeight: 700, textDecoration: 'underline', cursor: 'pointer', fontFamily: 'var(--font-primary)', padding: 8 }}>
                Undo
              </button>
            )}
          </div>
        )}

        {!cards && (
          <>
            <h1 style={{ margin: '14px 0 4px', fontSize: wide ? 30 : 24, lineHeight: 1.15, fontWeight: 800, letterSpacing: '-0.01em' }}>{words.head}</h1>
            <p style={{ margin: 0, fontSize: T.md, lineHeight: 1.45 }}>{words.sub}</p>
          </>
        )}

        <Theme.Provider value={theme}><Settle.Provider value={settle}><Changes.Provider value={{ log: plan.log, onUndo }}>
          {cards ? <h1 style={srOnly}>{`Day plan, ${me}`}</h1> : chips}
          {feed ? feedTop : cardsTop}
          {wide && !recall && !cards && (
            <div style={{ marginTop: 16 }}>
              <Card style={{ padding: '12px 16px 10px' }}><DayStripRefined plan={plan} now={now} siteId={siteId} /></Card>
            </div>
          )}
          {!cards && (
            <div style={{ ...column, marginTop: 16 }}>
              {work}
              {tomorrowCard}
              {doneCard}
              {!wide && plan.log.length > 0 && (
                <Section label="Today, so far">
                  <Card style={{ padding: '14px 16px' }}><TodayThread log={plan.log} onUndo={onUndo} last={2} /></Card>
                </Section>
              )}
            </div>
          )}
        </Changes.Provider></Settle.Provider></Theme.Provider>
      </div>

      {!wide && (
        <div {...hidden} style={{ flex: 'none', borderTop: `1px solid ${theme.border}`, background: theme.page, paddingTop: 8 }}>
          {cards ? (
            <div style={{ padding: '0 12px 6px' }}>
              <button type="button" onClick={() => setSheet('ideas')} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 40, padding: '0 14px', borderRadius: 100, border: `1.5px solid ${C.ink}`, background: '#fff', color: C.ink, fontSize: T.sm, fontWeight: 700, fontFamily: 'var(--font-primary)', cursor: 'pointer' }}>
                <Lightbulb size={16} aria-hidden /> Things you can ask Edify
              </button>
            </div>
          ) : !chipsHidden && suggestions.length > 0 && (
            <div style={{ padding: '0 12px 6px' }}><Chips items={suggestions} onPick={pick} /></div>
          )}
          <Dock light placeholder="Ask Edify" onAsk={askBar} onVoice={askVoice} onPhoto={() => openAsk({ text: 'Add a photo' })} />
        </div>
      )}

      {!wide && askPanel}
      {cards && !wide && sheet === 'ideas' && (
        <InnerSheet title="Things you can ask Edify" subtitle="Tap one to try it, or say it into the mic. The ones marked are useful right now." onClose={() => setSheet(null)}>
          <IdeasList ideas={ideas} onPick={pickIdea} />
        </InnerSheet>
      )}
    </div>
  );

  if (!wide) return screen;
  // On a tablet the day's record is the right-hand column. Starting a chat takes over the screen, like any chat app.
  const thread = <TodayThread log={plan.log} onUndo={onUndo} now={now} />;
  const aside = (
    <aside aria-label="Today" style={{ position: 'sticky', top: 16, height: 'calc(100dvh - 140px)', minHeight: 480, display: 'flex', flexDirection: 'column', color: C.ink, fontFamily: 'var(--font-primary)' }}>
      <header style={{ padding: '22px 20px 14px 22px', display: 'flex', alignItems: 'flex-start', gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 style={{ ...h2, fontSize: 15, lineHeight: '36px' }}>Today</h2>
          <p style={{ margin: 0, fontSize: T.sm, color: C.muted }}>What happened, and what Edify did</p>
        </div>
        {chats.length > 0 && (
          <button type="button" onClick={() => openAsk({ text: '', browse: true })} style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 36, padding: '0 12px', borderRadius: 100, border: `1px solid ${theme.border}`, background: '#fff', color: C.ink, fontSize: T.sm, fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--font-primary)' }}>
            <History size={16} aria-hidden /> Past chats
          </button>
        )}
      </header>
      <ThreadScroll size={plan.log.length}>{thread}</ThreadScroll>
      {suggestions.length > 0 && <div style={{ padding: '8px 12px 6px' }}><Chips items={suggestions} onPick={pick} /></div>}
      <div style={{ paddingTop: suggestions.length ? 0 : 8 }}>
        <Dock light autoFocus={backToDock} placeholder="Ask Edify" onAsk={askBar} onVoice={askVoice} onType={t => openAsk({ text: '', draft: t })} onPhoto={() => openAsk({ text: 'Add a photo' })} />
      </div>
    </aside>
  );
  const ideasBtn = (
    <button type="button" onClick={() => setSheet('ideas')} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 40, padding: '0 14px', borderRadius: 100, border: `1.5px solid ${C.ink}`, background: '#fff', color: C.ink, fontSize: T.sm, fontWeight: 700, fontFamily: 'var(--font-primary)', cursor: 'pointer' }}>
      <Lightbulb size={16} aria-hidden /> Things you can ask Edify
    </button>
  );
  const ideasSheet = sheet === 'ideas' && (
    <InnerSheet title="Things you can ask Edify" subtitle="Tap one to try it, or say it into the mic. The ones marked are useful right now." onClose={() => setSheet(null)}>
      <IdeasList ideas={ideas} onPick={pickIdea} />
    </InnerSheet>
  );
  // The wide cards layout: what needs you on the left, the day's record and Ask Edify on the right.
  const dayAside = (
    <aside aria-labelledby="dp-today" style={{ position: 'sticky', top: 16, height: 'calc(100dvh - 140px)', minHeight: 480, display: 'flex', flexDirection: 'column', color: C.ink, fontFamily: 'var(--font-primary)' }}>
      <header style={{ padding: '22px 20px 12px 22px', display: 'flex', alignItems: 'flex-start', gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 id="dp-today" style={{ ...h2, fontSize: 15, lineHeight: '36px' }}>Today</h2>
          <p style={{ margin: 0, fontSize: T.sm, color: C.muted }}>What happened, and what Edify did</p>
        </div>
        {chats.length > 0 && (
          <button type="button" onClick={() => openAsk({ text: '', browse: true })} style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 36, padding: '0 12px', borderRadius: 100, border: `1px solid ${theme.border}`, background: '#fff', color: C.ink, fontSize: T.sm, fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--font-primary)' }}>
            <History size={16} aria-hidden /> Past chats
          </button>
        )}
      </header>
      <ThreadScroll size={plan.log.length}>{thread}</ThreadScroll>
      <div style={{ padding: '8px 12px 6px', borderTop: `1px solid ${theme.border}` }}>{ideasBtn}</div>
      <Dock light autoFocus={backToDock} placeholder="Ask Edify" onAsk={askBar} onVoice={askVoice} onType={t => openAsk({ text: '', draft: t })} onPhoto={() => openAsk({ text: 'Add a photo' })} />
      {ideasSheet}
    </aside>
  );
  if (ask) {
    return (
      <div ref={rootRef} style={{ height: 'calc(100dvh - 140px)', minHeight: 480, borderRadius: 24, border: `1px solid ${theme.border}`, overflow: 'hidden' }}>
        <AskEdify full start={ask} ctx={ctx} siteId={siteId} day={dayId} onClose={closeAsk} onSaveFridge={saveFridge} onUndo={onUndo} onToast={(title, detail, undo) => setToast({ title, detail, undo })} />
      </div>
    );
  }
  return (
    <div ref={rootRef} style={{ display: 'flex', alignItems: 'flex-start', background: theme.page, borderRadius: 24, border: `1px solid ${theme.border}` }}>
      <div style={{ flex: 1, minWidth: 0 }}>{screen}</div>
      <div style={{ position: 'relative', width: 360, flex: 'none', alignSelf: 'stretch', borderLeft: `1px solid ${theme.border}` }}>{cards ? dayAside : aside}</div>
    </div>
  );
}

function scrollerOf(el: HTMLElement | null): HTMLElement | null {
  for (let n = el?.parentElement; n; n = n.parentElement) if (/auto|scroll/.test(getComputedStyle(n).overflowY)) return n;
  return null;
}

/** Keeps the newest entry in view, like a conversation. */
function ThreadScroll({ size, children }: { size: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.scrollTo({ top: ref.current.scrollHeight }); }, [size]);
  return <div ref={ref} style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '4px 20px 12px 22px' }}>{children}</div>;
}

// ── Words ───────────────────────────────────────────────────────────

function headlineFor({ plan, now, siteId, me, recalls, nowCount, lateN, salesGroup, handover, leadName, shiftEnd, shiftOver, hasShop, doneN, total, left }: {
  plan: Plan; now: number; siteId: string; me: string; recalls: PlanItem[]; nowCount: number; lateN: number; salesGroup?: ChangeGroup;
  handover: boolean; leadName: string | null; shiftEnd: number; shiftOver: boolean; hasShop: string | null; doneN: number; total: number; left: number;
}): { head: string; sub: string } {
  const order = plan.items.find(i => i.kind === 'order');
  const orderBit = order?.state === 'done'
    ? `Order sent${order.doneText ? ` at ${order.doneText.replace('Sent ', '').replace('Checked ', '')}` : ''}.`
    : now < CUTOFF ? `Order closes at ${hm(CUTOFF)}.` : '';
  const status = `${nowCount ? `${count(nowCount, 'job')} now` : 'Nothing needs you now'}, ${lateN ? `${lower(WORDS[lateN] ?? String(lateN))} running late` : 'nothing late'}.`;
  const urgent = plan.items.find(i => i.urgent && i.state !== 'done' && i.kind !== 'recall');

  if (recalls.length) {
    const first = recalls[0];
    return {
      head: recalls.length > 1 ? `${count(recalls.length, 'recall')} have come in. Do them first.` : 'A recall has come in. Do it first.',
      sub: `${first.from?.split(',')[0] ?? 'Leah'} needs ${recalls.length > 1 ? 'the first' : 'it'} done by ${hm(first.due ?? first.at + 30)}. Everything else waits.`,
    };
  }
  if (now < plan.open - 60) return { head: `${shopName(siteId)} opens at ${hm(plan.open)}.`, sub: `${status} ${orderBit}`.trim() };
  if (shiftOver) {
    return { head: `Your shift is over, ${me}.`, sub: `${hasShop ? `${hasShop} has the shop. ` : ''}You finished ${doneN} of ${total}.` };
  }
  if (handover && leadName) {
    const mins = shiftEnd - now;
    return lateN > 1
      ? { head: `${count(lateN, 'job')} late, ${mins} minutes to handover.`, sub: `${leadName} takes over at ${hm(shiftEnd)}. Edify will tell ${leadName} what's left.` }
      : { head: `Nearly done, ${me}.`, sub: `${count(left, 'job')} left before ${leadName} takes over at ${hm(shiftEnd)}.` };
  }
  if (urgent) return { head: `One thing can't wait, ${me}.`, sub: `${urgent.from ? `${urgent.from} asked you to look at it. ` : ''}${orderBit}`.trim() };
  if (salesGroup) {
    const stands = salesGroup.changes.filter(c => !c.undone).length;
    const ahead = plan.pace > 0;
    return {
      head: ahead ? 'Busier than planned.' : 'Quieter than planned.',
      sub: `Sales are ${Math.abs(plan.pace)}% ${ahead ? 'ahead' : 'behind'}${stands ? `, so Edify changed ${lower(count(stands, 'thing'))}` : ''}. ${orderBit}`.trim(),
    };
  }
  if (lateN > 1) return { head: `You're running behind, ${me}.`, sub: `${status} ${orderBit}`.trim() };
  return { head: `You're on track, ${me}.`, sub: `${status} ${orderBit}`.trim() };
}

function toldAtHandover(plan: Plan, shorts: Short[], late: PlanItem[]): string[] {
  const bits: string[] = [];
  for (const s of shorts) bits.push(`${s.from} came in ${s.items} items short`);
  const recalled = [...new Set(plan.items.filter(i => i.kind === 'recall').map(i => i.recall?.product ?? RECALL.product))];
  if (recalled.length) bits.push(`${listOf(recalled)} ${recalled.length === 1 ? 'is' : 'are'} recalled`);
  if (late.length === 1) bits.push(`${late[0].title} is late`);
  else if (late.length > 1) bits.push(`${count(late.length, 'job')} are late, and which ones`);
  return bits;
}

/** A delivery that hasn't come yet reads as the job it gives you. */
/** A task that isn't in head office's day plan says who added it. */
function addedOf(item: PlanItem): string | null {
  if (item.kind !== 'task' || item.planned || item.id.startsWith('waste:')) return null;
  if (!item.from || /^(Scheduled|Rule)$/.test(item.from)) return 'Added today';
  return /^(Edify|Count plan)$/.test(item.from) ? 'Added today by Edify' : 'Added today';
}

const titleOf = (item: PlanItem) => (item.delivery === 'due' ? `Check in ${item.title.replace(/ arrives$/, '')}` : item.title);

/** What Edify did to a row, if anything, and who it's from or for. */
function metaOf(item: PlanItem): { edify: string | null; text: string[] } {
  const mark = item.marks[item.marks.length - 1];
  let edify: string | null = null;
  if (mark) {
    const id = mark.changeId;
    if (id.endsWith(':hand')) edify = `Given to ${item.who[0]}`;
    else if (id.endsWith(':order') || id.endsWith(':run')) edify = 'Changed by Edify';
    else if (id.endsWith(':add') || id.endsWith(':recheck')) edify = 'Added by Edify';
    else {
      const from = /from (\d\d:\d\d)/i.exec(mark.text)?.[1];
      edify = from && from !== hm(item.at) ? `Moved by Edify from ${from}` : 'Moved by Edify';
    }
  }
  const text: string[] = [];
  const slot = item.delivery === 'due' ? /^Due [^.]+/.exec(item.detail ?? '')?.[0] : undefined;
  if (slot) text.push(slot);
  const added = addedOf(item);
  if (added) text.push(added);
  else if (item.from && /^[A-Z][a-z]+$/.test(item.from) && !['Scheduled', 'Rule', 'Edify', 'Ordering'].includes(item.from)) text.push(`From ${item.from}`);
  if (item.needsManager) text.push('Needs a manager');
  if (item.progress) text.push(`${item.progress} done`);
  if (item.planMeta) text.push(...item.planMeta);
  return { edify: edify ?? item.edifyPart ?? null, text };
}

// ── Pieces ──────────────────────────────────────────────────────────

const h2: CSSProperties = { margin: 0, fontSize: T.md, fontWeight: 700 };
const listReset: CSSProperties = { margin: '2px 0 0', padding: 0, listStyle: 'none' };
const textBtn: CSSProperties = { border: 'none', background: 'none', padding: '10px 0', fontSize: T.sm, fontWeight: 600, color: C.ink, cursor: 'pointer', fontFamily: 'var(--font-primary)', textAlign: 'left' };
const rowBtn: CSSProperties = { ...textBtn, width: '100%', minHeight: 44, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 };
const primaryBtn: CSSProperties = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, padding: '0 18px', borderRadius: 100,
  border: 'none', background: C.ink, color: '#fff', fontSize: T.sm, fontWeight: 700, fontFamily: 'var(--font-primary)', textDecoration: 'none', cursor: 'pointer', flex: 'none',
};

function Card({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  const theme = useContext(Theme);
  return <section style={{ background: '#fff', borderRadius: 16, padding: 16, border: `1px solid ${theme.border}`, ...style }}>{children}</section>;
}

function UndoBtn({ undone, label, onClick, onInk }: { undone?: boolean; label: string; onClick: () => void; onInk?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-label={`${undone ? 'Redo' : 'Undo'}: ${label}`} style={{ ...textBtn, padding: '6px 4px', margin: '-6px -4px', fontSize: T.sm, fontWeight: 700, textDecoration: 'underline', flex: 'none', color: onInk ? '#fff' : C.ink }}>
      {undone ? 'Redo' : 'Undo'}
    </button>
  );
}

const pill: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 32, padding: '0 10px 0 8px', borderRadius: 100, background: '#E8EEFD', color: C.ink, fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap' };

function EdifyPill({ text }: { text: string }) {
  return <span style={pill}><EdifyMark size={12} aria-hidden />{text}</span>;
}

/** A filled circle with an arrow, after the brand's category label. */
function ArrowDot({ icon = 'arrow' }: { icon?: 'arrow' | 'check' }) {
  return (
    <span aria-hidden style={{ width: 32, height: 32, borderRadius: '50%', background: C.edifyTint, color: C.ink, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
      {icon === 'check' ? <Check size={17} /> : <ArrowRight size={17} />}
    </span>
  );
}

function StatusChip({ icon, label, value, alert, open, onClick }: { icon: ReactNode; label: string; value: string; alert?: boolean; open?: boolean; onClick?: () => void }) {
  const style: CSSProperties = {
    flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 7, minHeight: 40, padding: '0 14px', borderRadius: 100,
    border: `1.5px solid ${C.ink}`, background: open ? '#E8EEFD' : '#fff', color: C.ink, fontSize: T.sm, fontFamily: 'var(--font-primary)', whiteSpace: 'nowrap',
  };
  const body = (
    <>
      {alert ? <AlertTriangle size={16} color={C.pink} aria-label="Problem" /> : icon}
      <strong style={{ fontWeight: 700 }}>{value}</strong>
      <span>{label}</span>
      {onClick && (open ? <ChevronUp size={15} aria-hidden /> : <ChevronDown size={15} aria-hidden />)}
    </>
  );
  return onClick
    ? <button type="button" aria-expanded={open} onClick={onClick} style={{ ...style, cursor: 'pointer' }}>{body}</button>
    : <span style={style}>{body}</span>;
}

type OnAction = (a: NonNullable<PlanItem['action']>) => void;
type Assign = { people: string[]; onAssign: (id: string, who: string | null) => void };

/** A round button over a native select, so it stays one tap and readable by a screen reader. */
function AssignBtn({ item, assign }: { item: PlanItem; assign: Assign }) {
  const given = item.assignedTo;
  return (
    <span className="dp-assign" style={{ position: 'relative', width: 40, height: 40, flex: 'none', borderRadius: '50%', border: given ? 'none' : `1.5px solid ${C.divider}`, background: given ? C.ink : '#fff', color: given ? '#fff' : C.ink, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: T.sm, fontWeight: 700 }}>
      {given ? given.charAt(0) : <UserPlus size={17} aria-hidden />}
      <select
        aria-label={given ? `${item.title}, given to ${given}. Change who does it` : `Give ${item.title} to someone`}
        value={given ?? ''}
        onChange={e => assign.onAssign(item.id, e.target.value || null)}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer', fontSize: 16 }}
      >
        <option value="">{given ? 'Back to the shop' : 'Whoever is on'}</option>
        {assign.people.map(p => <option key={p} value={p}>{p}</option>)}
      </select>
    </span>
  );
}

/** What kind of thing a feed line is, as an icon and a word, so colour is never the only cue. */
function feedType(i: PlanItem): { label: string; icon: ReactNode } {
  if (i.kind === 'delivery') return { label: 'Delivery', icon: <Truck size={17} aria-hidden /> };
  if (i.kind === 'order') return { label: 'Order', icon: <ShoppingCart size={17} aria-hidden /> };
  if (i.kind === 'forecast') return { label: 'Forecast', icon: <TrendingUp size={17} aria-hidden /> };
  if (i.kind === 'recall') return { label: 'Recall', icon: <AlertTriangle size={17} aria-hidden /> };
  if (FOOD_SAFETY.test(i.title) || /clean|label|haccp/i.test(i.title)) return { label: 'Food safety', icon: <ShieldCheck size={17} aria-hidden /> };
  if (/count|stock|waste|pull/i.test(i.title)) return { label: 'Stock', icon: <Package size={17} aria-hidden /> };
  if (/bake|prep|production|bench|tray/i.test(i.title)) return { label: 'Production', icon: <ChefHat size={17} aria-hidden /> };
  return { label: 'Task', icon: <ClipboardList size={17} aria-hidden /> };
}

const smallBtn = (main: boolean): CSSProperties => ({
  minHeight: 36, padding: '0 12px', borderRadius: 100, border: main ? 'none' : `1.5px solid ${C.ink}`, background: main ? C.ink : '#fff',
  color: main ? '#fff' : C.ink, fontSize: T.sm, fontWeight: 700, fontFamily: 'var(--font-primary)', cursor: 'pointer',
});

const assignable = (item: PlanItem) => item.state !== 'done' && (item.kind === 'task' || item.kind === 'added');

/** A job you've ticked stays where it was, saying so, while its run is still going and for a few minutes after. */
type SettleState = { mine: string[]; untick: (id: string) => void };
const Settle = createContext<SettleState>({ mine: [], untick: () => {} });
const RUN_GAP = 30;
const STAY_MS = 5 * 60 * 1000;
const NO_TICKS: Record<string, number> = {};
/** Jobs that open another screen count as done when you open them, for the demo. */
const opensToDo = (i: PlanItem) => i.kind === 'task' || i.kind === 'added' || i.kind === 'order';

function DoneNote({ item, onInk }: { item: PlanItem; onInk?: boolean }) {
  const settle = useContext(Settle);
  const mine = settle.mine.includes(item.id);
  const when = item.doneText ? (/^\d/.test(item.doneText) ? `Done ${item.doneText}` : item.doneText) : 'Done';
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2, fontSize: T.sm, fontWeight: 600, color: onInk ? '#fff' : C.ink, lineHeight: 1.35 }}>
      {mine ? `${when} ·` : when}
      {mine && <button type="button" onClick={() => settle.untick(item.id)} aria-label={`Undo: ${item.title} done`} style={{ ...textBtn, padding: '6px 4px', margin: '-6px -4px', fontSize: T.sm, fontWeight: 700, textDecoration: 'underline', color: onInk ? '#fff' : C.ink }}>Undo</button>}
    </span>
  );
}

function DoneMark() {
  return (
    <span aria-hidden style={{ flex: 'none', width: 40, height: 40, borderRadius: '50%', background: C.ink, color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
      <Check size={18} strokeWidth={2.5} />
    </span>
  );
}

/** Edify's change log, so a row can say why Edify changed it and undo it in place. */
const Changes = createContext<{ log: ChangeGroup[]; onUndo: (id: string) => void }>({ log: [], onUndo: () => {} });

const EDIFY_DID = /^(Moved|Added|Asked|Raised|Lowered|Cut|Gave|Took)\b/;

function whyOf(mark: Mark | undefined, log: ChangeGroup[]): string | null {
  if (!mark || mark.changeId.endsWith(':hand')) return null;
  const group = log.find(l => l.changes.some(c => c.id === mark.changeId));
  const text = group?.changes.find(c => c.id === mark.changeId)?.text.replace(/\.$/, '');
  if (!group || !text) return null;
  const added = /^Added: [^,]+(?:, (for \w+))?$/.exec(text);
  const did = added ? `Edify added this${added[1] ? ` ${added[1]}` : ''}` : EDIFY_DID.test(text) ? `Edify ${lower(text)}` : text;
  if (group.id === 'plan') return `When Edify planned your day, ${did.replace(/^Edify /, 'it ')}.`;
  return did.startsWith('Edify ') ? `${group.trigger}, so ${did}.` : `${group.trigger}. ${did}.`;
}

function TickBtn({ item, done, onTick }: { item: PlanItem; done: boolean; onTick: (id: string) => void }) {
  const settle = useContext(Settle);
  return (
    <button type="button" aria-label={`Done: ${item.title}`} aria-pressed={done} onClick={() => (done ? settle.untick(item.id) : onTick(item.id))} style={{ flex: 'none', width: 44, height: 44, padding: 0, borderRadius: '50%', border: `2px solid ${C.ink}`, background: done ? C.ink : '#fff', color: done ? '#fff' : C.ink, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
      <Check size={20} strokeWidth={done ? 2.5 : 2} aria-hidden />
    </button>
  );
}

function Row({ item, first, onTick, onAction, inset, assign }: { item: PlanItem; first: boolean; me: string; onTick: (id: string) => void; onAction?: OnAction; inset?: boolean; assign?: Assign }) {
  const { edify, text } = metaOf(item);
  const { log, onUndo } = useContext(Changes);
  const theme = useContext(Theme);
  const [open, setOpen] = useState(false);
  const settling = item.state === 'done';
  const canAssign = !!assign && assignable(item) && !settling;
  const opens = !settling && !item.tickable && (!!(item.action && onAction) || !!item.href);
  const mark = item.marks[item.marks.length - 1];
  const why = whyOf(mark, log);
  const body = (
    <>
      <span style={{ fontSize: T.sm, fontWeight: 700, fontVariantNumeric: 'tabular-nums', lineHeight: 1.35, paddingTop: 1 }}>{hm(item.at)}</span>
      <span style={{ minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: T.md, fontWeight: 600, lineHeight: 1.35 }}>{titleOf(item)}</span>
        {settling ? <DoneNote item={item} /> : text.length > 0 && (
          <span style={{ display: 'block', marginTop: 2, fontSize: T.sm, color: C.muted, lineHeight: 1.4 }}>{text.join(' · ')}</span>
        )}
      </span>
      {opens && <ChevronRight size={20} aria-hidden style={{ alignSelf: 'center' }} />}
    </>
  );
  const style: CSSProperties = { display: 'grid', gridTemplateColumns: opens ? '50px minmax(0, 1fr) auto' : '50px minmax(0, 1fr)', gap: 10, alignItems: 'start', padding: inset ? '10px 0' : '12px 0', minHeight: 48, color: C.ink, textDecoration: 'none', flex: 1, minWidth: 0, boxSizing: 'border-box' };
  return (
    <li className="dp-row" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, borderTop: first || inset ? 'none' : `1px solid ${C.divider}`, background: inset ? '#fff' : undefined, borderRadius: inset ? 12 : undefined, padding: inset ? '0 10px 0 12px' : 0, marginTop: inset && !first ? 6 : 0 }}>
      {item.action && onAction && !settling
        ? <button type="button" onClick={() => onAction(item.action!)} style={{ ...style, width: '100%', border: 'none', background: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'var(--font-primary)' }}>{body}</button>
        : item.href && !item.tickable && !settling ? <Link href={item.href} onClick={() => opensToDo(item) && onTick(item.id)} style={style}>{body}</Link> : <div style={style}>{body}</div>}
      {canAssign && <AssignBtn item={item} assign={assign!} />}
      {item.tickable ? <TickBtn item={item} done={settling} onTick={onTick} /> : settling && <DoneMark />}
      {edify && !settling && (
        <div style={{ flexBasis: '100%', padding: `0 0 ${open ? 12 : 10}px 60px`, marginTop: -6 }}>
          {why ? (
            <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} style={{ ...pill, cursor: 'pointer', border: 'none', fontFamily: 'var(--font-primary)' }}>
              <EdifyMark size={12} aria-hidden />{edify}
              <ChevronDown size={14} aria-hidden style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
            </button>
          ) : <EdifyPill text={edify} />}
          {open && why && (
            <div style={{ marginTop: 8, padding: '12px 14px', borderRadius: 12, background: theme.edifyCard }}>
              <p style={{ margin: 0, fontSize: T.sm, lineHeight: 1.5 }}>{why}</p>
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <button type="button" onClick={() => setOpen(false)} style={{ ...primaryBtn, minHeight: 40 }}>Keep it</button>
                <button type="button" onClick={() => { onUndo(mark.changeId); setOpen(false); }} style={{ ...primaryBtn, minHeight: 40, background: '#fff', color: C.ink, border: `1.5px solid ${C.ink}` }}>Undo</button>
              </div>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

const jobs = (n: number) => `${n} ${n === 1 ? 'job' : 'jobs'}`;

function handoverLine(after: PlanItem[]): string {
  const shop = after.filter(i => !i.assignedTo);
  const managed = shop.filter(i => i.needsManager).length;
  const given = [...new Set(after.map(i => i.assignedTo).filter((w): w is string => !!w))]
    .map(w => `${after.filter(i => i.assignedTo === w).length} to ${w}`);
  return [
    shop.length ? `${jobs(shop.length)} ${shop.length === 1 ? 'stays' : 'stay'} with the shop${managed ? `, ${managed} ${managed === 1 ? 'needs' : 'need'} a manager` : ''}.` : '',
    given.length ? `You've given ${listOf(given)}.` : '',
  ].filter(Boolean).join(' ');
}

function ThenCard({ title, items, after, shiftEnd, plan, now, wide, me, onTick, onUndo, onAction, assign }: {
  title?: string; items: PlanItem[]; after: PlanItem[]; shiftEnd: number | null; plan: Plan; now: number; wide: boolean; me: string;
  onTick: (id: string) => void; onUndo: (id: string) => void; onAction: OnAction; assign?: Assign;
}) {
  const rowProps = { me, onTick, onAction, assign };
  const [showAfter, setShowAfter] = useState(false);
  const rush: Rush | undefined = plan.rushes.find(r => r.to > now && (shiftEnd === null || r.from < shiftEnd));
  const before = rush ? items.filter(i => i.at < rush.from) : items;
  const inside = rush ? items.filter(i => i.at >= rush.from && i.at < rush.to) : [];
  const later = rush ? items.filter(i => i.at >= rush.to) : [];
  const limit = wide ? 5 : 4;
  const moves = rush ? plan.log.find(l => l.id === 'plan')?.changes.filter(c => c.text.endsWith(`before the ${rush.label.toLowerCase()}`)) ?? [] : [];
  const standing = moves.filter(c => !c.undone);
  const afterShift = shiftEnd !== null && after.length > 0;

  return (
    <>
      {before.length > 0 && (
        <Section label={title ?? (rush ? `Before the ${lower(rush.label)}` : 'Rest of your shift')}>
          <RowCard items={before} limit={limit} rowProps={rowProps} />
        </Section>
      )}
      {rush && (
        <div style={{ background: C.goldTint, borderRadius: 16, padding: '12px 14px' }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <span aria-hidden style={{ width: 32, height: 32, flex: 'none', borderRadius: '50%', background: C.gold, color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Coffee size={16} /></span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <h2 style={{ ...h2, fontSize: 15 }}>{rush.from > now ? `${hm(rush.from)} to ${hm(rush.to)} · ${rush.label}` : `${rush.label} until ${hm(rush.to)}`}</h2>
              <p style={{ margin: '2px 0 0', fontSize: T.sm, lineHeight: 1.45 }}>
                {standing.length
                  ? `Kept clear for the till. Edify moved ${lower(count(standing.length, 'job'))} to ${hm(rush.from - 15)}.`
                  : moves.length ? `You put ${lower(count(moves.length, 'job'))} back in the rush.`
                    : inside.some(i => i.fixed) ? `Kept clear for the till, apart from ${lower(count(inside.length, 'job'))} that can't move.` : 'Kept clear for the till.'}
              </p>
            </div>
            {moves.length > 0 && <UndoBtn undone={!standing.length} label={`Edify's moves out of the ${lower(rush.label)}`} onClick={() => (standing.length ? standing : moves).forEach(c => onUndo(c.id))} />}
          </div>
          {inside.length > 0 && <ol style={{ ...listReset, marginTop: 10 }}>{inside.map((i, k) => <Row key={i.id} item={i} first={k === 0} inset {...rowProps} />)}</ol>}
        </div>
      )}
      {later.length > 0 && (
        <Section label={rush ? `After the ${lower(rush.label)}` : 'Later'}>
          <RowCard items={later} limit={limit} rowProps={rowProps} />
        </Section>
      )}
      {afterShift && (
        <Card style={{ padding: '2px 16px' }}>
          <button type="button" aria-expanded={showAfter} onClick={() => setShowAfter(s => !s)} style={{ ...rowBtn, fontSize: 15, fontWeight: 500, lineHeight: 1.4, minHeight: 52 }}>
            <span>
              <strong style={{ fontWeight: 700 }}>{`After you leave at ${hm(shiftEnd!)}: `}</strong>
              {handoverLine(after)}
            </span>
            {showAfter ? <ChevronUp size={18} aria-hidden style={{ flex: 'none' }} /> : <ChevronDown size={18} aria-hidden style={{ flex: 'none' }} />}
          </button>
          {showAfter && (
            <>
              <p style={{ margin: '0 0 2px', fontSize: T.sm, lineHeight: 1.45, color: C.muted }}>
                {assign ? 'Whoever is on can do these. Give one to someone if you want it to be theirs.' : 'Whoever is on can do these.'}
              </p>
              <ol style={{ ...listReset, marginBottom: 6 }}>{after.map((i, k) => <Row key={i.id} item={i} first={k === 0} {...rowProps} />)}</ol>
            </>
          )}
        </Card>
      )}
    </>
  );
}

type RowProps = { me: string; onTick: (id: string) => void; onAction: OnAction; assign?: Assign };

function Section({ label, right, children }: { label: string; right?: string; children: ReactNode }) {
  return (
    <section aria-label={label}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, margin: '6px 2px 8px' }}>
        <h2 style={{ ...h2, fontSize: 15 }}>{label}</h2>
        {right && <span style={{ fontSize: T.sm, color: C.muted }}>{right}</span>}
      </div>
      {children}
    </section>
  );
}

function RowCard({ items, limit, rowProps }: { items: PlanItem[]; limit?: number; rowProps: RowProps }) {
  const [all, setAll] = useState(false);
  const shown = all || !limit ? items : items.slice(0, limit);
  const hidden = items.length - shown.length;
  return (
    <Card style={{ padding: '2px 16px' }}>
      <ol style={{ ...listReset, margin: 0 }}>{shown.map((i, k) => <Row key={i.id} item={i} first={k === 0} {...rowProps} />)}</ol>
      {(hidden > 0 || all) && (
        <button type="button" aria-expanded={all} onClick={() => setAll(a => !a)} style={{ ...textBtn, minHeight: 44, borderTop: `1px solid ${C.divider}`, width: '100%' }}>{all ? 'Show fewer' : `Show ${hidden} more`}</button>
      )}
    </Card>
  );
}

/** Handover jobs, folded away: one GM runs the day, but they're here if someone takes over. */
function HandoverOption({ items, rowProps }: { items: PlanItem[]; rowProps: RowProps }) {
  const [open, setOpen] = useState(false);
  return (
    <Card style={{ padding: '2px 16px' }}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} style={{ ...rowBtn, fontSize: 15, fontWeight: 500, lineHeight: 1.4, minHeight: 52 }}>
        <span>
          <strong style={{ fontWeight: 700 }}>Handing over to another manager? </strong>
          {`${jobs(items.length)} for the handover.`}
        </span>
        {open ? <ChevronUp size={18} aria-hidden style={{ flex: 'none' }} /> : <ChevronDown size={18} aria-hidden style={{ flex: 'none' }} />}
      </button>
      {open && (
        <>
          <p style={{ margin: '0 0 2px', fontSize: T.sm, lineHeight: 1.45, color: C.muted }}>{"Only if someone takes over from you. If you're on until close, the close covers these."}</p>
          <ol style={{ ...listReset, marginBottom: 6 }}>{items.map((i, k) => <Row key={i.id} item={i} first={k === 0} {...rowProps} />)}</ol>
        </>
      )}
    </Card>
  );
}

function HandingCard({ items, lead, me, onTick, onAction, assign }: { items: PlanItem[]; lead: string; me: string; onTick: (id: string) => void; onAction: OnAction; assign?: Assign }) {
  const [all, setAll] = useState(false);
  const rowProps = { me, onTick, onAction, assign };
  const shown = all ? items : items.slice(0, 4);
  return (
    <Card style={{ padding: '14px 16px 6px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <h2 style={h2}>{`Handing to ${lead}`}</h2>
        <span style={{ fontSize: T.sm, color: C.muted }}>{jobs(items.length)}</span>
      </div>
      <ol style={listReset}>{shown.map((i, k) => <Row key={i.id} item={i} first={k === 0} {...rowProps} />)}</ol>
      {items.length > 4 && (
        <button type="button" aria-expanded={all} onClick={() => setAll(a => !a)} style={{ ...textBtn, minHeight: 44 }}>{all ? 'Show fewer' : `Show ${items.length - 4} more`}</button>
      )}
    </Card>
  );
}

function ShiftCard({ done, total, order }: { done: number; total: number; order?: PlanItem }) {
  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <h2 style={h2}>Your shift</h2>
        <span style={{ fontSize: T.sm, fontWeight: 700 }}>{`${done} of ${total} done`}</span>
      </div>
      <div role="img" aria-label={`${done} of ${total} done`} style={{ height: 8, borderRadius: 4, background: C.edifyTint, marginTop: 10, overflow: 'hidden' }}>
        <span style={{ display: 'block', height: '100%', width: `${total ? (done / total) * 100 : 0}%`, background: C.ink, borderRadius: 4 }} />
      </div>
      {order?.state === 'done' && (
        <p style={{ margin: '10px 0 0', fontSize: T.sm, display: 'flex', gap: 6, alignItems: 'center' }}>
          <Check size={16} aria-hidden /> {`Tomorrow's order sent${order.doneText ? ` at ${order.doneText.replace('Sent ', '').replace('Checked ', '')}` : ''}`}
        </p>
      )}
    </Card>
  );
}

/** After the shift: what's still open went to whoever has the shop, and Priya can still pick one up. */
function LeftCard({ items, lead, now, me, onTick, onAction, assign }: { items: PlanItem[]; lead: string | null; now: number; me: string; onTick: (id: string) => void; onAction: OnAction; assign?: Assign }) {
  const [open, setOpen] = useState(false);
  const late = items.filter(i => i.state === 'late').length;
  return (
    <Card style={{ padding: '6px 16px' }}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} style={{ ...rowBtn, fontSize: T.md }}>
        <span>
          <strong style={{ display: 'block' }}>{lead ? `${jobs(items.length)} went to ${lead}` : `${jobs(items.length)} still open`}</strong>
          <span style={{ fontSize: T.sm, fontWeight: 400, color: C.muted }}>{`${late ? `${late} late. ` : ''}Still here? You can pick one up.`}</span>
        </span>
        {open ? <ChevronUp size={18} aria-hidden style={{ flex: 'none' }} /> : <ChevronDown size={18} aria-hidden style={{ flex: 'none' }} />}
      </button>
      {open && (
        <ol style={{ ...listReset, marginBottom: 6 }}>
          {items.map((i, k) => <Row key={i.id} item={{ ...i, title: i.state === 'late' ? `${i.title} · ${span(now - (i.due ?? i.at))} late` : i.title }} first={k === 0} me={me} onTick={onTick} onAction={onAction} assign={assign} />)}
        </ol>
      )}
    </Card>
  );
}

/** The day's record as a conversation: what happened, then what Edify did about it, each change undoable. */
type TodayEntry = { id: string; at: number; by: 'edify' | 'shop'; node: ReactNode };

function todayEntries(log: ChangeGroup[], onUndo: (id: string) => void, border: string): TodayEntry[] {
  const changes = (g: ChangeGroup) => g.changes.length > 0 && (
    <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
      {g.changes.map(c => (
        <li key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px 8px 12px', borderRadius: 12, background: c.undone ? 'transparent' : '#fff', border: c.undone ? `1.5px dashed ${C.muted}` : `1px solid ${border}`, fontSize: T.sm, lineHeight: 1.4 }}>
          <span style={{ flex: 1, minWidth: 0 }}>{c.text.replace(/^Added: /, 'Added ')}{c.undone && <span style={{ color: C.muted }}> · Undone</span>}</span>
          <UndoBtn undone={c.undone} label={c.text} onClick={() => onUndo(c.id)} />
        </li>
      ))}
    </ul>
  );
  const edify = (g: ChangeGroup, text: string) => (
    <>
      <p style={{ margin: 0, fontSize: 15, lineHeight: 1.45 }}>{text}</p>
      {changes(g)}
    </>
  );
  const made = (g: ChangeGroup) => lower(count(g.changes.length, 'change'));
  return log.flatMap(g => {
    if (g.id === 'plan') return [{ id: g.id, at: g.at, by: 'edify' as const, node: edify(g, `Edify planned your day${g.changes.length ? ` and made ${made(g)}` : ''}.`) }];
    const event = { id: `${g.id}:event`, at: g.at, by: 'shop' as const, node: <p style={{ margin: 0, fontSize: 15, fontWeight: 700, lineHeight: 1.45 }}>{`${g.trigger}.`}</p> };
    return g.changes.length ? [event, { id: g.id, at: g.at, by: 'edify' as const, node: edify(g, `So Edify made ${made(g)}.`) }] : [event];
  });
}

/** The day so far as a timeline: what happened in the shop, and what Edify did about it. */
function TodayThread({ log, onUndo, last, now }: { log: ChangeGroup[]; onUndo: (id: string) => void; last?: number; now?: number }) {
  const theme = useContext(Theme);
  const [all, setAll] = useState(false);
  const entries = todayEntries(log, onUndo, theme.border);
  const shown = last && !all ? entries.slice(-last) : entries;
  const earlier = entries.length - shown.length;
  const rail = (k: number) => k < shown.length - 1 || now !== undefined;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {(earlier > 0 || (all && last)) && (
        <button type="button" aria-expanded={all} onClick={() => setAll(a => !a)} style={{ ...textBtn, padding: 0, minHeight: 32, fontWeight: 700, textDecoration: 'underline', alignSelf: 'flex-start' }}>{all ? 'Show less' : `Show ${earlier} earlier`}</button>
      )}
      <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {shown.map((e, k) => (
          <li key={e.id} style={{ display: 'grid', gridTemplateColumns: '42px 22px minmax(0, 1fr)', columnGap: 6, paddingBottom: rail(k) ? 18 : 0 }}>
            <span style={{ fontSize: T.sm, fontWeight: 700, lineHeight: '22px', fontVariantNumeric: 'tabular-nums' }}>{hm(e.at)}</span>
            <span aria-hidden style={{ position: 'relative', display: 'flex', justifyContent: 'center', paddingTop: 4 }}>
              {rail(k) && <span style={{ position: 'absolute', top: 22, bottom: -18, left: 10, width: 2, borderRadius: 1, background: theme.border }} />}
              {e.by === 'edify'
                ? <span style={{ width: 22, height: 22, marginTop: -4, borderRadius: '50%', background: theme.edifyCard, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><EdifyMark size={12} /></span>
                : <span style={{ width: 10, height: 10, marginTop: 2, borderRadius: '50%', background: C.gold }} />}
            </span>
            <div style={{ minWidth: 0 }}>{e.node}</div>
          </li>
        ))}
        {now !== undefined && (
          <li style={{ display: 'grid', gridTemplateColumns: '42px 22px minmax(0, 1fr)', columnGap: 6 }}>
            <span style={{ fontSize: T.sm, fontWeight: 700, lineHeight: '22px', fontVariantNumeric: 'tabular-nums' }}>{hm(now)}</span>
            <span aria-hidden style={{ display: 'flex', justifyContent: 'center', paddingTop: 6 }}><span style={{ width: 10, height: 10, borderRadius: '50%', border: `2px solid ${C.ink}`, background: theme.page }} /></span>
            <span style={{ fontSize: T.sm, fontWeight: 600, lineHeight: '22px', color: C.muted }}>Now</span>
          </li>
        )}
      </ol>
    </div>
  );
}

function SalesCard({ plan, siteId, now, bars, wide }: { plan: Plan; siteId: string; now: number; bars: { hour: number; value: number }[]; wide: boolean }) {
  const factor = (hour: number) => hourFactor(siteId, plan, hour);
  const sold = bars.reduce((s, b) => s + b.value * factor(b.hour) * Math.min(1, Math.max(0, (now - b.hour * 60) / 60)), 0);
  const max = Math.max(...bars.map(b => b.value * Math.max(1, factor(b.hour))), 1);
  const peak = bars.reduce((a, b) => (b.value > a.value ? b : a), bars[0]);
  const peakAt = peak ? peak.hour * 60 : 0;
  const rush = plan.rushes.find(r => peakAt + 30 >= r.from && peakAt + 30 < r.to);
  const pace = Math.round(plan.pace);
  const vs = pace === 0 ? 'On plan' : `${Math.abs(pace)}% ${pace > 0 ? 'over' : 'under'} plan`;
  const value = { fontSize: T.lg, fontWeight: 700, lineHeight: 1.25 } as const;
  if (now < plan.open) {
    return (
      <Card>
        <div style={{ fontSize: T.sm, color: C.muted }}>Opens</div>
        <div style={value}>{hm(plan.open)}</div>
        <div style={{ fontSize: T.sm }}>{`Forecast ${gbp(bars.reduce((s, b) => s + b.value, 0))}`}</div>
      </Card>
    );
  }
  return (
    <Card>
      <div style={{ fontSize: T.sm, color: C.muted }}>Sales so far</div>
      <div style={value}>{gbp(sold)}</div>
      <div style={{ fontSize: T.sm, display: 'flex', alignItems: 'center', gap: 6 }}>
        {pace <= -3 && <AlertTriangle size={14} color={C.pink} aria-hidden />}
        {vs}
      </div>
      <div aria-hidden style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: wide ? 52 : 44, marginTop: 10 }}>
        {bars.map(b => {
          const past = (b.hour + 1) * 60 <= now;
          return <span key={b.hour} style={{ flex: 1, height: `${((past ? b.value * factor(b.hour) : b.value) / max) * 100}%`, borderRadius: 3, background: past ? C.ink : C.bars }} />;
        })}
      </div>
      <div aria-hidden style={{ display: 'flex', justifyContent: 'space-between', fontSize: T.xs, marginTop: 6, color: C.muted }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 9, height: 9, borderRadius: 2, background: C.ink }} />Sold</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 9, height: 9, borderRadius: 2, background: C.bars }} />Forecast</span>
      </div>
      {peak && (
        <div style={{ fontSize: T.sm, fontWeight: 700, marginTop: 8 }}>
          {`${rush ? rush.label.replace(/ rush$/, '') : 'Busiest'} peak ${peakAt + 60 <= now ? 'was' : 'at'} ${hm(peakAt)}`}
        </div>
      )}
      <p style={srOnly}>{`Sold ${gbp(sold)} so far, ${vs.toLowerCase()}. Busiest hour ${hm(peakAt)}.`}</p>
    </Card>
  );
}

type SalesNow = { sold: number; soFar: number; total: number; peakAt: number; pace: number };

/** Sales so far against what the forecast said by now, and the day's forecast. */
function salesNow(plan: Plan, siteId: string, now: number, bars: { hour: number; value: number }[]): SalesNow {
  const through = (b: { hour: number }) => Math.min(1, Math.max(0, (now - b.hour * 60) / 60));
  const peak = bars.reduce((a, b) => (b.value > a.value ? b : a), bars[0]);
  return {
    sold: bars.reduce((s, b) => s + b.value * hourFactor(siteId, plan, b.hour) * through(b), 0),
    soFar: bars.reduce((s, b) => s + b.value * through(b), 0),
    total: bars.reduce((s, b) => s + b.value, 0),
    peakAt: peak ? peak.hour * 60 : 0,
    pace: Math.round(plan.pace),
  };
}

/** The top of the cards layout: how the day is trading, which a GM can't get from anywhere else at a glance. */
function PulseCard({ plan, now, sales, bars, siteId }: { plan: Plan; now: number; sales: SalesNow; bars: { hour: number; value: number }[]; siteId: string }) {
  const before = now < plan.open;
  const max = Math.max(...bars.map(b => b.value * Math.max(1, hourFactor(siteId, plan, b.hour))), 1);
  const vs = sales.pace === 0 ? 'On forecast' : `${Math.abs(sales.pace)}% ${sales.pace > 0 ? 'ahead of' : 'behind'} forecast`;
  return (
    <Card style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 16px' }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: T.sm, color: C.muted }}>{before ? 'Forecast today' : 'Sales so far'}</div>
        <div style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.2, fontVariantNumeric: 'tabular-nums' }}>{gbp(before ? sales.total : sales.sold)}</div>
        <div style={{ fontSize: T.sm, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
          {before ? `Busiest around ${hm(sales.peakAt)}` : (
            <>
              {sales.pace <= -3 ? <AlertTriangle size={14} color={C.pink} aria-hidden /> : <TrendingUp size={14} aria-hidden />}
              {vs}
            </>
          )}
        </div>
      </div>
      <div aria-hidden style={{ width: 118, flex: 'none', display: 'flex', alignItems: 'flex-end', gap: 2, height: 52 }}>
        {bars.map(b => {
          const past = (b.hour + 1) * 60 <= now;
          return <span key={b.hour} style={{ flex: 1, height: `${((past ? b.value * hourFactor(siteId, plan, b.hour) : b.value) / max) * 100}%`, borderRadius: 2, background: past ? C.ink : C.bars }} />;
        })}
      </div>
    </Card>
  );
}

const ATTENTION: Record<DeliveryStatus, number> = { short: 0, missing: 1, due: 2, late: 3, arrived: 4 };

function DeliveriesCard({ drops }: { drops: Drop[] }) {
  const inN = drops.filter(x => x.status !== 'due' && x.status !== 'missing').length;
  const shown = [...drops].sort((a, b) => ATTENTION[a.status] - ATTENTION[b.status]).slice(0, 3).sort((a, b) => drops.indexOf(a) - drops.indexOf(b));
  const nameOf = (x: Drop) => (/Hub run/.test(x.d.what) ? x.d.what : x.d.from);
  const row = (x: Drop) => {
    const n = nameOf(x);
    const problem = <AlertTriangle size={16} color={C.pink} aria-label="Problem" />;
    switch (x.status) {
      case 'short': return { icon: problem, name: n, rest: 'came short' };
      case 'missing': return { icon: problem, name: n, rest: `hasn't come. Edify chased ${x.d.from}` };
      case 'late': return { icon: <Check size={16} aria-hidden />, name: n, rest: 'came late' };
      case 'arrived': return { icon: <Check size={16} aria-hidden />, name: n, rest: 'in full' };
      default: return { icon: <Clock size={16} color={C.muted} aria-hidden />, name: n, rest: `due ${x.d.window[0]}` };
    }
  };
  return (
    <Card>
      <div style={{ fontSize: T.sm, color: C.muted }}>Deliveries</div>
      {drops.length ? (
        <>
          <div style={{ fontSize: T.lg, fontWeight: 700, lineHeight: 1.25 }}>{`${inN} of ${drops.length} in`}</div>
          <ul style={{ margin: '8px 0 0', padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {shown.map(x => {
              const r = row(x);
              return (
                <li key={x.d.id} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: T.sm, lineHeight: 1.4 }}>
                  <span style={{ flex: 'none', display: 'inline-flex', marginTop: 1 }}>{r.icon}</span>
                  <span><strong>{r.name}</strong> {r.rest}</span>
                </li>
              );
            })}
          </ul>
          <Link href="/receive" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, minHeight: 40, marginTop: 4, fontSize: T.sm, fontWeight: 700, color: C.ink, textDecoration: 'none' }}>
            See deliveries <ChevronRight size={16} aria-hidden />
          </Link>
        </>
      ) : (
        <div style={{ fontSize: T.sm, marginTop: 4 }}>None today</div>
      )}
    </Card>
  );
}

type FridgeFlow = { phase: 'listening' | 'readings'; heard: string; readings: Reading[] };
type FridgeHero = { flow: FridgeFlow | null; now: number; onSay: () => void; onSave: (r: Reading[]) => void; onEdit: (r: Reading[]) => void; onCancel: () => void };

const whiteBtn: CSSProperties = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, padding: '0 22px', borderRadius: 100,
  border: 'none', background: '#fff', color: C.ink, fontSize: T.md, fontWeight: 700, fontFamily: 'var(--font-primary)', cursor: 'pointer',
};

/** The fridge check takes its readings on the job itself: say them, see what Edify heard, save. */
function FridgeOnHero({ f, wide }: { f: FridgeHero; wide: boolean }) {
  const [editing, setEditing] = useState<string | null>(null);
  if (!f.flow) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', marginTop: 16 }}>
        <button type="button" onClick={f.onSay} style={{ ...whiteBtn, width: wide ? 'auto' : '100%' }}><Mic size={18} aria-hidden /> Say the temps</button>
        <span style={{ fontSize: T.sm, color: C.onInk }}>Or type them into Ask Edify.</span>
      </div>
    );
  }
  if (f.flow.phase === 'listening') {
    return (
      <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 16, fontSize: 15, fontWeight: 600 }}>
        <span aria-hidden style={{ display: 'inline-flex', gap: 3 }}>
          {[0, 1, 2, 3].map(i => <span key={i} className="dp-listen" style={{ width: 4, height: 16, borderRadius: 2, background: C.onInk, animationDelay: `${i * 0.12}s` }} />)}
        </span>
        Listening…
      </div>
    );
  }
  const { readings, heard } = f.flow;
  const over = readings.filter(r => r.temp > FRIDGE_LIMIT);
  return (
    <div style={{ marginTop: 14 }}>
      <p style={{ margin: 0, fontSize: T.md, fontStyle: 'italic', lineHeight: 1.45 }}>&ldquo;{heard.replace(/^Fridge temps\.\s*/i, '')}&rdquo;</p>
      <ul aria-label="Readings, not saved yet" style={{ listStyle: 'none', margin: '12px 0 0', padding: 0, borderRadius: 12, overflow: 'hidden', background: 'rgba(255,255,255,0.08)', maxWidth: wide ? 460 : undefined }}>
        {readings.map((r, i) => {
          const hot = r.temp > FRIDGE_LIMIT;
          return (
            <li key={r.name} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, padding: '0 8px 0 14px', borderTop: i ? '1px solid rgba(255,255,255,0.14)' : 'none', fontSize: 15 }}>
              <span style={{ flex: 1 }}>{r.name}</span>
              {hot && <AlertTriangle size={16} color={C.pink} aria-label="Too warm" />}
              {editing === r.name ? (
                <input
                  type="number" step="0.1" autoFocus defaultValue={r.temp} aria-label={`${r.name} temperature in °C`}
                  onBlur={e => { const v = Number(e.target.value); if (!Number.isNaN(v)) f.onEdit(readings.map(x => (x.name === r.name ? { ...x, temp: v } : x))); setEditing(null); }}
                  onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
                  style={{ width: 64, fontSize: 16, padding: '4px 8px', borderRadius: 8, border: 'none', fontFamily: 'var(--font-primary)', color: C.ink }}
                />
              ) : <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{`${r.temp}°C`}</strong>}
              {editing !== r.name && (
                <button type="button" onClick={() => setEditing(r.name)} aria-label={`Edit ${r.name}`} style={{ ...textBtn, color: '#fff', padding: '8px 6px', fontWeight: 700, textDecoration: 'underline' }}>Edit</button>
              )}
            </li>
          );
        })}
      </ul>
      <p style={{ margin: '10px 0 0', display: 'flex', gap: 7, alignItems: 'flex-start', fontSize: T.sm, lineHeight: 1.45, color: C.onInk }}>
        <EdifyMark size={14} aria-hidden style={{ marginTop: 2, flex: 'none' }} />
        {over.length
          ? `${listOf(over.map(r => r.name))} ${over.length === 1 ? 'is' : 'are'} over ${FRIDGE_LIMIT}°C. When you save, Edify adds a recheck at ${hm(recheckFor(f.now))} and tells Leah if it's still over.`
          : 'All in range.'}
      </p>
      <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap', alignItems: 'center' }}>
        <button type="button" onClick={() => f.onSave(readings)} style={whiteBtn}>Save readings</button>
        <button type="button" onClick={f.onSay} style={{ ...whiteBtn, background: 'transparent', color: '#fff', border: '1.5px solid #fff' }}>Say it again</button>
        <button type="button" onClick={f.onCancel} style={{ ...textBtn, color: '#fff', padding: '12px 8px', fontSize: T.md, fontWeight: 700, textDecoration: 'underline' }}>Not now</button>
      </div>
    </div>
  );
}

/** The navy card for the job to do now. `compact` is the feed's smaller version: the type, the title, one line of why and the button. */
function HeroCard({ item, now, isNow, wide, onTick, onUndo, onAction, fridge, compact, type, because }: { item: PlanItem; now: number; isNow: boolean; me: string; wide: boolean; onTick: (id: string) => void; onUndo: (id: string) => void; onAction: OnAction; fridge?: FridgeHero; compact?: boolean; type?: string; because?: string }) {
  const late = item.state === 'late';
  const due = item.due ?? item.at;
  const eyebrow = item.urgent
    ? `${item.from ? `From ${item.from} · ` : ''}Due ${hm(due)}`
    : late ? `Late · was due ${hm(due)}`
      : isNow ? (due - now > 60 ? `Any time before ${hm(due)}` : `Now · due ${hm(due)}`) : `Next · ${hm(item.at)}`;
  const with_ = [item.kind === 'added' ? 'Added by Edify' : addedOf(item), item.edifyPart, ...(item.planMeta ?? [])].filter(Boolean).join(' · ');
  const [done, total] = (item.progress ?? '').split(' of ').map(Number);
  const cta: CSSProperties = {
    display: 'inline-flex', alignItems: 'center', justifyContent: wide || compact ? 'flex-start' : 'space-between', gap: 14, minHeight: compact ? 40 : 48, padding: compact ? '0 6px 0 16px' : '0 8px 0 20px', marginTop: compact ? 12 : 16,
    width: wide || compact ? 'auto' : '100%', boxSizing: 'border-box', borderRadius: 100, border: 'none', background: '#fff', color: C.ink, fontSize: compact ? T.sm : T.md, fontWeight: 700,
    fontFamily: 'var(--font-primary)', textDecoration: 'none', cursor: 'pointer',
  };
  const why = because ?? item.marks[0]?.text ?? item.detail;
  return (
    <section aria-label={`${isNow ? 'Do this now' : 'Next'}: ${item.title}`} style={{ background: C.ink, color: '#fff', borderRadius: compact ? 18 : 20, padding: compact ? '14px 16px' : wide ? '20px 22px' : '18px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: compact ? T.xs : T.sm, fontWeight: 600, color: late || item.urgent ? C.pinkTint : C.onInk }}>
        {late || item.urgent ? <AlertTriangle size={compact ? 14 : 16} color={C.pink} aria-hidden /> : <Clock size={compact ? 14 : 16} aria-hidden />}
        {type ? `${type} · ${eyebrow}` : eyebrow}
      </div>
      <h2 style={{ margin: compact ? '4px 0 0' : '8px 0 0', fontSize: compact ? 18 : 22, lineHeight: 1.25, fontWeight: 800 }}>{item.title}</h2>
      {compact && why && <p style={{ margin: '4px 0 0', fontSize: T.sm, lineHeight: 1.4, color: C.onInk, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{why}</p>}
      {!compact && with_ && <p style={{ margin: '4px 0 0', fontSize: T.sm, color: C.onInk }}>{with_}</p>}
      {!compact && (item.detail || fridge) && <p style={{ margin: '6px 0 0', fontSize: T.md, lineHeight: 1.5, maxWidth: 560 }}>{item.detail ?? `Walk-in, bar fridge and grab and go. The limit is ${FRIDGE_LIMIT}°C.`}</p>}
      {!compact && total > 1 && (
        <div role="img" aria-label={`${done} of ${total} done`} style={{ display: 'flex', gap: 4, marginTop: 14, maxWidth: wide ? 320 : undefined }}>
          {Array.from({ length: total }, (_, k) => <span key={k} style={{ flex: 1, height: 5, borderRadius: 3, background: k < done ? '#fff' : 'rgba(255,255,255,0.25)' }} />)}
        </div>
      )}
      {!compact && item.marks.map(m => (
        <p key={m.changeId} style={{ margin: '12px 0 0', fontSize: T.sm, color: C.onInk, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><EdifyMark size={12} aria-hidden />{m.text}</span>
          <UndoBtn label={m.text} onClick={() => onUndo(m.changeId)} onInk />
        </p>
      ))}
      {fridge ? <FridgeOnHero f={fridge} wide={wide} /> : item.tickable ? (
        <button type="button" onClick={() => onTick(item.id)} style={cta}>Done <ArrowDot icon="check" /></button>
      ) : item.action && item.cta ? (
        <button type="button" onClick={() => onAction(item.action!)} style={cta}>{item.cta} <ArrowDot /></button>
      ) : item.href && item.cta ? (
        <Link href={item.href} onClick={() => opensToDo(item) && onTick(item.id)} style={cta}>{item.cta} <ArrowDot /></Link>
      ) : null}
      {late && <p style={srOnly}>{`Late by ${span(now - due)}`}</p>}
    </section>
  );
}

function RecallCard({ item, wide }: { item: PlanItem; wide: boolean }) {
  const brief = item.recall ?? { product: RECALL.product, lot: `batch ${RECALL.batch}`, steps: RECALL.steps };
  return (
    <section aria-label={`Recall: ${brief.product}, ${brief.lot}`} style={{ background: '#fff', color: C.ink, border: `2px solid ${C.pink}`, borderRadius: 20, padding: wide ? '18px 20px' : '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: T.sm, fontWeight: 600 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: C.pinkTint, borderRadius: 100, padding: '4px 12px', fontWeight: 700 }}>
          <AlertTriangle size={15} color={C.pink} aria-hidden /> Recall
        </span>
        <span style={{ color: C.muted }}>{`From Leah · ${hm(item.sentAt ?? item.at)}`}</span>
      </div>
      <h2 style={{ margin: '12px 0 0', fontSize: 22, lineHeight: 1.25, fontWeight: 800 }}>{`Stop using ${brief.product}, ${brief.lot}`}</h2>
      <p style={{ margin: '6px 0 0', fontSize: T.md, lineHeight: 1.5 }}>{`${(item.detail ?? RECALL.why).split('. ')[0].replace(/\.$/, '')}. ${count(brief.steps.length, 'step')}, about 10 minutes.`}</p>
      <ol style={{ margin: '12px 0 0', padding: 0, listStyle: 'none' }}>
        {brief.steps.map((s, k) => (
          <li key={s} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '10px 0', borderTop: `1px solid ${C.divider}`, fontSize: T.md }}>
            <span aria-hidden style={{ width: 26, height: 26, flex: 'none', borderRadius: '50%', border: `2px solid ${C.pink}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: T.xs, fontWeight: 700 }}>{k + 1}</span>
            {s}
          </li>
        ))}
      </ol>
      {item.href && (
        <Link href={item.href} style={{ ...primaryBtn, minHeight: 48, fontSize: T.md, width: wide ? 'auto' : '100%', boxSizing: 'border-box', marginTop: 14 }}>
          {item.cta === 'Continue' ? 'Continue recall' : 'Start recall'} <ArrowRight size={18} aria-hidden />
        </Link>
      )}
      <p style={{ margin: '10px 0 0', fontSize: T.sm, color: C.muted, textAlign: wide ? 'left' : 'center' }}>{`Leah sees when each shop is done${item.due !== undefined ? `. Due by ${hm(item.due)}` : ''}.`}</p>
    </section>
  );
}

function LateCard({ items, now, onTick }: { items: PlanItem[]; now: number; onTick: (id: string) => void }) {
  return (
    <section aria-labelledby="dp-late" style={{ background: '#fff', borderRadius: 16, border: `1.5px solid ${C.pinkTint}`, overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 16px', background: C.pinkWash }}>
        <AlertTriangle size={18} color={C.pink} aria-hidden />
        <h2 id="dp-late" style={{ ...h2, flex: 1 }}>{items.length === 1 ? 'Running late' : `${count(items.length, 'job')} running late`}</h2>
      </div>
      <ol style={{ margin: 0, padding: '0 16px', listStyle: 'none' }}>
        {items.map((i, k) => {
          const due = i.due ?? i.at;
          const when = due < 0 ? `Was due yesterday at ${hm(due)}` : `${span(now - due)} late · was due ${hm(due)}`;
          const label = /fridge temp/i.test(i.title) ? 'Log now' : i.cta ?? 'Open';
          return (
            <li key={i.id} className="dp-row" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', borderTop: k ? `1px solid ${C.divider}` : 'none' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: T.md, fontWeight: 600, lineHeight: 1.35 }}>{i.title}</div>
                <div style={{ fontSize: T.sm, color: C.muted }}>{when}</div>
              </div>
              {i.tickable
                ? <button type="button" onClick={() => onTick(i.id)} style={primaryBtn} aria-label={`Mark done: ${i.title}`}>Done</button>
                : i.href ? <Link href={i.href} onClick={() => opensToDo(i) && onTick(i.id)} style={primaryBtn} aria-label={`${label}: ${i.title}`}>{label}</Link> : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
