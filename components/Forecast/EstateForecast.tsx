'use client';

/**
 * Forecast tab when "All shops" is selected. Every number is the sum of
 * each shop's own forecast. Changing it here saves one change per shop
 * (see estateTotals.ts), previewed shop by shop before saving.
 */
import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Pencil } from 'lucide-react';
import { DEMO_TODAY } from '@/components/Production/fixtures';
import { formatCount, formatCurrency } from '@/components/Forecast/economics';
import {
  NONE_OF_THESE,
  reasonsFor,
  useDayForecastChanges,
  useForecastAdjustments,
} from '@/components/Pret/forecastAdjustments';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import { personFor } from '@/components/Pret/people';
import { planFor, ruleName } from '@/components/Pret/forecastToPlan';
import type { ProductionRecipe } from '@/components/Production/fixtures';
import {
  afterChange,
  estateProducts,
  estateRevenue,
  takesEstateChange,
  type EstateShop,
  type ShopChange,
} from './estateTotals';

const NUDGES = [-10, -5, 5, 10] as const;
const FIRST_ROWS = 20;

type Props = { date: string; dateLabel: string; dates: string[] };

export default function EstateForecast({ date, dateLabel, dates }: Props) {
  const dayChanges = useDayForecastChanges();
  const adjustments = useForecastAdjustments();
  const { activeSiteId } = useActiveSite();
  const person = personFor(activeSiteId);
  const stamp = () => `${DEMO_TODAY}T${new Date().toISOString().slice(11, 19)}Z`;

  const shops = useMemo(() => estateRevenue(date, dayChanges), [date, dayChanges]);
  const products = useMemo(
    () => estateProducts(dates, adjustments, dayChanges),
    [dates, adjustments, dayChanges],
  );

  return (
    <>
      <RevenueCard
        date={date}
        dateLabel={dateLabel}
        shops={shops}
        onSave={(pct, reason) =>
          dayChanges.saveMany(
            shops.filter(takesEstateChange).map(s => ({
              siteId: s.siteId,
              date,
              edify: Math.round(s.edify),
              value: afterChange(s, pct),
              reason,
              by: person.name,
              role: person.role,
              at: stamp(),
              estate: true,
            })),
          )
        }
        onUndo={() => dayChanges.removeEstate(date)}
      />
      <ByProduct
        products={products}
        dates={dates}
        onSave={(skuId, name, day, shopsForDay, pct, reason) =>
          adjustments.saveMany(
            shopsForDay.filter(takesEstateChange).map(s => ({
              siteId: s.siteId,
              skuId,
              recipeName: name,
              date: day,
              edify: s.base,
              value: afterChange(s, pct),
              reason,
              by: person.name,
              role: person.role,
              at: stamp(),
              estate: true,
            })),
          )
        }
        onUndo={(skuId, day) => adjustments.removeEstate(skuId, day)}
      />
    </>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Revenue card
// ────────────────────────────────────────────────────────────────────────────

function RevenueCard({
  date,
  dateLabel,
  shops,
  onSave,
  onUndo,
}: {
  date: string;
  dateLabel: string;
  shops: EstateShop[];
  onSave: (pct: number, reason: string) => void;
  onUndo: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const titleId = useId();
  const total = sum(shops.map(s => s.now));
  const edify = sum(shops.map(s => s.edify));
  const estate = estateChangeOf(shops);
  const managerChanged = shops.filter(s => s.change && !s.change.estate).length;
  const sorted = [...shops].sort((a, b) => b.now - a.now);

  return (
    <section aria-labelledby={titleId} style={cardStyle}>
      <h2 id={titleId} style={cardTitle}>
        Revenue forecast for all {shops.length} shops, {dayHeading(dateLabel, date)}
      </h2>

      {editing ? (
        <ChangeEditor
          shops={shops}
          format={n => formatCurrency(Math.round(n))}
          initialPct={estate?.pct ?? null}
          initialReason={estate?.reason ?? null}
          onSave={(pct, reason) => {
            onSave(pct, reason);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <div style={bigRow}>
          <p style={bigNumber}>{formatCurrency(Math.round(total))}</p>
          <button type="button" onClick={() => setEditing(true)} style={primaryButton}>
            <Pencil size={15} aria-hidden /> Change for all shops
          </button>
        </div>
      )}

      {estate && !editing && <EstateLine estate={estate} onUndo={onUndo} />}

      <p style={{ margin: '10px 0 0', fontSize: 14, color: 'var(--color-text-secondary)' }}>
        Pret&apos;s forecast is {formatCurrency(Math.round(edify))}.{' '}
        {managerChanged > 0
          ? `${managerChanged} shop${managerChanged === 1 ? ' has' : 's have'} its own change from the manager.`
          : 'No manager has changed their shop for this day.'}
      </p>

      {!editing && (
        <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--color-border-subtle)' }}>
          <h3 style={{ margin: '0 0 8px', fontSize: 15, fontWeight: 700 }}>By shop</h3>
          <table style={tableStyle}>
            <thead>
              <tr>
                <th scope="col" style={thStyle}>Shop</th>
                <th scope="col" style={thNumStyle}>Pret forecast</th>
                <th scope="col" style={thNumStyle}>Forecast now</th>
                <th scope="col" style={thStyle}>Change</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map(s => (
                <tr key={s.siteId}>
                  <th scope="row" style={{ ...tdStyle, fontWeight: 600 }}>{s.shopName}</th>
                  <td style={tdNumStyle}>{formatCurrency(Math.round(s.edify))}</td>
                  <td style={{ ...tdNumStyle, fontWeight: 700 }}>{formatCurrency(Math.round(s.now))}</td>
                  <td style={{ ...tdStyle, color: 'var(--color-text-secondary)' }}>
                    {s.change ? describeChange(s.change) : 'Pret\u2019s forecast'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// By product
// ────────────────────────────────────────────────────────────────────────────

type Picked = { skuId: string; date: string };

function ByProduct({
  products,
  dates,
  onSave,
  onUndo,
}: {
  products: ReturnType<typeof estateProducts>;
  dates: string[];
  onSave: (skuId: string, name: string, date: string, shops: EstateShop[], pct: number, reason: string) => void;
  onUndo: (skuId: string, date: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [picked, setPicked] = useState<Picked | null>(null);
  const changed = products.filter(p => p.byDate.some(d => d.shops.some(s => s.change))).length;
  const visible = showAll ? products : products.slice(0, FIRST_ROWS);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        aria-controls="estate-by-product"
        style={disclosure}
      >
        <span style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1, minWidth: 0 }}>
          <span style={{ fontSize: 16, fontWeight: 700 }}>By product, all shops</span>
          <span style={{ fontSize: 14, color: 'var(--color-text-secondary)' }}>
            {changed > 0 ? `${changed} product${changed === 1 ? '' : 's'} changed somewhere. ` : ''}
            Change a product for every shop that sells it.
          </span>
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 600 }}>
          {open ? 'Hide' : 'Show'}
          {open ? <ChevronDown size={18} aria-hidden /> : <ChevronRight size={18} aria-hidden />}
        </span>
      </button>

      {open && (
        <section id="estate-by-product" aria-label="By product, all shops" style={cardStyle}>
          <p style={{ margin: '0 0 12px', fontSize: 14, color: 'var(--color-text-secondary)' }}>
            Each number adds up every shop&apos;s forecast. Pick a day to change it.{' '}
            <span aria-hidden style={changedDot} /> means at least one shop changed it.
          </p>
          <div style={{ overflowX: 'auto' }}>
            <table style={tableStyle}>
              <thead>
                <tr>
                  <th scope="col" style={thStyle}>Product</th>
                  {dates.map(d => (
                    <th key={d} scope="col" style={thNumStyle}>{shortDay(d)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map(p => {
                  const pickedDay = picked?.skuId === p.skuId ? p.byDate.find(d => d.date === picked.date) : undefined;
                  return (
                    <Fragment key={p.skuId}>
                      <tr>
                        <th scope="row" style={{ ...tdStyle, fontWeight: 600 }}>{p.name}</th>
                        {p.byDate.map(d => {
                          const isPicked = !!pickedDay && pickedDay.date === d.date;
                          const shopsChanged = d.shops.filter(s => s.change).length;
                          return (
                            <td key={d.date} style={{ ...tdNumStyle, padding: '4px 4px' }}>
                              <button
                                type="button"
                                aria-expanded={isPicked}
                                aria-label={`${p.name}, ${shortDay(d.date)}: ${formatCount(d.now)}${
                                  shopsChanged ? `, changed in ${shopsChanged} shop${shopsChanged === 1 ? '' : 's'}` : ''
                                }`}
                                onClick={() =>
                                  setPicked(isPicked ? null : { skuId: p.skuId, date: d.date })
                                }
                                style={{
                                  ...cellButton,
                                  background: isPicked ? 'var(--color-accent-active)' : 'transparent',
                                  color: isPicked ? '#ffffff' : 'var(--color-text-primary)',
                                  fontWeight: shopsChanged ? 700 : 500,
                                }}
                              >
                                {shopsChanged > 0 && (
                                  <span
                                    aria-hidden
                                    style={{ ...changedDot, background: isPicked ? '#ffffff' : changedDot.background }}
                                  />
                                )}
                                {formatCount(d.now)}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                      {pickedDay && (
                        <tr>
                          <td colSpan={dates.length + 1} style={{ padding: '4px 0 20px' }}>
                            <ProductEditor
                              key={`${p.skuId}|${pickedDay.date}`}
                              name={p.name}
                              recipe={p.recipe}
                              date={pickedDay.date}
                              shops={pickedDay.shops}
                              onSave={(pct, reason) => {
                                onSave(p.skuId, p.name, pickedDay.date, pickedDay.shops, pct, reason);
                                setPicked(null);
                              }}
                              onUndo={() => onUndo(p.skuId, pickedDay.date)}
                              onClose={() => setPicked(null)}
                            />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
          {products.length > FIRST_ROWS && (
            <button type="button" onClick={() => setShowAll(s => !s)} style={{ ...secondaryButton, marginTop: 12 }}>
              {showAll ? `Show the top ${FIRST_ROWS}` : `Show all ${products.length} products`}
            </button>
          )}
        </section>
      )}
    </>
  );
}

function ProductEditor({
  name,
  recipe,
  date,
  shops,
  onSave,
  onUndo,
  onClose,
}: {
  name: string;
  recipe: ProductionRecipe;
  date: string;
  shops: EstateShop[];
  onSave: (pct: number, reason: string) => void;
  onUndo: () => void;
  onClose: () => void;
}) {
  const estate = estateChangeOf(shops);
  const planOf = (s: EstateShop, value: number) => planFor(s.siteId, recipe, value);
  return (
    <div
      style={{
        border: '1px solid var(--color-border-subtle)',
        borderRadius: 12,
        padding: '16px 18px',
        background: 'var(--color-bg-surface, #FAF9F7)',
      }}
    >
      <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
        {name}, {shortDay(date)}
      </h3>
      {estate && <EstateLine estate={estate} onUndo={onUndo} />}
      <ChangeEditor
        shops={shops}
        format={formatCount}
        planOf={planOf}
        initialPct={estate?.pct ?? null}
        initialReason={estate?.reason ?? null}
        onSave={onSave}
        onCancel={onClose}
      />
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Change editor, shared by revenue and products
// ────────────────────────────────────────────────────────────────────────────

function ChangeEditor({
  shops,
  format,
  planOf,
  initialPct,
  initialReason,
  onSave,
  onCancel,
}: {
  shops: EstateShop[];
  format: (n: number) => string;
  /** Products only: the production rules run after the change. */
  planOf?: (shop: EstateShop, value: number) => ReturnType<typeof planFor>;
  initialPct: number | null;
  initialReason: string | null;
  onSave: (pct: number, reason: string) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(initialPct != null ? String(initialPct) : '');
  const [picked, setPicked] = useState<string | null>(initialReason);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const parsed = draft.trim() === '' ? NaN : Number(draft.replace(/[%\s+]/g, '').replace('\u2212', '-'));
  const valid = Number.isFinite(parsed) && parsed !== 0 && parsed > -100 && parsed <= 200;
  const pct = valid ? Math.round(parsed) : 0;
  const reasons = valid ? reasonsFor(100, 100 + pct) : [];
  const reason = picked && reasons.includes(picked) ? picked : null;
  const canSave = valid && reason != null;
  const taking = shops.filter(takesEstateChange);
  const sorted = [...shops].sort((a, b) => b.now - a.now);
  const afterOf = (s: EstateShop) => (valid ? afterChange(s, pct) : s.now);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const save = () => {
    if (canSave) onSave(pct, reason);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 12 }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label htmlFor={inputId} style={{ fontSize: 14, fontWeight: 600 }}>
            Change every shop by
          </label>
          <div style={pctBox}>
            <input
              ref={inputRef}
              id={inputId}
              value={draft}
              onChange={e => setDraft(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') save();
                if (e.key === 'Escape') onCancel();
              }}
              inputMode="decimal"
              placeholder="0"
              style={pctInput}
            />
            <span aria-hidden style={{ fontSize: 24, fontWeight: 700 }}>%</span>
          </div>
        </div>
        <div role="group" aria-label="Quick changes" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {NUDGES.map(n => (
            <button
              key={n}
              type="button"
              aria-pressed={valid && pct === n}
              onClick={() => setDraft(String(n))}
              style={toggle(valid && pct === n, { minWidth: 64, justifyContent: 'center' })}
            >
              {n > 0 ? '+' : '\u2212'}
              {Math.abs(n)}%
            </button>
          ))}
        </div>
      </div>


      <table style={tableStyle}>
        <thead>
          <tr>
            <th scope="col" style={thStyle}>Shop</th>
            <th scope="col" style={thNumStyle}>Pret forecast</th>
            <th scope="col" style={thNumStyle}>Now</th>
            <th scope="col" style={thNumStyle}>After change</th>
            {planOf && <th scope="col" style={thNumStyle}>Plan</th>}
          </tr>
        </thead>
        <tbody>
          {sorted.map(s => {
            const takes = takesEstateChange(s);
            const after = afterOf(s);
            const plan = planOf?.(s, after);
            return (
              <tr key={s.siteId}>
                <th scope="row" style={{ ...tdStyle, fontWeight: 600 }}>
                  {s.shopName}
                  {!takes && s.change && (
                    <span style={{ display: 'block', fontSize: 13, fontWeight: 400, color: 'var(--color-text-secondary)' }}>
                      Keeps {s.change.by}&apos;s change ({signedPct(s.change.pct)}, {s.change.reason})
                    </span>
                  )}
                </th>
                <td style={tdNumStyle}>{format(s.edify)}</td>
                <td style={tdNumStyle}>{format(s.now)}</td>
                <td style={{ ...tdNumStyle, fontWeight: takes && valid ? 700 : 400 }}>{format(after)}</td>
                {plan && (
                  <td style={tdNumStyle}>
                    {format(plan.planned)}
                    {plan.steps.length > 0 && (
                      <span style={{ display: 'block', fontSize: 13, color: 'var(--color-text-secondary)' }}>
                        {plan.steps.map(st => ruleName(st.rule)).join(', ')}
                      </span>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
          <tr>
            <th scope="row" style={{ ...tdStyle, fontWeight: 700, borderBottom: 'none' }}>All shops</th>
            <td style={{ ...tdNumStyle, fontWeight: 700, borderBottom: 'none' }}>{format(sum(shops.map(s => s.edify)))}</td>
            <td style={{ ...tdNumStyle, fontWeight: 700, borderBottom: 'none' }}>{format(sum(shops.map(s => s.now)))}</td>
            <td style={{ ...tdNumStyle, fontWeight: 700, borderBottom: 'none' }}>{format(sum(shops.map(afterOf)))}</td>
            {planOf && (
              <td style={{ ...tdNumStyle, fontWeight: 700, borderBottom: 'none' }}>
                {format(sum(shops.map(s => planOf(s, afterOf(s)).planned)))}
              </td>
            )}
          </tr>
        </tbody>
      </table>

      {valid && (
        <fieldset style={{ border: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <legend style={{ padding: 0, marginBottom: 10, fontSize: 15, fontWeight: 700 }}>
            Why are you {pct > 0 ? 'raising' : 'lowering'} it?
          </legend>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {reasons.map(r => (
              <button key={r} type="button" aria-pressed={reason === r} onClick={() => setPicked(r)} style={toggle(reason === r)}>
                {r}
              </button>
            ))}
          </div>
          {reason === NONE_OF_THESE && (
            <p style={{ margin: 0, fontSize: 14, color: 'var(--color-text-secondary)' }}>
              Support Centre reviews these each week to see which reasons the list is missing.
            </p>
          )}
        </fieldset>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={save}
          disabled={!canSave}
          style={{ ...primaryButton, opacity: canSave ? 1 : 0.5, cursor: canSave ? 'pointer' : 'not-allowed' }}
        >
          Save for {taking.length} shop{taking.length === 1 ? '' : 's'}
        </button>
        <button type="button" onClick={onCancel} style={secondaryButton}>
          Cancel
        </button>
        {valid && !reason && (
          <span style={{ fontSize: 14, color: 'var(--color-text-secondary)' }}>Pick a reason to save.</span>
        )}
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Bits
// ────────────────────────────────────────────────────────────────────────────

type EstateSummary = { pct: number; reason: string; by: string; count: number };

/** The change made for all shops, if there is one. */
function estateChangeOf(shops: EstateShop[]): EstateSummary | null {
  const marked = shops.filter(s => s.change?.estate);
  const first = marked[0]?.change;
  return first ? { pct: first.pct, reason: first.reason, by: first.by, count: marked.length } : null;
}

function EstateLine({ estate, onUndo }: { estate: EstateSummary; onUndo: () => void }) {
  return (
    <p style={{ display: 'flex', alignItems: 'center', gap: '0 8px', flexWrap: 'wrap', margin: '10px 0 0', fontSize: 14, color: 'var(--color-text-secondary)' }}>
      <span>
        <strong style={{ fontWeight: 700, color: 'var(--color-text-primary)' }}>
          {estate.pct >= 0 ? 'Up' : 'Down'} {Math.abs(estate.pct)}% for {estate.count} shop{estate.count === 1 ? '' : 's'}
        </strong>{' '}
        · {estate.reason} · {estate.by}
      </span>
      <button type="button" onClick={onUndo} aria-label="Undo the change for all shops" style={linkButton}>
        Undo
      </button>
    </p>
  );
}

function describeChange(c: ShopChange): string {
  return `${c.pct >= 0 ? 'Up' : 'Down'} ${Math.abs(c.pct)}% · ${c.reason} · ${c.by}`;
}

const signedPct = (n: number) => `${n >= 0 ? '+' : '\u2212'}${Math.abs(n)}%`;
const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);

function shortDay(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

function dayHeading(dateLabel: string, date: string): string {
  const long = new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
  const relative = dateLabel === 'Today' || dateLabel === 'Tomorrow';
  return relative ? `${dateLabel.toLowerCase()}, ${long}` : long;
}

// ────────────────────────────────────────────────────────────────────────────
// Styles
// ────────────────────────────────────────────────────────────────────────────

const cardStyle: React.CSSProperties = {
  background: '#ffffff',
  border: '1px solid var(--color-border-subtle)',
  borderRadius: 14,
  padding: '22px 24px',
  display: 'flex',
  flexDirection: 'column',
  fontFamily: 'var(--font-primary)',
  color: 'var(--color-text-primary)',
};

const cardTitle: React.CSSProperties = { margin: 0, fontSize: 15, fontWeight: 600, color: 'var(--color-text-secondary)' };

const bigRow: React.CSSProperties = {
  display: 'flex',
  alignItems: 'flex-end',
  justifyContent: 'space-between',
  gap: 16,
  flexWrap: 'wrap',
  marginTop: 6,
};

const bigNumber: React.CSSProperties = {
  margin: 0,
  fontSize: 48,
  fontWeight: 700,
  lineHeight: 1,
  letterSpacing: '-0.02em',
  fontVariantNumeric: 'tabular-nums',
};

const disclosure: React.CSSProperties = {
  width: '100%',
  display: 'flex',
  alignItems: 'center',
  gap: 16,
  padding: '16px 24px',
  background: '#ffffff',
  border: '1px solid var(--color-border-subtle)',
  borderRadius: 14,
  cursor: 'pointer',
  textAlign: 'left',
  fontFamily: 'var(--font-primary)',
  color: 'var(--color-text-primary)',
};

const tableStyle: React.CSSProperties = { width: '100%', borderCollapse: 'collapse', fontSize: 14 };
const thStyle: React.CSSProperties = {
  textAlign: 'left',
  padding: '8px 10px',
  fontSize: 13,
  fontWeight: 600,
  color: 'var(--color-text-secondary)',
  borderBottom: '1px solid var(--color-border-subtle)',
  whiteSpace: 'nowrap',
};
const thNumStyle: React.CSSProperties = { ...thStyle, textAlign: 'right' };
const tdStyle: React.CSSProperties = {
  textAlign: 'left',
  padding: '10px 10px',
  borderBottom: '1px solid var(--color-border-subtle)',
  verticalAlign: 'top',
};
const tdNumStyle: React.CSSProperties = { ...tdStyle, textAlign: 'right', fontVariantNumeric: 'tabular-nums' };

const cellButton: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: 6,
  minWidth: 64,
  minHeight: 36,
  padding: '0 8px',
  fontSize: 14,
  fontFamily: 'inherit',
  fontVariantNumeric: 'tabular-nums',
  border: '1px solid transparent',
  borderRadius: 8,
  cursor: 'pointer',
};

const changedDot: React.CSSProperties = {
  display: 'inline-block',
  width: 7,
  height: 7,
  borderRadius: '50%',
  background: 'var(--color-accent-active)',
  verticalAlign: 'middle',
};

const pctBox: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  padding: '4px 12px',
  border: '2px solid var(--color-accent-active)',
  borderRadius: 10,
  background: '#ffffff',
};

const pctInput: React.CSSProperties = {
  width: 72,
  fontSize: 24,
  fontWeight: 700,
  fontVariantNumeric: 'tabular-nums',
  color: 'var(--color-text-primary)',
  border: 'none',
  outline: 'none',
  padding: 0,
  fontFamily: 'inherit',
  background: 'transparent',
  textAlign: 'right',
};

const primaryButton: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  minHeight: 42,
  padding: '0 18px',
  fontSize: 14,
  fontWeight: 600,
  fontFamily: 'inherit',
  border: '1px solid var(--color-accent-active)',
  borderRadius: 10,
  background: 'var(--color-accent-active)',
  color: '#ffffff',
  cursor: 'pointer',
};

const secondaryButton: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  minHeight: 40,
  padding: '0 14px',
  fontSize: 14,
  fontWeight: 600,
  fontFamily: 'inherit',
  border: '1px solid var(--color-border)',
  borderRadius: 10,
  background: '#ffffff',
  color: 'var(--color-text-primary)',
  cursor: 'pointer',
  alignSelf: 'flex-start',
};

function toggle(active: boolean, extra?: React.CSSProperties): React.CSSProperties {
  return {
    ...secondaryButton,
    ...extra,
    background: active ? 'var(--color-accent-active)' : '#ffffff',
    color: active ? '#ffffff' : 'var(--color-text-primary)',
    borderColor: active ? 'var(--color-accent-active)' : 'var(--color-border)',
  };
}

const linkButton: React.CSSProperties = {
  minHeight: 40,
  padding: '0 4px',
  fontSize: 14,
  fontWeight: 600,
  fontFamily: 'inherit',
  border: 'none',
  background: 'transparent',
  color: 'var(--color-text-primary)',
  textDecoration: 'underline',
  textUnderlineOffset: 3,
  cursor: 'pointer',
};
