'use client';

import * as ui from '../supportCentreUi';
import { eventsTotal, hmLabel, money, tillEvents, tillSales, type CashShop, type TillEvent, type TillEventType } from '../cashFixtures';

/** The till events behind each indicator a customer can pick in Set-up. */
const INDICATOR_EVENTS: Record<string, TillEventType[]> = {
  'Cancelled orders': ['cancel'],
  Refunds: ['refund'],
  'Item voids': ['void'],
  Discounts: ['discount-staff', 'discount-customer'],
  'No-sales': ['no-sale'],
  Giveaways: ['joy'],
  Deliveries: ['delivery'],
  'Paid outs': ['paid-out'],
};

export const indicatorLabel = (name: string, pret: boolean) => (name === 'Giveaways' && pret ? 'Joy of Pret' : name);
export const indicatorEvents = (events: TillEvent[], name: string) => events.filter(e => INDICATOR_EVENTS[name]?.includes(e.type));

/** Till activity plus delivery orders, which come through with the sales. */
export const indicatorSource = (shop: CashShop, day: number) => [...tillEvents(shop, day), ...tillSales(shop, day).filter(e => e.type === 'delivery')];

/** Key indicators from the till data, for the tills and indicators the customer picked. No-sales carry no value. */
export default function TillIndicators({ shop, tills, upTo, picks, pret, caption }: {
  shop: CashShop; tills: string[]; upTo: number; picks: string[]; pret: boolean; caption: string;
}) {
  const events = indicatorSource(shop, 0).filter(e => tills.includes(e.till) && e.minute <= upTo);
  return (
    <>
      <table style={ui.table}>
        <thead>
          <tr>
            <th style={ui.th}>{caption}</th>
            <th style={ui.thNum}>How many</th>
            <th style={ui.thNum}>Value</th>
          </tr>
        </thead>
        <tbody>
          {picks.map(p => {
            const evs = indicatorEvents(events, p);
            return (
              <tr key={p}>
                <td style={ui.td}>{indicatorLabel(p, pret)}</td>
                <td style={ui.tdNum}>{evs.length}</td>
                <td style={ui.tdNum}>{p === 'No-sales' ? '' : money(eventsTotal(evs))}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <span style={ui.muted}>From the till data, up to {hmLabel(upTo)}.</span>
    </>
  );
}
