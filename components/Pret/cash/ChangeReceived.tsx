'use client';

import Link from 'next/link';
import { cashNow } from '@/components/Pret/cashClock';
import { useState, type CSSProperties } from 'react';
import { Minus, Plus } from 'lucide-react';
import * as ui from '../supportCentreUi';
import { useCashShop } from './useCashShop';
import { Notice, SignOff, usePasswordSignOff, type Signature } from './CashUi';
import { DENOMS, money, round2, type CashShop } from '../cashFixtures';
import { CHANGE_BAGS, countedOf, newId, type CashCount, type ChangeOrder } from '../cashStore';
import { whenLabel } from '../countStore';
import { personFor } from '../people';
import { usePretProcess } from '../cashOperators';
import { useSetupValue } from '../cashSetup';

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

/**
 * Change is ordered outside Edify. Edify records what arrives, counted by sealed bag against
 * the receipt. Pret also banks a payback for it, in notes, for Loomis.
 */
export default function ChangeReceived() {
  const cash = useCashShop();
  const { shop } = cash;
  const pret = usePretProcess();
  const [pinSetting] = useSetupValue('pin-sign-off');
  const [notice, setNotice] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);
  if (!shop) return null;

  const mine = cash.changeOrders.filter(o => o.siteId === shop.siteId);
  const receivedCount = (o: ChangeOrder) => cash.counts.find(c => c.kind === 'change-in' && c.orderId === o.id);
  const paybackCount = (o: ChangeOrder) => cash.counts.find(c => c.kind === 'payback' && c.orderId === o.id);
  const toPayBack = pret ? mine.filter(o => receivedCount(o) && !paybackCount(o)) : [];

  return (
    <div style={ui.page}>
      <div>
        <Link href="/cash/today" style={{ ...ui.muted, textDecoration: 'none' }}>← Cash today</Link>
        <h1 style={{ ...ui.h1, marginTop: 6 }}>Change</h1>
      </div>
      <p style={{ ...ui.muted, margin: 0, maxWidth: 720 }}>
        {pret ? 'Order change in the Loomis portal as usual. When it arrives, record it here, then bank the payback.' : 'Order change from your supplier as usual. When it arrives, record what came here.'}
      </p>
      {notice && <Notice tone="good">{notice}</Notice>}

      <ReceiveCard key={formKey} shop={shop} pret={pret} pin={pinSetting === 'on'} onSave={(order, count, msg) => {
        cash.setChangeOrders(prev => [...prev, order]);
        cash.setCounts(prev => [...prev, count]);
        setFormKey(k => k + 1);
        setNotice(msg);
      }} />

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

      <Link href="/cash/history?view=change" style={{ alignSelf: 'flex-start', color: 'var(--color-text-primary)', fontWeight: 600, fontSize: 14, minHeight: 44, display: 'inline-flex', alignItems: 'center' }}>
        Past change is in History
      </Link>
    </div>
  );
}

function ReceiveCard({ shop, pret, pin, onSave }: { shop: CashShop; pret: boolean; pin: boolean; onSave: (o: ChangeOrder, c: CashCount, msg: string) => void }) {
  const [bags, setBags] = useState<Record<string, string>>({});
  const [receipt, setReceipt] = useState('');
  const [note, setNote] = useState('');
  const [outerBag, setOuterBag] = useState('');
  const [innerBag, setInnerBag] = useState('');
  const sign: Signature = { name: personFor(shop.siteId).name };
  const [tried, setTried] = useState(false);
  const { ask, dialog } = usePasswordSignOff();
  const now = cashNow();
  const counted = Object.fromEntries(CHANGE_BAGS.map(b => [b.id, Math.max(0, Math.floor(Number(bags[b.id]) || 0))]));
  const value = bagsValue(counted);
  const receiptValue = round2(Number(receipt) || 0);
  const differs = value > 0 && receiptValue > 0 && value !== receiptValue;

  const problems: string[] = [];
  if (pret && outerBag.trim().length < 4) problems.push('Enter the outer bag number.');
  if (pret && innerBag.trim().length < 4) problems.push('Enter the inner bag number.');
  if (value <= 0) problems.push('Count the sealed bags that arrived.');
  if (receiptValue <= 0) problems.push(`Enter the total on the ${pret ? 'Loomis receipt' : 'delivery note'}.`);
  if (differs && note.trim().length < 4) problems.push('Say what is different from the receipt. Audit is told.');

  const save = () => {
    setTried(true);
    if (problems.length) return;
    if (pin) ask({ action: 'Change received', signers: [sign.name], onSigned: record });
    else record();
  };

  const record = () => {
    const when = now.toISOString();
    const order: ChangeOrder = {
      id: newId('chg'), siteId: shop.siteId, when, by: sign.name, deliverOn: when, receivedAt: when, receivedBy: sign.name,
      bags: Object.fromEntries(Object.entries(counted).filter(([, n]) => n > 0)), note: note.trim() || undefined,
      outerBag: outerBag.trim().toUpperCase() || undefined, innerBag: innerBag.trim() || undefined,
    };
    onSave(order, {
      id: newId('count'), siteId: shop.siteId, when, kind: 'change-in', qty: { GBP: bagsToQty(counted) },
      countedBy: sign.name, managerSigned: pin || undefined, orderId: order.id, receipt: receiptValue, reason: note.trim() || undefined,
    }, `${money(value)} of change received${differs ? ` against a receipt for ${money(receiptValue)}. Audit is told` : ''}. ${pret ? `The safe expects ${money(value)} more until the payback is banked.` : `The safe expects ${money(value)} more.`}`);
  };

  return (
    <section style={{ ...ui.card, maxWidth: 720, gap: 16 }} aria-labelledby="received-h">
      <h2 id="received-h" style={H2}>Change received</h2>
      <p style={{ ...ui.muted, margin: 0 }}>Count the sealed bags in the office, then check the total against the {pret ? 'Loomis receipt' : 'delivery note'}. Don&apos;t open the bags.</p>
      {pret && <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <label style={{ ...ui.field, flex: '1 1 160px' }}>
          <span style={ui.fieldLabel}>Outer bag number</span>
          <input style={ui.input} autoComplete="off" value={outerBag} aria-invalid={tried && outerBag.trim().length < 4} onChange={e => setOuterBag(e.target.value)} />
        </label>
        <label style={{ ...ui.field, flex: '1 1 160px' }}>
          <span style={ui.fieldLabel}>Inner bag number</span>
          <input style={ui.input} autoComplete="off" value={innerBag} aria-invalid={tried && innerBag.trim().length < 4} onChange={e => setInnerBag(e.target.value)} />
        </label>
      </div>}
      {[{ title: 'Notes', group: CHANGE_BAGS.filter(b => b.id.startsWith('n')) }, { title: 'Coins', group: CHANGE_BAGS.filter(b => b.id.startsWith('c')) }].map(({ title, group }) => (
        <div key={title}>
          <h3 style={GROUP_H}>{title}</h3>
          <ul style={LIST}>
            {group.map(b => (
              <ChangeRow key={b.id} bag={b} sub={bagDetail(b)} amount={counted[b.id] * b.bagValue}
                value={bags[b.id] ?? ''} onChange={v => setBags(prev => ({ ...prev, [b.id]: v }))} />
            ))}
          </ul>
        </div>
      ))}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <label style={{ ...ui.field, flex: '1 1 160px' }}>
          <span style={ui.fieldLabel}>{pret ? 'Total on the Loomis receipt' : 'Total on the delivery note'}</span>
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
      <button type="button" style={{ ...ui.primaryBtn, alignSelf: 'flex-start' }} onClick={save}>{pin ? 'Authorise and record change received' : 'Record change received'}</button>
      {dialog}
    </section>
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
