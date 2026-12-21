'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ChevronRight, Minus, Plus, X } from 'lucide-react';
import { formatTime, isoDate } from '@/app/assisted-ordering/basket/format';
import { deliveriesAt, statusAt, type DeliveryDrop } from '@/components/Pret/briefing/briefingData';
import { reasonsFor, useForecastAdjustments } from '@/components/Pret/forecastAdjustments';
import { cutOffs, useShopOrders, type ShopOrders } from '@/components/Pret/orderDesk';
import { firstName } from '@/components/Pret/tasks/teams';
import { NAVY, PALE, primaryBtn, srOnly } from './AskEdify';
import { DAY, FORECAST_DUE, hm, type Plan, type PlanItem } from './planner';
import { runTotals, TOMORROW, type Phases, type Tomorrow, type TomorrowLine } from './tomorrowData';

const line = '1px solid #D9E0F7';
const CHANGED_BG = '#C9D5F7';
const muted = '#3A4785';

const dayAfter = (today: Date) => new Date(today.getTime() + 86400000);
const shortDate = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const weekday = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long' });
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function scale(p: Phases, from: number, to: number): Phases {
  if (from === to || !from) return p;
  const morning = Math.round((p.morning * to) / from);
  const midday = Math.round((p.midday * to) / from);
  return { morning, midday, afternoon: Math.max(0, to - morning - midday) };
}

/** The GM's figure for each line: their saved change, or Pret's. */
export function useTomorrowValues(t: Tomorrow | null) {
  const adjustments = useForecastAdjustments();
  return useMemo(() => {
    const values: Record<string, number> = {};
    const reasons: Record<string, string> = {};
    if (!t) return { values, reasons, changes: 0, adjustments };
    let changes = 0;
    for (const l of t.lines) {
      const a = adjustments.find(t.kitchen, l.skuId, TOMORROW);
      values[l.skuId] = a?.value ?? l.pret;
      if (a) {
        reasons[l.skuId] = a.reason;
        if (a.value !== l.pret) changes++;
      }
    }
    return { values, reasons, changes, adjustments };
  }, [t, adjustments]);
}

// ── The check ───────────────────────────────────────────────────────

type Draft = Record<string, { value: number; reason: string | null }>;

export function TomorrowCheck({ tomorrow, today, now, name, role, wide, onClose, onSaved }: {
  tomorrow: Tomorrow;
  today: Date;
  now: number;
  name: string;
  role: string;
  wide: boolean;
  onClose: () => void;
  /** Called with the number of lines that differ from Pret's figure. */
  onSaved: (changes: number) => void;
}) {
  const { values, reasons, adjustments } = useTomorrowValues(tomorrow);
  const [draft, setDraft] = useState<Draft>(() =>
    Object.fromEntries(tomorrow.lines.map(l => [l.skuId, { value: values[l.skuId] ?? l.pret, reason: reasons[l.skuId] ?? null }])),
  );
  const [all, setAll] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => { closeRef.current?.focus(); }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);

  const day = dayAfter(today);
  const changed = tomorrow.lines.filter(l => draft[l.skuId].value !== l.pret);
  const missing = changed.filter(l => !draft[l.skuId].reason);
  const total = tomorrow.lines.reduce((s, l) => s + draft[l.skuId].value, 0);
  const pct = tomorrow.lastWeek ? Math.round(((total - tomorrow.lastWeek) / tomorrow.lastWeek) * 100) : 0;
  const flagged = tomorrow.lines.filter(l => l.flag);
  const rest = tomorrow.lines.filter(l => !l.flag);
  const shown = all ? rest : rest.slice(0, 6);
  const late = now >= FORECAST_DUE;

  const set = (l: TomorrowLine, value: number) =>
    setDraft(d => {
      const v = Math.max(0, value);
      const keep = d[l.skuId].reason && reasonsFor(l.pret, v).includes(d[l.skuId].reason!) ? d[l.skuId].reason : null;
      return { ...d, [l.skuId]: { value: v, reason: v === l.pret ? null : keep } };
    });

  const save = () => {
    if (missing.length) return;
    const at = new Date().toISOString();
    const keep = changed.map(l => ({
      siteId: tomorrow.kitchen, skuId: l.skuId, recipeName: l.name, date: TOMORROW,
      edify: l.pret, value: draft[l.skuId].value, reason: draft[l.skuId].reason!, by: name, role, at,
    }));
    for (const l of tomorrow.lines) {
      if (draft[l.skuId].value === l.pret && adjustments.find(tomorrow.kitchen, l.skuId, TOMORROW)) adjustments.remove(tomorrow.kitchen, l.skuId, TOMORROW);
    }
    keep.forEach(adjustments.save);
    onSaved(changed.length);
  };

  const row = (l: TomorrowLine, first: boolean) => {
    const d = draft[l.skuId];
    const p = scale(l.phases, l.pret, d.value);
    const isChanged = d.value !== l.pret;
    const reasonId = `reason-${l.skuId}`;
    return (
      <li key={l.skuId} style={{ padding: '12px 0', borderTop: first ? 'none' : line }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 600, lineHeight: 1.3 }}>{l.name}</div>
            <div style={{ fontSize: 13, color: muted, marginTop: 2 }}>{`Breakfast ${p.morning} · Lunch ${p.midday} · Afternoon ${p.afternoon}`}</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, flex: 'none' }}>
            <button type="button" aria-label={`One fewer ${l.name}`} onClick={() => set(l, d.value - 1)} style={stepBtn}><Minus size={16} /></button>
            <input
              aria-label={`${l.name} for tomorrow`}
              inputMode="numeric"
              value={d.value}
              onChange={e => set(l, Number(e.target.value.replace(/\D/g, '')) || 0)}
              style={{ width: 52, height: 36, textAlign: 'center', fontSize: 16, fontWeight: 700, color: NAVY, border: `1.5px solid ${isChanged ? NAVY : '#C5CDEA'}`, borderRadius: 8, fontFamily: 'var(--font-primary)', fontVariantNumeric: 'tabular-nums' }}
            />
            <button type="button" aria-label={`One more ${l.name}`} onClick={() => set(l, d.value + 1)} style={stepBtn}><Plus size={16} /></button>
          </div>
        </div>
        {l.flag && <p style={{ margin: '6px 0 0', fontSize: 13.5, background: CHANGED_BG, borderRadius: 8, padding: '5px 9px', display: 'inline-block' }}>{l.flag}</p>}
        {isChanged && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13.5 }}>
              {`Pret ${l.pret}, you ${d.value}. `}
              <button type="button" onClick={() => set(l, l.pret)} style={linkBtn}>Undo</button>
            </span>
            <label htmlFor={reasonId} style={{ fontSize: 13.5, fontWeight: 600 }}>Why?</label>
            <select
              id={reasonId}
              value={d.reason ?? ''}
              aria-invalid={!d.reason}
              onChange={e => setDraft(x => ({ ...x, [l.skuId]: { ...x[l.skuId], reason: e.target.value || null } }))}
              style={{ flex: '1 1 180px', minWidth: 0, height: 36, borderRadius: 8, border: `1.5px solid ${d.reason ? '#C5CDEA' : 'var(--color-error)'}`, padding: '0 8px', fontSize: 14, color: NAVY, background: '#fff', fontFamily: 'var(--font-primary)' }}
            >
              <option value="">Pick a reason</option>
              {reasonsFor(l.pret, d.value).map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
        )}
      </li>
    );
  };

  const inner = (
    <>
      {!wide && <span aria-hidden style={{ width: 40, height: 5, borderRadius: 3, background: PALE, margin: '10px auto 0' }} />}
      <header style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, padding: wide ? '20px 22px 8px' : '12px 22px 8px' }}>
        <div>
          <h2 id="tomorrow-check-title" style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{`Tomorrow, ${shortDate(day)}`}</h2>
          <p style={{ margin: '2px 0 0', fontSize: 14 }}>
            {`${total} items across ${plural(tomorrow.lines.length, 'product')}`}
            {tomorrow.lastWeek > 0 && `, ${pct === 0 ? 'the same as' : `${Math.abs(pct)}% ${pct > 0 ? 'up on' : 'down on'}`} last ${weekday(day)}`}
          </p>
        </div>
        <button ref={closeRef} type="button" aria-label="Close tomorrow's forecast" onClick={onClose} style={iconBtn}><X size={24} /></button>
      </header>

      <div style={{ flex: 1, overflowY: 'auto', padding: '4px 22px 16px' }}>
        <p style={{ margin: '0 0 6px', fontSize: 13.5, lineHeight: 1.5 }}>
          {late
            ? `Pret's figures went to the order at ${hm(FORECAST_DUE)}. Changes now only change tomorrow's production.`
            : `This is Pret's forecast. Change anything that looks wrong and say why. If you leave it, Pret's figures go to the order and tomorrow's production at ${hm(FORECAST_DUE)}.`}
        </p>
        {!tomorrow.makesHere && <p style={{ margin: '0 0 6px', fontSize: 13.5, lineHeight: 1.5 }}>The Hub makes these for you from your figures.</p>}
        {flagged.length > 0 && (
          <section aria-labelledby="tomorrow-flagged" style={{ marginTop: 10 }}>
            <h3 id="tomorrow-flagged" style={h3}>Worth a look</h3>
            <ol style={listReset}>{flagged.map((l, k) => row(l, k === 0))}</ol>
          </section>
        )}
        <section aria-labelledby="tomorrow-rest" style={{ marginTop: 14 }}>
          <h3 id="tomorrow-rest" style={h3}>{flagged.length ? 'Everything else' : 'Everything you make'}</h3>
          <ol style={listReset}>{shown.map((l, k) => row(l, k === 0))}</ol>
          {rest.length > 6 && (
            <button type="button" aria-expanded={all} onClick={() => setAll(a => !a)} style={{ ...linkBtn, marginTop: 4, textDecoration: 'none', fontSize: 14 }}>
              {all ? 'Show fewer' : `Show ${rest.length - 6} more`}
            </button>
          )}
        </section>
      </div>

      <footer style={{ borderTop: line, padding: '12px 22px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {missing.length > 0 && <p role="status" style={{ margin: 0, fontSize: 13.5, color: 'var(--color-error)', fontWeight: 600 }}>{`Pick a reason for ${missing.length === 1 ? 'the change' : `each of the ${missing.length} changes`}.`}</p>}
        <button type="button" onClick={save} aria-disabled={missing.length > 0} style={{ ...primaryBtn, opacity: missing.length ? 0.5 : 1, cursor: missing.length ? 'not-allowed' : 'pointer' }}>
          {changed.length ? `Save ${plural(changed.length, 'change')}` : 'Looks right'}
        </button>
        <Link href="/forecast" style={{ fontSize: 14, fontWeight: 600, color: NAVY, textAlign: 'center', padding: 4 }}>Open the full forecast</Link>
      </footer>
    </>
  );

  if (wide) {
    return (
      <section role="dialog" aria-labelledby="tomorrow-check-title" style={{ position: 'sticky', top: 16, width: 420, flex: 'none', height: 'calc(100dvh - 140px)', minHeight: 480, background: '#fff', borderRadius: 24, display: 'flex', flexDirection: 'column', color: NAVY, boxShadow: '0 12px 40px rgba(0,28,53,0.12)', fontFamily: 'var(--font-primary)' }}>
        {inner}
      </section>
    );
  }
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 20, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
      <div aria-hidden onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(20,32,107,0.45)' }} />
      <section role="dialog" aria-modal="true" aria-labelledby="tomorrow-check-title" style={{ position: 'relative', height: 'calc(100% - 48px)', background: '#fff', borderRadius: '24px 24px 0 0', display: 'flex', flexDirection: 'column', color: NAVY, fontFamily: 'var(--font-primary)' }}>
        {inner}
      </section>
    </div>
  );
}

// ── The card ────────────────────────────────────────────────────────

export function TomorrowCard({ tomorrow, plan, siteId, today, now }: {
  tomorrow: Tomorrow;
  plan: Plan;
  siteId: string;
  today: Date;
  now: number;
  /** No longer shown: shops don't see the forecast in Edify. */
  check?: PlanItem;
  onOpen?: () => void;
}) {
  const { values } = useTomorrowValues(tomorrow);
  const day = dayAfter(today);
  const lines = tomorrow.lines.map(l => ({ ...l, value: values[l.skuId] ?? l.pret }));
  const total = lines.reduce((s, l) => s + l.value, 0);
  const pct = tomorrow.lastWeek ? Math.round(((total - tomorrow.lastWeek) / tomorrow.lastWeek) * 100) : 0;
  const runs = runTotals(lines, tomorrow.runs);
  const through = lines.filter(l => !l.fixed).reduce((s, l) => s + l.value, 0);
  const clock = hm(Math.min(now, DAY - 1));
  const drops = deliveriesAt(siteId)
    .map(d => ({ ...d, today: todayNote(d, clock) }))
    .sort((a, b) => a.window[0].localeCompare(b.window[0]));
  // BFL needs two days: tomorrow's drop is the order that closed yesterday,
  // so read the orders as they stood just before today's cut-off.
  const orderAt = useMemo(() => {
    const d = new Date(today);
    d.setHours(0, now, 0, 0);
    const cut = cutOffs(d).last?.cutOffAt;
    return cut && cut.toDateString() === d.toDateString() ? new Date(cut.getTime() - 60_000) : d;
  }, [today, now]);
  const order = useShopOrders(orderAt).find(o => o.siteId === siteId);
  const bfl = order ? orderLine(order, isoDate(day)) : null;
  const booked = plan.items
    .filter(i => i.at >= DAY && i.at < 2 * DAY && i.state !== 'done')
    .map(i => ({ at: hm(i.at - DAY), what: i.title }));
  const vsLastWeek = tomorrow.lastWeek > 0 && pct !== 0 ? `${pct > 0 ? '+' : '−'}${Math.abs(pct)}% on last ${weekday(day).slice(0, 3)}` : null;

  return (
    <section aria-labelledby="tomorrow-card-title" style={{ background: '#fff', borderRadius: 16, padding: 14 }}>
      <h2 id="tomorrow-card-title" style={{ margin: 0, fontSize: 13, fontWeight: 400 }}>{`Tomorrow · ${shortDate(day)}`}</h2>
      <div style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.25, marginTop: 2 }}>{`${total} items`}</div>
      <div style={{ fontSize: 13 }}>{["Pret's forecast", vsLastWeek].filter(Boolean).join(' · ')}</div>

      <Group title="Production" href="/production/plan?day=tomorrow" linkText="Open tomorrow's plan">
        {tomorrow.makesHere ? (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {runs.map(r => (
                <span key={r.run.label} style={{ display: 'inline-flex', alignItems: 'baseline', gap: 6, padding: '4px 10px', borderRadius: 10, background: '#EEF1FB', fontSize: 13 }}>
                  <span style={srOnly}>{`${r.run.label} at ${hm(r.run.start)}, ${r.items} items`}</span>
                  <strong aria-hidden>{r.run.label}</strong>
                  <span aria-hidden style={{ fontVariantNumeric: 'tabular-nums' }}>{hm(r.run.start)}</span>
                  <strong aria-hidden style={{ fontVariantNumeric: 'tabular-nums' }}>{r.items}</strong>
                </span>
              ))}
            </div>
            {through > 0 && <div style={{ fontSize: 13, color: muted, marginTop: 4 }}>{`+${through} made through the day`}</div>}
          </>
        ) : <div style={{ fontSize: 13 }}>The Hub makes it from your figures</div>}
      </Group>

      {drops.length > 0 && (
        <Group title="Deliveries">
          <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {drops.map(d => (
              <li key={d.id} style={{ display: 'flex', gap: 8, fontSize: 13, lineHeight: 1.4, minWidth: 0 }}>
                <span style={{ width: 38, flex: 'none', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{d.window[0]}</span>
                <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <span style={{ fontWeight: 600 }}>{d.from === 'BFL' ? `BFL, due by ${d.window[1]}` : `${d.what} from ${d.from}, due by ${d.window[1]}`}</span>
                  {d.from === 'BFL' && <span style={{ color: muted }}>Chilled, ambient and frozen together</span>}
                  {d.from === 'BFL' && bfl && <span style={{ color: muted }}>{bfl}</span>}
                  {d.today && <span style={{ color: muted }}>{d.today}</span>}
                  {d.from === 'BFL' && <Link href="/assisted-ordering" style={{ ...linkBtn, padding: '2px 0', fontSize: 13, alignSelf: 'flex-start', color: NAVY }}>Open the order</Link>}
                </span>
              </li>
            ))}
          </ul>
        </Group>
      )}
      {booked.length > 0 && <Group title="Booked"><TimeList rows={booked.map(b => [b.at, b.what])} /></Group>}
    </section>
  );
}

const money = (n: number) => n.toLocaleString('en-GB', { style: 'currency', currency: 'GBP' });

/** Where tomorrow's BFL order stands: still open, or closed and on its way to BFL. */
function orderLine(shop: ShopOrders, tomorrowIso: string): string | null {
  const size = (lines: number, total: number) => (lines ? ` · ${plural(lines, 'line')} · ${money(total)}` : '');
  const { last, next } = shop;
  if (last.deliveryDate === tomorrowIso) {
    const status = last.status === 'acknowledged' ? 'BFL confirmed it'
      : last.status === 'waiting' ? 'Waiting for BFL to confirm'
        : last.status === 'failed' ? 'Not through to BFL yet. Edify is retrying'
          : `Edify sends it to BFL at ${formatTime(last.sentAt)}`;
    return `Order ${last.po}${size(last.lines, last.total)}. ${status}.`;
  }
  if (next.deliveryDate === tomorrowIso) {
    const status = next.status === 'held' ? `${plural(next.held.length, 'line')} waiting for ${firstName(next.approver.name)} to approve`
      : next.status === 'untouched' ? "Edify's figures go unless you change them"
        : `Last changed by ${firstName(next.lastChange?.by ?? next.approver.name)}`;
    return `Order open until ${formatTime(next.cutOffAt)}${size(next.lines, next.total)}. ${status}.`;
  }
  return null;
}

/** How the same drop went today, when it didn't go to plan. */
function todayNote(d: DeliveryDrop, clock: string): string | null {
  const s = statusAt(d, clock);
  if (s === 'short') return `Today it came ${d.short?.items ?? ''} items short.`.replace('  ', ' ');
  if (s === 'late') return `Today it was late, in at ${d.arrivedAt ?? d.cameAt}.`;
  if (s === 'missing') return `Today's hasn't come yet.${d.note ? ` ${d.note}.` : ''}`;
  return null;
}

function Group({ title, href, linkText, children }: { title: string; href?: string; linkText?: string; children: ReactNode }) {
  const head = (
    <h3 style={{ margin: '0 0 5px', fontSize: 12.5, fontWeight: 700, color: muted, display: 'flex', justifyContent: 'space-between', gap: 8 }}>
      {title}
      {href && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, color: NAVY, textDecoration: 'underline', textUnderlineOffset: 2 }}>{linkText}<ChevronRight size={14} aria-hidden /></span>}
    </h3>
  );
  if (href) {
    return (
      <Link href={href} className="tmr-link" style={{ display: 'block', borderTop: line, marginTop: 10, padding: '8px 6px 6px', marginInline: -6, borderRadius: 8, color: 'inherit', textDecoration: 'none' }}>
        <style>{'.tmr-link:hover{background:#F4F6FC}.tmr-link:focus-visible{outline:2px solid #08205E;outline-offset:2px}'}</style>
        {head}
        {children}
      </Link>
    );
  }
  return (
    <div style={{ borderTop: line, marginTop: 10, paddingTop: 8 }}>
      {head}
      {children}
    </div>
  );
}

function TimeList({ rows, columns = 1 }: { rows: [string, string][]; columns?: number }) {
  return (
    <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: '3px 12px' }}>
      {rows.map(([at, text]) => (
        <li key={`${at}-${text}`} style={{ display: 'flex', gap: 8, fontSize: 13, lineHeight: 1.4, minWidth: 0 }}>
          <span style={{ width: 38, flex: 'none', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{at}</span>
          <span style={{ minWidth: 0 }}>{text}</span>
        </li>
      ))}
    </ul>
  );
}

// ── Pieces ──────────────────────────────────────────────────────────

const h3: CSSProperties = { margin: 0, fontSize: 14, fontWeight: 700 };
const listReset: CSSProperties = { margin: '2px 0 0', padding: 0, listStyle: 'none' };
const iconBtn: CSSProperties = { border: 'none', background: 'none', padding: 6, cursor: 'pointer', display: 'inline-flex', borderRadius: 100, color: NAVY };
const linkBtn: CSSProperties = { border: 'none', background: 'none', padding: '4px 0', fontSize: 13.5, fontWeight: 700, textDecoration: 'underline', cursor: 'pointer', color: NAVY, fontFamily: 'var(--font-primary)' };
const stepBtn: CSSProperties = { width: 36, height: 36, borderRadius: 100, border: `1.5px solid ${NAVY}`, background: '#fff', color: NAVY, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' };
