'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { AlertTriangle, ArrowRight, Camera, Mic, X } from 'lucide-react';
import { FRIDGE_LIMIT, hm, type Reading } from './planner';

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
};

export type AskStart = { text: string; voice?: boolean };

type Message =
  | { role: 'you'; text: string; voice?: boolean }
  | { role: 'edify'; kind: 'fridge' | 'why' | 'short' | 'count' | 'photo' | 'fallback' | 'fridge-done' | 'updated'; text?: string };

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
  return { role: 'edify', kind: 'fallback' };
}

export const recheckFor = (now: number) => Math.ceil((now + 25) / 5) * 5;

export default function AskEdify({ start, ctx, wide, onClose, onSaveFridge, onUndo, onToast }: {
  start: AskStart;
  /** On a wide screen it sits beside the day plan, not as a sheet over it. */
  wide?: boolean;
  ctx: AskContext;
  onClose: () => void;
  onSaveFridge: (readings: Reading[]) => void;
  onUndo: (changeId: string) => void;
  onToast: (title: string, detail?: string, undo?: () => void) => void;
}) {
  const first = start.voice ? FRIDGE_VOICE : start.text;
  const [messages, setMessages] = useState<Message[]>(() => [{ role: 'you', text: first, voice: start.voice }, start.voice ? { role: 'edify', kind: 'fridge' } : topic(first)]);
  const [readings, setReadings] = useState<Reading[]>(() => withDefaults(readingsIn(first)));
  const [editing, setEditing] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const fridgeOpen = messages.some(m => m.role === 'edify' && m.kind === 'fridge');

  useEffect(() => { closeRef.current?.focus(); }, []);
  useEffect(() => { bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight }); }, [messages]);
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
    onClose();
  };

  const keepOrder = (o: OrderMove) => {
    onClose();
    onToast(`Kept at ${hm(o.to)}`, `Your order still closes at ${hm(o.from)}`);
  };
  const moveOrder = (o: OrderMove) => {
    onUndo(o.changeId);
    onClose();
    const back = o.undone ? hm(o.to) : hm(o.from);
    onToast(`Moved back to ${back}`, undefined, () => onUndo(o.changeId));
  };

  const last = messages[messages.length - 1];
  const placeholder = last.role === 'edify' && last.kind === 'fridge' ? 'Say a change, or ask' : 'Ask a follow-up';

  const inner = (
    <>
      {!wide && <span aria-hidden style={{ width: 40, height: 5, borderRadius: 3, background: PALE, margin: '10px auto 0' }} />}
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: wide ? '20px 22px 6px' : '12px 22px 6px' }}>
        <h2 id="ask-edify-title" style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Ask Edify</h2>
        <button ref={closeRef} type="button" aria-label="Close Ask Edify" onClick={onClose} style={{ ...iconBtn, color: ink }}><X size={24} /></button>
      </header>

      <div ref={bodyRef} aria-live="polite" style={{ flex: 1, overflowY: 'auto', padding: '8px 22px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {messages.map((m, i) => (m.role === 'you'
          ? <YouSaid key={i} text={m.text} voice={m.voice} />
          : <div key={i}>{answer(m, i === messages.length - 1)}</div>))}
      </div>

      <Dock placeholder={placeholder} onAsk={ask} onMic={() => ask(fridgeOpen ? 'Grab and go seven' : FRIDGE_VOICE, true)} onPhoto={() => setMessages(m => [...m, { role: 'edify', kind: 'photo' }])} />
    </>
  );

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
      case 'fridge': return fridgeAnswer(latest);
      case 'updated': return <P>{m.text}</P>;
      case 'why': return whyAnswer(latest);
      case 'short': return shortAnswer();
      case 'count': return countAnswer();
      case 'photo': return <P>Photos aren&apos;t in the demo yet. You&apos;d photograph a delivery note, a label or a fridge display and Edify would log it.</P>;
      default: return (
        <>
          <P>I can&apos;t answer that in the demo yet. These work:</P>
          <Chips items={ctx.suggestions} onPick={t => ask(t)} />
        </>
      );
    }
  }

  function fridgeAnswer(latest: boolean) {
    if (!ctx.fridge) return <P>Fridge temperatures are done for now. The next check is on your plan.</P>;
    const over = readings.filter(r => r.temp > FRIDGE_LIMIT);
    const recheck = recheckFor(ctx.now);
    return (
      <>
        <P>
          {`Here are the ${readings.length === 3 ? 'three ' : ''}readings for the ${hm(ctx.fridge.due)} check. `}
          {over.length ? `${listOf(over.map(r => r.name))} ${over.length === 1 ? 'is' : 'are'} too warm.` : 'All in range.'}
        </P>
        <div style={{ background: LAVENDER, borderRadius: 16, overflow: 'hidden', margin: '10px 0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '14px 16px 10px' }}>
            <strong style={{ fontSize: 15 }}>Fridge temperatures · {hm(ctx.now + 1)}</strong>
            <span style={{ fontSize: 13, fontWeight: 600 }}>Not saved yet</span>
          </div>
          {readings.map(r => {
            const hot = r.temp > FRIDGE_LIMIT;
            return (
              <div key={r.name} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderTop: '1px solid #D9E0F7', background: hot ? 'var(--color-error-light)' : 'transparent' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 16, fontWeight: 600 }}>{r.name}</div>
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
                    style={{ width: 70, fontSize: 16, padding: '4px 8px', borderRadius: 8, border: `1.5px solid ${NAVY}`, fontFamily: 'var(--font-primary)', color: ink }}
                  />
                ) : (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 16, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                    {hot && <AlertTriangle size={16} color="var(--color-error)" aria-label="Too warm" />}
                    {r.temp}°C
                  </span>
                )}
                {latest && editing !== r.name && (
                  <button type="button" onClick={() => setEditing(r.name)} aria-label={`Edit ${r.name}`} style={{ ...linkBtn, color: ink }}>Edit</button>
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
            <ul style={{ margin: '6px 0 0', paddingLeft: 20, fontSize: 15, lineHeight: 1.6 }}>
              {s.lines.map(l => <li key={l}>{l}</li>)}
            </ul>
          </div>
        ))}
        <Link href="/receive" style={{ ...secondaryBtn, textDecoration: 'none', display: 'inline-flex' }}>See deliveries</Link>
      </>
    );
  }

  function countAnswer() {
    const c = ctx.count;
    if (!c) return <P>There&apos;s no count on your plan right now.</P>;
    return (
      <>
        <P>{`Counting by voice isn't in the demo yet. ${c.title}${c.lines ? ` has ${c.lines} lines and` : ''} opens on screen.`}</P>
        {c.href && <Link href={c.href} style={{ ...primaryBtn, textDecoration: 'none', marginTop: 10 }}>Start count <ArrowRight size={18} aria-hidden /></Link>}
      </>
    );
  }
}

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
const secondaryBtn: CSSProperties = { ...primaryBtn, background: '#fff', color: NAVY, border: `2px solid ${NAVY}` };

function P({ children }: { children: ReactNode }) {
  return <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5 }}>{children}</p>;
}

function YouSaid({ text, voice }: { text: string; voice?: boolean }) {
  return (
    <div style={{ alignSelf: 'flex-end', maxWidth: '85%', background: NAVY, color: '#fff', borderRadius: '18px 18px 6px 18px', padding: '9px 14px', fontSize: 15, lineHeight: 1.45 }}>
      {voice && <Mic size={15} aria-label="Said out loud" style={{ display: 'inline-block', verticalAlign: '-2px', marginRight: 6 }} />}
      {text}
    </div>
  );
}

function Choice({ primary, secondary }: { primary: { label: string; onClick: () => void }; secondary: { label: string; onClick: () => void } }) {
  return (
    <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
      <button type="button" onClick={primary.onClick} style={{ ...primaryBtn, flex: 1.3 }}>{primary.label}</button>
      <button type="button" onClick={secondary.onClick} style={{ ...secondaryBtn, flex: 1 }}>{secondary.label}</button>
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

export function Dock({ placeholder, onAsk, onMic, onPhoto }: { placeholder: string; onAsk: (t: string) => void; onMic: () => void; onPhoto: () => void }) {
  const [text, setText] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    onAsk(text.trim());
    setText('');
  };
  return (
    <form onSubmit={submit} style={{ margin: '0 12px 12px', display: 'flex', alignItems: 'center', gap: 6, background: NAVY, borderRadius: 100, padding: 5 }}>
      <button type="button" aria-label="Add a photo" onClick={onPhoto} style={{ ...iconBtn, color: '#fff', padding: 10 }}><Camera size={20} /></button>
      <input
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="ask-edify-input"
        style={{ flex: 1, minWidth: 0, background: 'transparent', border: 'none', outline: 'none', color: '#fff', fontSize: 16, fontFamily: 'var(--font-primary)' }}
      />
      <button type="button" aria-label="Speak to Edify" onClick={onMic} style={{ width: 46, height: 46, borderRadius: '50%', border: 'none', background: '#fff', color: NAVY, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flex: 'none' }}>
        <Mic size={20} />
      </button>
      <style>{'.ask-edify-input::placeholder{color:#D3DBF7;opacity:1}'}</style>
    </form>
  );
}

export function HourChart({ bars, markers, rush }: { bars: Bar[]; markers?: { at: number; label: string; was?: boolean }[]; rush?: { label: string; from: number; to: number } }) {
  const max = Math.max(...bars.map(b => b.value), 1);
  const first = bars[0]?.hour ?? 6;
  const last = (bars[bars.length - 1]?.hour ?? 18) + 1;
  const x = (m: number) => `${((m / 60 - first) / (last - first)) * 100}%`;
  const peak = bars.reduce((a, b) => (b.value > a.value ? b : a), bars[0]);
  return (
    <div style={{ background: LAVENDER, borderRadius: 16, padding: '14px 16px 10px', margin: '10px 0' }}>
      <strong style={{ fontSize: 14.5 }}>Forecast sales today, by hour</strong>
      <div aria-hidden style={{ position: 'relative', height: 104, marginTop: markers?.length ? 32 : 10 }}>
        {[...(markers ?? [])].sort((a, b) => a.at - b.at).map((m, k, all) => (
          <span key={m.label} style={{ position: 'absolute', left: x(m.at), top: -30, transform: all.length > 1 ? (k === 0 ? 'translateX(-88%)' : 'translateX(-12%)') : 'translateX(-50%)', whiteSpace: 'nowrap', fontSize: 12.5, fontWeight: 700, padding: '1px 9px', borderRadius: 100, border: `1.5px ${m.was ? 'dashed' : 'solid'} ${NAVY}`, background: '#fff', textDecoration: m.was ? 'line-through' : 'none' }}>
            {m.label}
          </span>
        ))}
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'flex-end', gap: 5 }}>
          {bars.map(b => {
            const inRush = !!rush && b.hour * 60 + 30 >= rush.from && b.hour * 60 + 30 < rush.to;
            return <span key={b.hour} style={{ flex: 1, height: `${(b.value / max) * 100}%`, borderRadius: 4, background: inRush ? NAVY : '#C9D5F7' }} />;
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
