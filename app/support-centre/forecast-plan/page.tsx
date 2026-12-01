'use client';

import { Fragment, useMemo, useState, type CSSProperties } from 'react';
import { PRET_SITES } from '@/components/Production/fixtures';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useDayForecastChanges, useForecastAdjustments } from '@/components/Pret/forecastAdjustments';
import {
  PRODUCTION_RULES, buildShopLines, byProduct, reviewDates, ruleName, shopLabel, totalsOf, undone,
  type ProductFlow, type ShopLine,
} from '@/components/Pret/forecastToPlan';
import * as ui from '@/components/Pret/supportCentreUi';

/**
 * Forecast to plan: for each product, Edify's forecast, how much managers
 * changed it, how much the production rules changed it, the plan and what
 * sold. Changes show as + and − so nobody has to subtract in their head.
 */

type Filter = 'all' | 'undone' | 'managers' | 'rules-only';

const n = (v: number) => v.toLocaleString('en-GB');
const signed = (v: number) => (v > 0 ? `+${n(v)}` : v < 0 ? `−${n(Math.abs(v))}` : '–');
const plural = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
function dayLabel(iso: string, i: number) {
  const d = new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  return i === 0 ? `Yesterday, ${d}` : d;
}

const managersChanged = (p: ProductFlow) => p.raisedShops + p.loweredShops > 0;
const rulesOnly = (p: ProductFlow) => !managersChanged(p) && p.planned !== p.edify;
const moveOf = (p: ProductFlow) => Math.abs(p.manager - p.edify) + Math.abs(p.planned - p.manager);
const lineMove = (l: ShopLine) => Math.abs(l.manager - l.edify) + Math.abs(l.planned - l.manager);

function matches(p: ProductFlow, f: Filter) {
  if (f === 'undone') return p.undoneShops > 0;
  if (f === 'managers') return managersChanged(p);
  if (f === 'rules-only') return rulesOnly(p);
  return true;
}

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'undone', label: 'Rule undid a manager' },
  { id: 'managers', label: 'Managers changed' },
  { id: 'rules-only', label: 'Rules only' },
];

export default function ForecastToPlanPage() {
  const dates = useMemo(() => reviewDates(), []);
  const [date, setDate] = useState(dates[0]);
  const [shop, setShop] = useState('all');
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const phone = useMediaQuery('(max-width: 720px)');
  const adjustments = useForecastAdjustments();
  const dayChanges = useDayForecastChanges();

  const allLines = useMemo(
    () => buildShopLines(date, adjustments.list, dayChanges.list),
    [date, adjustments.list, dayChanges.list],
  );
  const lines = useMemo(() => (shop === 'all' ? allLines : allLines.filter(l => l.siteId === shop)), [allLines, shop]);
  const products = useMemo(() => byProduct(lines).sort((a, b) => moveOf(b) - moveOf(a) || b.edify - a.edify), [lines]);
  const totals = totalsOf(lines);
  const counts: Record<Filter, number> = {
    all: products.length,
    undone: products.filter(p => matches(p, 'undone')).length,
    managers: products.filter(p => matches(p, 'managers')).length,
    'rules-only': products.filter(p => matches(p, 'rules-only')).length,
  };
  const matching = products.filter(p => matches(p, filter));
  const visible = showAll ? matching : matching.slice(0, 20);
  const allShops = shop === 'all';
  const managerMove = totals.manager - totals.edify;
  const rulesMove = totals.planned - totals.manager;
  const toggle = (skuId: string) => setOpen(open === skuId ? null : skuId);
  const pickFilter = (f: Filter) => {
    setFilter(f);
    setShowAll(false);
  };
  const scale = scaleFor(matching);

  return (
    <div style={{ ...ui.page, gap: 20 }}>
      <header style={{ display: 'flex', gap: 16, alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div>
          <h1 style={ui.h1}>Forecast to plan</h1>
          <p style={{ ...ui.lede, fontSize: 14 }}>What managers and production rules changed, and what sold.</p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <label style={ui.field}>
            <span style={ui.fieldLabel}>Day</span>
            <select value={date} onChange={e => setDate(e.target.value)} style={{ ...ui.input, fontSize: 14 }}>
              {dates.map((d, i) => (
                <option key={d} value={d}>{dayLabel(d, i)}</option>
              ))}
            </select>
          </label>
          <label style={ui.field}>
            <span style={ui.fieldLabel}>Shop</span>
            <select value={shop} onChange={e => setShop(e.target.value)} style={{ ...ui.input, fontSize: 14 }}>
              <option value="all">All {PRET_SITES.length} shops</option>
              {PRET_SITES.map(s => (
                <option key={s.id} value={s.id}>{shopLabel(s)}</option>
              ))}
            </select>
          </label>
        </div>
      </header>

      <dl
        aria-label="The day in numbers"
        style={{
          ...ui.card, padding: 0, margin: 0, overflow: 'hidden', display: 'grid', gap: 1, background: 'var(--color-border-subtle)',
          gridTemplateColumns: phone ? '1fr 1fr' : 'repeat(5, minmax(0, 1fr))',
        }}
      >
        <Figure label="Pret forecast" value={n(totals.edify)} />
        <Figure label="Managers" value={signed(managerMove)} note={plural(totals.managerChanges, 'change', 'changes')} />
        <Figure label="Production rules" value={signed(rulesMove)} />
        <Figure label="Plan" value={n(totals.planned)} strong />
        <Figure label="Sold" value={n(totals.sold)} note={`${n(totals.planned - totals.sold)} left over`} />
      </dl>

      {counts.undone > 0 && (
        <div style={{
          display: 'flex', gap: 12, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap',
          background: 'var(--color-warning-light)', border: '1px solid var(--color-warning-border)', borderRadius: 10, padding: '12px 16px',
        }}>
          <p style={{ margin: 0, fontSize: 14, color: 'var(--color-text-primary)' }}>
            <strong>A production rule undid a manager&apos;s change on {plural(counts.undone, 'product', 'products')}.</strong>
          </p>
          {filter !== 'undone' && (
            <button type="button" onClick={() => pickFilter('undone')} style={{ ...ui.primaryBtn, minHeight: 40 }}>
              Show {counts.undone === 1 ? 'it' : `the ${counts.undone}`}
            </button>
          )}
        </div>
      )}

      <section style={ui.card} aria-labelledby="ftp-products">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <h2 id="ftp-products" style={ui.h2}>Products</h2>
            <p style={{ ...ui.muted, fontSize: 13, marginTop: 2 }}>Biggest change first</p>
          </div>
          <div role="group" aria-label="Show" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {FILTERS.map(f => (
              <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => pickFilter(f.id)} style={chip(filter === f.id)}>
                {f.label} ({counts[f.id]})
              </button>
            ))}
          </div>
        </div>

        {matching.length === 0 ? (
          <p style={{ margin: 0, fontSize: 14 }}>No products match on this day.</p>
        ) : phone ? (
          <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
            {visible.map(p => (
              <li key={p.skuId} style={{ borderTop: '1px solid var(--color-border-subtle)' }}>
                <button type="button" aria-expanded={open === p.skuId} onClick={() => toggle(p.skuId)} style={phoneRowBtn}>
                  <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <span style={productName}>{p.name}</span>
                    <Chevron open={open === p.skuId} />
                  </span>
                  <span style={phoneFacts}>
                    Pret {n(p.edify)} · <Swatch color={MANAGERS} />Managers {signed(p.manager - p.edify)} · <Swatch color={RULES} />Rules {signed(p.planned - p.manager)}
                  </span>
                  <span style={{ display: 'block', padding: '4px 0' }}><ChangeBars p={p} scale={scale} /></span>
                  <span style={phoneFacts}>
                    Plan <strong>{n(p.planned)}</strong> · Sold {n(p.sold)}
                  </span>
                  <Flags p={p} allShops={allShops} />
                </button>
                {open === p.skuId && <Detail p={p} allShops={allShops} phone />}
              </li>
            ))}
          </ul>
        ) : (
          <table style={{ ...ui.table, fontSize: 14 }}>
            <thead>
              <tr>
                <th scope="col" style={{ ...ui.th, fontSize: 12.5 }}>Product</th>
                <th scope="col" style={{ ...ui.thNum, fontSize: 12.5 }}>Pret forecast</th>
                <th scope="col" style={{ ...ui.thNum, fontSize: 12.5 }}><Swatch color={MANAGERS} />Managers</th>
                <th scope="col" style={{ ...ui.thNum, fontSize: 12.5 }}><Swatch color={RULES} />Rules</th>
                <th scope="col" style={{ ...ui.th, fontSize: 12.5, width: '22%' }}>
                  Change from Pret <span style={{ fontWeight: 400 }}>(bars to ±{scale}%)</span>
                </th>
                <th scope="col" style={{ ...ui.thNum, fontSize: 12.5 }}>Plan</th>
                <th scope="col" style={{ ...ui.thNum, fontSize: 12.5 }}>Sold</th>
              </tr>
            </thead>
            <tbody>
              {visible.map(p => {
                const isOpen = open === p.skuId;
                return (
                  <Fragment key={p.skuId}>
                    <tr style={{ background: isOpen ? 'var(--color-bg-hover)' : undefined }}>
                      <th scope="row" style={{ ...cell, textAlign: 'left' }}>
                        <button type="button" aria-expanded={isOpen} onClick={() => toggle(p.skuId)} style={nameBtn}>
                          <Chevron open={isOpen} />
                          <span style={productName}>{p.name}</span>
                        </button>
                        <span style={{ display: 'block', paddingLeft: 26 }}>
                          <Flags p={p} allShops={allShops} />
                        </span>
                      </th>
                      <td style={cellNum}>{n(p.edify)}</td>
                      <td style={changeCell(p.manager - p.edify)}>{signed(p.manager - p.edify)}</td>
                      <td style={changeCell(p.planned - p.manager)}>{signed(p.planned - p.manager)}</td>
                      <td style={{ ...cell, paddingTop: 13 }}><ChangeBars p={p} scale={scale} /></td>
                      <td style={{ ...cellNum, fontWeight: 700 }}>{n(p.planned)}</td>
                      <td style={cellNum}>{n(p.sold)}</td>
                    </tr>
                    {isOpen && (
                      <tr style={{ background: 'var(--color-bg-hover)' }}>
                        <td colSpan={7} style={{ padding: '0 12px 16px 38px', borderBottom: '1px solid var(--color-border)' }}>
                          <Detail p={p} allShops={allShops} phone={false} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        )}
        {matching.length > 20 && (
          <button type="button" onClick={() => setShowAll(v => !v)} style={{ ...ui.ghostBtn, alignSelf: 'flex-start', fontSize: 13.5 }}>
            {showAll ? 'Show fewer' : `Show all ${matching.length} products`}
          </button>
        )}
      </section>

      <details style={ui.card}>
        <summary style={{ cursor: 'pointer', minHeight: 24 }}>
          <h2 style={{ ...ui.h2, display: 'inline' }}>Production rules ({PRODUCTION_RULES.length})</h2>
        </summary>
        <ul style={{ ...ui.list, gap: 8 }}>
          {PRODUCTION_RULES.map(r => (
            <li key={r.id} style={{ fontSize: 14, lineHeight: 1.5, color: 'var(--color-text-primary)' }}>
              <strong>{r.name}.</strong> {r.sentence}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

function Figure({ label, value, note, strong = false }: { label: string; value: string; note?: string; strong?: boolean }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '14px 18px', background: strong ? 'var(--color-bg-hover)' : '#ffffff' }}>
      <dt style={{ fontSize: 13, color: 'var(--color-text-secondary)', fontWeight: strong ? 700 : 400 }}>{label}</dt>
      <dd style={{ margin: 0, fontSize: strong ? 28 : 22, lineHeight: 1.2, fontWeight: 700, color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums' }}>
        {value}
      </dd>
      {note && <dd style={{ margin: 0, fontSize: 13.5, color: 'var(--color-text-secondary)' }}>{note}</dd>}
    </div>
  );
}

const MANAGERS = 'var(--color-accent-active)';
const RULES = 'var(--color-border)';

/**
 * One scale for every row, sized so most changes fill it; the few bigger
 * ones run to the edge, and their exact figure sits in the column beside.
 */
function scaleFor(ps: ProductFlow[]): number {
  const moves = ps
    .filter(p => p.edify >= 10)
    .flatMap(p => [Math.abs(p.manager - p.edify) / p.edify, Math.abs(p.planned - p.manager) / p.edify])
    .filter(v => v > 0)
    .sort((a, b) => a - b);
  const typical = moves.length ? moves[Math.floor(moves.length * 0.85)] : 0;
  return Math.min(50, Math.max(10, Math.ceil((typical * 100) / 5) * 5));
}

function Swatch({ color }: { color: string }) {
  return <span aria-hidden style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 2, background: color, marginRight: 5, verticalAlign: 0 }} />;
}

/** Managers' change on top, the rules' change below, both from Pret's forecast in the middle. */
function ChangeBars({ p, scale }: { p: ProductFlow; scale: number }) {
  const bar = (delta: number, color: string) => {
    const pct = p.edify > 0 ? (delta / p.edify) * 100 : 0;
    const w = (Math.min(Math.abs(pct), scale) / scale) * 50;
    return (
      <span style={{ position: 'relative', display: 'block', height: 8 }}>
        {w > 0 && (
          <span
            style={{
              position: 'absolute',
              top: 0,
              height: 8,
              borderRadius: 2,
              background: color,
              left: pct < 0 ? `${50 - w}%` : '50%',
              width: `max(${w}%, 3px)`,
            }}
          />
        )}
      </span>
    );
  };
  return (
    <span aria-hidden style={{ position: 'relative', display: 'grid', gap: 3, minWidth: 120 }}>
      <span style={{ position: 'absolute', left: '50%', top: -3, bottom: -3, width: 1, background: 'var(--color-text-secondary)' }} />
      {bar(p.manager - p.edify, MANAGERS)}
      {bar(p.planned - p.manager, RULES)}
    </span>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg aria-hidden width="16" height="16" viewBox="0 0 16 16" style={{ flexShrink: 0, transform: open ? 'rotate(90deg)' : undefined, transition: 'transform 120ms' }}>
      <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** At most one flag and one note per product, so rows stay scannable. */
function Flags({ p, allShops }: { p: ProductFlow; allShops: boolean }) {
  const soldOut = p.soldOutShops > 0 && (!allShops || p.soldOutShops >= 3);
  if (!p.undoneShops && !soldOut) return null;
  return (
    <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 4 }}>
      {p.undoneShops > 0 && (
        <span style={{ ...ui.pill('warn'), fontSize: 12.5 }}>
          {allShops ? `Rule undid a manager · ${plural(p.undoneShops, 'shop', 'shops')}` : 'Rule undid the manager'}
        </span>
      )}
      {soldOut && (
        <span style={{ fontSize: 13, color: 'var(--color-text-secondary)', fontWeight: 400 }}>
          {allShops ? `Sold out in ${p.soldOutShops} shops` : 'Sold out'}
        </span>
      )}
    </span>
  );
}

function managerLine(p: ProductFlow, allShops: boolean): string {
  const change = p.manager - p.edify;
  if (!managersChanged(p)) return 'No changes';
  const reasons = p.reasons.map(r => (allShops && r.count > 1 ? `${r.reason} (${r.count})` : r.reason)).join(', ');
  if (!allShops) return reasons;
  const who = [
    p.raisedShops ? `${plural(p.raisedShops, 'shop', 'shops')} raised it` : '',
    p.loweredShops ? `${plural(p.loweredShops, 'shop', 'shops')} lowered it` : '',
  ].filter(Boolean).join(' and ');
  return `${who}${change === 0 ? ', which cancelled out' : ''}. ${reasons}.`;
}

function Detail({ p, allShops, phone }: { p: ProductFlow; allShops: boolean; phone: boolean }) {
  const steps: { label: string; value: string; sub?: string; total?: boolean }[] = [
    { label: 'Pret forecast', value: n(p.edify), total: true },
    { label: 'Managers', value: signed(p.manager - p.edify), sub: managerLine(p, allShops) },
    ...(p.rules.length === 0
      ? [{ label: 'Production rules', value: signed(0), sub: 'No changes' }]
      : p.rules.map(r => ({
        label: ruleName(r.rule),
        value: signed(r.delta),
        sub: allShops ? `In ${plural(r.shops, 'shop', 'shops')}` : undefined,
      }))),
    { label: 'Plan', value: n(p.planned), total: true },
    {
      label: 'Sold',
      value: n(p.sold),
      sub: [
        `${n(p.planned - p.sold)} left over`,
        p.soldOutShops ? (allShops ? `sold out in ${p.soldOutShops} of ${p.shops.length} shops` : 'sold out') : '',
      ].filter(Boolean).join(', '),
      total: true,
    },
  ];
  const changed = [...p.shops].filter(l => lineMove(l) > 0).sort((a, b) => lineMove(b) - lineMove(a));
  const unchanged = p.shops.length - changed.length;

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: phone || !allShops ? 'minmax(0, 1fr)' : 'minmax(260px, 0.8fr) minmax(0, 1.2fr)',
        gap: phone ? 12 : 28,
        padding: phone ? '0 0 16px' : '4px 0 0',
        alignItems: 'start',
        maxWidth: allShops ? undefined : 460,
      }}
    >
      <ol aria-label={`How ${p.name} got to the plan`} style={{ margin: 0, padding: 0, listStyle: 'none' }}>
        {steps.map((s, i) => (
          <li
            key={`${s.label}-${i}`}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 16,
              padding: '8px 0',
              borderTop: i === 0 ? 'none' : `1px solid ${s.total ? 'var(--color-border)' : 'var(--color-border-subtle)'}`,
            }}
          >
            <span>
              <span style={{ fontSize: 14, fontWeight: s.total ? 700 : 500, color: 'var(--color-text-primary)' }}>{s.label}</span>
              {s.sub && <span style={{ display: 'block', fontSize: 13.5, lineHeight: 1.45, color: 'var(--color-text-secondary)', marginTop: 2 }}>{s.sub}</span>}
            </span>
            <span style={{ fontSize: 14, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-primary)' }}>{s.value}</span>
          </li>
        ))}
      </ol>

      {allShops && (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ ...ui.table, fontSize: 14 }}>
            <caption style={{ textAlign: 'left', fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)', padding: '8px 0 6px' }}>
              Shops that changed
            </caption>
            <thead>
              <tr>
                <th scope="col" style={{ ...ui.th, fontSize: 12.5 }}>Shop</th>
                <th scope="col" style={{ ...ui.thNum, fontSize: 12.5 }}>Pret</th>
                <th scope="col" style={{ ...ui.th, fontSize: 12.5 }}>Manager</th>
                <th scope="col" style={{ ...ui.th, fontSize: 12.5 }}>Rules</th>
                <th scope="col" style={{ ...ui.thNum, fontSize: 12.5 }}>Plan</th>
                <th scope="col" style={{ ...ui.thNum, fontSize: 12.5 }}>Sold</th>
              </tr>
            </thead>
            <tbody>
              {changed.map(l => (
                <tr key={l.siteId}>
                  <th scope="row" style={{ ...shopCell, fontWeight: 600, textAlign: 'left' }}>{l.shopName}</th>
                  <td style={{ ...shopCell, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{l.edify}</td>
                  <td style={shopCell}>
                    {l.manager !== l.edify ? (
                      <><strong>{signed(l.manager - l.edify)}</strong> {l.managerReason}</>
                    ) : '–'}
                  </td>
                  <td style={shopCell}>
                    {l.steps.length ? (
                      <>
                        <strong>{signed(l.planned - l.manager)}</strong> {l.steps.map(s => ruleName(s.rule)).join(', ')}
                        {undone(l) && <span style={{ display: 'block', fontWeight: 600 }}>Undid the manager&apos;s change</span>}
                      </>
                    ) : '–'}
                  </td>
                  <td style={{ ...shopCell, textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{l.planned}</td>
                  <td style={{ ...shopCell, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                    {l.sold}
                    {l.soldOut && <span style={{ display: 'block', color: 'var(--color-text-secondary)' }}>Sold out</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {unchanged > 0 && (
            <p style={{ margin: '8px 0 0', fontSize: 13.5, color: 'var(--color-text-secondary)' }}>
              {plural(unchanged, 'other shop', 'other shops')} kept Pret&apos;s forecast.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

const cell: CSSProperties = { ...ui.td, padding: '11px 10px', verticalAlign: 'top' };
const cellNum: CSSProperties = { ...cell, textAlign: 'right', fontVariantNumeric: 'tabular-nums' };
const shopCell: CSSProperties = { ...ui.td, padding: '8px 8px', fontSize: 13.5, lineHeight: 1.4 };
const productName: CSSProperties = { fontSize: 14.5, fontWeight: 600, color: 'var(--color-text-primary)', textAlign: 'left' };
const nameBtn: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 10,
  padding: 0,
  border: 'none',
  background: 'none',
  cursor: 'pointer',
  color: 'var(--color-text-primary)',
  fontFamily: 'var(--font-primary)',
};
const phoneRowBtn: CSSProperties = {
  ...nameBtn,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'stretch',
  gap: 4,
  width: '100%',
  padding: '12px 0',
  textAlign: 'left',
};
const phoneFacts: CSSProperties = { fontSize: 14, color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums' };

function changeCell(v: number): CSSProperties {
  return { ...cellNum, fontWeight: v !== 0 ? 700 : 400, color: v !== 0 ? 'var(--color-text-primary)' : 'var(--color-text-secondary)' };
}

function chip(on: boolean): CSSProperties {
  return {
    ...ui.ghostBtn,
    fontSize: 13.5,
    minHeight: 36,
    background: on ? 'var(--color-accent-active)' : '#ffffff',
    color: on ? 'var(--color-text-on-active)' : 'var(--color-text-primary)',
    borderColor: on ? 'var(--color-accent-active)' : 'var(--color-border)',
  };
}
