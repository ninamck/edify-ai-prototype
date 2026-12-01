'use client';

/**
 * ForwardForecastCard — the "this is what is forecasted, and why" hero.
 *
 * Read top to bottom: the day's revenue forecast and the button to change
 * it, a quiet line of context (items, transactions, the same day last
 * week), then one sentence on what the number is based on. Everything
 * else (signals, what to plan for, the day in three parts, order type and
 * the recent trend) sits behind "Why this number?" so the number leads.
 *
 * Changing revenue sets one multiplier on Edify's baseline; every product
 * moves by the same share. The component is deterministic on its inputs;
 * all numbers come from `economics.ts`.
 */

import { daypartHours } from '@/components/Pret/dayparts';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Bike,
  CalendarDays,
  ChevronDown,
  Clock,
  Cloud,
  Pencil,
  TrendingUp,
} from 'lucide-react';
import { DEMO_TODAY, dayOffset, type DemandSignal, type SiteId } from '@/components/Production/fixtures';
import {
  actualTotalsFor,
  aggregateForwardSignals,
  channelMixFor,
  CHANNEL_LABEL,
  forwardTotalsFor,
  formatCount,
  formatCurrency,
  narrateForwardWhy,
  PHASE_LABEL,
  type AggregatedSignal,
  type ChannelSplit,
  type DayTotals,
  type Phase,
} from './economics';
import { parseCurrencyInput } from './TotalEditor';
import {
  formatAdjustedAt,
  NONE_OF_THESE,
  reasonsFor,
  type DayForecastChange,
} from '@/components/Pret/forecastAdjustments';

type Props = {
  siteId: SiteId;
  date: string;
  /** Relative label from the day picker ("Today", "Tomorrow", "Mon 27 Apr"). */
  dateLabel: string;
  /** Operator-applied total-level multiplier (1.0 = Pret's forecast). */
  multiplier: number;
  /** The manager's saved whole-day change for this shop and day, if any. */
  change?: DayForecastChange;
  /** Save a whole-day change with its reason. `null` goes back to Pret's. */
  onSaveChange: (change: { edify: number; value: number; reason: string } | null) => void;
  /** The recent-trend chart, shown inside "Why this number?". */
  trend?: React.ReactNode;
};

const PHASES: Phase[] = ['morning', 'midday', 'afternoon'];
const NUDGES = [-10, -5, 5, 10];

export default function ForwardForecastCard({
  siteId,
  date,
  dateLabel,
  multiplier,
  change,
  onSaveChange,
  trend,
}: Props) {
  const baseline = useMemo(() => forwardTotalsFor(siteId, date), [siteId, date]);
  const totals = useMemo(() => scaleTotals(baseline, multiplier), [baseline, multiplier]);
  const signals = useMemo(() => aggregateForwardSignals(siteId, date), [siteId, date]);
  const mix = useMemo(() => channelMixFor(siteId, date), [siteId, date]);
  const sameDayLastWeek = useMemo(() => {
    const prev = dayOffset(-7, date);
    if (prev >= DEMO_TODAY) return null;
    const revenue = actualTotalsFor(siteId, prev).revenue;
    return revenue > 0 ? revenue : null;
  }, [siteId, date]);
  const changePct = Math.round((multiplier - 1) * 100);
  const weekday = longWeekday(date);
  const why = useMemo(
    () => whySentence(signals, weekday) ?? narrateForwardWhy(siteId, date),
    [signals, weekday, siteId, date],
  );
  const insights = useMemo(
    () => buildForwardInsights({ totals, signals, mix, weekday }),
    [totals, signals, mix, weekday],
  );

  // The editor belongs to one site and day, so switching either closes it
  // rather than saving against the wrong baseline.
  const dayKey = `${siteId}|${date}`;
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const editing = editingKey === dayKey;
  const setEditing = (open: boolean) => setEditingKey(open ? dayKey : null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const changeButtonRef = useRef<HTMLButtonElement>(null);
  const detailsId = useId();

  const closeEditor = () => {
    setEditing(false);
    requestAnimationFrame(() => changeButtonRef.current?.focus());
  };

  const saveRevenue = (value: number, reason: string | null) => {
    onSaveChange(reason ? { edify: baseline.revenue, value, reason } : null);
    closeEditor();
  };

  return (
    <section
      aria-labelledby={`${detailsId}-title`}
      style={{
        background: '#ffffff',
        border: '1px solid var(--color-border-subtle)',
        borderRadius: 14,
        padding: '22px 24px',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: 'var(--font-primary)',
        color: 'var(--color-text-primary)',
      }}
    >
      <h2
        id={`${detailsId}-title`}
        style={{ margin: 0, fontSize: 15, fontWeight: 600, color: 'var(--color-text-secondary)' }}
      >
        Revenue forecast for {dayHeading(dateLabel, date)}
      </h2>

      {editing ? (
        <RevenueEditor
          current={totals.revenue}
          baseline={baseline.revenue}
          initialReason={change?.reason ?? null}
          onSave={saveRevenue}
          onCancel={closeEditor}
        />
      ) : (
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: 16,
            flexWrap: 'wrap',
            marginTop: 6,
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: 48,
              fontWeight: 700,
              lineHeight: 1,
              letterSpacing: '-0.02em',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {formatCurrency(totals.revenue)}
          </p>
          <button
            ref={changeButtonRef}
            type="button"
            onClick={() => setEditing(true)}
            style={primaryButton}
          >
            <Pencil size={15} aria-hidden /> Change forecast
          </button>
        </div>
      )}

      {change && !editing && (
        <p
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0 8px',
            flexWrap: 'wrap',
            margin: '10px 0 0',
            fontSize: 14,
            color: 'var(--color-text-secondary)',
          }}
        >
          <span title={formatAdjustedAt(change.at)}>
            <strong style={{ fontWeight: 700, color: 'var(--color-text-primary)' }}>
              {changePct >= 0 ? 'Up' : 'Down'} {Math.abs(changePct)}%
            </strong>{' '}
            on Pret&apos;s {formatCurrency(baseline.revenue)} · {change.reason} · {change.by}
          </span>
          <button
            type="button"
            onClick={() => onSaveChange(null)}
            aria-label={`Undo, go back to Pret's ${formatCurrency(baseline.revenue)}`}
            style={linkButton}
          >
            Undo
          </button>
        </p>
      )}

      <dl
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '6px 28px',
          margin: '16px 0 0',
          fontSize: 14,
        }}
      >
        <Fact label="Items" value={formatCount(totals.items)} />
        <Fact label="Transactions" value={formatCount(totals.transactions)} />
        {sameDayLastWeek != null && (
          <Fact label={`Last ${weekday} you took`} value={formatCurrency(sameDayLastWeek)} />
        )}
      </dl>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          marginTop: 18,
          paddingTop: 16,
          borderTop: '1px solid var(--color-border-subtle)',
        }}
      >
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, flex: 1, minWidth: 260 }}>{why}</p>
        <button
          type="button"
          onClick={() => setDetailsOpen(o => !o)}
          aria-expanded={detailsOpen}
          aria-controls={`${detailsId}-details`}
          style={secondaryButton}
        >
          Why this number?
          <ChevronDown
            size={16}
            aria-hidden
            style={{ transform: detailsOpen ? 'rotate(180deg)' : 'none', transition: 'transform 150ms' }}
          />
        </button>
      </div>

      {detailsOpen && (
        <div
          id={`${detailsId}-details`}
          style={{ display: 'flex', flexDirection: 'column', gap: 28, marginTop: 24 }}
        >
          {signals.length > 0 && (
            <DetailSection title="What Pret's forecast is based on">
              <SignalList signals={signals} />
            </DetailSection>
          )}

          {insights.length > 0 && (
            <DetailSection title="What to plan for">
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 12 }}>
                {insights.map(ins => (
                  <li key={ins.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                    <span style={{ display: 'inline-flex', marginTop: 2, flexShrink: 0 }} aria-hidden>
                      {ins.icon}
                    </span>
                    <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>
                      <strong style={{ fontWeight: 700 }}>{ins.lead}.</strong>{' '}
                      <span style={{ color: 'var(--color-text-secondary)' }}>{ins.body}</span>
                    </p>
                  </li>
                ))}
              </ul>
            </DetailSection>
          )}

          <DetailSection title="Through the day">
            <DayParts totals={totals} />
          </DetailSection>

          <DetailSection title="By order type">
            <OrderTypes totals={totals} mix={mix} />
          </DetailSection>

          {trend}
        </div>
      )}
    </section>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Revenue editor
// ────────────────────────────────────────────────────────────────────────────

function RevenueEditor({
  current,
  baseline,
  initialReason,
  onSave,
  onCancel,
}: {
  current: number;
  baseline: number;
  initialReason: string | null;
  /** `reason` is null when the figure is back at Pret's. */
  onSave: (value: number, reason: string | null) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(String(Math.round(current)));
  const [picked, setPicked] = useState<string | null>(initialReason);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const parsed = parseCurrencyInput(draft);
  const valid = parsed != null && parsed > 0;
  const draftPct = valid ? Math.round(((parsed - baseline) / Math.max(baseline, 1)) * 100) : null;
  const atEdify = valid && Math.abs(parsed - baseline) / Math.max(baseline, 1) < 0.002;
  const raising = valid && parsed > baseline;
  const reasons = valid ? reasonsFor(baseline, parsed) : [];
  // A raising reason no longer applies once the figure drops below Edify's.
  const reason = picked && reasons.includes(picked) ? picked : null;
  const canSave = valid && (atEdify || reason != null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const save = () => {
    if (canSave) onSave(parsed, atEdify ? null : reason);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 10 }}>
      <label htmlFor={inputId} style={{ fontSize: 14, fontWeight: 600 }}>
        New revenue forecast
      </label>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            padding: '6px 14px',
            border: '2px solid var(--color-accent-active)',
            borderRadius: 10,
            background: '#ffffff',
          }}
        >
          <span aria-hidden style={{ fontSize: 32, fontWeight: 700 }}>
            £
          </span>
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
            aria-describedby={`${inputId}-hint`}
            style={{
              width: 170,
              fontSize: 32,
              fontWeight: 700,
              fontVariantNumeric: 'tabular-nums',
              color: 'var(--color-text-primary)',
              border: 'none',
              outline: 'none',
              padding: 0,
              fontFamily: 'inherit',
              background: 'transparent',
            }}
          />
        </div>
        <div role="group" aria-label="Change from Pret's forecast" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {NUDGES.map(pct => {
            const active = draftPct === pct;
            return (
              <button
                key={pct}
                type="button"
                aria-pressed={active}
                onClick={() => setDraft(String(Math.round(baseline * (1 + pct / 100))))}
                style={{
                  ...secondaryButton,
                  minWidth: 64,
                  justifyContent: 'center',
                  background: active ? 'var(--color-accent-active)' : '#ffffff',
                  color: active ? '#ffffff' : 'var(--color-text-primary)',
                  borderColor: active ? 'var(--color-accent-active)' : 'var(--color-border)',
                }}
              >
                {pct > 0 ? '+' : '\u2212'}
                {Math.abs(pct)}%
              </button>
            );
          })}
        </div>
      </div>
      <p id={`${inputId}-hint`} style={{ margin: 0, fontSize: 14, color: 'var(--color-text-secondary)' }}>
        Pret&apos;s forecast is {formatCurrency(baseline)}
        {draftPct != null && draftPct !== 0 && (
          <>
            , so this is {draftPct > 0 ? 'up' : 'down'} {Math.abs(draftPct)}%
          </>
        )}
        . Every product moves by the same share.
      </p>
      {valid && !atEdify && (
        <fieldset style={{ border: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <legend style={{ padding: 0, marginBottom: 10, fontSize: 15, fontWeight: 700 }}>
            Why are you {raising ? 'raising' : 'lowering'} it?
          </legend>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {reasons.map(r => {
              const active = reason === r;
              return (
                <button
                  key={r}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPicked(r)}
                  style={{
                    ...secondaryButton,
                    background: active ? 'var(--color-accent-active)' : '#ffffff',
                    color: active ? '#ffffff' : 'var(--color-text-primary)',
                    borderColor: active ? 'var(--color-accent-active)' : 'var(--color-border)',
                  }}
                >
                  {r}
                </button>
              );
            })}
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
          Save
        </button>
        <button type="button" onClick={onCancel} style={secondaryButton}>
          Cancel
        </button>
        {valid && !canSave && (
          <span style={{ fontSize: 14, color: 'var(--color-text-secondary)' }}>Pick a reason to save.</span>
        )}
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Detail pieces
// ────────────────────────────────────────────────────────────────────────────

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
      <dt style={{ color: 'var(--color-text-secondary)' }}>{label}</dt>
      <dd style={{ margin: 0, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{value}</dd>
    </div>
  );
}

function DetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{title}</h3>
      {children}
    </div>
  );
}

function SignalList({ signals }: { signals: AggregatedSignal[] }) {
  return (
    <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 10, maxWidth: 560 }}>
      {signals.map(s => {
        const pct = Math.round(s.share * 100);
        return (
          <li
            key={s.signal}
            title={s.note}
            style={{
              display: 'grid',
              gridTemplateColumns: '140px 1fr 44px',
              alignItems: 'center',
              gap: 12,
              fontSize: 14,
            }}
          >
            <span>{s.label}</span>
            <span
              aria-hidden
              style={{ height: 8, background: 'var(--color-bg-hover)', borderRadius: 999, overflow: 'hidden' }}
            >
              <span
                style={{
                  display: 'block',
                  height: '100%',
                  width: `${Math.max(pct, 1)}%`,
                  background: 'var(--color-accent-active)',
                  borderRadius: 999,
                }}
              />
            </span>
            <span style={{ fontWeight: 700, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{pct}%</span>
          </li>
        );
      })}
    </ul>
  );
}

function DayParts({ totals }: { totals: DayTotals }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px 32px' }}>
      {PHASES.map(p => {
        const ph = totals.byPhase[p];
        const share = Math.round((ph.revenue / Math.max(1, totals.revenue)) * 100);
        return (
          <div key={p} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ fontSize: 14, fontWeight: 600 }}>
              {PHASE_LABEL[p]}{' '}
              <span style={{ fontWeight: 400, color: 'var(--color-text-secondary)' }}>{daypartHours(p)}</span>
            </span>
            <span style={{ fontSize: 22, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
              {formatCurrency(ph.revenue)}
            </span>
            <span style={{ fontSize: 13, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
              {share}% of the day · {formatCount(ph.items)} items · {formatCount(ph.transactions)} transactions
            </span>
          </div>
        );
      })}
    </div>
  );
}

function OrderTypes({ totals, mix }: { totals: DayTotals; mix: ChannelSplit }) {
  const rows = [
    { key: 'takeaway', color: 'var(--color-accent-active)', label: CHANNEL_LABEL.takeaway, share: mix.takeaway },
    { key: 'eatIn', color: 'var(--color-info)', label: CHANNEL_LABEL.eatIn, share: mix.eatIn },
    { key: 'delivery', color: 'var(--color-success)', label: CHANNEL_LABEL.delivery, share: mix.delivery },
  ];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div aria-hidden style={{ display: 'flex', height: 10, borderRadius: 999, overflow: 'hidden', gap: 2 }}>
        {rows.map(r => (
          <span key={r.key} style={{ flex: r.share, background: r.color }} />
        ))}
      </div>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', gap: '8px 28px', flexWrap: 'wrap' }}>
        {rows.map(r => (
          <li key={r.key} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
            <span aria-hidden style={{ width: 10, height: 10, background: r.color, borderRadius: 999 }} />
            <span style={{ fontWeight: 600 }}>{r.label}</span>
            <span style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{Math.round(r.share * 100)}%</span>
            <span style={{ color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
              {formatCurrency(Math.round(totals.revenue * r.share))}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────────────────────

/**
 * Scale a `DayTotals` by a multiplier. The day parts and order types
 * are derived from these scaled numbers so a 10% change on the total
 * shows up everywhere on the card consistently.
 */
function scaleTotals(t: DayTotals, m: number): DayTotals {
  if (Math.abs(m - 1) < 1e-4) return t;
  const sc = (v: number) => Math.round(v * m);
  const scPhase = (p: Phase) => ({
    revenue: sc(t.byPhase[p].revenue),
    items: sc(t.byPhase[p].items),
    transactions: sc(t.byPhase[p].transactions),
  });
  return {
    ...t,
    revenue: sc(t.revenue),
    items: sc(t.items),
    transactions: sc(t.transactions),
    byPhase: { morning: scPhase('morning'), midday: scPhase('midday'), afternoon: scPhase('afternoon') },
  };
}

function longWeekday(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' });
}

/** "today, Thursday 23 April" for relative days, "Monday 27 April" otherwise. */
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

const SIGNAL_PHRASE: Record<DemandSignal, string> = {
  'sales-history': 'sales history',
  weather: 'the weather',
  'stock-on-hand': 'stock on hand',
  'online-orders': 'online orders',
  'waste-history': 'recent waste',
  event: 'local events',
  promo: 'a promotion',
};

/** "Pret's forecast is mostly based on sales on recent Thursdays (88%), then the weather (5%)." */
function whySentence(signals: AggregatedSignal[], weekday: string): string | null {
  const [first, second] = signals;
  if (!first) return null;
  const phrase = (s: AggregatedSignal) =>
    s.signal === 'sales-history' ? `sales on recent ${weekday}s` : SIGNAL_PHRASE[s.signal];
  const pct = (s: AggregatedSignal) => `${Math.round(s.share * 100)}%`;
  const lead = `Pret's forecast is mostly based on ${phrase(first)} (${pct(first)})`;
  return second ? `${lead}, then ${phrase(second)} (${pct(second)}).` : `${lead}.`;
}

// ────────────────────────────────────────────────────────────────────────────
// What to plan for — a few act-on-it lines derived from the day's forecast
// ────────────────────────────────────────────────────────────────────────────

type Insight = { id: string; icon: React.ReactNode; lead: string; body: string };

function buildForwardInsights(p: {
  totals: DayTotals;
  signals: AggregatedSignal[];
  mix: ChannelSplit;
  weekday: string;
}): Insight[] {
  const { totals, signals, mix, weekday } = p;
  const out: Insight[] = [];

  const peak = PHASES.reduce((a, b) => (totals.byPhase[b].revenue > totals.byPhase[a].revenue ? b : a));
  const peakPct = Math.round((totals.byPhase[peak].revenue / Math.max(1, totals.revenue)) * 100);
  out.push({
    id: 'peak',
    icon: <Clock size={16} />,
    lead: `${PHASE_LABEL[peak]} is the peak`,
    body: `${peakPct}% of the day's revenue (${formatCurrency(totals.byPhase[peak].revenue)}) comes in ${daypartHours(peak)}. Have the cabinet full before it starts.`,
  });

  const deliveryPct = Math.round(mix.delivery * 100);
  if (deliveryPct >= 18) {
    out.push({
      id: 'delivery',
      icon: <Bike size={16} />,
      lead: 'Delivery is busy',
      body: `About ${deliveryPct}% of orders come through delivery apps. Keep the collection shelf clear for app orders stacking up at lunch.`,
    });
  } else {
    out.push({
      id: 'channel',
      icon: <Bike size={16} />,
      lead: 'Mostly takeaway',
      body: `${Math.round(mix.takeaway * 100)}% of orders are takeaway, so queue speed at the counter matters most.`,
    });
  }

  const topSig = signals.find(s => s.signal !== 'sales-history');
  if (topSig && topSig.share >= 0.1) {
    out.push({
      id: 'signal',
      icon: topSig.signal === 'weather' ? <Cloud size={16} /> : <CalendarDays size={16} />,
      lead: `${topSig.label} is moving it`,
      body: `${topSig.note ?? topSig.label} adds about ${Math.round(topSig.share * 100)}% on top of a usual ${weekday}. Make extra of the busy lines early so you don't sell out.`,
    });
  } else {
    out.push({
      id: 'confidence',
      icon: <TrendingUp size={16} />,
      lead: `A normal ${weekday}`,
      body: `${Math.round((signals[0]?.share ?? 1) * 100)}% of this comes from your usual ${weekday} sales, so expect few surprises.`,
    });
  }

  return out;
}

// ────────────────────────────────────────────────────────────────────────────
// Styles
// ────────────────────────────────────────────────────────────────────────────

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
};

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
