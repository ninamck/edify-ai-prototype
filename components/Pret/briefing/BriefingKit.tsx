'use client';

import Link from 'next/link';
import { createContext, useContext, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowRight, Check, RotateCcw, X } from 'lucide-react';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { isPretPreview } from '@/lib/demoConfig';
import { DELIVERY_STATUS_LABEL, type DeliveryStatus } from './briefingData';

/**
 * Building blocks for a briefing. A briefing is one sheet read top to
 * bottom, so the same layout works in Edify, pinned on a phone, or as an
 * email. Charts are plain blocks with their numbers written beside them,
 * so they survive an email client and a screen reader.
 */

export const Narrow = createContext(false);
export const useNarrow = () => useContext(Narrow);

export type BriefingView = 'app' | 'phone' | 'email';

const VIEWS: { id: BriefingView; label: string }[] = [
  { id: 'app', label: 'In Edify' },
  { id: 'phone', label: 'On a phone' },
  ...(isPretPreview ? [] : [{ id: 'email' as const, label: 'In email' }]),
];

const ink = 'var(--color-text-primary)';
const muted = 'var(--color-text-secondary)';
const hairline = '1px solid var(--color-border-subtle)';
const good = 'var(--color-success)';
const bad = 'var(--color-error)';

export const STATUS_COLOUR: Record<DeliveryStatus, string> = {
  arrived: good,
  short: '#B7791F',
  late: 'var(--color-review)',
  missing: bad,
  due: '#ffffff',
};

// ── Frame: how the briefing arrives ─────────────────────────────────

export function BriefingFrame({
  width,
  email,
  other,
  controlsTop,
  controls,
  reset,
  emailBody,
  phoneTime,
  screen,
  fill,
  children,
}: {
  width: number;
  email: { to: string; subject: string; time: string };
  other?: { href: string; label: string };
  /** Demo controls on the first row, beside the view switch. */
  controlsTop?: ReactNode;
  /** Demo controls on the row below. Hidden in the email view. */
  controls?: ReactNode;
  reset?: { label: string; onClick: () => void };
  /** What the email holds, when it isn't the same as the screen. */
  emailBody?: ReactNode;
  phoneTime?: string;
  /** The children are a whole app screen with their own scrolling, not a sheet to read. */
  screen?: boolean;
  /** In Edify, the screen takes the whole area edge to edge, as it opens on a tablet. */
  fill?: boolean;
  children: ReactNode;
}) {
  const [view, setView] = useState<BriefingView>('app');
  const [barOpen, setBarOpen] = useState(isPretPreview);
  const smallScreen = useMediaQuery('(max-width: 640px)');
  const narrow = view === 'phone' || smallScreen;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable))) return;
      if (e.key.toLowerCase() === 'd') setBarOpen(o => !o);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const bar = barOpen && (
    <section aria-label="Demo controls" style={{ flex: 'none', background: '#fff', borderTop: '1.5px dashed var(--color-border)', padding: '10px 16px 12px' }}>
      <div style={{ maxWidth: width, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px 16px', flexWrap: 'wrap' }}>
          <Segmented label="How it arrives" options={VIEWS} value={view} onChange={setView} />
          {view !== 'email' && controlsTop}
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
            {other && (
              <Link href={other.href} style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--color-link)', textDecoration: 'none', marginRight: 8 }}>
                {other.label}
              </Link>
            )}
            {reset && view !== 'email' && (
              <button type="button" onClick={reset.onClick} style={demoBtn}>
                <RotateCcw size={13} aria-hidden /> {reset.label}
              </button>
            )}
            <button type="button" onClick={() => setBarOpen(false)} aria-label="Hide demo controls (D)" style={{ ...demoBtn, padding: 6 }}>
              <X size={14} aria-hidden />
            </button>
          </div>
        </div>
        {controls && view !== 'email' && <div style={{ display: 'flex', alignItems: 'center', gap: '8px 16px', flexWrap: 'wrap' }}>{controls}</div>}
      </div>
    </section>
  );

  if (fill && screen && view === 'app' && !smallScreen) {
    return (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column', fontFamily: 'var(--font-primary)' }}>
        <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', position: 'relative' }}>
          <Narrow.Provider value={false}>{children}</Narrow.Provider>
        </div>
        {bar}
      </div>
    );
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: 'var(--color-bg-hover)', fontFamily: 'var(--font-primary)' }}>
      {/* Padding sits inside the scroller so the day plan's sticky chat bar meets the bottom edge. */}
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
        <div style={{ padding: '20px 16px 24px' }}>
          <Narrow.Provider value={narrow}>
            {view === 'app' && (screen ? (
              smallScreen
                ? <div style={{ height: 'calc(100dvh - 120px)', minHeight: 600, margin: '0 -16px', overflow: 'hidden', position: 'relative' }}>{children}</div>
                : <div style={{ maxWidth: width, margin: '0 auto' }}>{children}</div>
            ) : <Sheet width={width}>{children}</Sheet>)}
            {view === 'phone' && <Phone time={phoneTime ?? email.time} fill={screen}>{screen ? children : <Sheet width={390} bare>{children}</Sheet>}</Phone>}
            {view === 'email' && <EmailClient {...email}><Sheet width={600}>{emailBody ?? children}</Sheet></EmailClient>}
          </Narrow.Provider>
          {!barOpen && (
            <div style={{ maxWidth: width, margin: '24px auto 0', textAlign: 'right' }}>
              <button
                type="button"
                onClick={() => setBarOpen(true)}
                style={{ border: 'none', background: 'none', padding: 4, fontSize: 11.5, color: muted, cursor: 'pointer', fontFamily: 'var(--font-primary)' }}
              >
                Press D for demo controls
              </button>
            </div>
          )}
        </div>
      </div>

      {bar}
    </div>
  );
}

const demoBtn: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  padding: '5px 10px',
  borderRadius: 8,
  border: '1px solid var(--color-border)',
  background: '#fff',
  color: ink,
  fontSize: 12.5,
  fontWeight: 600,
  fontFamily: 'var(--font-primary)',
  cursor: 'pointer',
  whiteSpace: 'nowrap',
};

/** A labelled set of buttons inside the demo controls. */
export function DemoGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
      <span style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: muted, marginRight: 4 }}>{label}</span>
      {children}
    </div>
  );
}

/** Pick one of a few options, as a pill track. */
export function Segmented<T extends string>({ label, options, value, onChange }: { label: string; options: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} style={{ display: 'flex', background: '#E9E6E2', borderRadius: 100, padding: 3 }}>
      {options.map(o => {
        const active = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.id)}
            style={{
              padding: '5px 12px',
              borderRadius: 100,
              border: 'none',
              fontSize: 12.5,
              fontWeight: 600,
              fontFamily: 'var(--font-primary)',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              background: active ? 'var(--color-accent-active)' : 'transparent',
              color: active ? '#fff' : muted,
            }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

function Sheet({ width, bare, children }: { width: number; bare?: boolean; children: ReactNode }) {
  const narrow = useNarrow();
  return (
    <article
      style={{
        maxWidth: width,
        margin: '0 auto',
        background: '#fff',
        border: bare ? 'none' : hairline,
        borderRadius: bare ? 0 : 18,
        padding: narrow ? '22px 20px 28px' : '40px 48px 44px',
        color: ink,
      }}
    >
      {children}
    </article>
  );
}

function Phone({ time, fill, children }: { time: string; fill?: boolean; children: ReactNode }) {
  return (
    <div style={{ width: 390, maxWidth: '100%', margin: '0 auto', border: '10px solid #14171A', borderRadius: 46, overflow: 'hidden', background: '#fff', boxShadow: '0 12px 40px rgba(0,28,53,0.16)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 24px 4px', fontSize: 13, fontWeight: 700 }}>
        <span>{time}</span>
        <span aria-hidden style={{ width: 90, height: 24, borderRadius: 20, background: '#14171A' }} />
        <span aria-hidden style={{ fontSize: 11 }}>5G</span>
      </div>
      <div style={{ height: 720, overflowY: fill ? 'hidden' : 'auto', position: 'relative' }}>{children}</div>
    </div>
  );
}

function EmailClient({ to, subject, time, children }: { to: string; subject: string; time: string; children: ReactNode }) {
  return (
    <div style={{ maxWidth: 680, margin: '0 auto', background: '#fff', border: hairline, borderRadius: 12, overflow: 'hidden' }}>
      <div style={{ padding: '16px 22px', borderBottom: hairline }}>
        <div style={{ fontSize: 17, fontWeight: 600 }}>{subject}</div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 10, fontSize: 12.5, color: muted }}>
          <span aria-hidden style={{ width: 30, height: 30, borderRadius: '50%', background: 'var(--color-accent-active)', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 13 }}>E</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div><strong style={{ color: ink }}>Edify</strong> &lt;briefings@edifysystems.io&gt;</div>
            <div>To {to}</div>
          </div>
          <span>{time}</span>
        </div>
      </div>
      <div style={{ background: 'var(--color-bg-hover)', padding: '24px 16px' }}>{children}</div>
    </div>
  );
}

// ── Type ────────────────────────────────────────────────────────────

export function Masthead({ dateline, headline, children }: { dateline: string; headline: ReactNode; children?: ReactNode }) {
  const narrow = useNarrow();
  return (
    <header style={{ marginBottom: narrow ? 24 : 32 }}>
      <p style={{ margin: 0, fontSize: 12.5, fontWeight: 500, color: muted, fontVariantNumeric: 'tabular-nums' }}>{dateline}</p>
      <h1 style={{ margin: '10px 0 0', fontSize: narrow ? 24 : 30, lineHeight: 1.22, fontWeight: 600, letterSpacing: '-0.015em', maxWidth: 600, textWrap: 'balance' }}>{headline}</h1>
      {children && <p style={{ margin: '12px 0 0', fontSize: narrow ? 15 : 16, lineHeight: 1.6, color: ink, maxWidth: 580 }}>{children}</p>}
    </header>
  );
}

export function Part({ title, meta, children }: { title: string; meta?: ReactNode; children: ReactNode }) {
  const narrow = useNarrow();
  return (
    <section aria-label={title} style={{ borderTop: hairline, paddingTop: narrow ? 18 : 22, marginTop: narrow ? 24 : 32 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 14, flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600, flex: 1, minWidth: 0 }}>{title}</h2>
        {meta && <span style={{ fontSize: 12.5, color: muted }}>{meta}</span>}
      </div>
      {children}
    </section>
  );
}

export function Prose({ children }: { children: ReactNode }) {
  return <p style={{ margin: '14px 0 0', fontSize: 14.5, lineHeight: 1.6, color: ink, maxWidth: 600 }}>{children}</p>;
}

export const Bad = ({ children }: { children: ReactNode }) => <strong style={{ color: bad, fontWeight: 600 }}>{children}</strong>;

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13.5, fontWeight: 600, color: 'var(--color-link)', textDecoration: 'none' }}>
      {children} <ArrowRight size={14} aria-hidden />
    </Link>
  );
}

const smallBtn: CSSProperties = {
  minHeight: 34,
  padding: '6px 14px',
  borderRadius: 8,
  border: 'none',
  background: 'var(--color-accent-active)',
  color: 'var(--color-text-on-active)',
  fontSize: 13,
  fontWeight: 600,
  fontFamily: 'var(--font-primary)',
  cursor: 'pointer',
};

// ── Stats ───────────────────────────────────────────────────────────

export type Stat = { label: string; value: string; delta?: string; tone?: 'good' | 'bad'; note?: string; spark?: number[] };

export function Stats({ items }: { items: Stat[] }) {
  const narrow = useNarrow();
  const cols = narrow ? 2 : items.length;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, rowGap: 18 }}>
      {items.map((s, i) => (
        <div key={s.label} style={{ paddingLeft: i % cols ? (narrow ? 14 : 20) : 0, borderLeft: i % cols ? hairline : 'none', minWidth: 0 }}>
          <div style={{ fontSize: 12.5, color: muted }}>{s.label}</div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, marginTop: 4 }}>
            <span style={{ fontSize: narrow ? 22 : 26, fontWeight: 600, letterSpacing: '-0.01em', fontVariantNumeric: 'tabular-nums' }}>{s.value}</span>
            {s.spark && <Spark values={s.spark} label={`${s.label}, last ${s.spark.length} days`} />}
          </div>
          <div style={{ fontSize: 12.5, marginTop: 2, color: muted, lineHeight: 1.4 }}>
            {s.delta && <span style={{ fontWeight: 600, color: s.tone === 'bad' ? bad : s.tone === 'good' ? good : ink }}>{s.delta}</span>}
            {s.delta && s.note ? ' ' : ''}
            {s.note}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Tiny columns, oldest first, the last one dark. */
export function Spark({ values, label, low }: { values: number[]; label: string; low?: number }) {
  const max = Math.max(...values);
  const min = Math.min(...values) * 0.9;
  return (
    <span role="img" aria-label={label} style={{ display: 'inline-flex', alignItems: 'flex-end', gap: 2, height: 22, marginBottom: 6 }}>
      {values.map((v, i) => (
        <span
          key={i}
          style={{
            width: 5,
            height: `${Math.max(15, ((v - min) / (max - min || 1)) * 100)}%`,
            borderRadius: 1.5,
            background: low !== undefined && v < low ? bad : i === values.length - 1 ? 'var(--color-accent-active)' : 'var(--color-border-subtle)',
          }}
        />
      ))}
    </span>
  );
}

// ── Things to do ────────────────────────────────────────────────────

export type Action = { label: string; doneText: string };

/** One thing that needs the reader. `marker` is a number or a time. */
export function ToDoRow({
  marker,
  markerTone,
  title,
  children,
  why,
  action,
  link,
  first,
}: {
  marker: string;
  markerTone?: 'bad';
  title: string;
  children?: ReactNode;
  why?: string;
  action?: Action;
  link?: { href: string; label: string };
  first?: boolean;
}) {
  const narrow = useNarrow();
  const [done, setDone] = useState(false);
  return (
    <li style={{ display: 'grid', gridTemplateColumns: narrow ? '46px 1fr' : '58px 1fr', gap: 4, padding: '16px 0', borderTop: first ? 'none' : hairline }}>
      <span style={{ fontSize: 14, fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: markerTone === 'bad' ? bad : muted, paddingTop: 1 }}>{marker}</span>
      <div style={{ minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: 15.5, fontWeight: 600, lineHeight: 1.4 }}>{title}</p>
        {children && <p style={{ margin: '4px 0 0', fontSize: 14, lineHeight: 1.55, color: ink }}>{children}</p>}
        {!action && link ? (
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 16, marginTop: 8 }}>
            <span style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: muted }}>{why}</span>
            <TextLink href={link.href}>{link.label}</TextLink>
          </div>
        ) : why && <p style={{ margin: '6px 0 0', fontSize: 12.5, color: muted }}>{why}</p>}
        {action && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginTop: 12 }}>
            {action && (done ? (
              <span role="status" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13.5, fontWeight: 600, color: good }}>
                <Check size={15} aria-hidden /> {action.doneText}
              </span>
            ) : (
              <button type="button" onClick={() => setDone(true)} style={smallBtn}>{action.label}</button>
            ))}
            {link && <TextLink href={link.href}>{link.label}</TextLink>}
          </div>
        )}
      </div>
    </li>
  );
}

export const ToDoList = ({ children }: { children: ReactNode }) => <ol style={{ margin: 0, padding: 0, listStyle: 'none' }}>{children}</ol>;

/** What Edify did without asking, each with its own undo. */
export function Handled({ items }: { items: { at: string; text: string }[] }) {
  const [undone, setUndone] = useState<number[]>([]);
  return (
    <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
      {items.map((it, i) => {
        const off = undone.includes(i);
        return (
          <li key={i} style={{ display: 'grid', gridTemplateColumns: '58px 1fr auto', gap: 4, alignItems: 'baseline', padding: '8px 0', fontSize: 14 }}>
            <span style={{ fontWeight: 600, color: muted, fontVariantNumeric: 'tabular-nums' }}>{it.at}</span>
            <span style={{ lineHeight: 1.5, color: off ? muted : ink, textDecoration: off ? 'line-through' : 'none' }}>{it.text}</span>
            <button
              type="button"
              onClick={() => setUndone(u => (off ? u.filter(x => x !== i) : [...u, i]))}
              style={{ border: 'none', background: 'none', padding: '4px 0 4px 12px', fontSize: 13, fontWeight: 600, color: 'var(--color-link)', cursor: 'pointer', fontFamily: 'var(--font-primary)' }}
            >
              {off ? 'Redo' : 'Undo'}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

// ── Deliveries timeline ─────────────────────────────────────────────

const toMin = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));

export type TimelineRow = { label: string; note: string; drops: { window: [string, string]; status: DeliveryStatus; title: string }[] };

/** Each shop's morning as a strip of delivery windows, with a line at now. */
export function DeliveryTimeline({ rows, from, to, now }: { rows: TimelineRow[]; from: string; to: string; now: string }) {
  const narrow = useNarrow();
  const start = toMin(from);
  const span = toMin(to) - start;
  const x = (hm: string) => `${((toMin(hm) - start) / span) * 100}%`;
  const ticks: string[] = [];
  for (let m = Math.ceil(start / 120) * 120; m <= start + span; m += 120) ticks.push(`${String(m / 60).padStart(2, '0')}:00`);
  const labelCol = narrow ? '1fr' : '170px 1fr';

  /** Overlapping windows go on separate lanes so none hides another. */
  const lanesFor = (drops: TimelineRow['drops']) => {
    const ends: number[] = [];
    return drops.map(d => {
      const lane = ends.findIndex(e => e <= toMin(d.window[0]));
      const at = lane === -1 ? ends.length : lane;
      ends[at] = toMin(d.window[1]);
      return at;
    });
  };
  const LANE = 11;

  const track = (row: TimelineRow) => {
    const lanes = lanesFor(row.drops);
    const count = Math.max(1, ...lanes.map(l => l + 1));
    return (
      <div style={{ position: 'relative', height: count * LANE + 2 }}>
        {ticks.map(t => <span key={t} style={{ position: 'absolute', left: x(t), top: 0, bottom: 0, width: 1, background: 'var(--color-bg-hover)' }} />)}
        {row.drops.map((d, i) => (
          <span
            key={i}
            title={d.title}
            style={{
              position: 'absolute',
              top: 1 + lanes[i] * LANE,
              height: LANE - 2,
              left: x(d.window[0]),
              width: `max(10px, calc(${x(d.window[1])} - ${x(d.window[0])} - 2px))`,
              borderRadius: 3,
              background: STATUS_COLOUR[d.status],
              border: d.status === 'due' ? '1.5px solid var(--color-border)' : 'none',
              boxSizing: 'border-box',
            }}
          />
        ))}
        <span aria-hidden style={{ position: 'absolute', left: x(now), top: -4, bottom: -4, width: 2, background: ink, borderRadius: 1 }} />
      </div>
    );
  };

  return (
    <div>
      <ul style={{ margin: '0 0 16px', padding: 0, listStyle: 'none', display: 'flex', flexWrap: 'wrap', gap: '6px 16px' }}>
        {(['arrived', 'late', 'short', 'missing', 'due'] as DeliveryStatus[]).map(s => (
          <li key={s} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: muted }}>
            <span aria-hidden style={{ width: 10, height: 10, borderRadius: 2.5, background: STATUS_COLOUR[s], border: s === 'due' ? '1.5px solid var(--color-border)' : 'none', boxSizing: 'border-box' }} />
            {DELIVERY_STATUS_LABEL[s]}
          </li>
        ))}
      </ul>
      <div role="list">
        {rows.map(r => (
          <div key={r.label} role="listitem" aria-label={`${r.label}: ${r.note}`} style={{ display: 'grid', gridTemplateColumns: labelCol, gap: narrow ? 6 : 16, alignItems: 'center', padding: '9px 0' }}>
            <div style={{ minWidth: 0, display: narrow ? 'flex' : 'block', gap: 8, alignItems: 'baseline' }}>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{r.label}</div>
              <div style={{ fontSize: 12.5, color: muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.note}</div>
            </div>
            {track(r)}
          </div>
        ))}
      </div>
      <div aria-hidden style={{ display: 'grid', gridTemplateColumns: labelCol, gap: narrow ? 6 : 16, marginTop: 2 }}>
        {!narrow && <span />}
        <div style={{ position: 'relative', height: 16 }}>
          {ticks.map(t => (
            <span key={t} style={{ position: 'absolute', left: x(t), transform: 'translateX(-50%)', fontSize: 11.5, color: muted, fontVariantNumeric: 'tabular-nums' }}>{t}</span>
          ))}
          <span style={{ position: 'absolute', left: x(now), transform: 'translateX(-50%)', top: 16, fontSize: 11.5, fontWeight: 700, color: ink, whiteSpace: 'nowrap' }}>Now</span>
        </div>
      </div>
    </div>
  );
}

// ── Small bars ──────────────────────────────────────────────────────

/** A bar either side of zero, sized to fit a table cell. */
export function MiniDiverge({ value, max }: { value: number; max: number }) {
  const w = Math.min(50, (Math.abs(value) / max) * 50);
  return (
    <span aria-hidden style={{ position: 'relative', display: 'inline-block', width: 56, height: 8, verticalAlign: 'middle' }}>
      <span style={{ position: 'absolute', left: '50%', top: -3, bottom: -3, width: 1, background: 'var(--color-border)' }} />
      <span style={{ position: 'absolute', top: 0, bottom: 0, borderRadius: 2, background: value >= 0 ? good : bad, left: value >= 0 ? '50%' : `${50 - w}%`, width: `${w}%` }} />
    </span>
  );
}

/** One bar split into parts of the day, each labelled with its share. */
export function SplitBar({ parts, label }: { parts: { label: string; value: number; caption: string }[]; label: string }) {
  const total = parts.reduce((n, p) => n + p.value, 0) || 1;
  const shades = ['var(--color-accent-mid)', 'var(--color-accent-active)', 'var(--color-accent-sky)'];
  return (
    <div role="img" aria-label={label}>
      <div style={{ display: 'flex', gap: 3, height: 12 }}>
        {parts.map((p, i) => <span key={p.label} style={{ flex: p.value / total, background: shades[i % shades.length], borderRadius: 3 }} />)}
      </div>
      <div style={{ display: 'flex', gap: 3, marginTop: 8 }}>
        {parts.map(p => (
          <div key={p.label} style={{ flex: p.value / total, minWidth: 0 }}>
            <div style={{ fontSize: 12.5, color: muted }}>{p.label}</div>
            <div style={{ fontSize: 14, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{p.caption}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Footer ──────────────────────────────────────────────────────────

export function SignOff({ children, href }: { children: ReactNode; href?: string }) {
  return (
    <footer style={{ borderTop: hairline, marginTop: 32, paddingTop: 16, fontSize: 12.5, lineHeight: 1.6, color: muted }}>
      {children}
      {href && (
        <>
          {' '}
          <Link href={href} style={{ color: 'var(--color-link)', fontWeight: 600, textDecoration: 'none' }}>Change this briefing</Link>
        </>
      )}
    </footer>
  );
}
