'use client';

import { useState } from 'react';
import * as ui from '@/components/Pret/supportCentreUi';
import { useCashShop } from '@/components/Pret/cash/useCashShop';
import { NoShop, Notice } from '@/components/Pret/cash/CashUi';
import { WEEKDAY, at, money, round2 } from '@/components/Pret/cashFixtures';
import { CHANGE_BAGS, dayOf, newId, type ChangeOrder } from '@/components/Pret/cashStore';
import { whenLabel } from '@/components/Pret/countStore';

/** Next collection day, as a day offset from today (1 at the earliest). */
function nextCollectionDay(days: number[], now: Date): number {
  for (let i = 1; i < 8; i += 1) {
    const d = new Date(now);
    d.setDate(d.getDate() + i);
    if (days.includes(d.getDay())) return i;
  }
  return 7;
}

const orderValue = (o: ChangeOrder) =>
  Object.entries(o.bags).reduce((s, [id, q]) => s + q * (CHANGE_BAGS.find(b => b.id === id)?.bagValue ?? 0), 0);

export default function CashChangePage() {
  const cash = useCashShop();
  const { shop, rules, me } = cash;
  const [bags, setBags] = useState<Record<string, string>>({});
  const [note, setNote] = useState('');
  const [savedId, setSavedId] = useState<string | null>(null);

  if (!shop) return <NoShop />;
  const now = new Date();
  const deliverDay = nextCollectionDay(rules.collectionDays, now);
  const lines = CHANGE_BAGS.map(b => ({ ...b, qty: Math.max(0, Math.floor(Number(bags[b.id]) || 0)) }));
  const total = round2(lines.reduce((s, l) => s + l.qty * l.bagValue, 0));
  const orders = cash.changeOrders.filter(o => o.siteId === shop.siteId).slice().reverse();
  const saved = savedId ? orders.find(o => o.id === savedId) : undefined;

  const submit = () => {
    if (total <= 0) return;
    const order: ChangeOrder = {
      id: newId('chg'),
      siteId: shop.siteId,
      when: now.toISOString(),
      by: me.name,
      bags: Object.fromEntries(lines.filter(l => l.qty > 0).map(l => [l.id, l.qty])),
      deliverOn: at(deliverDay, '10:00'),
      note: note.trim() || undefined,
    };
    cash.setChangeOrders(prev => [...prev, order]);
    setSavedId(order.id);
    setBags({});
    setNote('');
  };

  return (
    <div style={ui.page}>
      <div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <h1 style={ui.h1}>Order change</h1>
          <span style={ui.pill('neutral')}>Proposed addition: RFI CM035, not on the sheet</span>
        </div>
        <p style={ui.lede}>
          Order coins and small notes so the tills don&apos;t run short. The change comes with the next collection,{' '}
          {deliverDay === 1 ? 'tomorrow' : `on ${WEEKDAY[(now.getDay() + deliverDay) % 7]}`}, and the cost comes out of the next banking.
        </p>
      </div>

      {saved && <Notice tone="good">Change ordered: {money(orderValue(saved))}, arriving {whenLabel(saved.deliverOn)}.</Notice>}

      <section style={ui.card} aria-labelledby="order-h">
        <h2 id="order-h" style={ui.h2}>What do you need?</h2>
        <table style={ui.table}>
          <thead>
            <tr>
              <th style={ui.th}>Change</th>
              <th style={ui.th}>How many</th>
              <th style={ui.thNum}>Value</th>
            </tr>
          </thead>
          <tbody>
            {lines.map(l => (
              <tr key={l.id}>
                <td style={ui.td}>{l.label} <span style={ui.muted}>({money(l.bagValue)})</span></td>
                <td style={ui.td}>
                  <input
                    aria-label={`How many: ${l.label}`}
                    inputMode="numeric"
                    style={{ ...ui.input, width: 80 }}
                    value={bags[l.id] ?? ''}
                    onChange={e => setBags(prev => ({ ...prev, [l.id]: e.target.value.replace(/[^\d]/g, '') }))}
                  />
                </td>
                <td style={ui.tdNum}>{money(l.qty * l.bagValue)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td style={{ ...ui.td, fontWeight: 700 }} colSpan={2}>Total</td>
              <td style={{ ...ui.tdNum, fontWeight: 700 }}>{money(total)}</td>
            </tr>
          </tfoot>
        </table>
        <label style={ui.field}>
          <span style={ui.fieldLabel}>Note for the cash office (optional)</span>
          <input style={ui.input} value={note} onChange={e => setNote(e.target.value)} />
        </label>
        <button
          type="button"
          style={{ ...ui.primaryBtn, alignSelf: 'flex-start', opacity: total > 0 ? 1 : 0.5, cursor: total > 0 ? 'pointer' : 'not-allowed' }}
          disabled={total <= 0}
          onClick={submit}
        >
          Order {money(total)} of change
        </button>
      </section>

      <section style={ui.card} aria-labelledby="orders-h">
        <h2 id="orders-h" style={ui.h2}>Orders</h2>
        {orders.length === 0 ? (
          <p style={ui.muted}>No change ordered yet.</p>
        ) : (
          <ul className="row-list" style={ui.rowList}>
            {orders.map(o => {
              const value = orderValue(o);
              const arrived = dayOf(o.deliverOn, now) < 0;
              return (
                <li key={o.id} style={ui.listRow}>
                  <span>
                    <strong>{money(value)}</strong> ordered {whenLabel(o.when)} by {o.by}
                    <span style={{ ...ui.muted, display: 'block' }}>
                      {Object.entries(o.bags).map(([id, q]) => `${q} × ${CHANGE_BAGS.find(b => b.id === id)?.label ?? id}`).join(', ')}
                      {o.note ? `. ${o.note}` : ''}
                    </span>
                  </span>
                  <span style={ui.pill(arrived ? 'good' : 'neutral')}>{arrived ? `Arrived ${whenLabel(o.deliverOn)}` : `Arrives ${whenLabel(o.deliverOn)}`}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
