'use client';

import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import {
  PRET_SITES,
  amountsForSiteOnDate,
  dayOffset,
  effectiveSubmissionsForHub,
  getSite,
  spokeOrderForDate,
  type SiteId,
} from '@/components/Production/fixtures';
import { formatAdjustedAt, useForecastAdjustments } from './forecastAdjustments';
import { useProductRoutes } from './productRoutes';
import { personForSite } from './people';
import { fullDayName, shortDate } from './forecastFacts';

/**
 * Where the Hub's plan for a day comes from: its own shop's forecast plus
 * each Spoke's order, with each shop's share, the forecast it used, any
 * change that landed after cut-off, and the lines left off because the
 * shop orders them direct.
 */

const HUB_CUTOFF = '15:00';

export function shopName(siteId: string): string {
  return getSite(siteId)?.name ?? siteId;
}

type ShopLine = {
  siteId: string;
  name: string;
  units: number;
  source: string;
  own?: boolean;
  waiting?: boolean;
};

function hash(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i += 1) h = (h * 31 + input.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function confirmedAt(siteId: string, date: string): string {
  const minutes = 11 * 60 + 30 + (hash(`${siteId}|${date}|confirmed`) % 200);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

export default function HubPlanSources({ hubId, date }: { hubId: SiteId; date: string }) {
  const adjustments = useForecastAdjustments();
  const routes = useProductRoutes();
  const [openDirect, setOpenDirect] = useState(false);

  const direct = routes.madeButDirect(hubId, date);
  const directIds = useMemo(() => new Set(direct.map(d => d.id)), [direct]);
  const forecastDay = dayOffset(-1, date);
  const cutoffISO = `${forecastDay}T${HUB_CUTOFF}:00Z`;

  const { lines, total, carried, pending } = useMemo(() => {
    const plan = amountsForSiteOnDate(hubId, date).filter(l => !directIds.has(l.item.recipeId));
    const seen = new Set<string>();
    let own = 0;
    let carriedUnits = 0;
    for (const l of plan) {
      if (l.item.mode === 'increment' || seen.has(l.item.skuId)) continue;
      seen.add(l.item.skuId);
      own += l.forecast?.projectedUnits ?? 0;
      carriedUnits += l.carryOver?.carriedUnits ?? 0;
    }
    const bySpoke = new Map<string, { units: number; status: string }>();
    for (const sub of effectiveSubmissionsForHub(hubId, date)) {
      if (sub.status === 'draft') continue;
      let units = 0;
      for (const ln of sub.lines) {
        if (directIds.has(ln.recipeId) || !seen.has(ln.skuId)) continue;
        units += ln.confirmedUnits ?? ln.quinnProposedUnits;
      }
      bySpoke.set(sub.fromSiteId, { units, status: sub.status });
    }
    let planTotal = own - carriedUnits;
    for (const v of bySpoke.values()) planTotal += v.units;
    const out: ShopLine[] = [
      { siteId: hubId, name: `${shopName(hubId)} shop`, units: own, source: `Own shop forecast for ${fullDayName(date)}`, own: true },
    ];
    let waiting = 0;
    for (const spoke of PRET_SITES.filter(s => s.hubId === hubId)) {
      const got = bySpoke.get(spoke.id);
      if (got) {
        const source =
          got.status === 'auto-finalised'
            ? `Locked at cut-off on Edify's forecast`
            : `Confirmed by ${personForSite(spoke.id).name} at ${confirmedAt(spoke.id, date)}`;
        out.push({ siteId: spoke.id, name: spoke.name, units: got.units, source });
        continue;
      }
      const order = spokeOrderForDate(spoke.id, hubId, date);
      let units = 0;
      let changes = 0;
      for (const ln of order.lines) {
        if (directIds.has(ln.recipeId)) continue;
        const change = adjustments.find(spoke.id, ln.skuId, date);
        if (change) changes += 1;
        units += change ? change.value : ln.confirmed;
      }
      waiting += units;
      out.push({
        siteId: spoke.id,
        name: spoke.name,
        units,
        waiting: true,
        source: `Order not in yet. Edify's forecast${changes ? ` with ${changes} shop ${changes === 1 ? 'change' : 'changes'}` : ''}, not in the plan until it's sent`,
      });
    }
    return { lines: out, total: Math.max(0, planTotal), carried: carriedUnits, pending: waiting };
  }, [hubId, date, adjustments, directIds]);
  const plannedSum = lines.filter(l => !l.waiting).reduce((s, l) => s + l.units, 0);

  const spokeIds = new Set(lines.filter(l => !l.own).map(l => l.siteId));
  const late = adjustments
    .forDate(date)
    .filter(a => (spokeIds.has(a.siteId) || a.siteId === hubId) && (a.afterCutoff || a.at > cutoffISO));

  return (
    <section style={card} aria-labelledby="hub-plan-sources">
      <header style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
        <h2 id="hub-plan-sources" style={title}>
          Where this plan comes from
        </h2>
        <p style={sub}>
          From {fullDayName(forecastDay)}&apos;s forecast for {fullDayName(date)} {shortDate(date)}, Spoke orders closed at{' '}
          {HUB_CUTOFF} on {fullDayName(forecastDay)}.
        </p>
      </header>

      <table style={table}>
        <thead>
          <tr>
            <th style={th}>Shop</th>
            <th style={thNum}>Units</th>
            <th style={thNum}>Share</th>
            <th style={th}>Source</th>
          </tr>
        </thead>
        <tbody>
          {lines.map(l => {
            const share = !l.waiting && plannedSum > 0 ? Math.round((l.units / plannedSum) * 100) : null;
            return (
              <tr key={l.siteId}>
                <td style={{ ...td, fontWeight: l.own ? 700 : 500 }}>{l.name}</td>
                <td style={{ ...tdNum, color: l.waiting ? 'var(--color-text-secondary)' : undefined }}>
                  {l.waiting ? `(${l.units})` : l.units}
                </td>
                <td style={tdNum}>
                  {share == null ? (
                    '–'
                  ) : (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <span style={shareTrack} aria-hidden>
                        <span style={{ ...shareFill, width: `${share}%` }} />
                      </span>
                      {share}%
                    </span>
                  )}
                </td>
                <td style={{ ...td, color: 'var(--color-text-secondary)' }}>{l.source}</td>
              </tr>
            );
          })}
          {carried > 0 && (
            <tr>
              <td style={td}>Carried over from yesterday</td>
              <td style={tdNum}>−{carried}</td>
              <td style={td} />
              <td style={{ ...td, color: 'var(--color-text-secondary)' }}>Already made, so not made again</td>
            </tr>
          )}
          <tr>
            <td style={{ ...td, fontWeight: 700 }}>Total to make</td>
            <td style={{ ...tdNum, fontWeight: 700 }}>{total}</td>
            <td style={td} />
            <td style={{ ...td, color: 'var(--color-text-secondary)' }}>
              {pending > 0
                ? `About ${pending} more to come from shops that haven't ordered yet`
                : `The grid below covers the Spokes; the Hub shop's ${lines[0].units} is on top`}
            </td>
          </tr>
        </tbody>
      </table>

      {late.length > 0 && (
        <div style={lateBox}>
          <strong style={{ fontSize: 13 }}>Changed after cut-off ({late.length})</strong>
          <ul style={{ margin: '6px 0 0', paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 3 }}>
            {late.map(a => (
              <li key={`${a.siteId}|${a.skuId}`}>
                {shopName(a.siteId)}: {a.recipeName}, Edify {a.edify} to {a.value} (
                {a.reason.toLowerCase()}). {a.by}, {formatAdjustedAt(a.at)}.
              </li>
            ))}
          </ul>
          <p style={{ margin: '6px 0 0', fontSize: 12, color: 'var(--color-text-secondary)' }}>
            These came in after the plan was set. Unlock that shop&apos;s order to take them, or leave the plan as it is.
          </p>
        </div>
      )}

      {direct.length > 0 && (
        <div>
          <button type="button" onClick={() => setOpenDirect(o => !o)} aria-expanded={openDirect} style={linkBtn}>
            {openDirect ? <ChevronDown size={14} aria-hidden /> : <ChevronRight size={14} aria-hidden />}
            {direct.length} {direct.length === 1 ? 'line' : 'lines'} not made here (ordered direct)
          </button>
          {openDirect && (
            <p style={{ margin: '4px 0 0 20px', fontSize: 12.5, color: 'var(--color-text-secondary)' }}>
              {direct.map(d => d.name).join(', ')}. Shops order these from BFL, so they&apos;re left off this plan. Change it
              in Product routes.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

const card: React.CSSProperties = {
  margin: '12px 16px 0',
  background: '#ffffff',
  border: '1px solid var(--color-border-subtle)',
  borderRadius: 14,
  padding: '14px 16px',
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
  fontFamily: 'var(--font-primary)',
};
const title: React.CSSProperties = { margin: 0, fontSize: 14.5, fontWeight: 700, color: 'var(--color-text-primary)' };
const sub: React.CSSProperties = { margin: 0, fontSize: 12.5, color: 'var(--color-text-secondary)' };
const table: React.CSSProperties = { width: '100%', borderCollapse: 'collapse', fontSize: 13 };
const th: React.CSSProperties = {
  textAlign: 'left',
  padding: '6px 10px',
  fontSize: 11.5,
  fontWeight: 700,
  color: 'var(--color-text-secondary)',
  borderBottom: '1px solid var(--color-border)',
};
const thNum: React.CSSProperties = { ...th, textAlign: 'right' };
const td: React.CSSProperties = {
  padding: '7px 10px',
  borderBottom: '1px solid var(--color-border-subtle)',
  color: 'var(--color-text-primary)',
};
const tdNum: React.CSSProperties = { ...td, textAlign: 'right', fontVariantNumeric: 'tabular-nums' };
const shareTrack: React.CSSProperties = {
  display: 'inline-block',
  width: 60,
  height: 6,
  borderRadius: 3,
  background: 'var(--color-bg-hover)',
  overflow: 'hidden',
};
const shareFill: React.CSSProperties = { display: 'block', height: 6, background: 'var(--color-accent-active)' };
const lateBox: React.CSSProperties = {
  padding: '10px 12px',
  borderRadius: 10,
  background: 'var(--color-warning-light)',
  border: '1px solid var(--color-warning-border)',
  fontSize: 12.5,
  color: 'var(--color-text-primary)',
  lineHeight: 1.5,
};
const linkBtn: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  padding: 0,
  border: 'none',
  background: 'transparent',
  color: 'var(--color-accent-active)',
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
  fontFamily: 'var(--font-primary)',
};
