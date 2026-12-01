'use client';

/**
 * WhyPanel — right-anchored drawer that explains a single forecast cell.
 *
 * This is the "teach what Quinn is doing" surface. The forecast itself
 * is just a number; the panel turns that number into something a
 * manager can defend, by surfacing the weighted signals the model used
 * and the recent history each signal is implicitly leaning on.
 *
 * Four sections, top → bottom:
 *   1. Header        — SKU name, day caption, projected qty (read-only).
 *   2. Signal stack  — each signal as a bar weighted by its contribution,
 *                      with the model's authored note inline. Sorted by
 *                      weight descending; weights are already normalised
 *                      in the fixture but we still display percentages
 *                      so the bar widths and labels stay legible.
 *   3. Phase split   — the byPhase morning/midday/afternoon mini-bar so
 *                      the operator can see when in the day this demand
 *                      materialises (often as informative as the total).
 *   4. Sparkline     — 7-day forecast vs actual line so the panel
 *                      doubles as a per-SKU accuracy chart. This is the
 *                      proof that today's forecast is in the same shape
 *                      as last week's that already played out.
 *
 * Implementation choices:
 *  - Portal + AnimatePresence mirror the Stock ItemDetailDrawer so the
 *    drawer animations feel identical across the app.
 *  - Sparkline drawn as an inline SVG — no chart library dependency.
 */

import { DAYPARTS } from '@/components/Pret/dayparts';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import {
  DEMO_TODAY,
  dayOffset,
  forecastFor,
  type DemandSignal,
  type SiteId,
} from '@/components/Production/fixtures';
import { buildSparklineForSku } from './accuracy';
import type { ForecastRow } from './accuracy';
import {
  comparableDay,
  fullDayName,
  lastThreeSameWeekdays,
  shortDate,
  soldOutYesterday,
} from '@/components/Pret/forecastFacts';
import { useShopEvents } from '@/components/Pret/shopEvents';
import { formatAdjustedAt, useForecastAdjustments } from '@/components/Pret/forecastAdjustments';

type Props = {
  siteId: SiteId;
  row: ForecastRow | null;
  date: string | null;
  onClose: () => void;
};

const SIGNAL_LABELS: Record<DemandSignal, string> = {
  'sales-history': 'Sales history',
  weather: 'Weather',
  'stock-on-hand': 'Stock on hand',
  'online-orders': 'Online orders',
  'waste-history': 'Waste history',
  event: 'Local events',
  promo: 'Promotions',
};

const SPARKLINE_DAYS = 7;

export default function WhyPanel({ siteId, row, date, onClose }: Props) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Esc to close — matches the Stock drawer interaction pattern.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    if (row) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [row, onClose]);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {row && date && (
        <DrawerBody key={`${row.skuId}|${date}`} row={row} date={date} siteId={siteId} onClose={onClose} />
      )}
    </AnimatePresence>,
    document.body,
  );
}

function DrawerBody({
  row,
  date,
  siteId,
  onClose,
}: {
  row: ForecastRow;
  date: string;
  siteId: SiteId;
  onClose: () => void;
}) {
  const forecast = useMemo(() => forecastFor(siteId, row.skuId, date), [siteId, row.skuId, date]);

  const sparklineDates = useMemo(
    () => Array.from({ length: SPARKLINE_DAYS }, (_, i) => dayOffset(-(SPARKLINE_DAYS - i), DEMO_TODAY)),
    [],
  );
  const sparkline = useMemo(
    () => buildSparklineForSku(siteId, row.skuId, sparklineDates),
    [siteId, row.skuId, sparklineDates],
  );

  const normalisedSignals = useMemo(() => {
    if (!forecast) return [];
    const total = forecast.signals.reduce((a, s) => a + s.weight, 0);
    if (total <= 0) return [];
    return [...forecast.signals]
      .map(s => ({ ...s, pct: (s.weight / total) * 100 }))
      .sort((a, b) => b.pct - a.pct);
  }, [forecast]);

  return (
    <>
      {/* Scrim — soft, just enough to focus attention on the drawer. */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(15, 18, 24, 0.25)',
          zIndex: 950,
        }}
      />
      <motion.aside
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'tween', duration: 0.22, ease: 'easeOut' }}
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          height: '100vh',
          width: 'min(420px, 92vw)',
          background: '#ffffff',
          boxShadow: '-12px 0 32px rgba(0, 0, 0, 0.08)',
          zIndex: 951,
          display: 'flex',
          flexDirection: 'column',
          fontFamily: 'var(--font-primary)',
        }}
      >
        <header
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 12,
            padding: '18px 20px 14px',
            borderBottom: '1px solid var(--color-border-subtle)',
          }}
        >
          <div style={{ minWidth: 0, flex: 1 }}>
            <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)' }}>
              Why this number?
            </p>
            <h2
              style={{
                margin: '2px 0 0',
                fontSize: 18,
                fontWeight: 700,
                color: 'var(--color-text-primary)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
              title={row.recipe.name}
            >
              {row.recipe.name}
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: 14, color: 'var(--color-text-secondary)' }}>{longDate(date)}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 36,
              height: 36,
              border: '1px solid var(--color-border)',
              borderRadius: 8,
              background: '#ffffff',
              color: 'var(--color-text-secondary)',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </header>

        <div style={{ padding: '0 20px 24px', overflowY: 'auto', flex: 1 }}>
          {!forecast ? (
            <p style={{ fontSize: 14, color: 'var(--color-text-secondary)', margin: '18px 0 0' }}>
              No forecast on file for {longDate(date)}.
            </p>
          ) : (
            <>
              <section style={{ padding: '18px 0' }}>
                <p style={{ margin: 0, display: 'flex', alignItems: 'baseline', gap: 8 }}>
                  <span
                    style={{
                      fontSize: 36,
                      fontWeight: 700,
                      color: 'var(--color-text-primary)',
                      fontVariantNumeric: 'tabular-nums',
                      lineHeight: 1,
                    }}
                  >
                    {forecast.projectedUnits.toLocaleString('en-GB')}
                  </span>
                  <span style={{ fontSize: 14, color: 'var(--color-text-secondary)' }}>Pret&apos;s forecast</span>
                </p>
                {normalisedSignals.length > 0 && (
                  <p style={{ margin: '10px 0 0', fontSize: 14, lineHeight: 1.5, color: 'var(--color-text-primary)' }}>
                    {whyLine(normalisedSignals)}
                  </p>
                )}
              </section>

              <FactsSection siteId={siteId} skuId={row.skuId} date={date} />

              {normalisedSignals.length > 0 && (
                <Section title="What Pret's forecast is based on">
                  <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {normalisedSignals.map(s => (
                      <li key={s.signal}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span style={{ width: 120, flexShrink: 0, fontSize: 14, color: 'var(--color-text-primary)' }}>
                            {SIGNAL_LABELS[s.signal] ?? s.signal}
                          </span>
                          <span
                            aria-hidden
                            style={{ flex: 1, height: 6, background: 'var(--color-bg-hover)', borderRadius: 3, overflow: 'hidden' }}
                          >
                            <span
                              style={{
                                display: 'block',
                                width: `${Math.max(2, s.pct)}%`,
                                height: '100%',
                                background: 'var(--color-accent-active)',
                              }}
                            />
                          </span>
                          <span style={{ width: 40, textAlign: 'right', fontSize: 14, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                            {Math.round(s.pct)}%
                          </span>
                        </div>
                        {s.note && s.pct >= 10 && s.signal !== 'sales-history' && (
                          <p style={{ margin: '4px 0 0', fontSize: 13, lineHeight: 1.45, color: 'var(--color-text-secondary)' }}>
                            {s.note}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                </Section>
              )}

              {forecast.byPhase && (
                <Section title="When it sells">
                  <PhaseBars byPhase={forecast.byPhase} total={forecast.projectedUnits} />
                </Section>
              )}

              <Section title={`Last ${SPARKLINE_DAYS} days`}>
                <SparklineSummary points={sparkline} />
                <Sparkline points={sparkline} />
              </Section>
            </>
          )}
        </div>
      </motion.aside>
    </>
  );
}

/** "Mostly sales history (88%), then the weather (5%)." */
function whyLine(signals: Array<{ signal: DemandSignal; pct: number }>): string {
  const [first, second] = signals;
  const name = (s: { signal: DemandSignal }) => (SIGNAL_LABELS[s.signal] ?? s.signal).toLowerCase();
  const lead = `Mostly ${name(first)} (${Math.round(first.pct)}%)`;
  return second && second.pct >= 1 ? `${lead}, then ${name(second)} (${Math.round(second.pct)}%).` : `${lead}.`;
}

function longDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
}

/**
 * The figures a manager can check against their own memory of the shop:
 * the last three same weekdays, the comparable day last year, a sell-out
 * that lifted the number, any named event, and their own change.
 */
function FactsSection({ siteId, skuId, date }: { siteId: SiteId; skuId: string; date: string }) {
  const sales = lastThreeSameWeekdays(siteId, skuId, date);
  const comparable = comparableDay(siteId, skuId, date);
  const soldOut = date >= DEMO_TODAY ? soldOutYesterday(siteId, skuId) : null;
  const events = useShopEvents().on(siteId, date);
  const change = useForecastAdjustments().find(siteId, skuId, date);
  const dow = fullDayName(date);
  return (
    <Section title="Past sales">
      {(soldOut || events.length > 0) && (
        <ul style={{ listStyle: 'none', margin: '0 0 12px', padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {soldOut && (
            <li style={alert}>
              <strong style={{ fontWeight: 700 }}>Sold out yesterday at {soldOut.at}.</strong> Made {soldOut.made}, sold{' '}
              {soldOut.sold}. Pret&apos;s forecast added {soldOut.uplift} for the demand it couldn&apos;t see.
            </li>
          )}
          {events.map(ev => (
            <li key={ev.id} style={alert}>
              <strong style={{ fontWeight: 700 }}>
                {ev.kind === 'closure' ? 'Closure' : 'Event'}: {ev.name}.
              </strong>{' '}
              {ev.effectPct > 0 ? '+' : ''}
              {ev.effectPct}% expected. Added by {ev.addedBy}.
            </li>
          ))}
        </ul>
      )}
      <dl style={{ margin: 0 }}>
        <Fact label={`Last 3 ${dow}s`} value={sales.map(x => x.sold).join(', ')} />
        <Fact label={comparable.label} value={`${comparable.sold}`} />
        {change && (
          <Fact
            label="Changed"
            value={`${change.edify} to ${change.value}`}
            hint={`${change.reason} · ${change.by} · ${formatAdjustedAt(change.at)}`}
          />
        )}
      </dl>
      <a
        href="/forecast/events"
        style={{ display: 'inline-block', marginTop: 10, fontSize: 14, fontWeight: 600, color: 'var(--color-accent-active)' }}
      >
        Add an event or closure
      </a>
    </Section>
  );
}

function Fact({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '7px 0' }}>
      <dt style={{ fontSize: 14, color: 'var(--color-text-secondary)' }}>{label}</dt>
      <dd style={{ margin: 0, textAlign: 'right', fontSize: 14, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
        {value}
        {hint && (
          <span style={{ display: 'block', fontSize: 13, fontWeight: 400, color: 'var(--color-text-secondary)' }}>{hint}</span>
        )}
      </dd>
    </div>
  );
}

const alert: React.CSSProperties = {
  padding: '10px 12px',
  fontSize: 14,
  lineHeight: 1.45,
  background: 'var(--color-warning-light)',
  border: '1px solid var(--color-warning-border)',
  borderRadius: 8,
  color: 'var(--color-text-primary)',
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ padding: '18px 0', borderTop: '1px solid var(--color-border-subtle)' }}>
      <h3 style={{ margin: '0 0 10px', fontSize: 15, fontWeight: 700, color: 'var(--color-text-primary)' }}>{title}</h3>
      {children}
    </section>
  );
}

function PhaseBars({
  byPhase,
  total,
}: {
  byPhase: { morning: number; midday: number; afternoon: number };
  total: number;
}) {
  const phases: Array<{ key: keyof typeof byPhase; label: string; hours: string }> = [
    { key: 'morning', label: 'Morning', hours: DAYPARTS.morning.hours },
    { key: 'midday', label: 'Midday', hours: DAYPARTS.midday.hours },
    { key: 'afternoon', label: 'Afternoon', hours: DAYPARTS.afternoon.hours },
  ];
  const denom = total > 0 ? total : 1;
  const peak = phases.reduce((a, b) => (byPhase[b.key] > byPhase[a.key] ? b : a));
  return (
    <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
      {phases.map(p => (
        <div key={p.key}>
          <dt style={{ fontSize: 14, color: 'var(--color-text-secondary)' }}>
            {p.label}
            <span style={{ display: 'block', fontSize: 13 }}>{p.hours}</span>
          </dt>
          <dd
            style={{
              margin: '4px 0 0',
              fontSize: 18,
              fontWeight: p.key === peak.key ? 700 : 500,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {byPhase[p.key]}{' '}
            <span style={{ fontSize: 13, fontWeight: 400, color: 'var(--color-text-secondary)' }}>
              {Math.round((byPhase[p.key] / denom) * 100)}%
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** "Pret forecast 845, the shop sold 861." */
function SparklineSummary({ points }: { points: Array<{ forecast: number; actual: number }> }) {
  const forecast = points.reduce((a, p) => a + p.forecast, 0);
  const sold = points.reduce((a, p) => a + p.actual, 0);
  const gap = Math.round(((sold - forecast) / Math.max(forecast, 1)) * 100);
  return (
    <p style={{ margin: '0 0 8px', fontSize: 14, lineHeight: 1.5 }}>
      Pret forecast {forecast.toLocaleString('en-GB')}, the shop sold {sold.toLocaleString('en-GB')}
      <span style={{ color: 'var(--color-text-secondary)' }}>
        {gap === 0 ? ', spot on.' : `, ${Math.abs(gap)}% ${gap > 0 ? 'more' : 'less'} than forecast.`}
      </span>
    </p>
  );
}

/**
 * Inline SVG sparkline — two lines, both 0-based.
 *  - solid: forecast
 *  - dotted: sold
 * Y axis scales to whichever line is taller in the window so the
 * visual variance reads honestly even when one side is large.
 */
function Sparkline({ points }: { points: Array<{ date: string; forecast: number; actual: number }> }) {
  const width = 360;
  const height = 80;
  const padX = 8;
  const padY = 8;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const max = Math.max(1, ...points.flatMap(p => [p.forecast, p.actual]));
  const xAt = (i: number) => padX + (i * innerW) / Math.max(1, points.length - 1);
  const yAt = (v: number) => padY + innerH - (v / max) * innerH;

  const forecastPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(p.forecast).toFixed(1)}`)
    .join(' ');

  const actualPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(p.actual).toFixed(1)}`)
    .join(' ');

  const first = points[0]?.date;
  const last = points[points.length - 1]?.date;

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} role="img" aria-label="Forecast against sold, last 7 days">
        <line
          x1={padX}
          x2={width - padX}
          y1={padY + innerH}
          y2={padY + innerH}
          stroke="var(--color-border-subtle)"
          strokeWidth={1}
        />
        <path d={forecastPath} stroke="var(--color-accent-active)" strokeWidth={2} fill="none" />
        <path d={actualPath} stroke="var(--color-success)" strokeWidth={2} fill="none" strokeDasharray="3 3" />
        {points.length > 0 && (
          <>
            <circle cx={xAt(points.length - 1)} cy={yAt(points[points.length - 1].forecast)} r={3} fill="var(--color-accent-active)" />
            <circle cx={xAt(points.length - 1)} cy={yAt(points[points.length - 1].actual)} r={3} fill="var(--color-success)" />
          </>
        )}
      </svg>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginTop: 6, fontSize: 13, color: 'var(--color-text-secondary)' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span aria-hidden style={{ width: 14, height: 2, background: 'var(--color-accent-active)' }} /> Forecast
          <span aria-hidden style={{ width: 14, height: 0, borderTop: '2px dashed var(--color-success)', marginLeft: 10 }} /> Sold
        </span>
        {first && last && (
          <span style={{ fontVariantNumeric: 'tabular-nums' }}>
            {shortDate(first)} to {shortDate(last)}
          </span>
        )}
      </div>
    </div>
  );
}
