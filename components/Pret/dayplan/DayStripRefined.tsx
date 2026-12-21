'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { AlertTriangle, Check, ShoppingCart, Truck } from 'lucide-react';
import { deliveriesAt, statusAt } from '@/components/Pret/briefing/briefingData';
import { CUTOFF, hm, hourFactor, hourlyForecast, segmentPace, segmentsOf, toMin, type Plan } from './planner';
import { C, T } from './refinedTokens';

const ROW = { rush: 20, fixed: 28, chart: 48, seg: 18, ticks: 18 };
const LABEL = 44;

type Fixed = { at: number; text: string; icon: ReactNode; past?: boolean; alert?: boolean };

/**
 * The shop's whole day on one line, for tablet: the rushes, the sales forecast
 * hour by hour, where now is, and the deliveries and order cut-off set against
 * it. The jobs themselves are in the plan below.
 */
export default function DayStripRefined({ plan, now, siteId }: { plan: Plan; now: number; siteId: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const from = Math.floor(plan.open / 60) * 60;
  const to = Math.ceil(plan.close / 60) * 60;
  const pct = (m: number) => (Math.min(Math.max(m, from), to) - from) / (to - from);
  const x = (m: number) => `${pct(m) * 100}%`;
  const w = (a: number, b: number) => `calc(${x(b)} - ${x(a)})`;
  const clock = hm(now);

  // Deliveries that should be here by now read as one point; the next one due is its own.
  const drops = deliveriesAt(siteId).map(d => ({ d, status: statusAt(d, clock) }));
  const landed = drops.filter(x => x.status !== 'due');
  const missing = landed.filter(x => x.status === 'missing');
  const inN = landed.length - missing.length;
  const next = drops.find(x => x.status === 'due');
  const nameOf = (x: (typeof drops)[number]) => (/Hub run/.test(x.d.what) ? x.d.what : x.d.from);
  const fixed: Fixed[] = [];
  if (landed.length) {
    fixed.push({
      at: Math.min(...landed.map(x => toMin(x.d.window[0]))),
      text: missing.length ? `${listOf(missing.map(nameOf))} not in` : `${inN} ${inN === 1 ? 'delivery' : 'deliveries'} in`,
      icon: missing.length ? <AlertTriangle size={12} color={C.pink} aria-hidden /> : <Check size={12} aria-hidden />,
      past: !missing.length,
      alert: missing.length > 0,
    });
  }
  if (next) fixed.push({ at: toMin(next.d.window[0]), text: `${nameOf(next)} · ${next.d.window[0]}`, icon: <Truck size={12} aria-hidden /> });
  const orderSent = plan.items.find(i => i.kind === 'order')?.state === 'done';
  fixed.push({ at: CUTOFF, text: orderSent ? 'Order sent' : now >= CUTOFF ? 'Order closed' : `Order closes · ${hm(CUTOFF)}`, icon: <ShoppingCart size={12} aria-hidden />, past: orderSent || now >= CUTOFF });

  // Chips sit centred on their time, nudged right when they'd overlap the one before.
  const placed: { f: Fixed; left: number }[] = [];
  for (const f of [...fixed].sort((a, b) => a.at - b.at)) {
    const chipW = f.text.length * 6.6 + 34;
    const prev = placed[placed.length - 1];
    let left = pct(f.at) * width - (f.at <= from ? 0 : chipW / 2);
    left = Math.max(0, Math.min(left, width - chipW));
    if (prev) left = Math.max(left, prev.left + (prev.f.text.length * 6.6 + 34) + 6);
    placed.push({ f, left });
  }

  // Sold in the hours gone with the forecast dashed over them, forecast for the rest, on the same clock as the deliveries and the cut-off.
  const bars = hourlyForecast(siteId, plan);
  const sold = (b: (typeof bars)[number]) => b.value * hourFactor(siteId, plan, b.hour);
  const max = Math.max(...bars.map(b => Math.max(b.value, sold(b))), 1);
  const peak = bars.reduce((a, b) => (b.value > a.value ? b : a), bars[0]);
  const chartTop = ROW.rush + ROW.fixed;
  const trackBottom = chartTop + ROW.chart;
  const segTop = trackBottom;
  const tickTop = segTop + ROW.seg;
  const ticks: number[] = [];
  for (let m = Math.ceil(from / 180) * 180; m <= to; m += 180) if (Math.abs(m - now) > 50 && (m === to || to - m > 60)) ticks.push(m);
  if (!ticks.includes(to) && Math.abs(to - now) > 50) ticks.push(to);

  // Each part of the day you've been through, sold against forecast.
  const segments = segmentsOf(plan)
    .map(s => ({ ...s, pace: segmentPace(siteId, plan, bars, s, now), live: s.from < now && now < s.to }))
    .filter((s): s is typeof s & { pace: number } => s.pace !== null);
  const paceText = (p: number) => (Math.abs(p) < 1 ? '±0%' : `${p > 0 ? '+' : '−'}${Math.abs(p)}%`);
  const paceWords = (p: number) => (Math.abs(p) < 1 ? 'on forecast' : `${Math.abs(p)}% ${p > 0 ? 'ahead of' : 'behind'} forecast`);

  const summary = [
    `Your day from ${hm(plan.open)} to ${hm(plan.close)}.`,
    ...plan.rushes.map(r => `${r.label} ${hm(r.from)} to ${hm(r.to)}.`),
    `It's ${clock}.`,
    ...fixed.map(f => `${f.text.replace(' · ', ' at ')}.`),
    ...segments.map(s => `${s.label} ${s.live ? 'so far' : ''} ${paceWords(s.pace)}.`.replace('  ', ' ')),
    peak ? `Sales forecast peaks at ${hm(peak.hour * 60)}.` : '',
  ].filter(Boolean).join(' ');

  const label = (text: string, h: number, strong?: boolean) => (
    <span style={{ height: h, display: 'flex', alignItems: 'center', fontSize: T.xs, fontWeight: strong ? 700 : 500, color: strong ? C.ink : C.muted }}>{text}</span>
  );
  const at = (m: number, style: CSSProperties): CSSProperties => ({ position: 'absolute', left: x(m), ...style });
  const barH = (v: number) => (v / max) * (ROW.chart - 6);
  const px = (m: number) => pct(m) * width;
  // The forecast as one stepped line over the hours gone, so each bar reads above or below it.
  const line = bars
    .filter(b => b.hour * 60 < now)
    .map((b, k) => `${k ? 'H' : 'M'}${px(b.hour * 60)} ${k ? `V${ROW.chart - barH(b.value)}` : ROW.chart - barH(b.value)} H${px(Math.min((b.hour + 1) * 60, now))}`)
    .join(' ');

  return (
    <div role="img" aria-label={summary}>
      <div aria-hidden style={{ display: 'grid', gridTemplateColumns: `${LABEL}px minmax(0, 1fr)`, columnGap: 10 }}>
        <div>
          {label('', ROW.rush)}
          {label('', ROW.fixed)}
          {label('Sales', ROW.chart, true)}
          {label('', ROW.seg)}
        </div>
        <div ref={track} style={{ position: 'relative', height: tickTop + ROW.ticks }}>
          <span style={{ ...at(from, { top: ROW.rush, height: trackBottom - ROW.rush }), width: w(from, now), background: 'rgba(8,32,94,0.035)', borderRadius: '6px 0 0 6px' }} />
          {plan.rushes.map(r => (
            <span key={r.label} style={{ ...at(r.from, { top: 0, height: trackBottom }), width: w(r.from, r.to), background: C.goldTint, borderRadius: 6, mixBlendMode: 'multiply' }}>
              <span style={{ position: 'absolute', top: 3, left: 8, right: 4, fontSize: T.xs, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.label.replace(/ rush$/, '')}</span>
            </span>
          ))}
          {ticks.map(t => <span key={t} style={at(t, { top: ROW.rush, height: trackBottom - ROW.rush, width: 1, background: 'rgba(8,32,94,0.07)' })} />)}
          {placed.map(({ f, left }) => (
            <span key={f.text} style={{ position: 'absolute', left, top: ROW.rush + 3, display: 'inline-flex', alignItems: 'center', gap: 4, height: 22, padding: '0 8px', borderRadius: 100, background: '#fff', border: `1px solid ${f.alert ? C.pink : f.past ? C.divider : C.ink}`, color: f.past ? C.muted : C.ink, fontSize: T.xs, fontWeight: 600, whiteSpace: 'nowrap', zIndex: 4 }}>
              {f.icon}{f.text}
            </span>
          ))}
          {bars.map(b => {
            const start = b.hour * 60;
            const past = start < now;
            const h = barH(past ? sold(b) : b.value);
            return <span key={b.hour} style={{ ...at(start, { top: trackBottom - h, height: h }), width: `calc(${w(start, start + 60)} - 3px)`, marginLeft: 1.5, borderRadius: '3px 3px 0 0', background: past ? C.ink : C.bars }} />;
          })}
          {line && (
            <svg width={width} height={ROW.chart} style={{ position: 'absolute', left: 0, top: chartTop, overflow: 'visible', zIndex: 1 }}>
              <path d={line} fill="none" stroke={C.edify} strokeWidth={2} strokeDasharray="4 3" />
            </svg>
          )}
          {segments.map(s => {
            const end = Math.min(s.to, now);
            if ((pct(end) - pct(s.from)) * width < paceText(s.pace).length * 7) return null;
            return (
              <span key={s.label + s.from} style={{ ...at((s.from + end) / 2, { top: segTop + 1 }), transform: 'translateX(-50%)', fontSize: T.xs, fontWeight: 700, color: C.ink, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', lineHeight: '16px' }}>
                {paceText(s.pace)}
              </span>
            );
          })}
          {fixed.map(f => <span key={`line-${f.text}`} style={at(f.at, { top: ROW.rush + 25, height: trackBottom - ROW.rush - 25, borderLeft: `1.5px dashed ${f.alert ? C.pink : C.muted}`, zIndex: 1 })} />)}
          <span style={at(now, { top: chartTop + 3, height: ROW.chart - 3, width: 2, marginLeft: -1, background: C.ink, borderRadius: 1, zIndex: 2 })} />
          <span style={at(now, { top: tickTop + 1, transform: 'translateX(-50%)', padding: '0 6px', borderRadius: 100, background: C.ink, color: '#fff', fontSize: T.xs, fontWeight: 700, lineHeight: '16px', fontVariantNumeric: 'tabular-nums', zIndex: 3 })}>{clock}</span>
          {ticks.map(t => (
            <span key={t} style={at(t, { top: tickTop + 2, transform: t === to ? 'translateX(-100%)' : 'translateX(-50%)', fontSize: T.xs, color: C.muted, fontVariantNumeric: 'tabular-nums' })}>{hm(t)}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

const listOf = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? '');
