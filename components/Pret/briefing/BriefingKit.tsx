'use client';

import Link from 'next/link';
import { createContext, useContext, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowRight, Check, Sparkles } from 'lucide-react';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import type { DeliveryStatus } from './briefingData';
import { DELIVERY_STATUS_LABEL } from './briefingData';

/**
 * Building blocks for a briefing. A briefing is one column of short
 * sections, so the same layout reads in Edify, pinned on a phone, or as an
 * email. Charts are plain blocks with their numbers written out, so they
 * survive an email client and a screen reader.
 */

const Narrow = createContext(false);
export const useNarrow = () => useContext(Narrow);

export type BriefingView = 'app' | 'phone' | 'email';

const VIEWS: { id: BriefingView; label: string }[] = [
  { id: 'app', label: 'In Edify' },
  { id: 'phone', label: 'On a phone' },
  { id: 'email', label: 'In email' },
];

export const STATUS_COLOUR: Record<DeliveryStatus, string> = {
  arrived: 'var(--color-success)',
  short: '#B7791F',
  late: 'var(--color-review)',
  missing: 'var(--color-error)',
  due: '#ffffff',
};

const text = {
  primary: 'var(--color-text-primary)',
  secondary: 'var(--color-text-secondary)',
};

// ── Frame: how the briefing arrives ─────────────────────────────────

export function BriefingFrame({
  width,
  email,
  other,
  children,
}: {
  width: number;
  email: { to: string; subject: string; time: string };
  other: { href: string; label: string };
  children: ReactNode;
}) {
  const [view, setView] = useState<BriefingView>('app');
  const smallScreen = useMediaQuery('(max-width: 640px)');
  const narrow = view === 'phone' || smallScreen;

  return (
    <div style={{ minHeight: '100%', background: 'var(--color-bg-hover)', fontFamily: 'var(--font-primary)', padding: '16px 16px 56px' }}>
      <div style={{ maxWidth: Math.max(width, 600) + 40, margin: '0 auto 16px', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div role="radiogroup" aria-label="How it arrives" style={{ display: 'flex', background: '#E9E6E2', borderRadius: 100, padding: 3 }}>
          {VIEWS.map(v => {
            const active = v.id === view;
            return (
              <button
                key={v.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setView(v.id)}
                style={{
                  padding: '7px 14px',
                  borderRadius: 100,
                  border: 'none',
                  fontSize: 13,
                  fontWeight: 600,
                  fontFamily: 'var(--font-primary)',
                  cursor: 'pointer',
                  background: active ? 'var(--color-accent-active)' : 'transparent',
                  color: active ? '#fff' : text.secondary,
                }}
              >
                {v.label}
              </button>
            );
          })}
        </div>
        <Link href={other.href} style={{ marginLeft: 'auto', fontSize: 13, fontWeight: 600, color: 'var(--color-link)' }}>
          {other.label}
        </Link>
      </div>

      <Narrow.Provider value={narrow}>
        {view === 'app' && <div style={{ maxWidth: width, margin: '0 auto' }}>{children}</div>}
        {view === 'phone' && <Phone time={email.time}>{children}</Phone>}
        {view === 'email' && <EmailClient {...email}>{children}</EmailClient>}
      </Narrow.Provider>
    </div>
  );
}

function Phone({ time, children }: { time: string; children: ReactNode }) {
  return (
    <div style={{ width: 390, maxWidth: '100%', margin: '0 auto', border: '10px solid #14171A', borderRadius: 46, overflow: 'hidden', background: 'var(--color-bg-hover)', boxShadow: '0 12px 40px rgba(0,28,53,0.18)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 24px 6px', fontSize: 13, fontWeight: 700, color: text.primary }}>
        <span>{time}</span>
        <span aria-hidden style={{ width: 90, height: 24, borderRadius: 20, background: '#14171A' }} />
        <span aria-hidden style={{ fontSize: 11 }}>5G</span>
      </div>
      <div style={{ height: 720, overflowY: 'auto', padding: '6px 10px 24px' }}>{children}</div>
    </div>
  );
}

function EmailClient({ to, subject, time, children }: { to: string; subject: string; time: string; children: ReactNode }) {
  return (
    <div style={{ maxWidth: 680, margin: '0 auto', background: '#fff', border: '1px solid var(--color-border-subtle)', borderRadius: 12, overflow: 'hidden' }}>
      <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--color-border-subtle)' }}>
        <div style={{ fontSize: 17, fontWeight: 700, color: text.primary }}>{subject}</div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 10, fontSize: 12.5, color: text.secondary }}>
          <span aria-hidden style={{ width: 30, height: 30, borderRadius: '50%', background: 'var(--color-accent-active)', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 13 }}>E</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div><strong style={{ color: text.primary }}>Edify</strong> &lt;briefings@edifysystems.io&gt;</div>
            <div>To {to}</div>
          </div>
          <span>{time}</span>
        </div>
      </div>
      <div style={{ background: 'var(--color-bg-hover)', padding: '20px 16px' }}>
        <div style={{ maxWidth: 600, margin: '0 auto' }}>{children}</div>
      </div>
    </div>
  );
}

// ── Page parts ──────────────────────────────────────────────────────

export function Masthead({ kicker, title, meta, children }: { kicker: string; title: string; meta: string; children?: ReactNode }) {
  const narrow = useNarrow();
  return (
    <header style={{ padding: narrow ? '14px 6px 16px' : '8px 4px 20px' }}>
      <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: text.secondary }}>{kicker}</p>
      <h1 style={{ margin: '4px 0 0', fontSize: narrow ? 24 : 28, lineHeight: 1.2, fontWeight: 700, color: text.primary }}>{title}</h1>
      <p style={{ margin: '4px 0 0', fontSize: 13, color: text.secondary }}>{meta}</p>
      {children && <p style={{ margin: '14px 0 0', fontSize: narrow ? 16 : 17, lineHeight: 1.5, color: text.primary, maxWidth: 620 }}>{children}</p>}
    </header>
  );
}

export function Section({ title, aside, children, flush }: { title: string; aside?: ReactNode; children: ReactNode; flush?: boolean }) {
  const narrow = useNarrow();
  return (
    <section aria-label={title} style={{ background: '#fff', border: '1px solid var(--color-border-subtle)', borderRadius: 14, padding: flush ? 0 : narrow ? '14px 14px' : '16px 20px', marginBottom: 12 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, padding: flush ? (narrow ? '14px 14px 0' : '16px 20px 0') : 0, marginBottom: 10 }}>
        <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: text.primary, flex: 1 }}>{title}</h2>
        {aside && <span style={{ fontSize: 12, color: text.secondary }}>{aside}</span>}
      </div>
      {children}
    </section>
  );
}

export type Kpi = { label: string; value: string; sub: string; tone?: 'good' | 'bad' };

export function KpiStrip({ items }: { items: Kpi[] }) {
  const narrow = useNarrow();
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${narrow ? 2 : items.length}, 1fr)`, gap: 8, marginBottom: 12 }}>
      {items.map(k => (
        <div key={k.label} style={{ background: '#fff', border: '1px solid var(--color-border-subtle)', borderRadius: 12, padding: '12px 14px' }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: text.secondary }}>{k.label}</div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4, color: text.primary, fontVariantNumeric: 'tabular-nums' }}>{k.value}</div>
          <div style={{ fontSize: 12, marginTop: 2, fontWeight: k.tone ? 600 : 400, color: k.tone === 'good' ? 'var(--color-success)' : k.tone === 'bad' ? 'var(--color-error)' : text.secondary }}>{k.sub}</div>
        </div>
      ))}
    </div>
  );
}

export const btn = (primary: boolean): CSSProperties => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  minHeight: 36,
  padding: '7px 14px',
  borderRadius: 8,
  border: primary ? 'none' : '1px solid var(--color-border)',
  background: primary ? 'var(--color-accent-active)' : '#fff',
  color: primary ? 'var(--color-text-on-active)' : text.primary,
  fontSize: 13,
  fontWeight: 600,
  fontFamily: 'var(--font-primary)',
  textDecoration: 'none',
  cursor: 'pointer',
  whiteSpace: 'nowrap',
});

export type NeedAction = { label: string; href?: string; doneText?: string };

/** One thing that needs a person. The first action can be done from here; the second opens Edify. */
export function NeedItem({ n, title, body, source, actions, tone = 'bad' }: { n: number; title: string; body: string; source: string; actions: NeedAction[]; tone?: 'bad' | 'neutral' }) {
  const [done, setDone] = useState<string | null>(null);
  return (
    <li style={{ display: 'flex', gap: 12, padding: '14px 0', borderTop: n > 1 ? '1px solid var(--color-border-subtle)' : 'none' }}>
      <span aria-hidden style={{ flexShrink: 0, width: 24, height: 24, borderRadius: '50%', background: tone === 'bad' ? 'var(--color-error-light)' : 'var(--color-bg-hover)', color: tone === 'bad' ? 'var(--color-error)' : text.primary, fontSize: 12, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
        {n}
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: 15, fontWeight: 700, lineHeight: 1.35, color: text.primary }}>{title}</p>
        <p style={{ margin: '4px 0 0', fontSize: 13.5, lineHeight: 1.5, color: text.primary }}>{body}</p>
        <p style={{ margin: '6px 0 0', fontSize: 12, color: text.secondary }}>{source}</p>
        {done ? (
          <p role="status" style={{ margin: '10px 0 0', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, color: 'var(--color-success)' }}>
            <Check size={15} aria-hidden /> {done}
          </p>
        ) : (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
            {actions.map((a, i) =>
              a.href ? (
                <Link key={a.label} href={a.href} style={btn(i === 0)}>{a.label}</Link>
              ) : (
                <button key={a.label} type="button" onClick={() => setDone(a.doneText ?? 'Done')} style={btn(i === 0)}>{a.label}</button>
              ),
            )}
          </div>
        )}
      </div>
    </li>
  );
}

export function NeedList({ children }: { children: ReactNode }) {
  return <ol style={{ margin: 0, padding: 0, listStyle: 'none' }}>{children}</ol>;
}

/** A line Edify wrote: what it noticed or did, kept apart from the facts. */
export function EdifyNote({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: 'flex', gap: 8, marginTop: 12, padding: '10px 12px', borderRadius: 10, background: 'var(--color-info-light)', fontSize: 13, lineHeight: 1.5, color: text.primary }}>
      <Sparkles size={15} aria-hidden style={{ flexShrink: 0, marginTop: 2, color: 'var(--color-info)' }} />
      <div>{children}</div>
    </div>
  );
}

export function MoreLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 12, fontSize: 13, fontWeight: 600, color: 'var(--color-link)', textDecoration: 'none' }}>
      {children} <ArrowRight size={14} aria-hidden />
    </Link>
  );
}

// ── Charts ──────────────────────────────────────────────────────────

const STATUS_ORDER: DeliveryStatus[] = ['arrived', 'late', 'short', 'missing', 'due'];

export function StatusSwatch({ status }: { status: DeliveryStatus }) {
  return (
    <span aria-hidden style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: STATUS_COLOUR[status], border: status === 'due' ? '1.5px solid var(--color-border)' : 'none', flexShrink: 0 }} />
  );
}

export function StatusLegend({ counts }: { counts: Record<DeliveryStatus, number> }) {
  return (
    <ul style={{ margin: '0 0 12px', padding: 0, listStyle: 'none', display: 'flex', flexWrap: 'wrap', gap: '6px 14px' }}>
      {STATUS_ORDER.map(s => (
        <li key={s} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: text.primary }}>
          <StatusSwatch status={s} /> {DELIVERY_STATUS_LABEL[s]} <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{counts[s]}</strong>
        </li>
      ))}
    </ul>
  );
}

/** One row per shop: a block per delivery, coloured by how it went. */
export function DeliveryStrip({ label, statuses, note }: { label: string; statuses: DeliveryStatus[]; note: string }) {
  const narrow = useNarrow();
  const sorted = [...statuses].sort((a, b) => STATUS_ORDER.indexOf(a) - STATUS_ORDER.indexOf(b));
  return (
    <div style={{ display: 'grid', gridTemplateColumns: narrow ? '1fr' : '120px 1fr', gap: narrow ? 6 : 12, alignItems: 'center', padding: '8px 0', borderTop: '1px solid var(--color-border-subtle)' }}>
      <span style={{ fontSize: 13, fontWeight: 600, color: text.primary }}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
        <div role="img" aria-label={`${label}: ${note}`} style={{ display: 'flex', gap: 3, flexShrink: 0 }}>
          {sorted.map((s, i) => (
            <span key={i} style={{ width: 28, height: 14, borderRadius: 3, background: STATUS_COLOUR[s], border: s === 'due' ? '1.5px solid var(--color-border)' : 'none', boxSizing: 'border-box' }} />
          ))}
        </div>
        <span style={{ fontSize: 12.5, color: text.secondary, minWidth: 0 }}>{note}</span>
      </div>
    </div>
  );
}

/** Small weekly columns, oldest first, with the last value written out. */
export function WeekColumns({ label, values, format, low }: { label: string; values: number[]; format: (n: number) => string; low: number }) {
  const min = 70;
  const last = values[values.length - 1];
  const falling = last < values[0] - 5;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
      <span style={{ fontSize: 12.5, fontWeight: 600, color: text.primary }}>{label}</span>
      <div role="img" aria-label={`${label}, last four weeks: ${values.map(format).join(', ')}`} style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 44 }}>
        {values.map((v, i) => (
          <span key={i} style={{ flex: 1, maxWidth: 18, height: `${Math.max(8, ((v - min) / (100 - min)) * 100)}%`, borderRadius: '3px 3px 0 0', background: v < low ? 'var(--color-error)' : i === values.length - 1 ? 'var(--color-accent-active)' : 'var(--color-border-subtle)' }} />
        ))}
      </div>
      <span style={{ fontSize: 13, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: falling ? 'var(--color-error)' : text.primary }}>
        {format(last)} <span style={{ fontWeight: 400, color: text.secondary }}>last week</span>
      </span>
    </div>
  );
}

/** Bars either side of zero, e.g. sales against forecast by shop. */
export function DivergingBars({ rows, format, max }: { rows: { label: string; value: number }[]; format: (n: number) => string; max: number }) {
  const narrow = useNarrow();
  return (
    <div role="img" aria-label={rows.map(r => `${r.label} ${format(r.value)}`).join(', ')} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {rows.map(r => {
        const w = Math.min(50, (Math.abs(r.value) / max) * 50);
        const up = r.value >= 0;
        return (
          <div key={r.label} style={{ display: 'grid', gridTemplateColumns: narrow ? '92px 1fr 52px' : '120px 1fr 56px', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 12.5, color: text.primary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.label}</span>
            <div style={{ position: 'relative', height: 14 }}>
              <span style={{ position: 'absolute', left: '50%', top: -3, bottom: -3, width: 1, background: 'var(--color-border)' }} />
              <span style={{ position: 'absolute', top: 0, bottom: 0, borderRadius: 3, background: up ? 'var(--color-success)' : 'var(--color-error)', left: up ? '50%' : `${50 - w}%`, width: `${w}%` }} />
            </div>
            <span style={{ fontSize: 12.5, fontWeight: 700, textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: up ? 'var(--color-success)' : 'var(--color-error)' }}>{format(r.value)}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Columns for a run of days or dayparts, with an optional target tick on each. */
export function Columns({ bars, height = 96, label }: { bars: { label: string; value: number; target?: number; caption?: string; strong?: boolean }[]; height?: number; label: string }) {
  const max = Math.max(...bars.map(b => Math.max(b.value, b.target ?? 0))) * 1.08;
  return (
    <div role="img" aria-label={label} style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
      {bars.map(b => (
        <div key={b.label} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
          {b.caption && <span style={{ fontSize: 11.5, fontWeight: 600, color: text.primary, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{b.caption}</span>}
          <div style={{ position: 'relative', width: '100%', maxWidth: 44, height }}>
            <span style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: `${(b.value / max) * 100}%`, borderRadius: '4px 4px 0 0', background: b.strong ? 'var(--color-accent-active)' : 'var(--color-accent-mid)' }} />
            {b.target !== undefined && (
              <span style={{ position: 'absolute', left: -3, right: -3, bottom: `${(b.target / max) * 100}%`, height: 2, background: 'var(--color-text-primary)' }} />
            )}
          </div>
          <span style={{ fontSize: 11.5, color: text.secondary, whiteSpace: 'nowrap' }}>{b.label}</span>
        </div>
      ))}
    </div>
  );
}

// ── Footer: how this briefing is made ───────────────────────────────

export function HowItsMade({ rows, href }: { rows: [string, string][]; href?: string }) {
  return (
    <footer style={{ padding: '8px 6px 0' }}>
      <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '4px 12px', fontSize: 12.5, color: text.secondary }}>
        {rows.map(([k, v]) => (
          <div key={k} style={{ display: 'contents' }}>
            <dt style={{ fontWeight: 600 }}>{k}</dt>
            <dd style={{ margin: 0 }}>{v}</dd>
          </div>
        ))}
      </dl>
      {href && <MoreLink href={href}>Change what&apos;s in this briefing</MoreLink>}
    </footer>
  );
}
