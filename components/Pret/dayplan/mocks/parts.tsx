'use client';

import { useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { AlertTriangle, ArrowUp, Camera, Check, ChevronDown, ChevronRight, Clock, Coffee, Mic, ShoppingCart, TrendingUp, Truck } from 'lucide-react';
import EdifyMark from '@/components/EdifyMark/EdifyMark';
import { LIMIT, READINGS, type Entry, type MockDay, type Row } from './mockDay';

/**
 * The brand toolkit's palette, held to AA: pink, blue and gold are fills and icons, never small text.
 * Pink means it needs you, blue means Edify did it, gold is context.
 */
export const C = {
  navy: '#08205E',
  edify: '#4374EF',
  edifySoft: '#E8EEFD',
  edifyTint: '#F4F7FE',
  muted: '#4A5578',
  cream: '#FCF6E8',
  card: '#FFFFFF',
  line: '#EDE3CC',
  pink: '#FF315D',
  pinkSoft: '#FFE5EB',
  pinkTint: '#FFF5F7',
  gold: '#E5A119',
  goldSoft: '#F9EDD2',
  late: '#B91C1C',
  onNavyMuted: '#C7D5FA',
};
export const SANS = 'var(--font-mock-sans), Poppins, sans-serif';
export const SERIF = 'var(--font-mock-serif), Georgia, serif';

export const card: CSSProperties = { background: C.card, borderRadius: 16, border: `1px solid ${C.line}` };
const resetBtn: CSSProperties = { border: 'none', background: 'none', padding: 0, font: 'inherit', color: 'inherit', cursor: 'pointer' };

// ── Top of the screen ───────────────────────────────────────────────

export function TopLine() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <span style={{ fontSize: 14, fontWeight: 600, color: C.muted }}>King&apos;s Cross · Wed 9 Dec · 09:40</span>
      <span aria-label="Priya" style={{ width: 36, height: 36, borderRadius: '50%', background: C.navy, color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 15 }}>P</span>
    </div>
  );
}

export function Headline({ wide }: { wide?: boolean }) {
  return (
    <div style={{ marginTop: 14 }}>
      <h1 style={{ margin: 0, fontSize: wide ? 32 : 28, lineHeight: 1.1, fontWeight: 800, color: C.navy, letterSpacing: '-0.01em' }}>Busier than planned.</h1>
      <p style={{ margin: '6px 0 0', fontSize: 16, lineHeight: 1.45, color: C.navy }}>Sales are 18% ahead, so Edify added a bake and moved your count. The order closes at 15:00.</p>
    </div>
  );
}

export function StatusChips() {
  const chip = (icon: ReactNode, strong: string, rest: string) => (
    <button type="button" style={{ ...resetBtn, flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 7, minHeight: 40, padding: '0 14px', borderRadius: 100, border: `1.5px solid ${C.navy}`, background: C.card, color: C.navy, fontSize: 14 }}>
      {icon}
      <strong style={{ fontWeight: 700 }}>{strong}</strong>
      <span>{rest}</span>
    </button>
  );
  return (
    <div style={{ display: 'flex', gap: 8, marginTop: 14, overflowX: 'auto', scrollbarWidth: 'none', paddingBottom: 2 }}>
      {chip(<TrendingUp size={16} aria-hidden />, '+18%', 'sales')}
      {chip(<Truck size={16} aria-hidden />, '2 of 3', 'in')}
      {chip(<ShoppingCart size={16} aria-hidden />, '15:00', 'order')}
    </div>
  );
}

/** The whole day on one line: rushes, jobs, who's on and now. Tablet only. */
export function DayStrip() {
  const NOW = '09:40';
  const from = 5 * 60;
  const to = 21 * 60;
  const min = (hm: string) => {
    const [h, m] = hm.split(':').map(Number);
    return h * 60 + m;
  };
  const x = (hm: string) => `${((min(hm) - from) / (to - from)) * 100}%`;
  const w = (a: string, b: string) => `calc(${x(b)} - ${x(a)})`;
  const others = '#C9D1E6';
  /** The fixed points the rest of the day hangs off. The jobs themselves are in the list below. */
  const fixed: { at: string; label: string; icon: ReactNode; past?: boolean }[] = [
    { at: '05:00', label: '2 deliveries in', icon: <Check size={12} aria-hidden />, past: true },
    { at: '10:30', label: 'Hub run 2', icon: <Truck size={12} aria-hidden /> },
    { at: '15:00', label: 'Order closes', icon: <ShoppingCart size={12} aria-hidden /> },
  ];
  const people: [string, string, string][] = [['You', '06:00', '14:30'], ['Ade', '06:00', '13:00'], ['Lena', '13:00', '21:00']];
  const rushes: [string, string, string][] = [['07:00', '09:30', 'Breakfast'], ['11:45', '14:00', 'Lunch']];
  const ROW = { rush: 20, jobs: 28, person: 16, ticks: 18 };
  const trackTop = ROW.rush;
  const trackBottom = ROW.rush + ROW.jobs + people.length * ROW.person;
  const label = (text: string, h: number, strong?: boolean) => (
    <span style={{ height: h, display: 'flex', alignItems: 'center', fontSize: 12, fontWeight: strong ? 700 : 500, color: strong ? C.navy : C.muted }}>{text}</span>
  );
  return (
    <div role="img" aria-label="Your day from 05:30 to 21:00. Breakfast rush 07:00 to 09:30, lunch rush 11:45 to 14:00. It's 09:40. Two deliveries are in, Hub run 2 is due at 10:30 and the order closes at 15:00. You're on until 14:30 with Ade until 13:00, then Lena." style={{ ...card, padding: '12px 16px 10px', marginTop: 16 }}>
      <div aria-hidden style={{ display: 'grid', gridTemplateColumns: '44px minmax(0, 1fr)', columnGap: 10 }}>
        <div>
          {label('', ROW.rush)}
          {label('', ROW.jobs)}
          {people.map(([n]) => <div key={n}>{label(n, ROW.person, n === 'You')}</div>)}
        </div>
        <div style={{ position: 'relative', height: trackBottom + ROW.ticks }}>
          <span style={{ position: 'absolute', left: 0, width: x(NOW), top: trackTop, height: trackBottom - trackTop, background: 'rgba(8,32,94,0.035)', borderRadius: '6px 0 0 6px' }} />
          {rushes.map(([a, b, l]) => (
            <span key={l} style={{ position: 'absolute', left: x(a), width: w(a, b), top: 0, height: trackBottom, background: C.goldSoft, borderRadius: 6, mixBlendMode: 'multiply' }}>
              <span style={{ position: 'absolute', top: 3, left: 8, fontSize: 12, fontWeight: 600, color: C.navy }}>{l}</span>
            </span>
          ))}
          {['06:00', '09:00', '12:00', '15:00', '18:00', '21:00'].map(t => (
            <span key={t} style={{ position: 'absolute', left: x(t), top: trackTop, height: trackBottom - trackTop, width: 1, background: 'rgba(8,32,94,0.07)' }} />
          ))}
          {fixed.map(f => (
            <span key={f.at} style={{ position: 'absolute', left: x(f.at), top: ROW.rush + 3, transform: min(f.at) <= from ? 'none' : 'translateX(-50%)', display: 'inline-flex', alignItems: 'center', gap: 4, height: 22, padding: '0 8px', borderRadius: 100, background: '#fff', border: `1px solid ${f.past ? C.line : C.navy}`, color: f.past ? C.muted : C.navy, fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap', zIndex: 4 }}>
              {f.icon}{f.past ? f.label : `${f.label} · ${f.at}`}
            </span>
          ))}
          {people.map(([n, a, b], i) => (
            <span key={n} style={{ position: 'absolute', left: x(a), width: w(a, b), top: ROW.rush + ROW.jobs + i * ROW.person + 4, height: 8, borderRadius: 4, background: n === 'You' ? C.navy : others }} />
          ))}
          <span style={{ position: 'absolute', left: x(NOW), top: ROW.rush + ROW.jobs + 3, height: trackBottom - ROW.rush - ROW.jobs - 1, width: 2, marginLeft: -1, background: C.navy, borderRadius: 1, zIndex: 2 }} />
          <span style={{ position: 'absolute', left: x(NOW), top: trackBottom + 1, transform: 'translateX(-50%)', padding: '0 6px', borderRadius: 100, background: C.navy, color: '#fff', fontSize: 12, fontWeight: 700, lineHeight: '16px', fontVariantNumeric: 'tabular-nums', zIndex: 3 }}>{NOW}</span>
          {['06:00', '12:00', '15:00', '18:00', '21:00'].map(t => (
            <span key={t} style={{ position: 'absolute', left: x(t), top: trackBottom + 2, transform: t === '21:00' ? 'translateX(-100%)' : 'translateX(-50%)', fontSize: 12, color: C.muted, fontVariantNumeric: 'tabular-nums' }}>{t}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── The job to do now ───────────────────────────────────────────────

const whiteBtn: CSSProperties = { ...resetBtn, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, padding: '0 22px', borderRadius: 100, background: '#fff', color: C.navy, fontSize: 16, fontWeight: 700 };

/**
 * `inline` puts the readings inside the card (direction A). `thread` leaves
 * them to the conversation above the card (direction B).
 */
export function HeroCard({ day, mode, wide }: { day: MockDay; mode: 'inline' | 'thread'; wide?: boolean }) {
  const { hero } = day.plan;
  const [tickedId, setTickedId] = useState<string | null>(null);
  const ticked = tickedId === hero.id;
  const showReadings = mode === 'inline' && (day.phase === 'listening' || day.phase === 'readings');
  return (
    <section id={`hero-${mode}`} aria-label={`Now: ${hero.title}`} style={{ background: C.navy, color: '#fff', borderRadius: 20, padding: wide ? '20px 22px' : '18px', transition: 'box-shadow .3s', boxShadow: day.fresh.includes('recheck') ? `0 0 0 4px ${C.edify}` : 'none' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 14, fontWeight: 600, color: C.onNavyMuted }}>
        <Clock size={15} aria-hidden /> {hero.eyebrow}
      </div>
      <h2 style={{ margin: '6px 0 0', fontSize: 22, lineHeight: 1.2, fontWeight: 800 }}>{hero.title}</h2>
      <p style={{ margin: '4px 0 0', fontSize: 15, lineHeight: 1.45 }}>{hero.detail}</p>
      {hero.edify && (
        <p style={{ margin: '10px 0 0', display: 'flex', gap: 7, alignItems: 'center', fontSize: 14, color: C.onNavyMuted }}>
          <EdifyMark size={14} color={C.onNavyMuted} /> {`${hero.edify.label}. ${hero.edify.why}`}
        </p>
      )}

      {showReadings && (
        <div style={{ marginTop: 14 }}>
          {day.phase === 'listening' ? <Listening onNavy /> : <Readings day={day} onNavy />}
        </div>
      )}

      {!showReadings && hero.kind === 'fridge' && day.phase === 'idle' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', marginTop: 16 }}>
          <button type="button" onClick={() => day.listen()} style={{ ...whiteBtn, width: wide ? 'auto' : '100%' }}><Mic size={18} aria-hidden /> Say the temps</button>
          <span style={{ fontSize: 14, color: C.onNavyMuted }}>{mode === 'inline' ? 'Or type them in the bar below.' : 'Or type them below.'}</span>
        </div>
      )}
      {hero.kind === 'recheck' && (
        ticked
          ? <p style={{ margin: '16px 0 0', display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, fontWeight: 700 }}><Check size={18} aria-hidden /> Done at 10:08. Edify will keep an eye on it.</p>
          : <button type="button" onClick={() => setTickedId(hero.id)} style={{ ...whiteBtn, marginTop: 16, width: wide ? 'auto' : '100%' }}><Check size={18} aria-hidden /> Done</button>
      )}
    </section>
  );
}

export function Listening({ onNavy }: { onNavy?: boolean }) {
  return (
    <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 15, fontWeight: 600, color: onNavy ? '#fff' : C.navy }}>
      <span style={{ display: 'inline-flex', gap: 3 }}>
        {[0, 1, 2, 3].map(i => <span key={i} style={{ width: 4, height: 16, borderRadius: 2, background: onNavy ? C.onNavyMuted : C.edify, animation: `mockPulse 0.9s ${i * 0.12}s infinite ease-in-out` }} />)}
      </span>
      Listening…
      <style>{'@keyframes mockPulse{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}'}</style>
    </div>
  );
}

/** What Edify heard, the readings and the Save, on the hero (navy) or in the thread (white). */
export function Readings({ day, onNavy }: { day: MockDay; onNavy?: boolean }) {
  const ink = onNavy ? '#fff' : C.navy;
  const soft = onNavy ? C.onNavyMuted : C.muted;
  const over = READINGS.filter(r => r.temp > LIMIT);
  return (
    <div>
      <p style={{ margin: 0, fontFamily: SERIF, fontStyle: 'italic', fontSize: 17, lineHeight: 1.45, color: ink }}>&ldquo;{day.heard}&rdquo;</p>
      <ul style={{ listStyle: 'none', margin: '12px 0 0', padding: 0, borderRadius: 12, overflow: 'hidden', background: onNavy ? 'rgba(255,255,255,0.08)' : C.cream }}>
        {READINGS.map((r, i) => {
          const hot = r.temp > LIMIT;
          return (
            <li key={r.name} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderTop: i ? `1px solid ${onNavy ? 'rgba(255,255,255,0.14)' : C.line}` : 'none', color: ink, fontSize: 15 }}>
              <span style={{ flex: 1 }}>{r.name}</span>
              {hot && <AlertTriangle size={16} color={C.pink} aria-label="Too warm" />}
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{r.temp}°C</strong>
            </li>
          );
        })}
      </ul>
      <p style={{ margin: '10px 0 0', display: 'flex', gap: 7, alignItems: 'flex-start', fontSize: 14, lineHeight: 1.45, color: soft }}>
        <span style={{ marginTop: 2, flex: 'none' }}><EdifyMark size={14} color={onNavy ? C.onNavyMuted : C.edify} /></span>
        {`${over.map(r => r.name).join(', ')} is over ${LIMIT}°C. When you save, Edify adds a recheck at 10:10 and tells Leah if it's still over.`}
      </p>
      <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
        <button type="button" onClick={day.save} style={{ ...whiteBtn, background: onNavy ? '#fff' : C.navy, color: onNavy ? C.navy : '#fff' }}>Save readings</button>
        <button type="button" onClick={() => day.listen()} style={{ ...whiteBtn, background: 'transparent', color: ink, border: `1.5px solid ${ink}` }}>Say it again</button>
      </div>
    </div>
  );
}

// ── Rows ────────────────────────────────────────────────────────────

export function SectionLabel({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', margin: '22px 2px 8px' }}>
      <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: C.navy }}>{children}</h3>
      {right && <span style={{ fontSize: 14, color: C.muted }}>{right}</span>}
    </div>
  );
}

export function RowList({ rows, day }: { rows: Row[]; day: MockDay }) {
  if (!rows.length) return null;
  return (
    <ol style={{ ...card, listStyle: 'none', margin: 0, padding: '2px 14px' }}>
      {rows.map((r, i) => <RowItem key={r.id} row={r} day={day} first={i === 0} />)}
      <style>{'.mock-row{max-height:320px;overflow:hidden;transition:max-height .3s ease,opacity .3s ease,background .6s}.mock-row.mock-folding{max-height:0;opacity:0}@media (prefers-reduced-motion:reduce){.mock-row{transition:none}}'}</style>
    </ol>
  );
}

function RowItem({ row, day, first }: { row: Row; day: MockDay; first: boolean }) {
  const open = day.open === row.id;
  const fresh = row.fresh || day.fresh.includes(row.id);
  const settle = day.settling[row.id];
  const done = !!settle;
  const edifyLabel = row.edify && (row.was && row.edify.label === 'Moved by Edify' ? `Moved by Edify from ${row.was}` : row.edify.label);
  return (
    <li data-fresh={fresh || undefined} className={settle === 'folding' ? 'mock-row mock-folding' : 'mock-row'} style={{ borderTop: first ? 'none' : `1px solid ${C.line}`, margin: '0 -14px', padding: '0 14px', background: fresh ? C.edifyTint : 'transparent' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '54px minmax(0,1fr) auto', gap: 10, alignItems: 'start', padding: '12px 0' }}>
        <span style={{ fontSize: 15, fontWeight: 700, color: C.navy, fontVariantNumeric: 'tabular-nums', paddingTop: 1 }}>{row.at}</span>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 16, fontWeight: 600, lineHeight: 1.35, color: C.navy }}>{row.title}</div>
          {done ? (
            <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, lineHeight: 1.4, color: C.navy, marginTop: 2 }}>
              <span>Done 09:42 ·</span>
              <button type="button" onClick={() => day.untick(row.id)} aria-label={`Undo: ${row.title} done`} style={{ ...resetBtn, minHeight: 32, fontWeight: 700, textDecoration: 'underline' }}>Undo</button>
            </div>
          ) : row.meta && <div style={{ fontSize: 14, lineHeight: 1.4, color: C.muted, marginTop: 2 }}>{row.meta}</div>}
          {!done && row.note && (
            <p style={{ margin: '6px 0 0', fontFamily: SERIF, fontStyle: 'italic', fontSize: 15, lineHeight: 1.45, color: C.navy }}>
              &ldquo;{row.note.text}&rdquo; <span style={{ fontFamily: SANS, fontStyle: 'normal', fontSize: 13, color: C.muted }}>{row.note.by}</span>
            </p>
          )}
          {!done && row.edify && (
            <button type="button" aria-expanded={open} onClick={() => day.setOpen(open ? null : row.id)} style={{ ...resetBtn, display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 6, minHeight: 32, padding: '0 10px 0 8px', borderRadius: 100, background: C.edifySoft, color: C.navy, fontSize: 13, fontWeight: 600 }}>
              <EdifyMark size={13} color={C.edify} /> {edifyLabel}
              <ChevronDown size={14} aria-hidden style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
            </button>
          )}
        </div>
        {row.action === 'tick' && (
          <button type="button" aria-label={`Done: ${row.title}`} aria-pressed={done} onClick={() => (done ? day.untick(row.id) : day.tick(row))} style={{ ...resetBtn, width: 44, height: 44, borderRadius: '50%', border: `2px solid ${C.navy}`, background: done ? C.navy : C.card, color: done ? '#fff' : C.navy, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
            <Check size={20} aria-hidden />
          </button>
        )}
        {row.action === 'open' && (
          <span aria-hidden style={{ width: 44, height: 44, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: C.navy }}><ChevronRight size={20} /></span>
        )}
      </div>
      {open && !done && row.edify && (
        <div style={{ margin: '0 0 12px 64px', padding: '12px 14px', borderRadius: 12, background: C.edifyTint, border: `1px solid ${C.edifySoft}` }}>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.45, color: C.navy }}>{row.edify.why}</p>
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button type="button" onClick={() => day.setOpen(null)} style={{ ...resetBtn, minHeight: 44, padding: '0 18px', borderRadius: 100, background: C.navy, color: '#fff', fontSize: 15, fontWeight: 700 }}>Keep it</button>
            <button type="button" onClick={() => { day.toggleUndo(row.edify!.changeId); day.setOpen(null); }} style={{ ...resetBtn, minHeight: 44, padding: '0 18px', borderRadius: 100, border: `1.5px solid ${C.navy}`, color: C.navy, fontSize: 15, fontWeight: 700 }}>Undo</button>
          </div>
        </div>
      )}
    </li>
  );
}

export function RushBand({ from, to, label }: { from: string; to: string; label: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '10px 0', padding: '12px 14px', borderRadius: 16, background: C.goldSoft }}>
      <span style={{ width: 32, height: 32, borderRadius: '50%', background: C.gold, color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}><Coffee size={16} aria-hidden /></span>
      <div style={{ color: C.navy }}>
        <div style={{ fontSize: 15, fontWeight: 700 }}>{`${from} to ${to} · ${label}`}</div>
        <div style={{ fontSize: 14 }}>Kept clear for the till</div>
      </div>
    </div>
  );
}

export function AfterYou({ text }: { text: string }) {
  return (
    <button type="button" style={{ ...resetBtn, ...card, width: '100%', marginTop: 12, minHeight: 52, padding: '0 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, fontSize: 15, color: C.navy, textAlign: 'left' }}>
      <span>{text}</span>
      <ChevronDown size={18} aria-hidden style={{ flex: 'none' }} />
    </button>
  );
}

/** Everything done today, newest first, with who did it. Jobs you ticked can be undone from here too. */
export function DoneEarlier({ day }: { day: MockDay }) {
  const [open, setOpen] = useState(false);
  const list = day.doneList;
  return (
    <div style={{ ...card, padding: '0 14px', background: day.doneFlash ? '#EEF1F8' : C.card, transition: 'background .6s' }}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} style={{ ...resetBtn, width: '100%', minHeight: 48, display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 15, fontWeight: 600, color: C.navy }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Check size={17} aria-hidden /> {`${list.length} done so far today`}</span>
        <ChevronDown size={18} aria-hidden style={{ transform: open ? 'rotate(180deg)' : 'none' }} />
      </button>
      {open && (
        <ul style={{ listStyle: 'none', margin: 0, padding: '0 0 8px' }}>
          {list.map(d => (
            <li key={d.id} style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 36, borderTop: `1px solid ${C.line}`, fontSize: 14, color: C.muted }}>
              <span style={{ width: 42, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{d.at}</span>
              <span style={{ flex: 1, color: C.navy }}>{d.title}</span>
              <span>{d.meta}</span>
              {d.mine && d.id !== 'fridge-done' && (
                <button type="button" onClick={() => day.untick(d.id)} aria-label={`Undo: ${d.title} done`} style={{ ...resetBtn, minHeight: 32, fontWeight: 700, color: C.navy, textDecoration: 'underline' }}>Undo</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ── The record: people in Merriweather, Edify in Poppins ────────────

export function RecordEntry({ entry, day }: { entry: Entry; day: MockDay }) {
  const time = <span style={{ fontSize: 13, fontWeight: 600, color: C.muted, fontVariantNumeric: 'tabular-nums' }}>{entry.at}</span>;
  if (entry.kind === 'you') {
    return (
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>{time}<span style={{ fontSize: 13, fontWeight: 600, color: C.muted }}>· You{entry.voice ? ', said' : ''}</span></div>
        <p style={{ margin: '3px 0 0', fontFamily: SERIF, fontStyle: 'italic', fontSize: 17, lineHeight: 1.45, color: C.navy }}>{entry.text}</p>
      </div>
    );
  }
  if (entry.kind === 'event') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ width: 10, height: 10, borderRadius: '50%', background: C.gold, flex: 'none' }} />
        {time}
        <span style={{ fontSize: 15, fontWeight: 700, color: C.navy }}>{entry.text}</span>
      </div>
    );
  }
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><EdifyMark size={14} color={C.edify} />{time}</div>
      <p style={{ margin: '3px 0 0', fontSize: 15, lineHeight: 1.5, color: C.navy }}>{entry.text}</p>
      {entry.changes && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
          {entry.changes.map(c => {
            const off = day.undone.includes(c.id);
            return (
              <span key={c.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 32, padding: '0 4px 0 12px', borderRadius: 100, background: off ? 'transparent' : C.edifySoft, border: off ? `1.5px dashed ${C.muted}` : '1.5px solid transparent', fontSize: 13, color: C.navy }}>
                <span>{c.text}</span>
                {off && <span style={{ color: C.muted }}>· Undone</span>}
                <button type="button" onClick={() => day.toggleUndo(c.id)} aria-label={`${off ? 'Redo' : 'Undo'}: ${c.text}`} style={{ ...resetBtn, minHeight: 28, padding: '0 8px', fontSize: 13, fontWeight: 700, textDecoration: 'underline' }}>{off ? 'Redo' : 'Undo'}</button>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Telling and asking ──────────────────────────────────────────────

/** Mic says the fridge temps while they're due, then demonstrates telling: "The dishwasher's broken." */
export function Composer({ day, onSent, autoFocus }: { day: MockDay; onSent?: (where: 'plan' | 'answer') => void; autoFocus?: boolean }) {
  const [text, setText] = useState('');
  const placeholder = 'Ask Edify';
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSent?.(day.send(text.trim()));
    setText('');
  };
  const mic = () => {
    if (day.phase !== 'saved') { day.listen(); onSent?.('plan'); return; }
    onSent?.(day.send("The dishwasher's broken."));
  };
  return (
    <form onSubmit={submit} style={{ display: 'flex', alignItems: 'center', gap: 4, minHeight: 56, padding: '4px 5px 4px 6px', borderRadius: 100, background: C.card, border: `1.5px solid ${C.navy}` }}>
      <button type="button" aria-label="Add a photo" style={{ ...resetBtn, width: 44, height: 44, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: C.navy }}><Camera size={20} /></button>
      <input value={text} onChange={e => setText(e.target.value)} placeholder={placeholder} aria-label={placeholder} autoFocus={autoFocus} className="mock-input" style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', fontSize: 16, fontFamily: SANS, color: C.navy }} />
      {text.trim()
        ? <button type="submit" aria-label="Send" style={{ ...resetBtn, width: 44, height: 44, borderRadius: '50%', background: C.navy, color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><ArrowUp size={20} /></button>
        : <button type="button" aria-label="Speak to Edify" onClick={mic} style={{ ...resetBtn, width: 44, height: 44, borderRadius: '50%', background: C.navy, color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Mic size={20} /></button>}
      <style>{`.mock-input::placeholder{color:${C.muted};opacity:1}`}</style>
    </form>
  );
}

/** Direction A on a phone: the answer rises from the bar and leaves the plan visible above it. */
export function AnswerSheet({ day }: { day: MockDay }) {
  if (!day.answer) return null;
  const a = day.answer;
  return (
    <div role="status" style={{ ...card, margin: '0 0 10px', padding: '14px 16px', boxShadow: '0 -6px 24px rgba(8,32,94,0.10)' }}>
      <p style={{ margin: 0, fontFamily: SERIF, fontStyle: 'italic', fontSize: 16, color: C.navy }}>{a.you}</p>
      <p style={{ margin: '8px 0 0', display: 'flex', gap: 7, alignItems: 'flex-start', fontSize: 15, lineHeight: 1.45, color: C.navy }}>
        <span style={{ marginTop: 3, flex: 'none' }}><EdifyMark size={14} color={C.edify} /></span>{a.edify}
      </p>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
        <span style={{ fontSize: 13, color: C.muted }}>{a.added ? 'Added to your plan, highlighted above' : 'Saved to today'}</span>
        <button type="button" onClick={() => day.setAnswer(null)} style={{ ...resetBtn, minHeight: 40, padding: '0 16px', borderRadius: 100, border: `1.5px solid ${C.navy}`, fontSize: 14, fontWeight: 700, color: C.navy }}>Done</button>
      </div>
    </div>
  );
}

// ── Tablet side cards ───────────────────────────────────────────────

export function SideCard({ title, value, children }: { title: string; value: string; children?: ReactNode }) {
  return (
    <section style={{ ...card, padding: 14 }}>
      <div style={{ fontSize: 14, color: C.muted }}>{title}</div>
      <div style={{ fontSize: 22, fontWeight: 800, color: C.navy, lineHeight: 1.2 }}>{value}</div>
      {children && <div style={{ fontSize: 14, color: C.navy, marginTop: 6, lineHeight: 1.5 }}>{children}</div>}
    </section>
  );
}
