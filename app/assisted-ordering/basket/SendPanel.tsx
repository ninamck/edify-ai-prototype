'use client';

import { ArrowLeft } from 'lucide-react';
import s from './basket.module.css';
import { Button } from './ui';
import { formatMoney, toBase, weekdayShort } from './format';
import { linesLabel } from './logic';
import { SIDES, SIDE_LABEL, sideOf, type Side } from './side';
import type { ActiveOrder } from './useBasket';

/** The same lines and quantities as the total, so the sides add up to it. Orders with no Pret products don't split. */
function SpendSplit({ orders, quantities }: { orders: ActiveOrder[]; quantities: Record<string, number> }) {
  const spend: Record<Side, number> = { front: 0, back: 0 };
  const lines: Record<Side, number> = { front: 0, back: 0 };
  let other = 0;
  for (const order of orders) {
    const splits = order.lines.some((l) => sideOf(l.productId));
    for (const l of order.activeLines) {
      const value = toBase((quantities[l.id] ?? 0) * l.unitPrice, order.currency);
      if (!splits) {
        other += value;
        continue;
      }
      const side = sideOf(l.productId) ?? 'back';
      spend[side] += value;
      lines[side] += 1;
    }
  }
  const split = spend.front + spend.back;
  if (split === 0) return null;
  return (
    <div className={s.panelSplit}>
      <h3 className={s.panelTitle}>Front and back of house</h3>
      <ul className={s.panelRows}>
        {SIDES.map((side) => (
          <li key={side}>
            <div className={s.panelRow}>
              <span>{SIDE_LABEL[side]}</span>
              <span style={{ whiteSpace: 'nowrap' }}>{formatMoney(spend[side])}</span>
            </div>
            <div className={s.panelMeta}>{`${linesLabel(lines[side])} · ${Math.round((spend[side] / split) * 100)}% of spend`}</div>
          </li>
        ))}
        {other > 0 && (
          <li>
            <div className={s.panelRow}>
              <span>Other suppliers</span>
              <span style={{ whiteSpace: 'nowrap' }}>{formatMoney(other)}</span>
            </div>
          </li>
        )}
      </ul>
    </div>
  );
}

export default function SendPanel({
  orders,
  total,
  quantities,
  checkout,
  blocked,
  onSend,
  onBack,
  note,
}: {
  orders: ActiveOrder[];
  total: number;
  /** Shows the front and back of house split when given. */
  quantities?: Record<string, number>;
  note?: string;
  checkout?: boolean;
  blocked?: boolean;
  onSend?: () => void;
  onBack?: () => void;
}) {
  return (
    <aside className={s.rail} aria-label={checkout ? 'Ready to send' : 'Your basket'}>
      <div className={s.panel}>
        <h2 className={s.panelTitle}>{checkout ? 'Ready to send' : 'Your basket'}</h2>
        {orders.length === 0 ? (
          <p className={s.panelEmpty}>Nothing in your basket yet.</p>
        ) : (
          <ul className={s.panelRows}>
            {orders.map((order) => (
              <li key={order.id}>
                <div className={s.panelRow}>
                  <span>{order.supplierName}</span>
                  <span style={{ whiteSpace: 'nowrap' }}>{formatMoney(toBase(order.total, order.currency))}</span>
                </div>
                <div className={s.panelMeta}>
                  {order.currency !== 'GBP' && `${formatMoney(order.total, order.currency)} · `}
                  {linesLabel(order.activeLines.length)}
                  {order.deliveryDate ? ` · Arrives ${weekdayShort(order.deliveryDate)}` : ' · No date yet'}
                </div>
              </li>
            ))}
          </ul>
        )}
        {quantities && <SpendSplit orders={orders} quantities={quantities} />}
        <div className={s.panelTotal}>
          <span className={s.panelTotalLabel}>Total</span>
          <span className={s.panelTotalValue}>{formatMoney(total)}</span>
        </div>
        {note && <p className={s.panelMeta} style={{ marginTop: 10 }}>{note}</p>}
        {checkout && (
          <>
            <div className={s.panelActions}>
              <Button variant="cream" size="lg" onClick={onSend} disabled={blocked || orders.length === 0}>
                Send {orders.length} {orders.length === 1 ? 'order' : 'orders'}
              </Button>
              <Button variant="onDark" onClick={onBack}>
                <ArrowLeft size={14} aria-hidden /> Back to basket
              </Button>
            </div>
            {blocked && <p className={s.panelProblem} role="status">Fix the order marked above before sending.</p>}
          </>
        )}
      </div>
    </aside>
  );
}
