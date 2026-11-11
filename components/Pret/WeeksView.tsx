'use client';

import { useMemo } from 'react';
import { DEMO_TODAY, dayOffset, type SiteId } from '@/components/Production/fixtures';
import { actualTotalsFor, forwardTotalsFor, formatCount, formatCurrency } from '@/components/Forecast/economics';
import { shortDate } from './forecastFacts';
import { eventsOn, useShopEvents } from './shopEvents';

/**
 * Thirteen weekly totals on Pret's trading weeks, which run Friday to
 * Thursday. The current week mixes what has already sold with the
 * forecast for the days left.
 */

const WEEKS = 13;

function weekStartFor(iso: string): string {
  const day = new Date(`${iso}T00:00:00Z`).getUTCDay();
  const back = (day - 5 + 7) % 7;
  return dayOffset(-back, iso);
}

function hash(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i += 1) h = (h * 31 + input.charCodeAt(i)) | 0;
  return Math.abs(h);
}

type WeekRow = {
  start: string;
  end: string;
  items: number;
  revenue: number;
  lastYear: number;
  soldSoFar: number | null;
  events: string[];
};

export default function WeeksView({ siteId }: { siteId: SiteId }) {
  const { list: events } = useShopEvents();
  const weeks = useMemo<WeekRow[]>(() => {
    const first = weekStartFor(DEMO_TODAY);
    return Array.from({ length: WEEKS }, (_, w) => {
      const start = dayOffset(w * 7, first);
      let items = 0;
      let revenue = 0;
      let soldSoFar: number | null = null;
      const names = new Set<string>();
      for (let d = 0; d < 7; d += 1) {
        const date = dayOffset(d, start);
        const past = date < DEMO_TODAY;
        const totals = past ? actualTotalsFor(siteId, date) : forwardTotalsFor(siteId, date);
        const effect = past ? 0 : eventsOn(events, siteId, date).reduce((s, e) => s + e.effectPct, 0);
        items += totals.items * (1 + effect / 100);
        revenue += totals.revenue * (1 + effect / 100);
        if (past) soldSoFar = (soldSoFar ?? 0) + totals.items;
        for (const e of eventsOn(events, siteId, date)) names.add(e.name);
      }
      const lift = 0.9 + (hash(`${siteId}|${start}|ly`) % 150) / 1000;
      return {
        start,
        end: dayOffset(6, start),
        items: Math.round(items),
        revenue,
        lastYear: Math.round(items / lift),
        soldSoFar,
        events: [...names],
      };
    });
  }, [siteId, events]);

  const max = Math.max(...weeks.map(w => w.items), 1);

  return (
    <section style={card} aria-labelledby="weeks-title">
      <header>
        <h2 id="weeks-title" style={title}>
          Next 13 weeks
        </h2>
        <p style={sub}>
          Pret weeks run Friday to Thursday. The first two weeks come from the daily forecast; later weeks are for planning
          and will move as they get closer.
        </p>
      </header>
      <div style={{ overflowX: 'auto' }}>
        <table style={table}>
          <thead>
            <tr>
              <th style={th}>Week</th>
              <th style={thNum}>Items</th>
              <th style={th} aria-hidden />
              <th style={thNum}>Sales</th>
              <th style={thNum}>Same week last year</th>
              <th style={th}>Events and closures</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((w, i) => {
              const diff = w.lastYear > 0 ? Math.round(((w.items - w.lastYear) / w.lastYear) * 100) : 0;
              return (
                <tr key={w.start}>
                  <td style={td}>
                    <strong>
                      {i === 0 ? 'This week' : `Week ${i + 1}`}
                    </strong>
                    <span style={{ color: 'var(--color-text-secondary)' }}>
                      {' '}
                      · Fri {shortDate(w.start)} to Thu {shortDate(w.end)}
                    </span>
                    {w.soldSoFar != null && (
                      <div style={{ fontSize: 11.5, color: 'var(--color-text-secondary)' }}>
                        {formatCount(w.soldSoFar)} sold so far, rest is forecast
                      </div>
                    )}
                  </td>
                  <td style={tdNum}>{formatCount(w.items)}</td>
                  <td style={{ ...td, width: 160 }}>
                    <div style={barTrack} aria-hidden>
                      <div style={{ ...barFill, width: `${(w.items / max) * 100}%`, opacity: i < 2 ? 1 : 0.55 }} />
                    </div>
                  </td>
                  <td style={tdNum}>{formatCurrency(w.revenue)}</td>
                  <td style={tdNum}>
                    {formatCount(w.lastYear)}{' '}
                    <span style={{ color: diff >= 0 ? 'var(--color-success)' : 'var(--color-error)' }}>
                      ({diff >= 0 ? '+' : ''}
                      {diff}%)
                    </span>
                  </td>
                  <td style={td}>{w.events.length ? w.events.join(', ') : '–'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const card: React.CSSProperties = {
  background: '#ffffff',
  border: '1px solid var(--color-border-subtle)',
  borderRadius: 14,
  padding: '16px 18px',
  display: 'flex',
  flexDirection: 'column',
  gap: 12,
  fontFamily: 'var(--font-primary)',
};
const title: React.CSSProperties = { margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--color-text-primary)' };
const sub: React.CSSProperties = { margin: '4px 0 0', fontSize: 12.5, color: 'var(--color-text-secondary)' };
const table: React.CSSProperties = { width: '100%', borderCollapse: 'collapse', fontSize: 13 };
const th: React.CSSProperties = {
  textAlign: 'left',
  padding: '8px 10px',
  fontSize: 11.5,
  fontWeight: 700,
  color: 'var(--color-text-secondary)',
  borderBottom: '1px solid var(--color-border)',
  whiteSpace: 'nowrap',
};
const thNum: React.CSSProperties = { ...th, textAlign: 'right' };
const td: React.CSSProperties = {
  padding: '9px 10px',
  borderBottom: '1px solid var(--color-border-subtle)',
  color: 'var(--color-text-primary)',
  verticalAlign: 'top',
};
const tdNum: React.CSSProperties = { ...td, textAlign: 'right', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' };
const barTrack: React.CSSProperties = { height: 8, borderRadius: 4, background: 'var(--color-bg-hover)', marginTop: 5 };
const barFill: React.CSSProperties = { height: 8, borderRadius: 4, background: 'var(--color-accent-active)' };
