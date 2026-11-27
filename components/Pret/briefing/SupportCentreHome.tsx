'use client';

import Link from 'next/link';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { money } from '@/components/Pret/cashFixtures';
import { LAVENDER, NAVY, PALE, srOnly } from '@/components/Pret/dayplan/AskEdify';
import { SUPPORT_CENTRE } from '@/components/Pret/people';
import { TASK_SHOPS } from '@/components/Pret/tasks/teams';
import { useNarrow } from './BriefingKit';
import {
  countByStatus,
  DELIVERIES,
  deliveriesAt,
  DELIVERY_STATUS_LABEL,
  ESTATE_WASTE_PCT,
  estateSales,
  gbp,
  pctOff,
  SUPPLIER_ON_TIME,
  type DeliveryDrop,
  type DeliveryStatus,
} from './briefingData';
import type { ShopRow } from './EstateMorningBriefing';

/**
 * Leah's 08:00 briefing as a screen in Edify: the three things that need
 * her, how yesterday went, this morning's deliveries, every shop worst
 * first, and what Edify has already done. The email keeps the long read.
 */

const PREPARED = '08:00';
const NOW_MIN = 8 * 60;
const bad = 'var(--color-error)';
const PINK = '#FFD9E1';
const MID = '#C9D5F7';
const line = '1px solid #D9E0F7';
const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five'];
const me = SUPPORT_CENTRE.name.split(' ')[0];
const toMin = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));

type ActionId = 'warn' | 'run' | 'chase';
/** `label` is the button; the card around it says what it does. `full` is what a screen reader hears. */
const ACTIONS: Record<ActionId, { label: string; full: string; doneText: string }> = {
  warn: { label: 'Warn them', full: 'Warn Heathrow', doneText: 'Sent to Marta and Raj' },
  run: { label: 'Send them', full: "Send Islington's short items on Victoria Hub's 10:30 run", doneText: "Added to Victoria Hub's 10:30 run" },
  chase: { label: 'Chase them', full: 'Chase Bidfood', doneText: "Emailed Bidfood's depot" },
};

/** The drops behind each thing that needs Leah, numbered as they are on the timeline. */
const NUMBERED: Record<string, number> = { 'gw-fd': 1, 'is-hub1': 2, 'kx-bid': 3 };

type Status = 'need' | 'watch' | 'fine';
const SHOP_NOTES: { siteId: string; status: Status; text: string; action?: ActionId }[] = [
  { siteId: 'fitzroy-heathrow', status: 'need', action: 'warn', text: "Lunch salads run short if Gatwick's 11:00 run goes without Fresh Direct." },
  { siteId: 'fitzroy-islington', status: 'need', action: 'run', text: "The 06:00 Hub run came in 18 items short. Victoria Hub's 10:30 run can bring them." },
  { siteId: 'fitzroy-kings-cross', status: 'need', action: 'chase', text: "Bidfood hasn't come and hasn't said why. Priya knows." },
  { siteId: 'fitzroy-gatwick', status: 'watch', text: 'Fresh Direct now says 09:30. Edify tells you if it slips again.' },
  { siteId: 'fitzroy-espresso', status: 'fine', text: `Arla came 16 items short. Edify asked for a ${money(23.2)} credit.` },
];

const HANDLED = [
  { at: '06:02', text: `Asked Arla for a ${money(23.2)} credit for Victoria Hub's short dairy, 16 items.` },
  { at: '06:05', text: "Told Priya at King's Cross that Bidfood was late." },
];

type OpenTask = { id: string; title: string; done: number; total: number; due: Date };
type Starting = { text: string; tag?: string; href?: string };

export default function SupportCentreHome({ now, rows, openSent, starting }: { now: Date; rows: ShopRow[]; openSent: OpenTask[]; starting: Starting[] }) {
  const wide = !useNarrow();
  const [done, setDone] = useState<Partial<Record<ActionId, boolean>>>({});
  const [undone, setUndone] = useState<number[]>([]);
  const act = (id: ActionId) => setDone(d => ({ ...d, [id]: true }));

  const left = SHOP_NOTES.filter(s => s.action && !done[s.action]).length;
  const handled = HANDLED.length - undone.length;
  const counts = countByStatus(DELIVERIES);
  const landed = DELIVERIES.length - counts.due;

  const sales = estateSales(1);
  const salesPct = pctOff(sales);
  const week = [7, 6, 5, 4, 3, 2, 1].map(d => estateSales(d).actual);
  const wasteRows = rows.filter(r => r.wastePct !== null);
  const wasteTop = [...wasteRows].sort((a, b) => (b.wastePct ?? 0) - (a.wastePct ?? 0))[0];
  const banked = rows.filter(r => r.variance !== null);
  const bankedOk = banked.filter(r => Math.abs(r.variance!) <= 5);
  const offCash = rows.filter(r => r.variance === null);
  const fd = SUPPLIER_ON_TIME[0];
  const fdLast = fd.weeks[fd.weeks.length - 1];
  const fdChange = fdLast - fd.weeks[0];

  const head = left === 0 ? `Nothing else needs you, ${me}.` : `${WORDS[left]} ${left === 1 ? 'thing needs' : 'things need'} you, ${me}.`;
  const order = SHOP_NOTES.map(n => n.siteId);
  const shops = [...TASK_SHOPS].sort((a, b) => order.indexOf(a.siteId) - order.indexOf(b.siteId));

  const stats = (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
      <Stat label="Sales yesterday" value={gbp(sales.actual)} note={`${Math.abs(salesPct).toFixed(0)}% ${salesPct < 0 ? 'under' : 'over'} forecast`} wide={wide}>
        <Bars values={week} caption="Last 7 days" label={`Sales, last seven days: ${week.map(gbp).join(', ')}`} />
      </Stat>
      <Stat label="Waste yesterday" value={`${ESTATE_WASTE_PCT.toFixed(1)}%`} note={wasteTop ? `${wasteTop.name} highest, ${wasteTop.wastePct!.toFixed(1)}%` : ''} wide={wide}>
        <Bars
          values={wasteRows.map(r => r.wastePct!)}
          hot={wasteRows.findIndex(r => r === wasteTop)}
          caption="By shop"
          label={`Waste by shop: ${wasteRows.map(r => `${r.name} ${r.wastePct!.toFixed(1)}%`).join(', ')}`}
        />
      </Stat>
      <Stat label="Banked" value={`${bankedOk.length} of ${banked.length}`} note={offCash.length ? `${offCash.map(r => r.name).join(', ')} not on Edify cash` : 'All shops within £5'} wide={wide}>
        <div role="img" aria-label={`${bankedOk.length} of ${banked.length} shops banked within £5 of the tills`} style={{ display: 'flex', gap: 4, marginTop: 10 }}>
          {rows.map(r => (
            <span key={r.siteId} style={{ flex: 1, height: 8, borderRadius: 3, boxSizing: 'border-box', background: r.variance === null ? 'transparent' : Math.abs(r.variance) <= 5 ? NAVY : PINK, border: r.variance === null ? `1.5px dashed ${NAVY}` : 'none' }} />
          ))}
        </div>
      </Stat>
      <Stat label={`${fd.supplier} on time`} value={`${fdLast}%`} note={`${fdChange < 0 ? 'Down' : 'Up'} ${Math.abs(fdChange)} points in a month`} tone={fdLast < 90 ? 'bad' : undefined} wide={wide}>
        <Bars values={fd.weeks} min={70} hot={fd.weeks.length - 1} caption="Last 4 weeks" label={`${fd.supplier} on time and in full, last four weeks: ${fd.weeks.join('%, ')}%`} />
      </Stat>
    </div>
  );

  return (
    <div style={wide
      ? { background: LAVENDER, color: NAVY, fontFamily: 'var(--font-primary)', borderRadius: 24, padding: '22px 26px 26px' }
      : { height: '100%', overflowY: 'auto', background: LAVENDER, color: NAVY, fontFamily: 'var(--font-primary)', padding: '14px 14px 24px' }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <span style={{ fontSize: 13.5, fontWeight: 700 }}>
          {`Support Centre · ${now.toLocaleDateString('en-GB', { weekday: wide ? 'long' : 'short', day: 'numeric', month: wide ? 'long' : 'short' })} · ${PREPARED}${wide ? ` · ${TASK_SHOPS.length} shops` : ''}`}
        </span>
        <span aria-label={SUPPORT_CENTRE.name} style={{ width: 38, height: 38, flex: 'none', borderRadius: '50%', background: NAVY, color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, fontWeight: 700 }}>
          {me.charAt(0)}
        </span>
      </div>
      <h1 style={{ margin: '12px 0 8px', fontSize: wide ? 26 : 22, lineHeight: 1.2, fontWeight: 700, letterSpacing: '-0.01em' }}>{head}</h1>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        <Pill tone="bad">{`${left} need you`}</Pill>
        <Pill tone="changed">{`${handled} handled by Edify`}</Pill>
        <Pill>{`${counts.arrived} of ${landed} deliveries in full`}</Pill>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: wide ? 'minmax(0, 1.25fr) minmax(0, 1fr)' : '1fr', gap: 12, marginTop: 16, alignItems: 'stretch' }}>
        <Hero wide={wide} done={!!done.warn} onAct={() => act('warn')} />
        {stats}
      </div>

      <Card style={{ marginTop: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
          <h2 style={h2}>Deliveries this morning</h2>
          <span style={{ fontSize: 13.5, fontWeight: 700 }}>{`${counts.arrived} of ${landed} in full, ${counts.due} still to come`}</span>
        </div>
        <Timeline order={order} wide={wide} />
      </Card>

      <section aria-labelledby="shops-h" style={{ marginTop: 12 }}>
        <h2 id="shops-h" style={{ ...h2, margin: '6px 2px 8px' }}>Shops, worst first</h2>
        <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gridTemplateColumns: wide ? 'repeat(5, minmax(0, 1fr))' : '1fr', gap: 10 }}>
          {shops.map(s => {
            const note = SHOP_NOTES.find(n => n.siteId === s.siteId)!;
            const row = rows.find(r => r.siteId === s.siteId);
            return <ShopCard key={s.siteId} name={s.short} note={note} row={row} done={note.action ? !!done[note.action] : false} onAct={() => note.action && act(note.action)} />;
          })}
        </ul>
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: wide ? '1fr 1fr' : '1fr', gap: 12, marginTop: 12 }}>
        <Card>
          <h2 style={h2}>Already handled by Edify</h2>
          <ul style={{ margin: '6px 0 0', padding: 0, listStyle: 'none' }}>
            {HANDLED.map((h, i) => {
              const off = undone.includes(i);
              return (
                <li key={h.at} style={{ display: 'grid', gridTemplateColumns: '46px minmax(0, 1fr) auto', gap: 8, alignItems: 'baseline', padding: '9px 0', borderTop: i ? line : 'none', fontSize: 14 }}>
                  <span style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{h.at}</span>
                  <span style={{ lineHeight: 1.45, textDecoration: off ? 'line-through' : 'none' }}>{h.text}</span>
                  <button type="button" onClick={() => setUndone(u => (off ? u.filter(x => x !== i) : [...u, i]))} aria-label={`${off ? 'Redo' : 'Undo'}: ${h.text}`} style={linkBtn}>
                    {off ? 'Redo' : 'Undo'}
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
        <Card>
          <h2 style={h2}>Coming up</h2>
          {openSent.length === 0 && starting.length === 0 && <p style={{ margin: '8px 0 0', fontSize: 14 }}>Nothing else is due today.</p>}
          <ul style={{ margin: '6px 0 0', padding: 0, listStyle: 'none' }}>
            {openSent.map((t, i) => (
              <li key={t.id} style={{ padding: '9px 0', borderTop: i ? line : 'none', fontSize: 14 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '46px minmax(0, 1fr) auto', gap: 8, alignItems: 'baseline' }}>
                  <span style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{t.due.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>
                  <span>{t.title}</span>
                  <span style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap' }}>{`${t.done} of ${t.total} shops done`}</span>
                </div>
                <div role="img" aria-label={`${t.done} of ${t.total} shops done`} style={{ height: 6, borderRadius: 3, background: MID, margin: '8px 0 0 54px', overflow: 'hidden' }}>
                  <span style={{ display: 'block', height: '100%', width: `${t.total ? (t.done / t.total) * 100 : 0}%`, background: NAVY }} />
                </div>
              </li>
            ))}
            {starting.map((l, i) => (
              <li key={l.text} style={{ display: 'grid', gridTemplateColumns: '46px minmax(0, 1fr)', gap: 8, padding: '9px 0', borderTop: i || openSent.length ? line : 'none', fontSize: 14 }}>
                <span style={{ fontWeight: 700, fontSize: 12.5 }}>{l.tag}</span>
                <span>{l.text}</span>
              </li>
            ))}
          </ul>
          <Link href="/support-centre/tasks" style={{ ...linkBtn, display: 'inline-block', marginTop: 6, textDecoration: 'none' }}>See progress on Tasks</Link>
        </Card>
      </div>
    </div>
  );
}

// ── Pieces ──────────────────────────────────────────────────────────

const h2: CSSProperties = { margin: 0, fontSize: 15.5, fontWeight: 700 };
const linkBtn: CSSProperties = { border: 'none', background: 'none', padding: 0, fontSize: 13.5, fontWeight: 700, color: NAVY, textDecoration: 'underline', cursor: 'pointer', fontFamily: 'var(--font-primary)' };
const navyBtn: CSSProperties = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 38, padding: '0 14px', borderRadius: 100, border: 'none', background: NAVY, color: '#fff', fontSize: 13.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-primary)' };

function Card({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <section style={{ background: '#fff', borderRadius: 16, padding: 14, ...style }}>{children}</section>;
}

function Pill({ children, tone }: { children: ReactNode; tone?: 'bad' | 'changed' | 'watch' }) {
  const look: CSSProperties = tone === 'bad'
    ? { background: PINK, border: '1.5px solid transparent', color: '#8A0F2B' }
    : tone === 'changed' ? { background: MID, border: '1.5px solid transparent' }
      : tone === 'watch' ? { background: PALE, border: '1.5px solid transparent' }
        : { background: '#fff', border: `1.5px solid ${NAVY}` };
  return <span style={{ display: 'inline-flex', alignItems: 'center', padding: '3px 10px', borderRadius: 100, fontSize: 12.5, fontWeight: 700, whiteSpace: 'nowrap', ...look }}>{children}</span>;
}

function Hero({ wide, done, onAct }: { wide: boolean; done: boolean; onAct: () => void }) {
  const chip: CSSProperties = { display: 'inline-flex', alignItems: 'center', padding: '4px 10px', borderRadius: 100, background: 'rgba(255,255,255,0.14)', fontSize: 12.5, fontWeight: 600, whiteSpace: 'nowrap' };
  return (
    <section aria-label="Do this first: Heathrow's lunch is at risk" style={{ background: NAVY, color: '#fff', borderRadius: 20, padding: wide ? '18px 20px' : 16, display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600, color: '#D3DBF7' }}>
        <span aria-hidden style={{ width: 20, height: 20, borderRadius: '50%', background: '#fff', color: NAVY, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 11.5, fontWeight: 700 }}>1</span>
        Do this first · before 09:30
      </div>
      <h2 style={{ margin: '8px 0 0', fontSize: 19, lineHeight: 1.25, fontWeight: 700 }}>Heathrow&apos;s lunch is at risk</h2>
      <ol aria-label="What's affected" style={{ margin: '10px 0 0', padding: 0, listStyle: 'none', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
        <li style={{ ...chip, background: '#FF8FA6', color: NAVY }}>Fresh Direct · 4½ hours late</li>
        <ArrowRight size={14} aria-hidden />
        <li style={chip}>Gatwick Hub</li>
        <ArrowRight size={14} aria-hidden />
        <li style={chip}>Heathrow T5 · 11:00 run</li>
      </ol>
      <p style={{ margin: '10px 0 0', fontSize: 14, lineHeight: 1.5 }}>
        Fresh Direct was due at Gatwick Hub by 05:00 and the driver now says 09:30. Gatwick builds Heathrow&apos;s 11:00 run from this produce, so salads will be short at lunch unless Marta plans for it.
      </p>
      <div style={{ flex: 1 }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginTop: 14 }}>
        {done ? (
          <span role="status" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 700 }}><Check size={16} aria-hidden /> {ACTIONS.warn.doneText}</span>
        ) : (
          <button type="button" onClick={onAct} aria-label={ACTIONS.warn.full} style={{ ...navyBtn, minHeight: 42, padding: '0 20px', background: '#fff', color: NAVY, fontSize: 14.5, width: wide ? 'auto' : '100%' }}>
            {ACTIONS.warn.label} <ArrowRight size={16} aria-hidden />
          </button>
        )}
        <Link href="/receive" style={{ color: '#fff', fontSize: 13.5, fontWeight: 700 }}>See the delivery</Link>
      </div>
      <p style={{ margin: '10px 0 0', fontSize: 12.5, color: '#D3DBF7' }}>
        Why you&apos;re seeing this: your rule, <Link href="/support-centre/rules" style={{ color: '#fff' }}>tell me when a hub delivery is an hour late</Link>.
      </p>
    </section>
  );
}

function Stat({ label, value, note, tone, wide, children }: { label: string; value: string; note: string; tone?: 'bad'; wide: boolean; children: ReactNode }) {
  return (
    <Card style={{ padding: 12, display: 'flex', flexDirection: 'column' }}>
      <div style={{ fontSize: 13 }}>{label}</div>
      <div style={{ fontSize: wide ? 20 : 18, fontWeight: 700, lineHeight: 1.25, color: tone === 'bad' ? bad : NAVY }}>{value}</div>
      <div style={{ fontSize: 12.5, lineHeight: 1.35 }}>{note}</div>
      <div style={{ flex: 1 }} />
      {children}
    </Card>
  );
}

function Bars({ values, hot, min = 0, caption, label }: { values: number[]; hot?: number; min?: number; caption: string; label: string }) {
  const max = Math.max(...values);
  return (
    <div style={{ marginTop: 10 }}>
      <div role="img" aria-label={label} style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 30 }}>
        {values.map((v, i) => (
          <span key={i} style={{ flex: 1, minHeight: 3, height: `${Math.max(8, ((v - min) / (max - min || 1)) * 100)}%`, borderRadius: 2, background: i === hot ? bad : i === values.length - 1 && hot === undefined ? NAVY : PALE }} />
        ))}
      </div>
      <div aria-hidden style={{ fontSize: 11.5, marginTop: 4 }}>{caption}</div>
    </div>
  );
}

const CHIP: Record<DeliveryStatus, CSSProperties> = {
  arrived: { background: MID, border: '1.5px solid transparent' },
  late: { background: PALE, border: '1.5px solid transparent' },
  short: { background: '#fff', border: `1.5px solid ${NAVY}` },
  missing: { background: PINK, border: `1.5px solid ${bad}` },
  due: { background: '#fff', border: `1.5px dashed ${NAVY}` },
};

const dropName = (d: DeliveryDrop) => (/Hub run/.test(d.what) ? 'Hub run' : d.from);

function rowNote(drops: DeliveryDrop[]): string {
  const issues = drops.filter(d => d.status !== 'arrived' && d.status !== 'due');
  if (issues.length) return issues.map(d => `${dropName(d)} ${DELIVERY_STATUS_LABEL[d.status].toLowerCase()}`).join(', ');
  return 'All in so far';
}

function Timeline({ order, wide }: { order: string[]; wide: boolean }) {
  const FROM = 4 * 60;
  const TO = 12 * 60;
  const x = (m: number) => `${((Math.max(FROM, Math.min(TO, m)) - FROM) / (TO - FROM)) * 100}%`;
  const ticks = [4, 6, 8, 10, 12].map(h => h * 60);
  const LANE = 26;
  const shops = [...TASK_SHOPS].sort((a, b) => order.indexOf(a.siteId) - order.indexOf(b.siteId));
  const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:00`;

  const lanesFor = (drops: DeliveryDrop[]) => {
    const ends: number[] = [];
    return drops.map(d => {
      const free = ends.findIndex(e => e <= toMin(d.window[0]));
      const at = free === -1 ? ends.length : free;
      ends[at] = toMin(d.window[1]) + 20;
      return at;
    });
  };

  return (
    <div style={{ marginTop: 12 }}>
      <ul aria-label="Key" style={{ margin: '0 0 10px', padding: 0, listStyle: 'none', display: 'flex', flexWrap: 'wrap', gap: '6px 14px' }}>
        {(['arrived', 'late', 'short', 'missing', 'due'] as DeliveryStatus[]).map(s => (
          <li key={s} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
            <span aria-hidden style={{ width: 14, height: 10, borderRadius: 3, boxSizing: 'border-box', ...CHIP[s] }} />
            {DELIVERY_STATUS_LABEL[s]}
          </li>
        ))}
      </ul>
      <div role="list">
        {shops.map((s, si) => {
          const drops = deliveriesAt(s.siteId);
          const lanes = lanesFor(drops);
          const count = Math.max(1, ...lanes.map(l => l + 1));
          const summary = drops.map(d => `${dropName(d)} ${DELIVERY_STATUS_LABEL[d.status].toLowerCase()}${NUMBERED[d.id] ? `, item ${NUMBERED[d.id]}` : ''}`).join('; ');
          return (
            <div key={s.siteId} role="listitem" aria-label={`${s.short}: ${summary}`} style={{ display: 'grid', gridTemplateColumns: wide ? '110px minmax(0, 1fr)' : '1fr', gap: wide ? 12 : 4, alignItems: 'center', padding: '7px 0', borderTop: si ? line : 'none' }}>
              <span aria-hidden style={{ fontSize: 13.5, fontWeight: 700 }}>
                {s.short}
                {!wide && <span style={{ fontWeight: 400, fontSize: 12.5 }}>{` · ${rowNote(drops)}`}</span>}
              </span>
              <div aria-hidden style={{ position: 'relative', height: count * LANE }}>
                {ticks.map(t => <span key={t} style={{ position: 'absolute', left: x(t), top: -7, bottom: -7, width: 1, background: '#E6EAF8' }} />)}
                <span style={{ position: 'absolute', left: x(NOW_MIN), top: -7, bottom: -7, width: 2, marginLeft: -1, background: NAVY }} />
                {drops.map((d, i) => {
                  const from = toMin(d.window[0]);
                  const to = toMin(d.window[1]);
                  const n = NUMBERED[d.id];
                  return (
                    <span
                      key={d.id}
                      title={`${d.from} ${d.what.toLowerCase()}, ${d.window[0]} to ${d.window[1]}: ${DELIVERY_STATUS_LABEL[d.status].toLowerCase()}`}
                      style={{
                        position: 'absolute', top: lanes[i] * LANE + 2, height: LANE - 6, left: x(from),
                        width: `max(${wide ? 64 : 14}px, calc(${x(to)} - ${x(from)} - 2px))`,
                        boxSizing: 'border-box', borderRadius: 6, padding: '0 6px', display: 'flex', alignItems: 'center',
                        fontSize: 11.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'visible', ...CHIP[d.status],
                      }}
                    >
                      {wide && <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{dropName(d)}</span>}
                      {n && (
                        <span style={{ position: 'absolute', top: -7, right: -7, width: 17, height: 17, borderRadius: '50%', background: bad, color: '#fff', fontSize: 10.5, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{n}</span>
                      )}
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div aria-hidden style={{ display: 'grid', gridTemplateColumns: wide ? '110px minmax(0, 1fr)' : '1fr', gap: 12, marginTop: 8 }}>
        {wide && <span />}
        <div style={{ position: 'relative', height: 16, fontSize: 11.5, fontVariantNumeric: 'tabular-nums' }}>
          {ticks.filter(t => t !== NOW_MIN).map(t => (
            <span key={t} style={{ position: 'absolute', left: x(t), transform: t === FROM ? 'none' : t === TO ? 'translateX(-100%)' : 'translateX(-50%)' }}>{hhmm(t)}</span>
          ))}
          <span style={{ position: 'absolute', left: x(NOW_MIN), transform: 'translateX(-50%)', fontWeight: 700, whiteSpace: 'nowrap' }}>{`Now ${PREPARED}`}</span>
        </div>
      </div>
      <p style={srOnly}>{`Timeline from 04:00 to 12:00. It is now ${PREPARED}.`}</p>
    </div>
  );
}

function ShopCard({ name, note, row, done, onAct }: { name: string; note: (typeof SHOP_NOTES)[number]; row?: ShopRow; done: boolean; onAct: () => void }) {
  const status = done ? { text: 'Sorted', tone: 'changed' as const } : note.status === 'need' ? { text: 'Needs you', tone: 'bad' as const } : note.status === 'watch' ? { text: 'Watching', tone: 'watch' as const } : { text: 'Fine', tone: undefined };
  const waste = row?.wastePct ?? null;
  const facts = [
    { label: 'Sales', value: row ? `${row.salesPct >= 0 ? '+' : '−'}${Math.abs(row.salesPct).toFixed(0)}%` : '–', hot: !!row && row.salesPct < -5 },
    { label: 'Waste', value: waste === null ? 'Not logged' : `${waste.toFixed(1)}%`, hot: waste !== null && waste > 6 },
  ];
  return (
    <li style={{ background: '#fff', borderRadius: 16, padding: 12, display: 'flex', flexDirection: 'column', gap: 8, border: note.status === 'need' && !done ? `1.5px solid ${PINK}` : '1.5px solid transparent' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
        <h3 style={{ margin: 0, fontSize: 14.5, fontWeight: 700, whiteSpace: 'nowrap' }}>{name}</h3>
        <Pill tone={status.tone}>{status.text}</Pill>
      </div>
      <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.45 }}>{note.text}</p>
      <dl style={{ margin: 0, display: 'flex', gap: 14, fontSize: 12.5 }}>
        {facts.map(f => (
          <div key={f.label}>
            <dt style={{ display: 'inline' }}>{`${f.label} `}</dt>
            <dd style={{ display: 'inline', margin: 0, fontWeight: 700, color: f.hot ? bad : NAVY }}>{f.value}</dd>
          </div>
        ))}
      </dl>
      <div style={{ flex: 1 }} />
      {note.action ? (
        done
          ? <span role="status" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700 }}><Check size={15} aria-hidden /> {ACTIONS[note.action].doneText}</span>
          : <button type="button" onClick={onAct} aria-label={ACTIONS[note.action].full} style={{ ...navyBtn, alignSelf: 'flex-start' }}>{ACTIONS[note.action].label}</button>
      ) : (
        <span style={{ fontSize: 13, fontWeight: 600 }}>Nothing needed from you</span>
      )}
    </li>
  );
}
