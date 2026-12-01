'use client';

import { useMemo, useState } from 'react';
import type { SiteId } from '@/components/Production/fixtures';
import { daySummary } from '@/components/Production/salesReport';
import { useForecastAdjustments } from './forecastAdjustments';

/**
 * Per-product result for one past day: what Pret forecast, what the shop
 * changed it to, what was made, what sold, and whether the change helped.
 * When sold equals made the product sold out, so "sold" understates demand.
 */

type Row = {
  skuId: string;
  name: string;
  edify: number;
  yours: number | null;
  made: number;
  sold: number;
  demand: number;
  soldOutAt: string | null;
  helped: 'helped' | 'edify' | 'same' | null;
};

function hash(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i += 1) h = (h * 31 + input.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export default function ResultByProduct({ siteId, date }: { siteId: SiteId; date: string }) {
  const adjustments = useForecastAdjustments();
  const [showAll, setShowAll] = useState(false);

  const rows = useMemo<Row[]>(() => {
    const day = daySummary(siteId, date);
    return day.rows
      .filter(r => r.forecast > 0)
      .map(r => {
        const skuId = r.line.item.skuId;
        const change = adjustments.find(siteId, skuId, date);
        const planned = change?.value ?? r.forecast;
        const h = hash(`${siteId}|${skuId}|${date}|made`);
        const made = Math.max(1, Math.round(planned * (0.96 + (h % 10) / 100)));
        const demand = r.sold;
        const sold = Math.min(made, demand);
        const soldOut = demand >= made;
        const minutes = 11 * 60 + (h % 300);
        const soldOutAt = soldOut
          ? `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
          : null;
        let helped: Row['helped'] = null;
        if (change) {
          const yourGap = Math.abs(demand - change.value);
          const edifyGap = Math.abs(demand - r.forecast);
          helped = yourGap < edifyGap ? 'helped' : yourGap > edifyGap ? 'edify' : 'same';
        }
        return {
          skuId,
          name: r.line.recipe.name,
          edify: r.forecast,
          yours: change?.value ?? null,
          made,
          sold,
          demand,
          soldOutAt,
          helped,
        };
      })
      .sort((a, b) => Number(b.yours != null) - Number(a.yours != null) || Number(!!b.soldOutAt) - Number(!!a.soldOutAt) || b.edify - a.edify);
  }, [siteId, date, adjustments]);

  const changed = rows.filter(r => r.yours != null);
  const helpedCount = changed.filter(r => r.helped === 'helped').length;
  const visible = showAll ? rows : rows.slice(0, 15);

  return (
    <section style={card} aria-labelledby="result-by-product">
      <header style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
        <h2 id="result-by-product" style={title}>
          By product
        </h2>
        <p style={sub}>
          {changed.length === 0
            ? 'No forecast changes this day.'
            : `${changed.length} forecast ${changed.length === 1 ? 'change' : 'changes'}, ${helpedCount} got closer to what sold.`}{' '}
          Sold out means sales stopped when stock ran out, so real demand was higher.
        </p>
      </header>
      <div style={{ overflowX: 'auto' }}>
        <table style={table}>
          <thead>
            <tr>
              <th style={th}>Product</th>
              <th style={thNum}>Pret forecast</th>
              <th style={thNum}>Your change</th>
              <th style={thNum}>Made</th>
              <th style={thNum}>Sold</th>
              <th style={th}>Sold out</th>
              <th style={th}>Did the change help?</th>
            </tr>
          </thead>
          <tbody>
            {visible.map(r => (
              <tr key={r.skuId}>
                <td style={td}>{r.name}</td>
                <td style={tdNum}>{r.edify}</td>
                <td style={tdNum}>{r.yours ?? '–'}</td>
                <td style={tdNum}>{r.made}</td>
                <td style={tdNum}>{r.sold}</td>
                <td style={td}>{r.soldOutAt ? `At ${r.soldOutAt}` : '–'}</td>
                <td style={td}>
                  {r.helped === 'helped' && <span style={good}>Yes, closer than Pret&apos;s forecast</span>}
                  {r.helped === 'edify' && <span style={bad}>No, Pret&apos;s forecast was closer</span>}
                  {r.helped === 'same' && <span>Made no difference</span>}
                  {r.helped == null && <span style={{ color: 'var(--color-text-muted)' }}>No change</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > 15 && (
        <button type="button" onClick={() => setShowAll(v => !v)} style={moreBtn}>
          {showAll ? 'Show fewer' : `Show all ${rows.length} products`}
        </button>
      )}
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
const sub: React.CSSProperties = { margin: 0, fontSize: 12.5, color: 'var(--color-text-secondary)' };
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
  padding: '8px 10px',
  borderBottom: '1px solid var(--color-border-subtle)',
  color: 'var(--color-text-primary)',
};
const tdNum: React.CSSProperties = { ...td, textAlign: 'right', fontVariantNumeric: 'tabular-nums' };
const good: React.CSSProperties = { color: 'var(--color-success)', fontWeight: 600 };
const bad: React.CSSProperties = { color: 'var(--color-error)', fontWeight: 600 };
const moreBtn: React.CSSProperties = {
  alignSelf: 'flex-start',
  padding: '6px 12px',
  border: '1px solid var(--color-border)',
  borderRadius: 8,
  background: '#ffffff',
  fontSize: 12.5,
  fontWeight: 600,
  cursor: 'pointer',
  fontFamily: 'var(--font-primary)',
};
