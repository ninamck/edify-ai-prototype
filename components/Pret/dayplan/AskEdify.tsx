'use client';

import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { AlertTriangle, ArrowRight, Camera, History, Mic, Plus, X } from 'lucide-react';
import EdifyMark from '@/components/EdifyMark/EdifyMark';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { FRIDGE_LIMIT, hm, type Reading } from './planner';
import { newChatId, saveChat, useSavedChats, type ChatMessage, type SavedChat } from './chatHistory';
import { HOLD_CSS, HoldOverlay, RecordingRow, useHoldToTalk } from './HoldToTalk';

/**
 * Ask Edify on the shop's day plan. The answers are scripted for the demo:
 * fridge temperatures by voice, why Edify moved the order, what came short
 * and starting the count. Anything else says what the demo can answer.
 */

export const NAVY = '#14206B';
export const LAVENDER = '#EEF1FB';
export const PALE = '#A9BDF2';
const ink = NAVY;

export type Short = { from: string; items: number; at: string; lines: string[] };
export type OrderMove = { changeId: string; from: number; to: number; undone: boolean; rush: { label: string; from: number; to: number } };
export type Bar = { hour: number; value: number };

export type AskContext = {
  now: number;
  fridge: { due: number } | null;
  order: OrderMove | null;
  shorts: Short[];
  count: { title: string; lines?: number; href?: string } | null;
  bars: Bar[];
  suggestions: string[];
  /** How today is trading against the forecast, in a sentence. */
  sales?: string;
  /** Jobs still to do before the shift ends, in time order. */
  left?: { at: number; title: string }[];
};

/** `draft` opens with the words already in the box, `chat` reopens a past conversation, `browse` opens on the list of them. */
export type AskStart = { text: string; voice?: boolean; draft?: string; chat?: string; browse?: boolean };

type Message = ChatMessage;

export const FRIDGE_VOICE = 'Fridge temps. Walk-in three, bar fridge four, grab and go nine.';

const NUMBERS: Record<string, number> = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const FRIDGES: [RegExp, string][] = [[/walk[- ]?in/, 'Walk-in'], [/bar(?: fridge)?/, 'Bar fridge'], [/grab (?:and|&) go|grab/, 'Grab and go']];

/** "walk-in three, grab and go 7.5" into readings. */
export function readingsIn(text: string): Reading[] {
  const t = text.toLowerCase();
  const out: Reading[] = [];
  for (const [re, name] of FRIDGES) {
    const m = t.match(new RegExp(`(?:${re.source})\\s*(?:is|at|reads)?\\s*(\\d+(?:\\.\\d)?|${Object.keys(NUMBERS).join('|')})`));
    if (m) out.push({ name, temp: m[1] in NUMBERS ? NUMBERS[m[1]] : Number(m[1]) });
  }
  return out;
}

function topic(text: string): Message & { role: 'edify' } {
  const t = text.toLowerCase();
  if (/photo/.test(t)) return { role: 'edify', kind: 'photo' };
  if (/fridge|temp/.test(t)) return { role: 'edify', kind: 'fridge' };
  if (/order/.test(t) && /mov|why|when/.test(t)) return { role: 'edify', kind: 'why' };
  if (/short|missing|came/.test(t)) return { role: 'edify', kind: 'short' };
  if (/count/.test(t)) return { role: 'edify', kind: 'count' };
  if (/sales|forecast|trading|takings/.test(t)) return { role: 'edify', kind: 'sales' };
  if (/left|still to do|rest of (the|my) day/.test(t)) return { role: 'edify', kind: 'left' };
  return { role: 'edify', kind: 'fallback' };
}

export const recheckFor = (now: number) => Math.ceil((now + 25) / 5) * 5;

export default function AskEdify({ start, ctx, wide, embedded, full, siteId, day, history, onClose, onSaveFridge, onUndo, onToast }: {
  start: AskStart;
  /** On a wide screen it sits beside the day plan, not as a sheet over it. */
  wide?: boolean;
  /** Fills a column it's placed in, under `history`, instead of being its own panel. */
  embedded?: boolean;
  /** Fills the space it's given, with past conversations down the side. Needs `siteId` and `day`. */
  full?: boolean;
  /** With these, the conversation is kept so it can be reopened later. */
  siteId?: string;
  day?: string;
  history?: ReactNode;
  ctx: AskContext;
  onClose: () => void;
  onSaveFridge: (readings: Reading[]) => void;
  onUndo: (changeId: string) => void;
  onToast: (title: string, detail?: string, undo?: () => void) => void;
}) {
  const chats = useSavedChats(siteId ?? '');
  const reopened = start.chat ? chats.find(c => c.id === start.chat) : undefined;
  const first = start.voice ? start.text || FRIDGE_VOICE : start.text;
  const [chatId, setChatId] = useState(() => reopened?.id ?? newChatId());
  const [startedAt, setStartedAt] = useState(() => reopened?.at ?? ctx.now);
  const [messages, setMessages] = useState<Message[]>(() => {
    if (reopened) return reopened.messages;
    if (!first) return [];
    return [{ role: 'you', text: first, voice: start.voice }, start.voice && !start.text ? { role: 'edify', kind: 'fridge' } : topic(first)];
  });
  // Answers from a reopened conversation are a record: no buttons on them.
  const [loadedN, setLoadedN] = useState(() => reopened?.messages.length ?? 0);
  const [readings, setReadings] = useState<Reading[]>(() => withDefaults(readingsIn(first)));
  const [editing, setEditing] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(!!start.browse);
  const [draft, setDraft] = useState(start.draft);
  const sideBySide = useMediaQuery('(min-width: 900px)');
  const closeRef = useRef<HTMLButtonElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const fridgeOpen = messages.slice(loadedN).some(m => m.role === 'edify' && m.kind === 'fridge');
  const fridgeDue = ctx.fridge?.due;

  useEffect(() => { if (!full) closeRef.current?.focus(); }, [full]);
  useEffect(() => { bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight }); }, [messages]);
  useEffect(() => {
    if (messages.length === loadedN) return;
    const chat = snapshot({ id: chatId, siteId, day, at: startedAt, messages, readings, due: fridgeDue });
    if (chat) saveChat(chat);
  }, [chatId, siteId, day, startedAt, messages, loadedN, readings, fridgeDue]);

  // Saving readings or settling the order closes the chat, so the outcome is written down first.
  const closeWith = (text: string) => {
    const chat = snapshot({ id: chatId, siteId, day, at: startedAt, messages: [...messages, { role: 'edify', kind: 'updated', text }], readings, due: fridgeDue });
    if (chat) saveChat(chat);
    onClose();
  };
  const openChat = (c: SavedChat | null) => {
    setChatId(c?.id ?? newChatId());
    setStartedAt(c?.at ?? ctx.now);
    setMessages(c?.messages ?? []);
    setLoadedN(c?.messages.length ?? 0);
    setReadings(withDefaults([]));
    setEditing(null);
    setDraft(undefined);
    setListOpen(false);
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);

  const ask = (text: string, voice?: boolean) => {
    const said = readingsIn(text);
    if (fridgeOpen && said.length) {
      setReadings(r => r.map(x => said.find(s => s.name === x.name) ?? x));
      setMessages(m => [...m, { role: 'you', text, voice }, { role: 'edify', kind: 'updated', text: `Changed ${said.map(s => `${s.name.toLowerCase()} to ${s.temp}°C`).join(' and ')}.` }]);
      return;
    }
    const reply = topic(text);
    if (reply.kind === 'fridge' && said.length) setReadings(withDefaults(said));
    setMessages(m => [...m, { role: 'you', text, voice }, reply]);
  };

  const save = () => {
    onSaveFridge(readings);
    const over = readings.some(r => r.temp > FRIDGE_LIMIT);
    closeWith(over ? `Saved the readings. Recheck at ${hm(recheckFor(ctx.now))}.` : 'Saved the readings. All in range.');
  };

  const keepOrder = (o: OrderMove) => {
    closeWith(`Kept checking your order at ${hm(o.to)}.`);
    onToast(`Kept at ${hm(o.to)}`, `Your order still closes at ${hm(o.from)}`);
  };
  const moveOrder = (o: OrderMove) => {
    onUndo(o.changeId);
    const back = o.undone ? hm(o.to) : hm(o.from);
    closeWith(`Moved checking your order to ${back}.`);
    onToast(`Moved back to ${back}`, undefined, () => onUndo(o.changeId));
  };

  const last = messages[messages.length - 1];
  const placeholder = !last ? 'Ask Edify' : last.role === 'edify' && last.kind === 'fridge' && messages.length > loadedN ? 'Say a change, or ask' : 'Ask a follow-up';

  const inner = (
    <>
      {!wide && <span aria-hidden style={{ width: 40, height: 5, borderRadius: 3, background: PALE, margin: '10px auto 0' }} />}
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: embedded ? '20px 16px 6px 20px' : wide ? '20px 22px 6px' : '12px 22px 6px' }}>
        <h2 id="ask-edify-title" style={{ margin: 0, fontSize: 18, fontWeight: embedded ? 800 : 700 }}>{embedded ? 'Today' : 'Ask Edify'}</h2>
        <button ref={closeRef} type="button" aria-label={embedded ? 'Close this conversation' : 'Close Ask Edify'} onClick={onClose} style={{ ...iconBtn, color: ink }}><X size={24} /></button>
      </header>

      <div ref={bodyRef} aria-live="polite" style={{ flex: 1, overflowY: 'auto', padding: embedded ? '8px 20px 20px' : '8px 22px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {history}
        {messages.map((m, i) => (m.role === 'you'
          ? <YouSaid key={i} text={m.text} voice={m.voice} />
          : <EdifySaid key={i}>{answer(m, i === messages.length - 1 && i >= loadedN)}</EdifySaid>))}
      </div>

      <div style={embedded ? { padding: '0 0 4px' } : undefined}>
        <Dock light={embedded} placeholder={placeholder} onAsk={ask} onVoice={t => ask(t, true)} demoLine={fridgeOpen ? 'Grab and go seven' : FRIDGE_VOICE} onPhoto={() => setMessages(m => [...m, { role: 'edify', kind: 'photo' }])} />
      </div>
    </>
  );

  if (full) {
    const list = (
      <nav aria-label="Conversations" style={{ width: sideBySide ? 280 : '100%', flex: 'none', background: 'var(--color-bg-surface)', borderRight: sideBySide ? '1px solid var(--color-border-subtle)' : undefined, display: 'flex', flexDirection: 'column', padding: '16px 12px', gap: 14, overflowY: 'auto' }}>
        {!sideBySide && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <button type="button" onClick={() => setListOpen(false)} style={{ ...linkBtn, color: 'var(--color-text-primary)', padding: 8 }}>Back to chat</button>
            <button type="button" onClick={onClose} style={chromeBtn}><X size={16} aria-hidden /> Close</button>
          </div>
        )}
        <button type="button" onClick={() => openChat(null)} style={{ ...chromeBtn, justifyContent: 'flex-start', padding: '0 12px' }}>
          <Plus size={16} aria-hidden /> New chat
        </button>
        <div>
          <h3 style={{ margin: '4px 8px 6px', fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--color-text-muted)' }}>Past conversations</h3>
          {chats.length === 0 && <p style={{ margin: '0 8px', fontSize: 13, lineHeight: 1.5, color: 'var(--color-text-secondary)' }}>Nothing yet. Conversations with Edify stay here so you can go back to them.</p>}
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
            {chats.map(c => (
              <li key={c.id}>
                <button type="button" aria-current={c.id === chatId ? 'true' : undefined} onClick={() => openChat(c)} style={{ width: '100%', textAlign: 'left', border: 'none', borderRadius: 8, padding: '8px 10px', background: c.id === chatId ? 'var(--color-bg-hover)' : 'transparent', color: 'var(--color-text-primary)', cursor: 'pointer', fontFamily: 'var(--font-primary)', display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>{c.title}</span>
                  <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{`${c.day === day ? 'Today' : dayLabel(c.day)}, ${hm(c.at)}`}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </nav>
    );
    const conversation = (
      <main style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <header style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', borderBottom: '1px solid var(--color-border-subtle)' }}>
          {!sideBySide && (
            <button type="button" onClick={() => setListOpen(true)} style={chromeBtn}>
              <History size={16} aria-hidden /> Past chats
            </button>
          )}
          <span aria-hidden style={{ width: 30, height: 30, borderRadius: '50%', background: 'var(--color-quinn-bg)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
            <EdifyMark size={13.5} color="var(--color-accent-quinn)" strokeWidth={2} />
          </span>
          <h2 id="ask-edify-title" style={{ margin: 0, fontSize: 14, fontWeight: 700, flex: 1 }}>Ask Edify</h2>
          <button type="button" onClick={onClose} style={chromeBtn}>
            <X size={16} aria-hidden /> Close
          </button>
        </header>
        <div ref={bodyRef} aria-live="polite" style={{ flex: 1, overflowY: 'auto', padding: '24px 20px' }}>
          <div style={{ maxWidth: 720, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
            {messages.length === 0 && (
              <div style={{ marginTop: '12vh', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
                <p style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>What do you need?</p>
                <P>Ask about today&apos;s plan, or tell Edify what happened.</P>
                {ctx.suggestions.length > 0 && <Chips items={ctx.suggestions} onPick={t => ask(t)} />}
              </div>
            )}
            {messages.map((m, i) => (m.role === 'you'
              ? <YouSaid key={i} text={m.text} voice={m.voice} />
              : <EdifySaid key={i}>{answer(m, i === messages.length - 1 && i >= loadedN)}</EdifySaid>))}
          </div>
        </div>
        <div style={{ width: '100%', maxWidth: 744, margin: '0 auto', padding: '8px 0 12px' }}>
          <Dock light autoFocus initial={draft} key={chatId} placeholder={placeholder} onAsk={ask} onVoice={t => ask(t, true)} demoLine={fridgeOpen ? 'Grab and go seven' : FRIDGE_VOICE} onPhoto={() => setMessages(m => [...m, { role: 'edify', kind: 'photo' }])} />
        </div>
      </main>
    );
    return (
      <section aria-label="Ask Edify" style={{ height: '100%', background: '#fff', color: 'var(--color-text-primary)', display: 'flex', fontFamily: 'var(--font-primary)' }}>
        {(sideBySide || listOpen) && list}
        {(sideBySide || !listOpen) && conversation}
      </section>
    );
  }

  if (embedded) return inner;

  if (wide) {
    return (
      <section role="dialog" aria-labelledby="ask-edify-title" style={{ position: 'sticky', top: 16, width: 400, flex: 'none', height: 'calc(100dvh - 140px)', minHeight: 480, background: '#fff', borderRadius: 24, display: 'flex', flexDirection: 'column', color: ink, boxShadow: '0 12px 40px rgba(0,28,53,0.12)' }}>
        {inner}
      </section>
    );
  }

  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 20, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
      <div aria-hidden onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(20,32,107,0.45)' }} />
      <section role="dialog" aria-modal="true" aria-labelledby="ask-edify-title" style={{ position: 'relative', height: 'calc(100% - 64px)', background: '#fff', borderRadius: '24px 24px 0 0', display: 'flex', flexDirection: 'column', color: ink }}>
        {inner}
      </section>
    </div>
  );

  function answer(m: Message & { role: 'edify' }, latest: boolean): ReactNode {
    switch (m.kind) {
      case 'fridge': return fridgeAnswer(latest, m);
      case 'updated': return <P>{m.text}</P>;
      case 'why': return whyAnswer(latest);
      case 'short': return shortAnswer();
      case 'count': return countAnswer();
      case 'sales': return (
        <>
          <P>{ctx.sales ?? 'Sales are in line with the forecast so far.'}</P>
          <HourChart bars={ctx.bars} markers={[{ at: ctx.now, label: `Now ${hm(ctx.now)}` }]} />
        </>
      );
      case 'left': return ctx.left?.length ? (
        <>
          <P>{`${ctx.left.length} ${ctx.left.length === 1 ? 'job' : 'jobs'} left today:`}</P>
          <ul style={{ margin: '6px 0 0', paddingLeft: 0, listStyle: 'none', fontSize: 'inherit', lineHeight: 'inherit' }}>
            {ctx.left.map(j => <li key={`${j.at}-${j.title}`}><strong style={{ fontVariantNumeric: 'tabular-nums' }}>{hm(j.at)}</strong> {j.title}</li>)}
          </ul>
        </>
      ) : <P>Nothing left on your plan today.</P>;
      case 'photo': return <P>Photos aren&apos;t in the demo yet. You&apos;d photograph a delivery note, a label or a fridge display and Edify would log it.</P>;
      default: return (
        <>
          <P>I can&apos;t answer that in the demo yet. These work:</P>
          <Chips items={ctx.suggestions} onPick={t => ask(t)} />
        </>
      );
    }
  }

  function fridgeAnswer(latest: boolean, m: Message & { role: 'edify' }) {
    const due = m.due ?? ctx.fridge?.due;
    if (due === undefined) return <P>There&apos;s no fridge check on your day plan, so there&apos;s nothing to log here.</P>;
    const shown = m.readings ?? readings;
    const over = shown.filter(r => r.temp > FRIDGE_LIMIT);
    const recheck = recheckFor(ctx.now);
    return (
      <>
        <P>
          {`Here are the ${shown.length === 3 ? 'three ' : ''}readings for the ${hm(due)} check. `}
          {over.length ? `${listOf(over.map(r => r.name))} ${over.length === 1 ? 'is' : 'are'} too warm.` : 'All in range.'}
        </P>
        <div style={{ background: 'var(--color-bg-hover)', border: '1px solid var(--color-border-subtle)', borderRadius: 10, overflow: 'hidden', margin: '10px 0', color: 'var(--color-text-primary)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '14px 16px 10px' }}>
            <strong style={{ fontSize: 13.5 }}>Fridge temperatures · {hm(ctx.now + 1)}</strong>
            {latest && <span style={{ fontSize: 13, fontWeight: 600 }}>Not saved yet</span>}
          </div>
          {shown.map(r => {
            const hot = r.temp > FRIDGE_LIMIT;
            return (
              <div key={r.name} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderTop: '1px solid var(--color-border-subtle)', background: hot ? 'var(--color-error-light)' : 'transparent' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>{r.name}</div>
                  {hot && <div style={{ fontSize: 13 }}>Over the {FRIDGE_LIMIT}°C limit</div>}
                </div>
                {editing === r.name ? (
                  <input
                    type="number"
                    step="0.1"
                    autoFocus
                    aria-label={`${r.name} temperature in °C`}
                    defaultValue={r.temp}
                    onBlur={e => { const v = Number(e.target.value); if (!Number.isNaN(v)) setReadings(rs => rs.map(x => (x.name === r.name ? { ...x, temp: v } : x))); setEditing(null); }}
                    onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
                    style={{ width: 70, fontSize: 16, padding: '4px 8px', borderRadius: 8, border: '1.5px solid var(--color-accent-active)', fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)' }}
                  />
                ) : (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13.5, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                    {hot && <AlertTriangle size={16} color="var(--color-error)" aria-label="Too warm" />}
                    {r.temp}°C
                  </span>
                )}
                {latest && editing !== r.name && (
                  <button type="button" onClick={() => setEditing(r.name)} aria-label={`Edit ${r.name}`} style={{ ...linkBtn, color: 'var(--color-text-primary)' }}>Edit</button>
                )}
              </div>
            );
          })}
        </div>
        {over.length > 0 && <P>{`I'll add a recheck of ${listOf(over.map(r => r.name.toLowerCase()))} at ${hm(recheck)} and tell Leah if it's still over.`}</P>}
        {latest && (
          <Choice primary={{ label: 'Save readings', onClick: save }} secondary={{ label: 'Not yet', onClick: onClose }} />
        )}
      </>
    );
  }

  function whyAnswer(latest: boolean) {
    const o = ctx.order;
    if (!o) return <P>I haven&apos;t moved your order today. Check it any time before it closes.</P>;
    const rush = o.rush.label.toLowerCase();
    if (o.undone) {
      return (
        <>
          <P>{`You moved checking your order back to ${hm(o.from)}, when it closes. That's the end of the ${rush}, so you'd check it while the till is busy.`}</P>
          <HourChart bars={ctx.bars} markers={[{ at: o.from, label: `Now ${hm(o.from)}` }, { at: o.to, label: `Was ${hm(o.to)}`, was: true }]} rush={o.rush} />
          {latest && <Choice primary={{ label: `Move it to ${hm(o.to)}`, onClick: () => moveOrder(o) }} secondary={{ label: `Keep ${hm(o.from)}`, onClick: onClose }} />}
        </>
      );
    }
    return (
      <>
        <P>{`Your order closes at ${hm(o.from)}, which is the end of the ${rush}. I moved checking it to ${hm(o.to)} so you can do it before the rush starts. It still closes at ${hm(o.from)}.`}</P>
        <HourChart bars={ctx.bars} markers={[{ at: o.to, label: `Now ${hm(o.to)}` }, { at: o.from, label: `Was ${hm(o.from)}`, was: true }]} rush={o.rush} />
        {latest && (
          <>
            <P>{`Keep it at ${hm(o.to)}?`}</P>
            <Choice primary={{ label: `Keep ${hm(o.to)}`, onClick: () => keepOrder(o) }} secondary={{ label: 'Move it back', onClick: () => moveOrder(o) }} />
          </>
        )}
      </>
    );
  }

  function shortAnswer() {
    if (!ctx.shorts.length) return <P>Nothing has come short today.</P>;
    return (
      <>
        {ctx.shorts.map(s => (
          <div key={s.from} style={{ marginBottom: 10 }}>
            <P>{`${s.from} came in ${s.items} items short at ${s.at}:`}</P>
            <ul style={{ margin: '6px 0 0', paddingLeft: 20, fontSize: 'inherit', lineHeight: 'inherit' }}>
              {s.lines.map(l => <li key={l}>{l}</li>)}
            </ul>
          </div>
        ))}
        <Link href="/receive" style={{ ...chatBtnSecondary, marginTop: 6 }}>See deliveries</Link>
      </>
    );
  }

  function countAnswer() {
    const c = ctx.count;
    if (!c) return <P>There&apos;s no count on your plan right now.</P>;
    return (
      <>
        <P>{`Counting by voice isn't in the demo yet. ${c.title}${c.lines ? ` has ${c.lines} lines and` : ''} opens on screen.`}</P>
        {c.href && <Link href={c.href} style={{ ...chatBtn, marginTop: 10 }}>Start count <ArrowRight size={16} aria-hidden /></Link>}
      </>
    );
  }
}

/** The conversation as it stands, with the fridge readings fixed in so it reads the same when reopened. Null until you've said something. */
function snapshot({ id, siteId, day, at, messages, readings, due }: { id: string; siteId?: string; day?: string; at: number; messages: Message[]; readings: Reading[]; due?: number }): SavedChat | null {
  const opener = messages.find((m): m is Message & { role: 'you' } => m.role === 'you');
  if (!siteId || !day || !opener) return null;
  return {
    id, siteId, day, at, title: opener.text,
    messages: messages.map(m => (m.role === 'edify' && m.kind === 'fridge' && !m.readings ? { ...m, readings, due } : m)),
  };
}

const dayLabel = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

function withDefaults(said: Reading[]): Reading[] {
  const base: Reading[] = [{ name: 'Walk-in', temp: 3 }, { name: 'Bar fridge', temp: 4 }, { name: 'Grab and go', temp: 9 }];
  return said.length ? base.map(b => said.find(s => s.name === b.name) ?? b) : base;
}

const listOf = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? '');

// ── Pieces ──────────────────────────────────────────────────────────

const iconBtn: CSSProperties = { border: 'none', background: 'none', padding: 6, cursor: 'pointer', display: 'inline-flex', borderRadius: 100 };
const linkBtn: CSSProperties = { border: 'none', background: 'none', padding: '4px 2px', fontSize: 14, fontWeight: 600, textDecoration: 'underline', cursor: 'pointer', fontFamily: 'var(--font-primary)' };
export const primaryBtn: CSSProperties = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 46, padding: '0 20px', borderRadius: 100,
  border: 'none', background: NAVY, color: '#fff', fontSize: 15, fontWeight: 700, fontFamily: 'var(--font-primary)', cursor: 'pointer',
};
/** The Command Centre's header buttons: white, hairline border, square-ish corners. */
const chromeBtn: CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 36, padding: '0 12px', borderRadius: 10, border: '1px solid var(--color-border-subtle)',
  background: '#fff', color: 'var(--color-text-primary)', fontSize: 13, fontWeight: 600, fontFamily: 'var(--font-primary)', cursor: 'pointer', flex: 'none',
};

function P({ children }: { children: ReactNode }) {
  return <p style={{ margin: 0, fontSize: 'inherit', lineHeight: 'inherit' }}>{children}</p>;
}

/** The same bubbles as the Command Centre chat. */
const bubble: CSSProperties = {
  maxWidth: '88%', padding: '11px 14px', border: '1px solid var(--color-border-subtle)',
  fontSize: 13.5, lineHeight: 1.6, color: 'var(--color-text-secondary)',
};

function YouSaid({ text, voice }: { text: string; voice?: boolean }) {
  return (
    <div style={{ ...bubble, alignSelf: 'flex-end', background: 'var(--color-bg-hover)', borderRadius: '14px 14px 4px 14px' }}>
      {voice && <Mic size={14} aria-label="Said out loud" style={{ display: 'inline-block', verticalAlign: '-2px', marginRight: 6 }} />}
      {text}
    </div>
  );
}

function EdifySaid({ children }: { children: ReactNode }) {
  return (
    <div style={{ ...bubble, alignSelf: 'flex-start', width: 'fit-content', background: '#fff', borderRadius: '14px 14px 14px 4px', boxShadow: '0 2px 8px rgba(0, 28, 53,0.08), 0 0 0 1px rgba(0, 28, 53,0.03)' }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-accent-active)', marginBottom: 6, letterSpacing: '0.04em' }}>EDIFY</div>
      {children}
    </div>
  );
}

const chatBtn: CSSProperties = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 40, padding: '0 14px', borderRadius: 10,
  border: 'none', background: 'var(--color-accent-active)', color: '#fff', fontSize: 13, fontWeight: 600, fontFamily: 'var(--font-primary)', cursor: 'pointer', textDecoration: 'none',
};
const chatBtnSecondary: CSSProperties = { ...chatBtn, background: '#fff', color: 'var(--color-text-primary)', border: '1px solid var(--color-border)' };

function Choice({ primary, secondary }: { primary: { label: string; onClick: () => void }; secondary: { label: string; onClick: () => void } }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
      <button type="button" onClick={secondary.onClick} style={chatBtnSecondary}>{secondary.label}</button>
      <button type="button" onClick={primary.onClick} style={chatBtn}>{primary.label}</button>
    </div>
  );
}

export function Chips({ items, onPick }: { items: string[]; onPick: (t: string) => void }) {
  return (
    <div style={{ display: 'flex', gap: 8, overflowX: 'auto', padding: '2px 0 4px', scrollbarWidth: 'none' }}>
      {items.map(t => (
        <button key={t} type="button" onClick={() => onPick(t)} style={{ flex: 'none', minHeight: 40, padding: '0 14px', borderRadius: 100, border: `1.5px solid ${NAVY}`, background: '#fff', color: NAVY, fontSize: 14, fontWeight: 600, fontFamily: 'var(--font-primary)', cursor: 'pointer', whiteSpace: 'nowrap' }}>
          {t}
        </button>
      ))}
    </div>
  );
}

/** Five lines, then it scrolls. */
const DOCK_MAX_HEIGHT = 5 * 22 + 24;

export function Dock({ placeholder, onAsk, onMic, onVoice, demoLine = FRIDGE_VOICE, onPhoto, light, initial, autoFocus, onType }: {
  placeholder: string; onAsk: (t: string) => void; onMic?: () => void; onPhoto: () => void;
  /** With this, the mic is hold to talk and gets what was said. */
  onVoice?: (t: string) => void;
  /** Said for you when the browser can't listen. */
  demoLine?: string;
  /** White with an outline, so it doesn't compete with the one dark card on the screen. */
  light?: boolean;
  initial?: string;
  autoFocus?: boolean;
  /** Hands the first thing typed to a fuller chat instead of keeping it here. */
  onType?: (t: string) => void;
}) {
  const [text, setText] = useState(initial ?? '');
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const talk = useHoldToTalk(t => onVoice?.(t), demoLine);
  const talking = !!onVoice && talk.phase !== 'idle';
  useEffect(() => {
    const el = inputRef.current;
    if (!autoFocus || !el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, [autoFocus]);
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, DOCK_MAX_HEIGHT)}px`;
  }, [text]);
  const fg = light ? 'var(--color-text-primary)' : '#fff';
  const bg = light ? '#fff' : NAVY;
  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (!text.trim()) return;
    onAsk(text.trim());
    setText('');
  };
  const holding = talking && talk.phase === 'holding';
  const micStyle: CSSProperties = {
    width: 46, height: 46, borderRadius: '50%', border: 'none', background: light ? fg : '#fff', color: light ? '#fff' : NAVY,
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flex: 'none',
    touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none',
    transform: holding ? 'scale(1.35)' : undefined, boxShadow: holding ? `0 0 0 9px ${light ? 'rgba(0,28,53,0.14)' : 'rgba(255,255,255,0.22)'}` : undefined, transition: 'transform .12s, box-shadow .12s',
  };
  const cameraStyle: CSSProperties = { ...iconBtn, width: 46, height: 46, padding: 0, alignItems: 'center', justifyContent: 'center', flex: 'none', color: fg };
  return (
    <div style={{ position: 'relative', margin: '0 12px 12px' }}>
      {onVoice && <HoldOverlay talk={talk} fg="#08205E" />}
      <form onSubmit={submit} className={light ? 'ask-dock-light' : undefined} style={{ display: 'flex', alignItems: 'flex-end', gap: 4, minHeight: light ? 53 : 56, background: bg, border: light ? `1.5px solid ${fg}` : 'none', borderRadius: light ? 20 : 28, boxShadow: light ? '0 4px 20px rgba(0, 28, 53,0.09)' : undefined, padding: light ? 3.5 : 5 }}>
        {talking ? <RecordingRow talk={talk} fg={fg} bg={bg} /> : (
          <>
            <button type="button" aria-label="Add a photo" onClick={onPhoto} style={cameraStyle}><Camera size={20} aria-hidden /></button>
            <textarea
              ref={inputRef}
              rows={1}
              value={text}
              onChange={e => (onType && e.target.value ? onType(e.target.value) : setText(e.target.value))}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  submit();
                }
              }}
              placeholder={placeholder}
              aria-label={placeholder}
              className={light ? 'ask-edify-input-light' : 'ask-edify-input'}
              style={{
                flex: 1, minWidth: 0, alignSelf: 'center', background: 'transparent', border: 'none', outline: 'none', color: fg, fontSize: 16, lineHeight: '22px',
                fontFamily: 'var(--font-primary)', resize: 'none', padding: '12px 0', margin: 0, maxHeight: DOCK_MAX_HEIGHT, overflowY: 'auto', display: 'block',
              }}
            />
          </>
        )}
        {onVoice ? talk.phase !== 'locked' && (
          <button type="button" aria-label="Hold to talk to Edify, or tap to talk hands-free" {...talk.mic} style={micStyle}>
            <Mic size={20} aria-hidden />
          </button>
        ) : (
          <button type="button" aria-label="Speak to Edify" onClick={onMic} style={micStyle}>
            <Mic size={20} />
          </button>
        )}
        <style>{`.ask-edify-input::placeholder{color:#D3DBF7;opacity:1}.ask-edify-input-light::placeholder{color:var(--color-text-muted);opacity:1}.ask-dock-light:focus-within{outline:2px solid #4374EF;outline-offset:2px}${HOLD_CSS}`}</style>
      </form>
    </div>
  );
}

export function HourChart({ bars, markers, rush }: { bars: Bar[]; markers?: { at: number; label: string; was?: boolean }[]; rush?: { label: string; from: number; to: number } }) {
  const max = Math.max(...bars.map(b => b.value), 1);
  const first = bars[0]?.hour ?? 6;
  const last = (bars[bars.length - 1]?.hour ?? 18) + 1;
  const x = (m: number) => `${((m / 60 - first) / (last - first)) * 100}%`;
  const peak = bars.reduce((a, b) => (b.value > a.value ? b : a), bars[0]);
  return (
    <div style={{ background: '#fff', border: '1px solid var(--color-border-subtle)', borderRadius: 10, padding: '14px 16px 10px', margin: '10px 0' }}>
      <strong style={{ fontSize: 13.5, color: 'var(--color-text-primary)' }}>Forecast sales today, by hour</strong>
      <div aria-hidden style={{ position: 'relative', height: 104, marginTop: markers?.length ? 32 : 10 }}>
        {[...(markers ?? [])].sort((a, b) => a.at - b.at).map((m, k, all) => (
          <span key={m.label} style={{ position: 'absolute', left: x(m.at), top: -30, transform: all.length > 1 ? (k === 0 ? 'translateX(-88%)' : 'translateX(-12%)') : 'translateX(-50%)', whiteSpace: 'nowrap', fontSize: 12.5, fontWeight: 700, padding: '1px 9px', borderRadius: 100, border: `1.5px ${m.was ? 'dashed' : 'solid'} var(--color-accent-active)`, background: '#fff', color: 'var(--color-text-primary)' }}>
            {m.label}
          </span>
        ))}
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'flex-end', gap: 5 }}>
          {bars.map(b => {
            const inRush = !!rush && b.hour * 60 + 30 >= rush.from && b.hour * 60 + 30 < rush.to;
            return <span key={b.hour} style={{ flex: 1, height: `${(b.value / max) * 100}%`, borderRadius: '3px 3px 0 0', background: inRush ? 'var(--color-accent-mid)' : 'var(--color-accent-deep)' }} />;
          })}
        </div>
      </div>
      <div aria-hidden style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginTop: 8 }}>
        <span>{`${String(first).padStart(2, '0')}:00`}</span>
        {rush && <span>{`${hm(rush.from)} ${rush.label.toLowerCase()}`}</span>}
        <span>{`${String(last).padStart(2, '0')}:00`}</span>
      </div>
      <p style={srOnly}>{`Busiest hour ${String(peak.hour).padStart(2, '0')}:00.${rush ? ` ${rush.label} ${hm(rush.from)} to ${hm(rush.to)}.` : ''}${(markers ?? []).map(m => ` ${m.label}.`).join('')}`}</p>
    </div>
  );
}

export const srOnly: CSSProperties = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' };
