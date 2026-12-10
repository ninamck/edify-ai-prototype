'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ChevronRight, Search } from 'lucide-react';
import StyledSelect from '@/components/ui/StyledSelect';
import { ACCOUNTS, accountLabel } from './nsFixtures';
import { STATUS_LABEL, type JournalStatus } from './nsEngine';

/** Shared look for the NetSuite integration views. Table and button styles follow /settings/sites. */

export const srOnly: CSSProperties = {
  position: 'absolute', width: 1, height: 1, padding: 0, margin: -1, overflow: 'hidden', clip: 'rect(0, 0, 0, 0)', whiteSpace: 'nowrap', border: 0,
};

export const pageStack: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 32 };

export type BadgeTone = 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'pending';

const BADGE_TONE: Record<BadgeTone, CSSProperties> = {
  success: { background: 'var(--color-success-light)', borderColor: 'var(--color-success-border)', color: 'var(--color-success)' },
  warning: { background: 'var(--color-warning-light)', borderColor: 'var(--color-warning-border)', color: 'var(--color-warning)' },
  error:   { background: 'var(--color-error-light)', borderColor: 'var(--color-error-border)', color: 'var(--color-error)' },
  info:    { background: 'var(--color-info-light)', borderColor: 'var(--color-info-border)', color: 'var(--color-info)' },
  neutral: { background: '#ECEBE9', borderColor: '#D8D6D3', color: 'var(--color-text-secondary)' },
  // Dashed like Placeholder: an open question for Pret, never a status.
  pending: {
    background: 'var(--color-bg-hover)', borderColor: 'var(--color-border)', borderStyle: 'dashed', color: 'var(--color-text-primary)',
    whiteSpace: 'normal', lineHeight: 1.35, borderRadius: 12,
  },
};

/** The production StatusBadge (edify/web components/ui/status-badge.tsx): tinted field, tinted border, medium-weight text. */
export function Badge({ tone, title, children }: { tone: BadgeTone; title?: string; children: ReactNode }) {
  return (
    <span
      title={title}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 999, border: '1px solid',
        fontSize: 12, fontWeight: 500, lineHeight: 1, whiteSpace: 'nowrap', fontFamily: 'var(--font-primary)',
        ...BADGE_TONE[tone],
      }}
    >
      {children}
    </span>
  );
}

const below = (el: HTMLElement | null) => {
  const r = el?.getBoundingClientRect();
  return r ? { top: r.bottom + 6, left: Math.min(r.left, window.innerWidth - 316) } : null;
};

/**
 * Shows `hint` under its child on hover or keyboard focus; Escape dismisses it.
 * The child must be focusable and carry aria-describedby={id}.
 */
export function HoverHint({ id, hint, children }: { id: string; hint: ReactNode; children: ReactNode }) {
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [at, setAt] = useState<{ top: number; left: number } | null>(null);
  const trigger = useRef<HTMLSpanElement>(null);
  const open = (hover || focus) && !dismissed && at !== null;
  const place = () => setAt(below(trigger.current));
  const active = hover || focus;
  useEffect(() => {
    if (!active) return;
    const onScroll = () => setAt(below(trigger.current));
    window.addEventListener('scroll', onScroll, true);
    return () => window.removeEventListener('scroll', onScroll, true);
  }, [active]);
  return (
    <span
      ref={trigger}
      style={{ display: 'inline-flex' }}
      onMouseEnter={() => { place(); setHover(true); }}
      onMouseLeave={() => { setHover(false); setDismissed(false); }}
      onFocus={() => { place(); setFocus(true); }}
      onBlur={() => { setFocus(false); setDismissed(false); }}
      onKeyDown={e => { if (e.key === 'Escape') setDismissed(true); }}
    >
      {children}
      <span
        id={id}
        role="tooltip"
        style={open ? {
          position: 'fixed', top: at?.top, left: at?.left, zIndex: 50, width: 300, padding: '12px 14px',
          background: '#ffffff', border: '1px solid var(--color-border-subtle)', borderRadius: 8,
          boxShadow: '0 8px 24px rgba(0, 12, 24, 0.14)', fontSize: 12.5, lineHeight: 1.5, fontWeight: 400,
          color: 'var(--color-text-primary)', textAlign: 'left',
        } : srOnly}
      >
        {hint}
      </span>
    </span>
  );
}

export function SampleDataPill() {
  return <Badge tone="neutral" title="Every figure on these screens comes from generated sample data">Sample data</Badge>;
}

export function PretToConfirm({ children = 'Pret to confirm' }: { children?: ReactNode }) {
  return <Badge tone="pending">{children}</Badge>;
}

const STATUS_TONE: Record<JournalStatus, BadgeTone> = {
  posted: 'success',
  awaiting: 'info',
  held: 'warning',
  failed: 'error',
  'to-close': 'neutral',
};

export function JournalStatusPill({ status }: { status: JournalStatus }) {
  return <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>;
}

// ── Cards ──────────────────────────────────────────────────────────

export function Card({ id, title, description, rightSlot, children }: { id?: string; title: string; description?: ReactNode; rightSlot?: ReactNode; children: ReactNode }) {
  const headingId = id ? `${id}-h` : undefined;
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      style={{
        borderTop: '1px solid var(--color-border-subtle)', paddingTop: 32,
        display: 'flex', flexDirection: 'column', gap: 28, scrollMarginTop: 72,
      }}
    >
      <header style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 id={headingId} style={{ margin: 0, fontSize: 17, fontWeight: 700, lineHeight: 1.3, color: 'var(--color-text-primary)' }}>{title}</h2>
          {description && <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 6, lineHeight: 1.55, maxWidth: 720 }}>{description}</div>}
        </div>
        {rightSlot}
      </header>
      {children}
    </section>
  );
}

export const subHeading: CSSProperties = { margin: 0, fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)' };
export const muted: CSSProperties = { margin: 0, fontSize: 12, color: 'var(--color-text-secondary)', lineHeight: 1.5 };

/** Headline counts, laid out like Bank matching. */
export function StatGrid({ items, label }: { label: string; items: { label: string; value: ReactNode; note?: ReactNode; href?: string }[] }) {
  const router = useRouter();
  return (
    <dl
      aria-label={label}
      style={{
        margin: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 1,
        background: 'var(--color-border-subtle)', border: '1px solid var(--color-border-subtle)', borderRadius: 'var(--radius-card)', overflow: 'hidden',
      }}
    >
      {items.map(c => {
        const href = c.href;
        return (
          // The label link is the keyboard and screen-reader target; clicking anywhere else on the tile follows it too.
          <div
            key={c.label}
            onClick={href ? e => { if (!(e.target as HTMLElement).closest('a')) router.push(href); } : undefined}
            style={{ background: '#ffffff', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 4, cursor: href ? 'pointer' : undefined }}
          >
            <dt style={{ fontSize: 12.5, color: 'var(--color-text-secondary)' }}>
              {href ? (
                <Link href={href} style={{ display: 'inline-flex', alignItems: 'center', gap: 2, color: 'var(--color-link)', fontWeight: 600, textDecoration: 'none' }}>
                  {c.label}<ChevronRight size={14} aria-hidden />
                </Link>
              ) : c.label}
            </dt>
            <dd style={{ margin: 0, fontSize: 22, fontWeight: 700, lineHeight: 1.2, color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums' }}>{c.value}</dd>
            {c.note && <dd style={{ margin: 0, fontSize: 12, color: 'var(--color-text-secondary)', lineHeight: 1.4 }}>{c.note}</dd>}
          </div>
        );
      })}
    </dl>
  );
}

// ── Tables ─────────────────────────────────────────────────────────

export const tableWrap: CSSProperties = { border: '1px solid var(--color-border-subtle)', borderRadius: 'var(--radius-card)', overflowX: 'auto', background: '#ffffff' };
export const table: CSSProperties = { width: '100%', borderCollapse: 'collapse', fontFamily: 'var(--font-primary)' };

export function Th({ children, align = 'left', width }: { children?: ReactNode; align?: 'left' | 'right'; width?: number | string }) {
  return (
    <th
      scope="col"
      style={{
        textAlign: align, padding: '12px 16px', fontSize: 10.5, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase',
        color: 'var(--color-text-muted)', background: 'var(--color-bg-surface)', borderBottom: '1px solid var(--color-border-subtle)', whiteSpace: 'nowrap', width,
      }}
    >
      {children}
    </th>
  );
}

export function Td({ children, align = 'left', colSpan, muted: isMuted, style }: { children?: ReactNode; align?: 'left' | 'right'; colSpan?: number; muted?: boolean; style?: CSSProperties }) {
  return (
    <td
      colSpan={colSpan}
      style={{
        textAlign: align, padding: '16px', fontSize: 13, lineHeight: 1.45, verticalAlign: 'top', borderTop: '1px solid var(--color-border-subtle)',
        color: isMuted ? 'var(--color-text-secondary)' : 'var(--color-text-primary)', fontVariantNumeric: align === 'right' ? 'tabular-nums' : undefined,
        ...style,
      }}
    >
      {children}
    </td>
  );
}

// ── Controls ───────────────────────────────────────────────────────

export const primaryBtn: CSSProperties = {
  padding: '8px 14px', minHeight: 36, borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'var(--font-primary)',
  background: 'var(--color-accent-active)', color: 'var(--color-text-on-active)', border: '1px solid var(--color-accent-active)',
  cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap',
};

export const secondaryBtn: CSSProperties = {
  padding: '7px 12px', minHeight: 36, borderRadius: 8, fontSize: 12.5, fontWeight: 700, fontFamily: 'var(--font-primary)',
  background: '#ffffff', color: 'var(--color-text-primary)', border: '1px solid var(--color-border)',
  cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap',
};

export const linkBtn: CSSProperties = {
  padding: '4px 2px', minHeight: 28, border: 'none', background: 'transparent', color: 'var(--color-link)', fontSize: 12.5, fontWeight: 700,
  fontFamily: 'var(--font-primary)', cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2, whiteSpace: 'nowrap',
};

export const disabledStyle = (disabled: boolean): CSSProperties => (disabled ? { opacity: 0.5, cursor: 'not-allowed' } : {});

export const inputStyle: CSSProperties = {
  padding: '8px 10px', minHeight: 38, borderRadius: 8, border: '1px solid var(--color-border)', background: '#ffffff',
  fontSize: 13, fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)',
};

export const labelText: CSSProperties = { fontSize: 11.5, fontWeight: 700, color: 'var(--color-text-secondary)' };

export function SearchBox({ id, label, value, onChange, placeholder }: { id: string; label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div style={{ position: 'relative' }}>
      <label htmlFor={id} style={srOnly}>{label}</label>
      <Search size={14} aria-hidden style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)', pointerEvents: 'none' }} />
      <input id={id} type="search" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} style={{ ...inputStyle, paddingLeft: 30, minWidth: 220, fontSize: 12.5 }} />
    </div>
  );
}

/** Pill choice with the selected state announced, for two or three options. */
export function Choice<T extends string>({ label, options, value, onChange }: { label: string; options: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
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
              padding: '7px 12px', minHeight: 34, borderRadius: 999, fontSize: 12, fontWeight: 700, fontFamily: 'var(--font-primary)',
              background: active ? 'var(--color-accent-active)' : '#ffffff', color: active ? 'var(--color-text-on-active)' : 'var(--color-text-secondary)',
              border: `1px solid ${active ? 'var(--color-accent-active)' : 'var(--color-border)'}`, cursor: 'pointer', whiteSpace: 'nowrap',
            }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** A labelled field row for the Setup view. */
export function Row({ label, hint, children }: { label: ReactNode; hint?: ReactNode; children: ReactNode }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 220px) minmax(0, 1fr)', gap: 12, alignItems: 'flex-start' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, paddingTop: 7 }}>
        <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--color-text-primary)' }}>{label}</span>
        {hint && <span style={{ fontSize: 11.5, color: 'var(--color-text-secondary)', lineHeight: 1.4 }}>{hint}</span>}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, alignItems: 'flex-start' }}>{children}</div>
    </div>
  );
}

export function Placeholder({ children }: { children: ReactNode }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', minHeight: 38, padding: '0 12px', borderRadius: 8, background: 'var(--color-bg-hover)', border: '1px dashed var(--color-border)', fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)' }}>
      {children}
    </span>
  );
}

/** Picker over NetSuite's synced chart of accounts. Inactive accounts show their state and can't be chosen. */
export function AccountSelect({ id, label, value, onChange, accountActive, allowNone }: {
  id?: string; label: string; value: string | null; onChange: (code: string | null) => void; accountActive: (code: string) => boolean; allowNone?: boolean;
}) {
  return (
    <StyledSelect id={id} aria-label={label} width={280} height={36} value={value ?? ''} onChange={e => onChange(e.target.value || null)}>
      {(allowNone || !value) && <option value="">No account</option>}
      {ACCOUNTS.map(a => {
        const active = accountActive(a.code);
        return (
          <option key={a.code} value={a.code} disabled={!active && a.code !== value}>
            {accountLabel(a.code)}{active ? '' : ' (inactive)'}
          </option>
        );
      })}
    </StyledSelect>
  );
}

// ── Pagination ─────────────────────────────────────────────────────

export const PAGE_SIZE = 25;

export function Pager({ page, total, onPage, label }: { page: number; total: number; onPage: (p: number) => void; label: string }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (total === 0) return null;
  const from = page * PAGE_SIZE + 1;
  const to = Math.min(total, (page + 1) * PAGE_SIZE);
  return (
    <nav aria-label={`${label} pages`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
      <span style={muted} aria-live="polite">{from} to {to} of {total}</span>
      <div style={{ display: 'flex', gap: 6 }}>
        <button type="button" style={{ ...secondaryBtn, ...disabledStyle(page === 0) }} disabled={page === 0} onClick={() => onPage(page - 1)}>Previous</button>
        <span style={{ ...muted, alignSelf: 'center' }}>Page {page + 1} of {pages}</span>
        <button type="button" style={{ ...secondaryBtn, ...disabledStyle(page >= pages - 1) }} disabled={page >= pages - 1} onClick={() => onPage(page + 1)}>Next</button>
      </div>
    </nav>
  );
}

// ── Sub-navigation ─────────────────────────────────────────────────

export type SegmentedTab = { href: string; label: string; active: boolean; count?: number; countLabel?: string };

/** Route tabs in the production NavTabBar chrome (edify/web components/ui/tab-bar.tsx):
 *  a grey rounded track, the current view as a navy pill, an optional count chip. */
export function SegmentedTabs({ label, tabs }: { label: string; tabs: SegmentedTab[] }) {
  return (
    <nav
      aria-label={label}
      style={{
        display: 'inline-flex', alignSelf: 'flex-start', maxWidth: '100%', overflowX: 'auto', alignItems: 'center',
        padding: 3, borderRadius: 999, background: '#ECEBE9',
      }}
    >
      {tabs.map(t => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.active ? 'page' : undefined}
          style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, flexShrink: 0, height: 42, padding: '0 18px',
            borderRadius: 999, fontSize: 13, fontWeight: 600, fontFamily: 'var(--font-primary)', textDecoration: 'none', whiteSpace: 'nowrap',
            background: t.active ? 'var(--color-accent-active)' : 'transparent',
            color: t.active ? 'var(--color-text-on-active)' : 'var(--color-text-secondary)',
          }}
        >
          {t.label}
          {!!t.count && (
            <span style={{
              minWidth: 18, padding: '1px 6px', borderRadius: 999, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 12, fontWeight: 700, lineHeight: 1.25,
              background: t.active ? 'rgba(255,255,255,0.25)' : 'var(--color-border-subtle)',
              color: t.active ? 'var(--color-text-on-active)' : 'var(--color-text-secondary)',
            }}>
              {t.count}<span style={srOnly}> {t.countLabel}</span>
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}
