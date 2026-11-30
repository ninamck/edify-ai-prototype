'use client';

import { useState, useMemo } from 'react';
import { Camera } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { MOCK_POS, poItemCount, poTotal, PO } from './mockData';

interface POSelectionProps {
  onReceive: (poIds: string[]) => void;
  /** Whether a PO can be received from a photo of its paperwork. */
  canPhoto?: (poId: string) => boolean;
  onPhoto?: (poId: string) => void;
  /** The shop's own orders, listed first. Other shops' are left out. */
  pinned?: PO[];
}

const PINNED_PREFIX = 'po-pret-';

export default function POSelection({ onReceive, canPhoto, onPhoto, pinned = [] }: POSelectionProps) {
  const [search, setSearch] = useState('');
  const [siteFilter, setSiteFilter] = useState('all');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const sites = useMemo(() => {
    const all = [...pinned, ...MOCK_POS.filter(p => !p.id.startsWith(PINNED_PREFIX))].map(p => p.site);
    return Array.from(new Set(all));
  }, [pinned]);

  const awaitingPOs = useMemo(() => {
    const rest = MOCK_POS.filter(p => !p.id.startsWith(PINNED_PREFIX));
    const live = pinned.map(p => ({ ...p, status: MOCK_POS.find(m => m.id === p.id)?.status ?? p.status }));
    let list = [...live, ...rest].filter(p => p.status === 'Sent' || p.status === 'Partially Received');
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
      <div style={{ display: 'flex', gap: '10px', marginBottom: '16px', flexWrap: 'wrap' }}>
        <input
          type="text"
          placeholder="Search supplier or PO…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{
            flex: 1,
            minWidth: '200px',
            padding: '9px 14px',
            borderRadius: '8px',
            border: '1px solid var(--color-border)',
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
            padding: '9px 14px',
            borderRadius: '8px',
            border: '1px solid var(--color-border)',
            fontSize: '13px',
            fontFamily: 'var(--font-primary)',
            background: '#fff',
            cursor: 'pointer',
          }}
        >
          <option value="all">All sites</option>
          {sites.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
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

/* ──────────── Awaiting PO cards ──────────── */

function AwaitingList({ pos, selected, onToggle, onReceiveSingle, canPhoto, onPhoto }: { pos: PO[]; selected: Set<string>; onToggle: (id: string) => void; onReceiveSingle: (id: string) => void; canPhoto?: (id: string) => boolean; onPhoto?: (id: string) => void }) {
  if (pos.length === 0) {
    return <p style={{ textAlign: 'center', padding: '32px', color: 'var(--color-text-secondary)', fontSize: '14px' }}>No purchase orders awaiting delivery.</p>;
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {pos.map(po => (
        <div
          key={po.id}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            padding: '16px',
            borderRadius: '10px',
            border: selected.has(po.id) ? '1.5px solid var(--color-accent-active)' : '1px solid var(--color-border-subtle)',
            background: selected.has(po.id) ? 'rgba(34,68,68,0.03)' : '#fff',
            transition: 'all 0.15s',
          }}
        >
          {/* Checkbox */}
          <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', flexShrink: 0 }}>
            <input
              type="checkbox"
              checked={selected.has(po.id)}
              onChange={() => onToggle(po.id)}
              style={{ width: '18px', height: '18px', accentColor: 'var(--color-accent-active)', cursor: 'pointer' }}
            />
          </label>

          {/* Details */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--color-text-primary)' }}>{po.poNumber}</span>
              <span style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>— {po.supplier}</span>
              <StatusBadge status={po.status} />
            </div>
            <div style={{ display: 'flex', gap: '8px', marginTop: '8px', fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)', flexWrap: 'wrap', alignItems: 'center' }}>
              <span>{po.site}</span>
              <span>·</span>
              <span>{poItemCount(po)} items</span>
              <span>·</span>
              <span>{poTotal(po)}</span>
              <span>·</span>
              <span>{po.when ?? `Sent ${po.dateSent}`}</span>
            </div>
          </div>

          {onPhoto && canPhoto?.(po.id) && (
            <button
              type="button"
              onClick={() => onPhoto(po.id)}
              aria-label={`Take a photo of the paperwork for ${po.poNumber}`}
              title="Take a photo"
              style={{
                width: '44px',
                height: '44px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '8px',
                background: '#fff',
                border: '1px solid var(--color-border)',
                color: 'var(--color-text-primary)',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <Camera size={18} aria-hidden />
            </button>
          )}

          {/* Receive button */}
          <button
            onClick={() => onReceiveSingle(po.id)}
            style={{
              padding: '8px 18px',
              borderRadius: '8px',
              background: 'var(--color-bg-hover)',
              border: '1px solid var(--color-border)',
              fontSize: '13px',
              fontWeight: 600,
              fontFamily: 'var(--font-primary)',
              color: 'var(--color-text-primary)',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            Receive
          </button>
        </div>
      ))}
    </div>
  );
}

