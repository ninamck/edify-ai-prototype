'use client';

import { useState, type CSSProperties, type ReactNode } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import * as ui from '@/components/Pret/supportCentreUi';
import { PillRow } from '@/components/Feed/commands/cards/CardShell';
import { Status } from './TaskBriefing';

/**
 * Anything sent to shops (a task or a recall) shows the same way: a header that
 * opens it, with how many shops are done and how many are late, then one list
 * of shops that still works at 500.
 */

export type ShopState = 'late' | 'waiting' | 'done' | 'off';

export type ShopRow = {
  id: string;
  name: string;
  /** Under the shop name: who it went to. */
  sub?: ReactNode;
  state: ShopState;
  status: ReactNode;
  /** Under the status: what they did, reminders, follow-ups. */
  detail?: ReactNode;
  action?: ReactNode;
};

/** Rows shown at a time, and the size where filters and search appear. */
const PAGE = 20;
const ORDER: Record<ShopState, number> = { late: 0, waiting: 1, done: 2, off: 3 };

type Filter = Exclude<ShopState, 'off'> | 'all';
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'late', label: 'Late' },
  { value: 'waiting', label: 'Waiting' },
  { value: 'done', label: 'Done' },
  { value: 'all', label: 'All' },
];

/** Secondary actions beside the Remind button. */
export const linkBtn: CSSProperties = {
  padding: '6px 0',
  minHeight: 32,
  border: 'none',
  background: 'none',
  font: 'inherit',
  fontSize: 13,
  fontWeight: 600,
  color: 'var(--color-accent-deep)',
  textDecoration: 'underline',
  textUnderlineOffset: 3,
  cursor: 'pointer',
};

export const shopCount = (n: number, noun = 'shop') => `${n.toLocaleString('en-GB')} ${n === 1 ? noun : `${noun}s`}`;

/** Chase the late shops first; when none are late, everyone not done. */
export function chaseOf(rows: ShopRow[]): { ids: string[]; label: string } {
  const late = rows.filter(r => r.state === 'late');
  if (late.length) return { ids: late.map(r => r.id), label: `Remind the ${late.length.toLocaleString('en-GB')} late ${late.length === 1 ? 'shop' : 'shops'}` };
  const waiting = rows.filter(r => r.state === 'waiting');
  return { ids: waiting.map(r => r.id), label: `Remind the ${shopCount(waiting.length)} not done` };
}

export function SentHeader({ title, badge, lines, rows, noun, open, onToggle }: {
  title: ReactNode;
  badge?: ReactNode;
  lines?: ReactNode[];
  rows: ShopRow[];
  /** What the rows are called: recalls say "site". */
  noun?: string;
  open: boolean;
  onToggle: () => void;
}) {
  const counted = rows;
  const done = rows.filter(r => r.state === 'done').length;
  const late = rows.filter(r => r.state === 'late').length;
  return (
    <button type="button" onClick={onToggle} aria-expanded={open} style={{ all: 'unset', cursor: 'pointer', display: 'flex', gap: 16, width: '100%', alignItems: 'flex-start', flexWrap: 'wrap' }}>
      <div style={{ flex: '1 1 260px', minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--color-text-primary)', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <ChevronDown size={16} aria-hidden style={{ flexShrink: 0, transform: open ? 'none' : 'rotate(-90deg)', color: 'var(--color-text-secondary)' }} />
          {title} {badge}
        </p>
        {lines?.filter(Boolean).map((line, k) => (
          <p key={k} style={{ ...ui.muted, marginTop: k ? 2 : 4, marginLeft: 22, fontSize: 13 }}>{line}</p>
        ))}
      </div>
      <div style={{ flex: '0 0 180px', marginLeft: 'auto' }}>
        <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)' }}>{done.toLocaleString('en-GB')} of {shopCount(counted.length, noun)} done</p>
        <div aria-hidden style={{ marginTop: 6, height: 6, borderRadius: 99, background: 'var(--color-bg-hover)', overflow: 'hidden' }}>
          <div style={{ width: `${counted.length ? (done / counted.length) * 100 : 0}%`, height: '100%', background: 'var(--color-success)' }} />
        </div>
        {late > 0 && <div style={{ marginTop: 6 }}><Status tone="bad" strong>{late.toLocaleString('en-GB')} late</Status></div>}
      </div>
    </button>
  );
}

export function ShopList({ rows, label, noun = 'shop', filterLabels, keepOrder }: {
  rows: ShopRow[];
  label: string;
  noun?: string;
  /** For lists where "done" isn't the word, like shops that claimed under a 75B. */
  filterLabels?: Partial<Record<Filter, string>>;
  keepOrder?: boolean;
}) {
  const big = rows.length > PAGE;
  const counts: Record<Filter, number> = {
    late: rows.filter(r => r.state === 'late').length,
    waiting: rows.filter(r => r.state === 'waiting').length,
    done: rows.filter(r => r.state === 'done').length,
    all: rows.length,
  };
  const [picked, setPicked] = useState<Filter | null>(null);
  const filter: Filter = !big ? 'all' : picked && counts[picked] ? picked : keepOrder ? 'all' : counts.late ? 'late' : counts.waiting ? 'waiting' : 'all';
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const q = query.trim().toLowerCase();
  const shown = rows
    .filter(r => (filter === 'all' || r.state === filter) && (!q || r.name.toLowerCase().includes(q)))
    .sort((a, b) => (keepOrder ? 0 : ORDER[a.state] - ORDER[b.state]));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {big && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <PillRow
            small
            options={FILTERS.filter(f => f.value === 'all' || counts[f.value]).map(f => ({ value: f.value, label: `${filterLabels?.[f.value] ?? f.label} ${counts[f.value].toLocaleString('en-GB')}` }))}
            selected={filter}
            onSelect={(f: Filter) => { setPicked(f); setLimit(PAGE); }}
          />
          <label style={SEARCH}>
            <Search size={14} aria-hidden style={{ color: 'var(--color-text-secondary)', flexShrink: 0 }} />
            <input value={query} onChange={e => { setQuery(e.target.value); setLimit(PAGE); }} placeholder={`Search ${noun}s`} aria-label={`Search ${noun}s`} style={SEARCH_INPUT} />
          </label>
        </div>
      )}

      {shown.length ? (
        <ul style={{ ...ui.rowList, borderTop: '1px solid var(--color-border-subtle)' }} aria-label={label}>
          {shown.slice(0, limit).map(r => (
            <li key={r.id} style={ROW}>
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexWrap: 'wrap', columnGap: 12, rowGap: 4 }}>
                <div style={{ flex: '1 1 200px', minWidth: 0 }}>
                  <p style={{ margin: 0, fontSize: 13.5, fontWeight: 700 }}>{r.name}</p>
                  {r.sub}
                </div>
                <div style={{ flex: '1 1 240px', minWidth: 0 }}>
                  {r.status}
                  {r.detail}
                </div>
              </div>
              <div style={{ flexShrink: 0, minWidth: 64, textAlign: 'right' }}>{r.action}</div>
            </li>
          ))}
        </ul>
      ) : (
        <p style={{ ...ui.muted, fontSize: 13 }}>
          No {noun} matches &ldquo;{query.trim()}&rdquo;.{' '}
          <button type="button" style={ui.textBtn} onClick={() => setQuery('')}>Clear search</button>
        </p>
      )}

      {shown.length > limit && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <button type="button" style={ui.ghostBtn} onClick={() => setLimit(n => n + PAGE)}>Show {Math.min(PAGE, shown.length - limit)} more</button>
          <span style={{ ...ui.muted, fontSize: 13 }}>Showing {limit} of {shown.length.toLocaleString('en-GB')}</span>
        </div>
      )}
    </div>
  );
}

/** A muted line under a row's name or status. */
export function RowNote({ children }: { children: ReactNode }) {
  return <p style={{ ...ui.muted, marginTop: 3 }}>{children}</p>;
}

const ROW: CSSProperties = { display: 'flex', gap: 12, alignItems: 'flex-start', padding: '10px 0', borderBottom: '1px solid var(--color-border-subtle)' };
const SEARCH: CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, minHeight: 36, padding: '0 10px', borderRadius: 8, border: '1px solid var(--color-border)', flex: '0 1 240px' };
const SEARCH_INPUT: CSSProperties = { flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', font: 'inherit', fontSize: 13.5 };
