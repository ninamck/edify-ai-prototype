'use client';

import { useState, useMemo, type ReactNode } from 'react';
import { Camera, ChevronRight } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { MOCK_POS, poItemCount, poTotal, PO } from './mockData';

interface POSelectionProps {
  onReceive: (poIds: string[]) => void;
  /** Whether a PO can be received from a photo of its paperwork. */
  canPhoto?: (poId: string) => boolean;
  onPhoto?: (poId: string) => void;
  /** The shop's own orders, listed first. Other shops' are left out. */
  pinned?: PO[];
  /** Shown at the end of the search row, such as Take a photo. */
  toolbar?: ReactNode;
}

const HAIRLINE = 'rgba(0, 28, 53, 0.12)';
const FIELD_EDGE = 'rgba(0, 28, 53, 0.22)';
const META = 'rgba(0, 28, 53, 0.75)';


export default function POSelection({ onReceive, canPhoto, onPhoto, pinned = [], toolbar }: POSelectionProps) {
  const [search, setSearch] = useState('');
  const [siteFilter, setSiteFilter] = useState('all');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const sites = useMemo(() => {
    const all = pinned.map(p => p.site);
    return Array.from(new Set(all));
  }, [pinned]);

  const awaitingPOs = useMemo(() => {
    // Pret shops only order from BFL, so the list is the shop's own orders; the old example orders stay off it.
    const live = pinned.map(p => ({ ...p, status: MOCK_POS.find(m => m.id === p.id)?.status ?? p.status }));
    let list = live.filter(p => p.status === 'Sent' || p.status === 'Partially Received');
    if (siteFilter !== 'all') list = list.filter(p => p.site === siteFilter);
    if (search) list = list.filter(p => p.supplier.toLowerCase().includes(search.toLowerCase()) || p.poNumber.toLowerCase().includes(search.toLowerCase()));
    return list;
  }, [search, siteFilter, pinned]);

  const toggleSelected = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  return (
    <div style={{ fontFamily: 'var(--font-primary)' }}>
      {/* Area top bar carries the title and tabs; a floating action row
          appears only once POs are ticked for a combined receive. */}
      {selected.size > 0 && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '16px' }}>
          <button
            onClick={() => onReceive(Array.from(selected))}
            style={{
              padding: '10px 22px',
              borderRadius: '8px',
              background: 'var(--color-accent-active)',
              color: '#fff',
              border: 'none',
              fontWeight: 700,
              fontSize: '14px',
              fontFamily: 'var(--font-primary)',
              cursor: 'pointer',
            }}
          >
            Receive Selected ({selected.size})
          </button>
        </div>
      )}

      {/* Filters */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '14px', flexWrap: 'wrap' }}>
        <input
          type="text"
          placeholder="Search supplier or PO…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{
            flex: 1,
            minWidth: '200px',
            minHeight: '44px',
            padding: '0 14px',
            borderRadius: '8px',
            border: `1px solid ${FIELD_EDGE}`,
            fontSize: '13px',
            fontFamily: 'var(--font-primary)',
            outline: 'none',
            background: '#fff',
          }}
        />
        <select
          value={siteFilter}
          onChange={(e) => setSiteFilter(e.target.value)}
          style={{
            minHeight: '44px',
            padding: '0 14px',
            borderRadius: '8px',
            border: `1px solid ${FIELD_EDGE}`,
            fontSize: '13px',
            fontFamily: 'var(--font-primary)',
            background: '#fff',
            cursor: 'pointer',
          }}
        >
          <option value="all">All sites</option>
          {sites.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        {toolbar}
      </div>

      {/* Content */}
      <AwaitingList
        pos={awaitingPOs}
        selected={selected}
        onToggle={toggleSelected}
        onReceiveSingle={(id) => onReceive([id])}
        canPhoto={canPhoto}
        onPhoto={onPhoto}
      />
    </div>
  );
}

/* ──────────── Awaiting deliveries: one list, a row each ──────────── */

function AwaitingList({ pos, selected, onToggle, onReceiveSingle, canPhoto, onPhoto }: { pos: PO[]; selected: Set<string>; onToggle: (id: string) => void; onReceiveSingle: (id: string) => void; canPhoto?: (id: string) => boolean; onPhoto?: (id: string) => void }) {
  if (pos.length === 0) {
    return <p style={{ textAlign: 'center', padding: '32px', color: META, fontSize: '14px' }}>No purchase orders awaiting delivery.</p>;
  }
  return (
    <ul style={{ listStyle: 'none', margin: 0, padding: 0, background: '#fff', border: `1px solid ${HAIRLINE}`, borderRadius: '12px', overflow: 'hidden' }}>
      {pos.map((po, n) => {
        const on = selected.has(po.id);
        return (
          <li
            key={po.id}
            className="po-row"
            onClick={() => onReceiveSingle(po.id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              minHeight: '68px',
              padding: '10px 12px 10px 16px',
              borderTop: n ? `1px solid ${HAIRLINE}` : 'none',
              background: on ? 'var(--color-review-light)' : undefined,
              cursor: 'pointer',
            }}
          >
            <label onClick={(e) => e.stopPropagation()} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '28px', height: '44px', cursor: 'pointer', flexShrink: 0 }}>
              <input
                type="checkbox"
                checked={on}
                onChange={() => onToggle(po.id)}
                aria-label={`Select ${po.supplier} ${po.poNumber} to receive with others`}
                style={{ width: '18px', height: '18px', accentColor: 'var(--color-accent-active)', cursor: 'pointer' }}
              />
            </label>

            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onReceiveSingle(po.id); }}
              aria-label={`Receive ${po.supplier}, ${po.poNumber}`}
              style={{ flex: 1, minWidth: 0, display: 'block', textAlign: 'left', padding: 0, border: 'none', background: 'transparent', cursor: 'pointer', fontFamily: 'var(--font-primary)' }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontWeight: 700, fontSize: '15px', color: 'var(--color-text-primary)' }}>
                  {po.supplier}{po.drop && <span style={{ fontWeight: 500, color: META }}> · {po.drop}</span>}
                </span>
                <StatusBadge status={po.status} />
              </span>
              <span style={{ display: 'block', marginTop: '3px', fontSize: '13px', color: META }}>
                {po.poNumber} · {poItemCount(po)} items<span className="po-wide"> · {po.site}</span>
              </span>
            </button>

            <span style={{ textAlign: 'right', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
              <span style={{ display: 'block', fontSize: '14px', fontWeight: 600, color: 'var(--color-text-primary)' }}>{poTotal(po)}</span>
              <span className="po-wide" style={{ display: 'block', marginTop: '3px', fontSize: '12px', color: META }}>{po.when ?? `Sent ${po.dateSent}`}</span>
            </span>

            {onPhoto && canPhoto?.(po.id) ? (
              <button
                type="button"
                className="po-icon"
                onClick={(e) => { e.stopPropagation(); onPhoto(po.id); }}
                aria-label={`Take a photo of the paperwork for ${po.supplier} ${po.poNumber}`}
                title="Take a photo"
                style={{ width: '40px', height: '40px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: '8px', border: 'none', background: 'transparent', color: 'var(--color-text-primary)', cursor: 'pointer', flexShrink: 0 }}
              >
                <Camera size={18} aria-hidden />
              </button>
            ) : <span aria-hidden style={{ width: '40px', flexShrink: 0 }} />}
            <ChevronRight size={18} aria-hidden style={{ color: META, flexShrink: 0 }} />
          </li>
        );
      })}
      <style>{`.po-row:hover { background: #F7F9FC } .po-icon:hover { background: rgba(0, 28, 53, 0.06) } @media (max-width: 520px) { .po-wide { display: none !important } }`}</style>
    </ul>
  );
}
