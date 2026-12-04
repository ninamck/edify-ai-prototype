'use client';

import Link from 'next/link';
import { cashNow } from '@/components/Pret/cashClock';
import { useState, type CSSProperties } from 'react';
import { Minus, Plus } from 'lucide-react';
import * as ui from '../supportCentreUi';
import { useCashShop } from './useCashShop';
import { Notice, SignOff, usePasswordSignOff, type Signature } from './CashUi';
import { DENOMS, WEEKDAY, at, hm, money, round2, type CashShop } from '../cashFixtures';
import { CHANGE_BAGS, changeOrderValue, countedOf, dayOf, newId, nowMinute, type CashCount, type ChangeOrder } from '../cashStore';
import { whenLabel } from '../countStore';
import { personFor } from '../people';

/** Earliest Loomis delivery an order placed now can make: order by the cut-off the day before. */
function nextDelivery(days: number[], cutOff: string, now: Date): number {
  for (let i = nowMinute(now) < hm(cutOff) ? 1 : 2; i < 9; i += 1) {
    const d = new Date(now);
    d.setDate(d.getDate() + i);
    if (days.includes(d.getDay())) return i;
  }
  return 7;
}

const dayName = (offset: number, now: Date, long = false) => {
  if (offset === 0) return 'today';
  if (offset === 1) return 'tomorrow';
  const d = new Date(now);
  d.setDate(d.getDate() + offset);
  return long ? d.toLocaleDateString('en-GB', { weekday: 'long' }) : WEEKDAY[d.getDay()];
};

type ChangeBag = (typeof CHANGE_BAGS)[number];
const bagName = (b: ChangeBag) => b.label.split(',')[0];
const bagSize = (b: ChangeBag) => {
  const denom = DENOMS.GBP.find(d => d.id === b.id);
  return denom ? Math.round(b.bagValue / denom.value) : 0;
};
const bagDetail = (b: ChangeBag) => `${b.id.startsWith('n') ? 'Bundle' : 'Bag'} of ${bagSize(b)}, ${money(b.bagValue)}`;

const H2: CSSProperties = { ...ui.h2, fontSize: 18 };
const GROUP_H: CSSProperties = { margin: '0 0 4px', fontSize: 12, fontWeight: 700, letterSpacing: 0.4, textTransform: 'uppercase', color: 'var(--color-text-secondary)' };
const LIST: CSSProperties = { listStyle: 'none', margin: 0, padding: 0, borderTop: '1px solid var(--color-border-subtle)' };
const STEP_BTN: CSSProperties = {
  width: 44, height: 44, flexShrink: 0, borderRadius: 8, border: '1px solid var(--color-border)', background: '#ffffff',
  color: 'var(--color-text-primary)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
};

function BagStepper({ name, value, onChange }: { name: string; value: string; onChange: (v: string) => void }) {
  const n = Math.max(0, Math.floor(Number(value) || 0));
  const set = (v: number) => onChange(v > 0 ? String(v) : '');
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
      <button type="button" aria-label={`One fewer bag of ${name}`} disabled={n === 0} onClick={() => set(n - 1)}
        style={{ ...STEP_BTN, opacity: n === 0 ? 0.4 : 1, cursor: n === 0 ? 'not-allowed' : 'pointer' }}>
        <Minus size={18} aria-hidden />
      </button>
      <input aria-label={`Bags of ${name}`} inputMode="numeric" placeholder="0" value={value} onChange={e => onChange(e.target.value.replace(/\D/g, ''))}
        style={{ ...ui.input, width: 56, height: 44, boxSizing: 'border-box', textAlign: 'center', fontSize: 16, fontWeight: 700 }} />
      <button type="button" aria-label={`One more bag of ${name}`} onClick={() => set(n + 1)} style={STEP_BTN}>
        <Plus size={18} aria-hidden />
      </button>
    </div>
  );
}

function ChangeRow({ bag, sub, value, onChange, amount }: { bag: ChangeBag; sub: string; value: string; onChange: (v: string) => void; amount: number }) {
  const on = amount > 0;
  return (
    <li style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px 12px', padding: '10px 0', borderBottom: '1px solid var(--color-border-subtle)' }}>
      <div style={{ flex: '1 1 150px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--color-text-primary)' }}>{bagName(bag)}</span>
        <span style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{sub}</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginLeft: 'auto' }}>
        <BagStepper name={bagName(bag)} value={value} onChange={onChange} />
        <span style={{ minWidth: 72, textAlign: 'right', fontSize: 15, fontWeight: on ? 700 : 500, color: on ? 'var(--color-text-primary)' : 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
          {money(amount)}
        </span>
      </div>
    </li>
  );
}

/** Change bags to notes and coins: a bag of £1 coins is twenty £1 coins. */
function bagsToQty(bags: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, n] of Object.entries(bags)) {
    const bag = CHANGE_BAGS.find(b => b.id === id);
    const denom = DENOMS.GBP.find(d => d.id === id);
    if (bag && denom && n > 0) out[id] = Math.round((n * bag.bagValue) / denom.value);
  }
  return out;
}

const bagsValue = (bags: Record<string, number>) => round2(Object.entries(bags).reduce((s, [id, n]) => s + n * (CHANGE_BAGS.find(b => b.id === id)?.bagValue ?? 0), 0));

/** Pret's change: ordered in the Loomis portal, counted against the receipt, paid back as its own banking. */
export default function PretChange() {
  const cash = useCashShop();
  const { shop, rules } = cash;
  const [order, setOrder] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);
  if (!shop) return null;

  const now = cashNow();
  const deliverDay = nextDelivery(rules.collectionDays, rules.changeCutOff, now);
  const lines = CHANGE_BAGS.map(b => ({ ...b, qty: Math.max(0, Math.floor(Number(order[b.id]) || 0)) }));
  const total = round2(lines.reduce((s, l) => s + l.qty * l.bagValue, 0));
  const mine = cash.changeOrders.filter(o => o.siteId === shop.siteId);
  const receivedCount = (o: ChangeOrder) => cash.counts.find(c => c.kind === 'change-in' && c.orderId === o.id);
  const paybackCount = (o: ChangeOrder) => cash.counts.find(c => c.kind === 'payback' && c.orderId === o.id);
  const waiting = mine.filter(o => !o.receivedAt && !receivedCount(o)).sort((a, b) => dayOf(a.deliverOn, now) - dayOf(b.deliverOn, now));
  const toPayBack = mine.filter(o => receivedCount(o) && !paybackCount(o));

  const place = () => {
    if (total <= 0) return;
    const o: ChangeOrder = {
      id: newId('chg'), siteId: shop.siteId, when: now.toISOString(), by: cash.me.name,
      bags: Object.fromEntries(lines.filter(l => l.qty > 0).map(l => [l.id, l.qty])),
      deliverOn: at(deliverDay, '10:00'), loomisRef: `LMS-${88710 + cash.changeOrders.length}`,
    };
    cash.setChangeOrders(prev => [...prev, o]);
    setOrder({});
    setNotice(`Order ${o.loomisRef} placed in the Loomis portal: ${money(total)}, arriving ${dayName(deliverDay, now)}.`);
  };

  return (
    <div style={ui.page}>
      <h1 style={ui.h1}>Change</h1>
      {notice && <Notice tone="good">{notice}</Notice>}

      {waiting.length > 0 && (
        <section aria-labelledby="deliveries-h" style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 720 }}>
          <h2 id="deliveries-h" style={H2}>Deliveries</h2>
          {waiting.map(o => (
            <ReceiveCard key={o.id} order={o} shop={shop} onSave={(count, msg) => {
              cash.setCounts(prev => [...prev, count]);
              cash.setChangeOrders(prev => prev.map(x => (x.id === o.id ? { ...x, receivedAt: count.when, receivedBy: count.countedBy } : x)));
              setNotice(msg);
            }} />
          ))}
        </section>
      )}

      {toPayBack.length > 0 && (
        <section aria-labelledby="payback-h" style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 720 }}>
          <h2 id="payback-h" style={H2}>Bank the payback</h2>
          {toPayBack.map(o => (
            <PaybackCard key={o.id} order={o} received={receivedCount(o)!} shop={shop} onSave={(count, msg) => {
              cash.setCounts(prev => [...prev, count]);
              setNotice(msg);
            }} />
          ))}
        </section>
      )}

      <section style={{ ...ui.card, maxWidth: 720, gap: 16 }} aria-labelledby="order-h">
        <h2 id="order-h" style={H2}>Order from Loomis</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '14px 16px', borderRadius: 10, background: 'var(--color-bg-hover)' }}>
          <span style={{ fontSize: 18, fontWeight: 700, color: 'var(--color-text-primary)' }}>Order now and it arrives {dayName(deliverDay, now, true)}</span>
          <span style={{ fontSize: 14, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
            Order by {rules.changeCutOff} the day before a delivery. Orders go through the Loomis portal in Okta.
          </span>
        </div>

        {[{ title: 'Notes', group: lines.filter(l => l.id.startsWith('n')) }, { title: 'Coins', group: lines.filter(l => l.id.startsWith('c')) }].map(({ title, group }) => (
          <div key={title}>
            <h3 style={GROUP_H}>{title}</h3>
            <ul style={LIST}>
              {group.map(l => (
                <ChangeRow key={l.id} bag={l} sub={bagDetail(l)} amount={l.qty * l.bagValue}
                  value={order[l.id] ?? ''} onChange={v => setOrder(prev => ({ ...prev, [l.id]: v }))} />
              ))}
            </ul>
          </div>
        ))}

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Total</span>
            <span aria-live="polite" style={{ fontSize: 24, fontWeight: 700, color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums' }}>{money(total)}</span>
          </div>
          <button type="button" disabled={total <= 0} onClick={place}
            style={{ ...ui.primaryBtn, minHeight: 48, padding: '0 20px', fontSize: 15, opacity: total > 0 ? 1 : 0.5, cursor: total > 0 ? 'pointer' : 'not-allowed' }}>
            Place order in the Loomis portal
          </button>
        </div>
        <span style={{ ...ui.muted, fontSize: 13 }}>Demo: the live product hands this to the Loomis portal. Here the order is kept so the delivery shows up.</span>
      </section>

      <Link href="/cash/history?view=change" style={{ alignSelf: 'flex-start', color: 'var(--color-text-primary)', fontWeight: 600, fontSize: 14, minHeight: 44, display: 'inline-flex', alignItems: 'center' }}>
        Past orders are in History
      </Link>
    </div>
  );
}

function ReceiveCard({ order, shop, onSave }: { order: ChangeOrder; shop: CashShop; onSave: (c: CashCount, msg: string) => void }) {
  const [bags, setBags] = useState<Record<string, string>>({});
  const [receipt, setReceipt] = useState(String(changeOrderValue(order)));
  const [note, setNote] = useState('');
  const sign: Signature = { name: personFor(shop.siteId).name };
  const [tried, setTried] = useState(false);
  const { ask, dialog } = usePasswordSignOff();
  const now = cashNow();
  const counted = Object.fromEntries(CHANGE_BAGS.map(b => [b.id, Math.max(0, Math.floor(Number(bags[b.id]) || 0))]));
  const value = bagsValue(counted);
  const receiptValue = round2(Number(receipt) || 0);
  const differs = value > 0 && value !== receiptValue;
  const late = dayOf(order.deliverOn, now) < 0;

  const problems: string[] = [];
  if (value <= 0) problems.push('Count the bags that arrived.');
  if (receiptValue <= 0) problems.push('Enter the total on the Loomis receipt.');
  if (differs && note.trim().length < 4) problems.push('Say what is different from the receipt. Audit is told.');

  const save = () => {
    setTried(true);
    if (problems.length) return;
    ask({
      action: 'Change received',
      signers: [sign.name],
      onSigned: () => onSave({
        id: newId('count'), siteId: shop.siteId, when: now.toISOString(), kind: 'change-in', qty: { GBP: bagsToQty(counted) },
        countedBy: sign.name, managerSigned: true, orderId: order.id, receipt: receiptValue, reason: note.trim() || undefined,
      }, `${money(value)} of change received${differs ? ` against a receipt for ${money(receiptValue)}. Audit is told` : ''}. The safe expects ${money(value)} more until the payback is banked.`),
    });
  };

  return (
    <div style={ui.card}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'baseline' }}>
        <span style={{ fontSize: 15 }}><strong>{money(changeOrderValue(order))}</strong>, {order.loomisRef ?? 'Loomis order'}, {late ? <strong>was due {whenLabel(order.deliverOn)}</strong> : `due ${whenLabel(order.deliverOn)}`}</span>
        <span style={ui.muted}>Ordered {whenLabel(order.when)} by {order.by}</span>
      </div>
      <p style={ui.muted}>Count it in the office, bag by bag, then check it against the Loomis receipt.</p>
      <ul style={LIST}>
        {CHANGE_BAGS.filter(b => order.bags[b.id] || bags[b.id]).map(b => (
          <ChangeRow key={b.id} bag={b} amount={counted[b.id] * b.bagValue}
            sub={`${order.bags[b.id] ?? 0} ordered. ${bagDetail(b)}`}
            value={bags[b.id] ?? ''} onChange={v => setBags(prev => ({ ...prev, [b.id]: v }))} />
        ))}
      </ul>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <label style={{ ...ui.field, flex: '1 1 160px' }}>
          <span style={ui.fieldLabel}>Total on the Loomis receipt</span>
          <input style={ui.input} inputMode="decimal" value={receipt} onChange={e => setReceipt(e.target.value.replace(/[^\d.]/g, ''))} />
        </label>
        <div style={{ flex: '1 1 160px', display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={ui.fieldLabel}>Counted</span>
          <span style={{ fontSize: 18, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }} aria-live="polite">{money(value)}</span>
        </div>
      </div>
      {differs && (
        <>
          <Notice tone="warn">{money(Math.abs(round2(value - receiptValue)))} {value < receiptValue ? 'less' : 'more'} than the receipt. Audit is told when you save.</Notice>
          <label style={ui.field}>
            <span style={ui.fieldLabel}>What is different (required)</span>
            <input style={ui.input} value={note} onChange={e => setNote(e.target.value)} />
          </label>
        </>
      )}
      <SignOff name={sign.name} />
      {tried && problems.length > 0 && (
        <div role="alert" style={{ color: 'var(--color-error)', fontSize: 13, lineHeight: 1.5 }}>
          {problems.map(p => <div key={p}>{p}</div>)}
        </div>
      )}
      <button type="button" style={{ ...ui.primaryBtn, alignSelf: 'flex-start' }} onClick={save}>Authorise and record change received</button>
      {dialog}
    </div>
  );
}

function PaybackCard({ order, received, shop, onSave }: { order: ChangeOrder; received: CashCount; shop: CashShop; onSave: (c: CashCount, msg: string) => void }) {
  const receivedValue = countedOf(received).GBP ?? 0;
  const [value, setValue] = useState(String(receivedValue));
  const [bagNo, setBagNo] = useState('');
  const [slipNo, setSlipNo] = useState('');
  const sign: Signature = { name: personFor(shop.siteId).name };
  const [tried, setTried] = useState(false);
  const { ask, dialog } = usePasswordSignOff();
  const amount = round2(Number(value) || 0);

  const problems: string[] = [];
  if (amount <= 0) problems.push('Enter the notes going back.');
  if (!/^\d{5,}$/.test(bagNo)) problems.push('Enter the inner bag number from the bag seal.');
  if (!/^\d{4,}$/.test(slipNo)) problems.push('Enter the paying-in slip number.');

  const save = () => {
    setTried(true);
    if (problems.length) return;
    ask({
      action: 'Change payback',
      signers: [sign.name],
      onSigned: () => onSave({
        id: newId('count'), siteId: shop.siteId, when: cashNow().toISOString(), kind: 'payback', qty: {}, totals: { GBP: amount },
        countedBy: sign.name, managerSigned: true, orderId: order.id, bagNo, slipNo,
      }, `Change payback of ${money(amount)} banked in bag ${bagNo}. It goes with the next Loomis collection.`),
    });
  };

  return (
    <div style={ui.card}>
      <p style={{ margin: 0, fontSize: 14 }}>
        {money(receivedValue)} of change came in {whenLabel(received.when)}. Swap the coins into the tills for notes, then bank the notes as a change payback.
      </p>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <label style={{ ...ui.field, flex: '1 1 140px' }}>
          <span style={ui.fieldLabel}>Notes going back</span>
          <input style={ui.input} inputMode="decimal" value={value} onChange={e => setValue(e.target.value.replace(/[^\d.]/g, ''))} />
        </label>
        <label style={{ ...ui.field, flex: '1 1 140px' }}>
          <span style={ui.fieldLabel}>Inner bag number</span>
          <input style={ui.input} inputMode="numeric" placeholder="From the bag seal" value={bagNo} onChange={e => setBagNo(e.target.value.replace(/\D/g, ''))} />
        </label>
        <label style={{ ...ui.field, flex: '1 1 140px' }}>
          <span style={ui.fieldLabel}>Paying-in slip number</span>
          <input style={ui.input} inputMode="numeric" value={slipNo} onChange={e => setSlipNo(e.target.value.replace(/\D/g, ''))} />
        </label>
      </div>
      {amount > 0 && amount !== receivedValue && (
        <Notice tone="warn">{money(Math.abs(round2(amount - receivedValue)))} different from the change received. Finance checks paybacks against the Loomis debit every week.</Notice>
      )}
      <SignOff name={sign.name} />
      {tried && problems.length > 0 && (
        <div role="alert" style={{ color: 'var(--color-error)', fontSize: 13, lineHeight: 1.5 }}>
          {problems.map(p => <div key={p}>{p}</div>)}
        </div>
      )}
      <button type="button" style={{ ...ui.primaryBtn, alignSelf: 'flex-start' }} onClick={save}>Authorise and bank the payback</button>
      {dialog}
    </div>
  );
}
