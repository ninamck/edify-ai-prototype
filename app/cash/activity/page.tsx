'use client';

import { useState } from 'react';
import * as ui from '@/components/Pret/supportCentreUi';
import { useCashShop } from '@/components/Pret/cash/useCashShop';
import { NoShop, downloadCsv } from '@/components/Pret/cash/CashUi';
import {
  HISTORY_DAYS, TILL_EVENT_LABEL, dayDate, dayLabel, hm, hmLabel, money, round2, type TillEventType,
} from '@/components/Pret/cashFixtures';
import { activityFor, nowMinute, tillDataTo } from '@/components/Pret/cashStore';

const TYPES = Object.keys(TILL_EVENT_LABEL) as TillEventType[];

export default function CashActivityPage() {
  const cash = useCashShop();
  const { shop } = cash;
  const [day, setDay] = useState(0);
  const [till, setTill] = useState('all');
  const [type, setType] = useState<'all' | TillEventType>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  if (!shop) return <NoShop />;
  const now = new Date();
  const all = activityFor(shop, day, cash.counts, now);
  const inWindow = all.filter(
    e => (till === 'all' || e.till === till) && (!from || e.minute >= hm(from)) && (!to || e.minute <= hm(to)),
  );
  const shown = inWindow.filter(e => type === 'all' || e.type === type);
  const dataTo = Math.max(0, tillDataTo(shop, now));

  const exportCsv = () =>
    downloadCsv(`till-activity-${shop.siteId}-${dayDate(day, now).toISOString().slice(0, 10)}.csv`, [
      ['Shop', 'Date', 'Time', 'Till', 'What', 'Item', 'Value', 'Till login'],
      ...shown.map(e => [shop.name, dayDate(day, now).toLocaleDateString('en-GB'), hmLabel(e.minute), e.till, TILL_EVENT_LABEL[e.type], e.item ?? '', e.value.toFixed(2), e.login]),
    ]);

  return (
    <div style={ui.page}>
      <div>
        <h1 style={ui.h1}>Till activity</h1>
        <p style={ui.lede}>
          Everything the tills record besides sales: drawer opens without a sale, voids, refunds, discounts, Joy of Pret, skims and cash-outs.
          Tills are shared, so the login shows who was signed in, which isn&apos;t always who served.
        </p>
        <p style={{ ...ui.muted, marginTop: 6 }}>Sheet row CAS-014. Live and past till transactions are RFI CM053 and CM054, proposed additions.</p>
      </div>

      <section style={{ ...ui.card, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end' }} aria-label="Filters">
        <label style={ui.field}>
          <span style={ui.fieldLabel}>Day</span>
          <select style={ui.input} value={day} onChange={e => setDay(Number(e.target.value))}>
            {Array.from({ length: HISTORY_DAYS }, (_, i) => -i).map(d => (
              <option key={d} value={d}>{d === 0 ? 'Today (live)' : dayLabel(d, now)}</option>
            ))}
          </select>
        </label>
        <label style={ui.field}>
          <span style={ui.fieldLabel}>Till</span>
          <select style={ui.input} value={till} onChange={e => setTill(e.target.value)}>
            <option value="all">All tills</option>
            {shop.tills.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        <label style={ui.field}>
          <span style={ui.fieldLabel}>What</span>
          <select style={ui.input} value={type} onChange={e => setType(e.target.value as 'all' | TillEventType)}>
            <option value="all">Everything</option>
            {TYPES.map(t => <option key={t} value={t}>{TILL_EVENT_LABEL[t]}</option>)}
          </select>
        </label>
        <label style={ui.field}>
          <span style={ui.fieldLabel}>From</span>
          <input type="time" style={ui.input} value={from} onChange={e => setFrom(e.target.value)} />
        </label>
        <label style={ui.field}>
          <span style={ui.fieldLabel}>To</span>
          <input type="time" style={ui.input} value={to} onChange={e => setTo(e.target.value)} />
        </label>
        <button type="button" style={ui.ghostBtn} onClick={exportCsv}>Export CSV</button>
      </section>

      {day === 0 && (
        <p style={ui.muted}>
          Live from the till data up to {hmLabel(dataTo)} ({nowMinute(now) - dataTo} minutes behind). Skims and cash-outs show as soon as they are counted.
        </p>
      )}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} role="group" aria-label="Totals by type">
        {TYPES.map(t => {
          const es = inWindow.filter(e => e.type === t);
          const on = type === t;
          return (
            <button
              key={t}
              type="button"
              aria-pressed={on}
              onClick={() => setType(on ? 'all' : t)}
              style={{ ...ui.ghostBtn, ...(on ? { background: 'var(--color-accent-active)', color: 'var(--color-text-on-active)', border: '1px solid var(--color-accent-active)' } : {}) }}
            >
              {TILL_EVENT_LABEL[t]}: {es.length}{t === 'no-sale' ? '' : `, ${money(round2(es.reduce((s, e) => s + e.value, 0)))}`}
            </button>
          );
        })}
      </div>

      <section style={ui.card}>
        {shown.length === 0 ? (
          <p style={ui.muted}>Nothing matches these filters.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={ui.table}>
              <thead>
                <tr>
                  <th style={ui.th}>Time</th>
                  <th style={ui.th}>Till</th>
                  <th style={ui.th}>What</th>
                  <th style={ui.th}>Item</th>
                  <th style={ui.thNum}>Value</th>
                  <th style={ui.th}>Till login</th>
                </tr>
              </thead>
              <tbody>
                {shown.map(e => (
                  <tr key={e.id}>
                    <td style={ui.td}>{hmLabel(e.minute)}</td>
                    <td style={ui.td}>{e.till}</td>
                    <td style={ui.td}>{TILL_EVENT_LABEL[e.type]}</td>
                    <td style={ui.td}>{e.item ?? ''}</td>
                    <td style={ui.tdNum}>{e.type === 'no-sale' ? '' : money(e.value)}</td>
                    <td style={ui.td}>{e.login}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
