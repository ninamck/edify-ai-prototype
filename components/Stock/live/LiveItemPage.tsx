'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChevronDown, ChevronUp } from 'lucide-react';
import AreaTopBar from '@/components/TopBar/AreaTopBar';
import { personFor } from '@/components/Pret/people';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import { bflDeliveries, invoiceMatchedAt, stockItemIdOf, useDeliveryDemo } from '@/components/Receiving/pret/bflDeliveries';
import { STOCK_TYPE_CONFIG, type SiteStockSnapshot } from '../status';
import { itemHistory, type Day, type Entry, type EntryKind } from './history';
import { FreshnessLine, ParBadge, UpdatingChip, parStatus, qty } from './LiveParts';
import {
  hm,
  isUpdating,
  landsBy,
  latestEdit,
  useFreshness,
  useLiveEdits,
  useNow,
  withLiveEdits,
  type Freshness,
} from './liveStock';

const KIND_LABEL: Record<EntryKind, string> = {
  count: 'Count',
  delivery: 'Delivery',
  sale: 'Sale',
  waste: 'Waste',
  edit: 'On hand update',
  credit: 'Credit',
};

const KIND_COLOUR: Record<EntryKind, string> = {
  count: 'var(--color-accent-active)',
  delivery: 'var(--color-success)',
  sale: 'var(--color-text-secondary)',
  waste: 'var(--color-error)',
  edit: 'var(--color-text-secondary)',
  credit: 'var(--color-error)',
};

const RANGES = [7, 14, 28] as const;
type Range = (typeof RANGES)[number];

function when(d: Date, now: Date): string {
  const days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86_400_000);
  const day = days === 0 ? 'today' : days === 1 ? 'yesterday' : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  return `${day}, ${hm(d)}`;
}

function signed(n: number, unit: string): string {
  if (n === 0) return `0 ${unit}`;
  return `${n > 0 ? '+' : '−'}${qty(Math.abs(n), unit)}`;
}

export default function LiveItemPage({ site, itemId }: { site: SiteStockSnapshot; itemId: string }) {
  const now = useNow();
  const fresh = useFreshness(now);
  const [edits, setEdits] = useLiveEdits();
  const base = site.items.find((i) => i.id === itemId);
  const item = useMemo(
    () => (base ? withLiveEdits([base], edits, site.siteId)[0] : undefined),
    [base, edits, site.siteId],
  );
  const history = useMemo(
    () => (base && now && fresh ? itemHistory(base, now, fresh, site.stocktakeHistory, edits.filter((e) => e.siteId === site.siteId), base.currentStock) : null),
    [base, now, fresh, site, edits],
  );
  const [range, setRange] = useState<Range>(14);
  const [open, setOpen] = useState<EntryKind | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<number | null>(null);
  const [deliveryDemo] = useDeliveryDemo();
  const { isSpoke } = useActiveSite();

  /** The newest delivery still open for claims that brought this item. */
  const claimable = (stockId: string) => {
    if (!now) return null;
    for (const d of bflDeliveries({ id: site.siteId, name: site.siteName, spoke: isSpoke }, now)) {
      if (invoiceMatchedAt(d, deliveryDemo)) continue;
      const line = d.lines.find((l) => stockItemIdOf(l.productId) === stockId);
      if (!line) continue;
      const day = new Date(d.acceptedAt).toDateString() === now.toDateString()
        ? "this morning's delivery"
        : `${new Date(d.acceptedAt).toLocaleDateString('en-GB', { weekday: 'long' })}'s delivery`;
      return { href: `/receive/delivery/${encodeURIComponent(d.id)}?line=${encodeURIComponent(line.id)}`, label: day };
    }
    return null;
  };

  const bar = <AreaTopBar title="Stock" backTo="/stock?tab=all" />;

  if (!base || !item) {
    return (
      <>
        {bar}
        <div style={{ ...BODY, textAlign: 'center' }}>
          <div style={{ fontSize: 15, fontWeight: 700 }}>This item isn&apos;t stocked at {site.siteName}</div>
          <Link href="/stock?tab=all" style={{ fontSize: 13 }}>Back to Live levels</Link>
        </div>
      </>
    );
  }

  const edit = latestEdit(edits, site.siteId, item.id);
  const pending = fresh && isUpdating(edit, fresh) ? edit : undefined;
  const status = parStatus(item);
  const value = item.unitPrice !== null ? item.currentStock * item.unitPrice : null;
  const sub = item.type === 'product' ? item.supplierName : STOCK_TYPE_CONFIG[item.type].label;

  const startEdit = () => setEditing(String(item.currentStock));
  const saveEdit = () => {
    const n = Number(editing);
    if (editing === null || editing.trim() === '' || !Number.isFinite(n) || n < 0) return;
    if (n === item.currentStock) {
      setEditing(null);
      return;
    }
    setConfirm(Math.round(n * 100) / 100);
  };
  const applyEdit = () => {
    if (confirm === null) return;
    setEdits((prev) => [
      {
        siteId: site.siteId,
        itemId: item.id,
        from: item.currentStock,
        to: confirm,
        at: new Date().toISOString(),
        by: personFor(site.siteId).name,
        kind: 'edit',
      },
      ...prev,
    ]);
    setConfirm(null);
    setEditing(null);
  };

  const inRange = history ? history.entries.filter((e) => now && now.getTime() - e.at.getTime() < range * 86_400_000) : [];
  const tiles = (['count', 'delivery', 'sale', 'waste', 'credit', 'edit'] as EntryKind[])
    .map((kind) => {
      const list = inRange.filter((e) => e.kind === kind);
      return { kind, list, net: list.reduce((s, e) => s + e.qty, 0) };
    })
    .filter((t) => t.list.length > 0 || (t.kind !== 'edit' && t.kind !== 'credit'));
  const claimFrom = claimable(item.id);

  return (
    <>
      {bar}
      <style>{CSS}</style>
      <div className="lip" style={BODY}>
        <header>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: 'var(--color-text-primary)' }}>{item.name}</h1>
          <div style={{ marginTop: 4, fontSize: 13, color: 'var(--color-text-muted)' }}>
            {sub} · {item.category}{item.linkedRecipeCount ? ` · In ${item.linkedRecipeCount} recipe${item.linkedRecipeCount === 1 ? '' : 's'}` : ''}
          </div>
        </header>

        {fresh && <FreshnessLine fresh={fresh} updating={pending ? 1 : 0} />}

        <section aria-labelledby="lip-stock" style={CARD}>
          <h2 id="lip-stock" style={H2}>Stock</h2>
          <div className="lip-grid">
            <div>
              <div style={LABEL}>On hand</div>
              {editing !== null ? (
                <form
                  onSubmit={(e) => { e.preventDefault(); saveEdit(); }}
                  style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' }}
                >
                  <label className="lip-sr" htmlFor="lip-onhand">New on hand, in {item.stockUnit}</label>
                  <input
                    id="lip-onhand"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="any"
                    autoFocus
                    value={editing}
                    onChange={(e) => setEditing(e.target.value)}
                    style={INPUT}
                  />
                  <span style={{ fontSize: 13 }}>{item.stockUnit}</span>
                  <button type="submit" style={BTN_PRIMARY}>Save</button>
                  <button type="button" onClick={() => setEditing(null)} style={BTN}>Cancel</button>
                </form>
              ) : pending ? (
                <div style={{ marginTop: 4 }}>
                  <div style={{ fontSize: 22, fontWeight: 700 }}>
                    <span style={{ color: 'var(--color-text-muted)', fontWeight: 500 }}>{pending.from}</span> → {qty(pending.to, item.stockUnit)}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 6, fontSize: 12, color: 'var(--color-text-secondary)' }}>
                    <UpdatingChip />
                    <span>
                      {pending.kind === 'count' ? `${pending.source ?? 'Count'} by` : pending.kind === 'credit' ? 'Claimed by' : 'Edited by'} {pending.by.split(' ')[0]} at {hm(new Date(pending.at))}. Edify adds it at the next update, {fresh ? landsBy(fresh) : ''}.
                    </span>
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4, color: item.currentStock <= 0 ? 'var(--color-error)' : undefined }}>
                  {qty(item.currentStock, item.stockUnit)}
                </div>
              )}
              {editing === null && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                  <button type="button" onClick={startEdit} style={BTN}>Update on hand</button>
                  {claimFrom && (
                    <Link href={claimFrom.href} style={{ ...BTN, display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>
                      Claim from {claimFrom.label}
                    </Link>
                  )}
                </div>
              )}
            </div>
            <Fact label="Par level" value={item.parLevel === null ? 'No par set' : qty(item.parLevel, item.stockUnit)} />
            <div>
              <div style={LABEL}>Status</div>
              <div style={{ marginTop: 6 }}><ParBadge status={status} /></div>
            </div>
            <Fact label="Stock value" value={value === null ? 'No price' : `£${value.toFixed(2)}`} />
            <Fact
              label="Last moved"
              value={history?.lastMoved && now ? `${KIND_LABEL[history.lastMoved.kind]}, ${when(history.lastMoved.at, now)}` : 'No movements'}
            />
          </div>
        </section>

        {history?.lastCount && now && (
          <section aria-labelledby="lip-since" style={CARD}>
            <h2 id="lip-since" style={H2}>Since the last count</h2>
            <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--color-text-secondary)' }}>
              {history.lastCount.who ?? 'Someone'} counted {qty(history.lastCount.level, item.stockUnit)}, {when(history.lastCount.at, now)}.
            </p>
            <div className="lip-sum" role="list">
              <Sum label="Counted" value={qty(history.lastCount.level, item.stockUnit)} />
              <Sum label="Delivered" value={signed(history.sinceCount.delivered, item.stockUnit)} />
              <Sum label="Sold" value={signed(-history.sinceCount.sold, item.stockUnit)} />
              <Sum label="Wasted" value={signed(-history.sinceCount.wasted, item.stockUnit)} />
              {history.sinceCount.credited !== 0 && <Sum label="Claimed" value={signed(-history.sinceCount.credited, item.stockUnit)} />}
              {history.sinceCount.edited !== 0 && <Sum label="Edited" value={signed(history.sinceCount.edited, item.stockUnit)} />}
              <Sum label="On hand now" value={qty(item.currentStock, item.stockUnit)} strong />
            </div>
          </section>
        )}

        {history && now && (
          <section aria-labelledby="lip-moves" style={CARD}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
              <h2 id="lip-moves" style={{ ...H2, margin: 0 }}>Stock movements</h2>
              <div role="group" aria-label="Date range" style={{ display: 'flex', gap: 4 }}>
                {RANGES.map((r) => (
                  <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)} style={{ ...SEG, ...(range === r ? SEG_ON : null) }}>
                    {r} days
                  </button>
                ))}
              </div>
            </div>

            <LevelChart days={history.days.slice(-range)} par={item.parLevel} unit={item.stockUnit} />
            <ul className="lip-legend" aria-label="Chart key">
              <li><Marker kind="count" /> Count</li>
              <li><Marker kind="delivery" /> Delivery</li>
              <li><Marker kind="waste" /> Waste</li>
              {item.parLevel !== null && <li><span aria-hidden style={{ width: 16, borderTop: '2px dashed var(--color-text-muted)' }} /> Par</li>}
            </ul>

            <div className="lip-tiles">
              {tiles.map((t) => (
                <button
                  key={t.kind}
                  type="button"
                  aria-expanded={open === t.kind}
                  aria-controls={`lip-entries-${t.kind}`}
                  onClick={() => setOpen(open === t.kind ? null : t.kind)}
                  style={{ ...TILE, ...(open === t.kind ? { borderColor: 'var(--color-accent-active)', boxShadow: '0 0 0 1px var(--color-accent-active)' } : null) }}
                >
                  <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)' }}>
                    {KIND_LABEL[t.kind]}
                    {open === t.kind ? <ChevronUp size={14} aria-hidden /> : <ChevronDown size={14} aria-hidden />}
                  </span>
                  <span style={{ fontSize: 18, fontWeight: 700, color: 'var(--color-text-primary)' }}>{signed(Math.round(t.net * 10) / 10, item.stockUnit)}</span>
                  <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{t.list.length} {t.list.length === 1 ? 'entry' : 'entries'}</span>
                </button>
              ))}
            </div>

            {open && (
              <Entries
                id={`lip-entries-${open}`}
                title={KIND_LABEL[open]}
                list={inRange.filter((e) => e.kind === open)}
                unit={item.stockUnit}
                now={now}
                fresh={fresh}
              />
            )}
          </section>
        )}
      </div>

      {confirm !== null && (
        <ConfirmDialog
          title="Update on hand stock"
          body={`Update the on hand stock of ${item.name} from ${qty(item.currentStock, item.stockUnit)} to ${qty(confirm, item.stockUnit)}?`}
          onCancel={() => setConfirm(null)}
          onConfirm={applyEdit}
        />
      )}
    </>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div style={LABEL}>{label}</div>
      <div style={{ fontSize: 15, fontWeight: 600, marginTop: 6, color: 'var(--color-text-primary)' }}>{value}</div>
    </div>
  );
}

function Sum({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div role="listitem" style={{ padding: '10px 12px', borderRadius: 8, background: strong ? 'var(--color-bg-hover)' : 'transparent', border: '1px solid var(--color-border-subtle)' }}>
      <div style={LABEL}>{label}</div>
      <div style={{ fontSize: 16, fontWeight: strong ? 700 : 600, marginTop: 4 }}>{value}</div>
    </div>
  );
}

function Marker({ kind }: { kind: EntryKind }) {
  return <span aria-hidden style={{ width: 10, height: 10, borderRadius: kind === 'count' ? 2 : 5, background: KIND_COLOUR[kind], display: 'inline-block' }} />;
}

function LevelChart({ days, par, unit }: { days: Day[]; par: number | null; unit: string }) {
  const first = days[0];
  const last = days[days.length - 1];
  const summary = first && last
    ? `End-of-day on hand from ${first.label} to ${last.label}: from ${qty(first.level, unit)} to ${qty(last.level, unit)}${par !== null ? `, par ${qty(par, unit)}` : ''}.`
    : 'No movements';
  return (
    <div role="img" aria-label={summary} style={{ width: '100%', height: 220 }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={days} margin={{ top: 40, right: 12, bottom: 0, left: -12 }}>
          <CartesianGrid stroke="var(--color-border-subtle)" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--color-text-muted)' }} tickFormatter={(l: string) => l.split(' ').slice(1).join(' ')} interval="preserveStartEnd" minTickGap={24} />
          <YAxis tick={{ fontSize: 11, fill: 'var(--color-text-muted)' }} allowDecimals={false} width={44} />
          <Tooltip
            formatter={(v) => [qty(Number(v), unit), 'On hand, end of day']}
            labelStyle={{ fontWeight: 600 }}
            contentStyle={{ fontSize: 12, borderRadius: 8 }}
          />
          {par !== null && <ReferenceLine y={par} stroke="var(--color-text-muted)" strokeDasharray="5 4" ifOverflow="extendDomain" />}
          <Line
            type="linear"
            dataKey="level"
            stroke="var(--color-accent-active)"
            strokeWidth={2}
            isAnimationActive={false}
            dot={(p: { cx?: number; cy?: number; index?: number; payload?: Day }) => <DayMarks key={p.index} cx={p.cx} cy={p.cy} day={p.payload} />}
            activeDot={{ r: 4 }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

function DayMarks({ cx, cy, day }: { cx?: number; cy?: number; day?: Day }) {
  if (cx === undefined || cy === undefined || !day) return <g />;
  const marks = (['count', 'delivery', 'waste'] as EntryKind[]).filter((k) => day.kinds.includes(k));
  return (
    <g>
      {marks.map((k, i) => {
        const y = cy - 10 - i * 12;
        return k === 'count'
          ? <rect key={k} x={cx - 4} y={y - 4} width={8} height={8} rx={1.5} fill={KIND_COLOUR[k]} />
          : <circle key={k} cx={cx} cy={y} r={4} fill={KIND_COLOUR[k]} />;
      })}
    </g>
  );
}

function Entries({ id, title, list, unit, now, fresh }: { id: string; title: string; list: Entry[]; unit: string; now: Date; fresh: Freshness | null }) {
  return (
    <div id={id} style={{ marginTop: 12, border: '1px solid var(--color-border-subtle)', borderRadius: 10, overflow: 'hidden' }}>
      <div style={{ padding: '10px 14px', fontSize: 13, fontWeight: 700, borderBottom: '1px solid var(--color-border-subtle)', background: 'var(--color-bg-hover)' }}>
        {title} entries
      </div>
      {list.length === 0 ? (
        <div style={{ padding: 14, fontSize: 13, color: 'var(--color-text-muted)' }}>None in this range.</div>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {list.map((e) => (
            <li key={e.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderBottom: '1px solid var(--color-border-subtle)', fontSize: 13 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600 }}>{e.cause ?? title}</div>
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 }}>
                  {e.kind === 'sale' ? `Till sales to ${hm(e.at)}, ${when(e.at, now).split(',')[0]}` : when(e.at, now)}{e.who ? ` · ${e.who}` : ''}
                </div>
              </div>
              {e.updating && fresh && <UpdatingChip />}
              <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                <div style={{ fontWeight: 700 }}>{signed(e.qty, unit)}</div>
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{qty(e.level, unit)} left</div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ConfirmDialog({ title, body, onCancel, onConfirm }: { title: string; body: string; onCancel: () => void; onConfirm: () => void }) {
  const confirmRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    confirmRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0, 28, 53, 0.35)', display: 'grid', placeItems: 'center', padding: 16 }} onClick={onCancel}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="lip-confirm-title"
        aria-describedby="lip-confirm-body"
        onClick={(e) => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 420, background: '#ffffff', borderRadius: 12, padding: 20, boxShadow: '0 12px 40px rgba(0,0,0,0.18)' }}
      >
        <h2 id="lip-confirm-title" style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>{title}</h2>
        <p id="lip-confirm-body" style={{ margin: '8px 0 20px', fontSize: 14, lineHeight: 1.45, color: 'var(--color-text-secondary)' }}>{body}</p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" onClick={onCancel} style={BTN}>Cancel</button>
          <button ref={confirmRef} type="button" onClick={onConfirm} style={BTN_PRIMARY}>Update</button>
        </div>
      </div>
    </div>
  );
}

const CSS = `
.lip { container-type: inline-size; }
.lip-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.lip-grid { display: grid; grid-template-columns: 2fr repeat(4, 1fr); gap: 16px; }
.lip-sum { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; }
.lip-tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 8px; margin-top: 12px; }
.lip-legend { display: flex; flex-wrap: wrap; gap: 14px; list-style: none; margin: 4px 0 0; padding: 0; font-size: 12px; color: var(--color-text-secondary); }
.lip-legend li { display: inline-flex; align-items: center; gap: 6px; }
.lip button:focus-visible, .lip input:focus-visible { outline: 2px solid var(--color-accent-active); outline-offset: 2px; }
@container (max-width: 700px) {
  .lip-grid { grid-template-columns: 1fr 1fr; }
  .lip-grid > :first-child { grid-column: 1 / -1; }
}
`;

const BODY: CSSProperties = {
  width: '100%',
  maxWidth: 1000,
  margin: '0 auto',
  padding: '20px 20px 48px',
  display: 'flex',
  flexDirection: 'column',
  gap: 14,
  boxSizing: 'border-box',
};

const CARD: CSSProperties = {
  background: '#ffffff',
  border: '1px solid var(--color-border-subtle)',
  borderRadius: 12,
  padding: 16,
};

const H2: CSSProperties = { margin: '0 0 12px', fontSize: 15, fontWeight: 700, color: 'var(--color-text-primary)' };

const LABEL: CSSProperties = {
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: '0.04em',
  textTransform: 'uppercase',
  color: 'var(--color-text-secondary)',
};

const INPUT: CSSProperties = {
  width: 96,
  height: 36,
  padding: '0 10px',
  border: '1px solid var(--color-border)',
  borderRadius: 8,
  font: 'inherit',
  fontSize: 15,
};

const BTN: CSSProperties = {
  height: 34,
  padding: '0 14px',
  borderRadius: 8,
  borderWidth: 1,
  borderStyle: 'solid',
  borderColor: 'var(--color-border)',
  background: '#ffffff',
  color: 'var(--color-text-primary)',
  font: 'inherit',
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
};

const BTN_PRIMARY: CSSProperties = {
  ...BTN,
  background: 'var(--color-accent-active)',
  borderColor: 'var(--color-accent-active)',
  color: '#ffffff',
};

const SEG: CSSProperties = { ...BTN, height: 30, padding: '0 10px', fontSize: 12 };
const SEG_ON: CSSProperties = { background: 'var(--color-accent-active)', borderColor: 'var(--color-accent-active)', color: '#ffffff' };

const TILE: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 4,
  padding: 12,
  borderRadius: 10,
  borderWidth: 1,
  borderStyle: 'solid',
  borderColor: 'var(--color-border-subtle)',
  background: '#ffffff',
  textAlign: 'left',
  font: 'inherit',
  cursor: 'pointer',
};
