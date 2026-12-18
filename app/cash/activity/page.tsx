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
const VOUCHER_TENDERS = ['Voucher', 'iCoupon'];
type Tab = 'all' | 'sales' | 'deliveries' | 'vouchers' | 'exceptions' | 'cash';
const TABS: { id: Tab; label: string; types?: TillEventType[]; match?: (e: TillEvent) => boolean }[] = [
  { id: 'all', label: 'All' },
  { id: 'sales', label: 'Sales', types: ['sale'] },
  { id: 'deliveries', label: 'Deliveries', types: ['delivery'] },
  { id: 'vouchers', label: 'Vouchers', match: e => e.type === 'sale' && VOUCHER_TENDERS.includes(e.paidBy ?? '') },
  { id: 'exceptions', label: 'Exceptions', types: ['no-sale', 'void', 'refund', 'discount-staff', 'discount-customer', 'joy'] },
  { id: 'cash', label: 'Cash', types: ['paid-out', 'skim', 'cash-out'] },
];
const PAGE = 200;
const timeInput = { ...ui.input, minHeight: 44, width: 120 };
const td1 = { ...ui.td, whiteSpace: 'nowrap' as const };
const TODAY: DayRange = { lo: 0, hi: 0 };
const isSale = (e: TillEvent) => SALES.includes(e.type);
const inTab = (t: (typeof TABS)[number], e: TillEvent) => (t.match ? t.match(e) : !t.types || t.types.includes(e.type));

export default function CashActivityPage() {
  const cash = useCashShop();
  const { shop } = cash;
  const [range, setRange] = useState<DayRange>(TODAY);
  const [till, setTill] = useState('all');
  const [tab, setTab] = useState<Tab>('all');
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
  const tabDef = TABS.find(t => t.id === tab) ?? TABS[0];
  const tabTypes = tabDef.types;
  const shown = inWindow.filter(e => (type !== 'all' ? e.type === type : inTab(tabDef, e)));
  const page = shown.slice(0, limit);
  const narrow = <T,>(set: (v: T) => void) => (v: T) => { set(v); setLimit(PAGE); };

  const isoDay = (d: number) => dayDate(d, now).toISOString().slice(0, 10);
  const exportCsv = () =>
    downloadCsv(`till-activity-${shop.siteId}-${isoDay(range.lo)}${multi ? `-to-${isoDay(range.hi)}` : ''}.csv`, [
      ['Shop', 'Date', 'Time', 'Till', 'What', 'Item', 'Paid by', 'Value', 'Till login'],
      ...shown.map(e => [shop.name, dayDate(e.day, now).toLocaleDateString('en-GB'), hmLabel(e.minute), e.till, TILL_EVENT_LABEL[e.type], e.item ?? '', e.paidBy ?? '', e.value.toFixed(2), e.login]),
    ]);

  const valueOf = (es: TillEvent[]) => money(round2(es.reduce((s, e) => s + e.value, 0)));
  const tabTile = (t: (typeof TABS)[number]) => {
    const es = inWindow.filter(e => inTab(t, e));
    const on = tab === t.id;
    return (
      <button
        key={t.id}
        type="button"
        aria-pressed={on}
        onClick={() => { setTab(t.id); setType('all'); setLimit(PAGE); }}
        style={{
          display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, minHeight: 44, borderRadius: 10, cursor: 'pointer',
          textAlign: 'left', fontFamily: 'inherit', background: '#ffffff', color: 'var(--color-text-primary)',
          padding: on ? '9px 11px' : '10px 12px',
          border: on ? '2px solid var(--color-text-primary)' : '1px solid var(--color-border-subtle)',
        }}
      >
        <span style={{ fontSize: 12.5, fontWeight: 700, color: on ? 'var(--color-text-primary)' : 'var(--color-text-secondary)' }}>{t.label}</span>
        <span style={{ fontSize: 18, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{es.length.toLocaleString('en-GB')}</span>
        <span style={{ fontSize: 12, color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums' }}>{t.id === 'all' ? '\u00a0' : valueOf(es)}</span>
      </button>
    );
  };
  const chip = (t: 'all' | TillEventType) => {
    const es = t === 'all' ? [] : inWindow.filter(e => e.type === t);
    const on = type === t;
    return (
      <button
        key={t}
        type="button"
        aria-pressed={on}
        onClick={() => { setType(t); setLimit(PAGE); }}
        style={{
          minHeight: 44, padding: '0 14px', borderRadius: 999, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, whiteSpace: 'nowrap',
          display: 'inline-flex', alignItems: 'center', gap: 6,
          border: `1px solid ${on ? 'var(--color-accent-active)' : 'var(--color-border)'}`,
          background: on ? 'var(--color-accent-active)' : '#ffffff',
          color: on ? 'var(--color-text-on-active)' : 'var(--color-text-primary)',
        }}
      >
        <span style={{ fontWeight: 600 }}>{t === 'all' ? `All ${TABS.find(x => x.id === tab)?.label.toLowerCase()}` : TILL_EVENT_LABEL[t]}</span>
        {t !== 'all' && (
          <span style={{ fontVariantNumeric: 'tabular-nums' }}>
            {es.length.toLocaleString('en-GB')}{t === 'no-sale' ? '' : ` \u00b7 ${valueOf(es)}`}
          </span>
        )}
      </button>
    );
  };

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
        <StyledSelect aria-label="Till" width={130} height={44} value={till} onChange={e => narrow(setTill)(e.target.value)}>
          <option value="all">All tills</option>
          {shop.tills.map(t => <option key={t} value={t}>{t}</option>)}
        </StyledSelect>
        <input type="time" aria-label="From" style={timeInput} value={from} onChange={e => narrow(setFrom)(e.target.value)} />
        <span style={ui.muted}>to</span>
        <input type="time" aria-label="To" style={timeInput} value={to} onChange={e => narrow(setTo)(e.target.value)} />
        <button type="button" style={{ ...control, marginLeft: 'auto' }} onClick={exportCsv}>Export CSV</button>
      </div>

      <section style={ui.card} aria-label="Transactions">
        <div role="group" aria-label="Show" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
          {TABS.map(tabTile)}
        </div>
        {tabTypes && tabTypes.length > 1 && (
          <div role="group" aria-label={`${TABS.find(t => t.id === tab)?.label} by type`} style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {chip('all')}
            {tabTypes.map(chip)}
          </div>
        )}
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
