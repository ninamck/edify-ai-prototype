'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight, Search } from 'lucide-react';
import { STOCK_TYPE_CONFIG, type StockItem } from '../status';
import { FreshnessLine, PAR_LABEL, ParBadge, UpdatingChip, parStatus, qty, type ParStatus } from './LiveParts';
import { isUpdating, latestEdit, type Freshness, type LiveEdit } from './liveStock';

const PAGE = 50;
const PAR_FILTERS: (ParStatus | 'all')[] = ['all', 'empty', 'below', 'above'];

export function itemHref(id: string) {
  return `/stock/item/${encodeURIComponent(id)}`;
}

/** Live stock levels, laid out as Edify's list: name, category, recipes, status, on hand, par. */
export default function LiveLevelsList({
  items,
  siteId,
  fresh,
  edits,
}: {
  items: StockItem[];
  siteId: string;
  fresh: Freshness;
  edits: LiveEdit[];
}) {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [par, setPar] = useState<ParStatus | 'all'>('all');
  const [categories, setCategories] = useState<Set<string>>(new Set());
  const [shown, setShown] = useState(PAGE);

  const sorted = useMemo(() => [...items].sort((a, b) => a.name.localeCompare(b.name)), [items]);
  const searched = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? sorted.filter((i) => i.name.toLowerCase().includes(q)) : sorted;
  }, [sorted, search]);
  const inCategory = categories.size ? searched.filter((i) => categories.has(i.category)) : searched;
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: inCategory.length };
    for (const i of inCategory) c[parStatus(i)] = (c[parStatus(i)] ?? 0) + 1;
    return c;
  }, [inCategory]);
  const rows = par === 'all' ? inCategory : inCategory.filter((i) => parStatus(i) === par);
  const allCategories = useMemo(() => [...new Set(items.map((i) => i.category))].sort(), [items]);
  const updating = items.filter((i) => isUpdating(latestEdit(edits, siteId, i.id), fresh)).length;

  const toggleCategory = (c: string) => {
    setCategories((prev) => {
      const next = new Set(prev);
      if (next.has(c)) next.delete(c);
      else next.add(c);
      return next;
    });
    setShown(PAGE);
  };

  return (
    <div className="lsl" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <style>{CSS}</style>
      <FreshnessLine fresh={fresh} updating={updating} />

      <section aria-label="Live stock levels" style={CARD}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 14, borderBottom: '1px solid var(--color-border-subtle)' }}>
          <label style={SEARCH}>
            <Search size={15} aria-hidden style={{ color: 'var(--color-text-muted)' }} />
            <span className="lsl-sr">Search products</span>
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setShown(PAGE); }}
              placeholder="Search products"
              style={{ border: 0, outline: 'none', flex: 1, font: 'inherit', fontSize: 13, background: 'transparent', minWidth: 0 }}
            />
          </label>
          <div role="group" aria-label="Par level" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {PAR_FILTERS.map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={par === p}
                onClick={() => { setPar(p); setShown(PAGE); }}
                style={{ ...PILL, ...(par === p ? PILL_ON : null) }}
              >
                {p === 'all' ? 'All' : PAR_LABEL[p]} <span style={{ opacity: 0.8 }}>{counts[p] ?? 0}</span>
              </button>
            ))}
          </div>
          <div role="group" aria-label="Category" className="lsl-cats">
            {allCategories.map((c) => (
              <button key={c} type="button" aria-pressed={categories.has(c)} onClick={() => toggleCategory(c)} style={{ ...CAT, ...(categories.has(c) ? PILL_ON : null) }}>
                {c}
              </button>
            ))}
          </div>
        </div>

        {rows.length === 0 ? (
          <div style={{ padding: '32px 16px', textAlign: 'center' }}>
            <div style={{ fontSize: 14, fontWeight: 700 }}>No items match your filters</div>
            <div style={{ fontSize: 13, color: 'var(--color-text-muted)', marginTop: 4 }}>Try clearing the search or filters to see more items.</div>
          </div>
        ) : (
          <table className="lsl-table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col" className="lsl-wide">Category</th>
                <th scope="col" className="lsl-wide lsl-num">Recipes</th>
                <th scope="col" className="lsl-wide">Status</th>
                <th scope="col" className="lsl-num">On hand</th>
                <th scope="col" className="lsl-num lsl-wide">Par level</th>
                <th scope="col"><span className="lsl-sr">Open</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, shown).map((item) => {
                const edit = latestEdit(edits, siteId, item.id);
                const pending = isUpdating(edit, fresh) ? edit : undefined;
                const status = parStatus(item);
                const sub = item.type === 'product' ? item.supplierName : STOCK_TYPE_CONFIG[item.type].label;
                return (
                  <tr key={item.id} onClick={() => router.push(itemHref(item.id))}>
                    <td>
                      <Link href={itemHref(item.id)} className="lsl-name" onClick={(e) => e.stopPropagation()}>{item.name}</Link>
                      <div className="lsl-sub" style={item.type === 'product' ? undefined : { fontStyle: 'italic' }}>
                        {sub}<span className="lsl-narrow"> · {item.category}</span>
                      </div>
                      <div className="lsl-narrow" style={{ marginTop: 6 }}><ParBadge status={status} /></div>
                    </td>
                    <td className="lsl-wide">{item.category}</td>
                    <td className="lsl-wide lsl-num">{item.linkedRecipeCount || '—'}</td>
                    <td className="lsl-wide"><ParBadge status={status} /></td>
                    <td className="lsl-num">
                      {pending ? (
                        <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                          <span>
                            <span style={{ color: 'var(--color-text-muted)' }}>{pending.from}</span> → <strong>{qty(pending.to, item.stockUnit)}</strong>
                          </span>
                          <UpdatingChip />
                        </span>
                      ) : (
                        <strong style={{ color: item.currentStock <= 0 ? 'var(--color-error)' : undefined }}>{qty(item.currentStock, item.stockUnit)}</strong>
                      )}
                      {item.parLevel !== null && <div className="lsl-narrow lsl-sub">par {item.parLevel}</div>}
                    </td>
                    <td className="lsl-num lsl-wide">{item.parLevel === null ? <span style={{ color: 'var(--color-text-muted)' }}>No par</span> : qty(item.parLevel, item.stockUnit)}</td>
                    <td style={{ width: 28, color: 'var(--color-text-muted)' }}><ChevronRight size={16} aria-hidden /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {rows.length > shown && (
          <div style={{ padding: 12, borderTop: '1px solid var(--color-border-subtle)', textAlign: 'center' }}>
            <button type="button" onClick={() => setShown((n) => n + PAGE)} style={PILL}>
              Load more <span style={{ opacity: 0.8 }}>{Math.min(PAGE, rows.length - shown)} of {rows.length - shown}</span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

const CSS = `
.lsl-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.lsl-cats { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; }
.lsl-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.lsl-table th { padding: 8px 14px; text-align: left; font-size: 11px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: var(--color-text-secondary); border-bottom: 1px solid var(--color-border-subtle); }
.lsl-table td { padding: 10px 14px; border-bottom: 1px solid var(--color-border-subtle); vertical-align: middle; color: var(--color-text-primary); }
.lsl-table tbody tr { cursor: pointer; }
.lsl-table tbody tr:hover { background: var(--color-bg-hover); }
.lsl-table tbody tr:last-child td { border-bottom: 0; }
.lsl-table .lsl-num { text-align: right; white-space: nowrap; }
.lsl-name { font-weight: 600; color: var(--color-text-primary); text-decoration: none; }
.lsl-name:hover { text-decoration: underline; }
.lsl-name:focus-visible { outline: 2px solid var(--color-accent-active); outline-offset: 2px; border-radius: 2px; }
.lsl-sub { font-size: 12px; color: var(--color-text-muted); margin-top: 2px; }
.lsl-narrow { display: none; }
.lsl { container-type: inline-size; }
@container (max-width: 700px) {
  .lsl-wide { display: none; }
  .lsl-narrow { display: inline; }
  div.lsl-narrow { display: block; }
  .lsl-table td, .lsl-table th { padding-left: 12px; padding-right: 8px; }
}
`;

const CARD: CSSProperties = {
  background: '#ffffff',
  border: '1px solid var(--color-border-subtle)',
  borderRadius: 12,
  overflow: 'hidden',
};

const SEARCH: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  height: 38,
  padding: '0 12px',
  border: '1px solid var(--color-border)',
  borderRadius: 8,
  background: '#ffffff',
};

const PILL: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  height: 32,
  padding: '0 12px',
  borderRadius: 999,
  borderWidth: 1,
  borderStyle: 'solid',
  borderColor: 'var(--color-border)',
  background: '#ffffff',
  color: 'var(--color-text-primary)',
  font: 'inherit',
  fontSize: 12,
  fontWeight: 600,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
};

const CAT: CSSProperties = { ...PILL, height: 28, fontWeight: 500 };

const PILL_ON: CSSProperties = {
  background: 'var(--color-accent-active)',
  borderColor: 'var(--color-accent-active)',
  color: '#ffffff',
};
