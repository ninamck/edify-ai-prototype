'use client';

import { Fragment, useState } from 'react';
import { cashNow } from '@/components/Pret/cashClock';
import * as ui from '@/components/Pret/supportCentreUi';
import StyledSelect from '@/components/ui/StyledSelect';
import DayRangePicker, { control, type DayRange } from '@/components/Pret/cash/DayRangePicker';
import { useCashShop } from '@/components/Pret/cash/useCashShop';
import { NoShop, downloadCsv } from '@/components/Pret/cash/CashUi';
import {
  HISTORY_DAYS, TILL_EVENT_LABEL, dayDate, dayLabel, hm, hmLabel, money, round2, tillSales, type TillEvent, type TillEventType,
} from '@/components/Pret/cashFixtures';
import { activityFor, nowMinute, tillDataTo } from '@/components/Pret/cashStore';

const SALES: TillEventType[] = ['sale', 'delivery'];
const GROUPS: { label: string; types: TillEventType[] }[] = [
  { label: 'At the till', types: ['no-sale', 'void', 'refund'] },
  { label: 'Discounts', types: ['discount-staff', 'discount-customer', 'joy'] },
  { label: 'Cash', types: ['paid-out', 'skim', 'cash-out'] },
];
type View = 'all' | 'sales' | 'exceptions';
const VIEW_LABEL: Record<View, string> = { all: 'All transactions', sales: 'Sales and deliveries', exceptions: 'Exceptions only' };
const PAGE = 200;
const timeInput = { ...ui.input, minHeight: 44, width: 120 };
const td1 = { ...ui.td, whiteSpace: 'nowrap' as const };
const TODAY: DayRange = { lo: 0, hi: 0 };
const isSale = (e: TillEvent) => SALES.includes(e.type);

export default function CashActivityPage() {
  const cash = useCashShop();
  const { shop } = cash;
  const [range, setRange] = useState<DayRange>(TODAY);
  const [till, setTill] = useState('all');
  const [view, setView] = useState<View>('all');
  const [type, setType] = useState<'all' | TillEventType>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [limit, setLimit] = useState(PAGE);

  if (!shop) return <NoShop />;
  const now = cashNow();
  const dataTo = Math.max(0, tillDataTo(shop, now));
  const days = Array.from({ length: range.hi - range.lo + 1 }, (_, i) => range.hi - i);
  const multi = days.length > 1;
  const all = days.flatMap(d => {
    const sales = tillSales(shop, d).filter(e => d < 0 || e.minute <= dataTo);
    return [...activityFor(shop, d, cash.counts, now), ...sales].sort((a, b) => a.minute - b.minute);
  });
  const inWindow = all.filter(
    e => (till === 'all' || e.till === till) && (!from || e.minute >= hm(from)) && (!to || e.minute <= hm(to)),
  );
  const shown = inWindow.filter(e =>
    type !== 'all' ? e.type === type : view === 'sales' ? isSale(e) : view === 'exceptions' ? !isSale(e) : true,
  );
  const page = shown.slice(0, limit);
  const narrow = <T,>(set: (v: T) => void) => (v: T) => { set(v); setLimit(PAGE); };

  const isoDay = (d: number) => dayDate(d, now).toISOString().slice(0, 10);
  const exportCsv = () =>
    downloadCsv(`till-activity-${shop.siteId}-${isoDay(range.lo)}${multi ? `-to-${isoDay(range.hi)}` : ''}.csv`, [
      ['Shop', 'Date', 'Time', 'Till', 'What', 'Item', 'Paid by', 'Value', 'Till login'],
      ...shown.map(e => [shop.name, dayDate(e.day, now).toLocaleDateString('en-GB'), hmLabel(e.minute), e.till, TILL_EVENT_LABEL[e.type], e.item ?? '', e.paidBy ?? '', e.value.toFixed(2), e.login]),
    ]);

  const tile = (t: TillEventType) => {
    const es = inWindow.filter(e => e.type === t);
    const on = type === t;
    return (
      <button
        key={t}
        type="button"
        aria-pressed={on}
        onClick={() => { setType(on ? 'all' : t); setView('all'); setLimit(PAGE); }}
        style={{
          display: 'grid', gridTemplateColumns: '1fr auto 96px', alignItems: 'center', gap: 12, minHeight: 44, padding: '0 8px',
          border: 'none', borderRadius: 8, cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit', fontSize: 13,
          color: es.length ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
          background: on ? 'var(--color-accent-active)' : 'transparent',
          ...(on ? { color: 'var(--color-text-on-active)' } : {}),
        }}
      >
        <span style={{ fontWeight: on ? 700 : 500 }}>{TILL_EVENT_LABEL[t]}</span>
        <span style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{es.length.toLocaleString('en-GB')}</span>
        <span style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
          {t === 'no-sale' ? '' : money(round2(es.reduce((s, e) => s + e.value, 0)))}
        </span>
      </button>
    );
  };
  const group = (label: string, types: TillEventType[], wide = false) => (
    <div key={label} style={{ background: '#ffffff', padding: '12px 10px', display: 'flex', flexDirection: 'column', ...(wide ? { gridColumn: '1 / -1' } : {}) }}>
      <span style={{ ...ui.fieldLabel, padding: '0 8px 4px' }}>{label}</span>
      {wide ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', columnGap: 24 }}>{types.map(tile)}</div>
      ) : types.map(tile)}
    </div>
  );

  return (
    <div style={ui.page}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h1 style={ui.h1}>Till activity</h1>
        {range.hi === 0 && <p style={ui.muted}>Till data to {hmLabel(dataTo)}, {nowMinute(now) - dataTo} minutes behind.</p>}
      </div>

      <div role="group" aria-label="Filters" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <DayRangePicker
          value={range}
          onChange={narrow(setRange)}
          min={-(HISTORY_DAYS - 1)}
          now={now}
          presets={[{ label: 'Today', range: TODAY }, { label: 'Yesterday', range: { lo: -1, hi: -1 } }, { label: 'Last 7 days', range: { lo: -6, hi: 0 } }]}
        />
        <StyledSelect aria-label="Show" width={200} height={44} value={type === 'all' ? view : 'all'}
          onChange={e => { setView(e.target.value as View); setType('all'); setLimit(PAGE); }}>
          {(Object.keys(VIEW_LABEL) as View[]).map(v => <option key={v} value={v}>{VIEW_LABEL[v]}</option>)}
        </StyledSelect>
        <StyledSelect aria-label="Till" width={130} height={44} value={till} onChange={e => narrow(setTill)(e.target.value)}>
          <option value="all">All tills</option>
          {shop.tills.map(t => <option key={t} value={t}>{t}</option>)}
        </StyledSelect>
        <input type="time" aria-label="From" style={timeInput} value={from} onChange={e => narrow(setFrom)(e.target.value)} />
        <span style={ui.muted}>to</span>
        <input type="time" aria-label="To" style={timeInput} value={to} onChange={e => narrow(setTo)(e.target.value)} />
        <button type="button" style={{ ...control, marginLeft: 'auto' }} onClick={exportCsv}>Export CSV</button>
      </div>

      <div role="group" aria-label="Show one type" style={{
        ...ui.card, padding: 0, overflow: 'hidden', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
        gap: 1, background: 'var(--color-border-subtle)',
      }}>
        {group('Sales', SALES, true)}
        {GROUPS.map(g => group(g.label, g.types))}
      </div>

      {type !== 'all' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13 }}>Showing <strong>{TILL_EVENT_LABEL[type]}</strong> only</span>
          <button type="button" style={control} onClick={() => { setType('all'); setLimit(PAGE); }}>Show all</button>
        </div>
      )}

      <section style={ui.card} aria-label="Transactions">
        {shown.length === 0 ? (
          <p style={ui.muted}>No results.</p>
        ) : (
          <>
            <div style={{ overflowX: 'auto' }} tabIndex={0} role="region" aria-label="Transactions table">
              <table style={ui.table}>
                <thead>
                  <tr>
                    <th style={ui.th}>Time</th>
                    <th style={ui.th}>Till</th>
                    <th style={ui.th}>Type</th>
                    <th style={ui.th}>Item</th>
                    <th style={ui.th}>Paid by</th>
                    <th style={ui.thNum}>Value</th>
                    <th style={ui.th}>Till login</th>
                  </tr>
                </thead>
                <tbody>
                  {page.map((e, i) => (
                    <Fragment key={`${e.day}-${e.id}`}>
                      {multi && e.day !== page[i - 1]?.day && (
                        <tr>
                          <th colSpan={7} scope="colgroup" style={{ ...ui.td, textAlign: 'left', fontWeight: 700, background: 'var(--color-bg-hover)' }}>
                            {dayLabel(e.day, now)}
                            <span style={{ ...ui.muted, fontWeight: 400, marginLeft: 8 }}>{shown.filter(x => x.day === e.day).length.toLocaleString('en-GB')}</span>
                          </th>
                        </tr>
                      )}
                      <tr>
                        <td style={td1}>{hmLabel(e.minute)}</td>
                        <td style={td1}>{e.till}</td>
                        <td style={{ ...td1, fontWeight: isSale(e) ? 400 : 600 }}>{TILL_EVENT_LABEL[e.type]}</td>
                        <td style={ui.td}>{e.item ?? ''}</td>
                        <td style={td1}>{e.paidBy ?? ''}</td>
                        <td style={{ ...ui.tdNum, whiteSpace: 'nowrap' }}>{e.type === 'no-sale' ? '' : money(e.value)}</td>
                        <td style={td1}>{e.login}</td>
                      </tr>
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span style={ui.muted}>
                Showing {page.length.toLocaleString('en-GB')} of {shown.length.toLocaleString('en-GB')}
              </span>
              {shown.length > limit && (
                <button type="button" style={control} onClick={() => setLimit(l => l + PAGE)}>Show {Math.min(PAGE, shown.length - limit)} more</button>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
