'use client';

import { useState } from 'react';
import { cashNow } from '@/components/Pret/cashClock';
import * as ui from '../supportCentreUi';
import { money, round2, type CashShop } from '../cashFixtures';
import { countPlace, countedOf, newId, type CashCount } from '../cashStore';
import { whenLabel } from '../countStore';
import { usePaidOutReasons } from '../cashSetup';
import { ReceiptPhoto, ReceiptThumb } from './SlipField';

const SAFE = 'safe';

/** Cash taken from a till or the safe, typed in by the manager with a reason from the company's list. */
export default function AddPaidOut({ shop, me, entries, onAdd, label = 'Add a paid out' }: {
  shop: CashShop; me: string; entries: CashCount[]; onAdd: (c: CashCount) => void; label?: string;
}) {
  const [reasons] = usePaidOutReasons();
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [from, setFrom] = useState(shop.tills[0] ?? SAFE);
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState('');
  const [tried, setTried] = useState(false);
  const value = round2(Number(amount) || 0);
  const problems: string[] = [];
  if (value <= 0) problems.push('Enter the amount.');
  if (!reasons.includes(category)) problems.push('Choose what it was for.');
  if (category === 'Other' && note.trim().length < 4) problems.push('Add a note saying what it was for.');
  const add = () => {
    setTried(true);
    if (problems.length) return;
    onAdd({
      id: newId('move'), siteId: shop.siteId, when: cashNow().toISOString(), kind: 'paid-out', till: from === SAFE ? undefined : from,
      qty: {}, totals: { GBP: value }, category, reason: note.trim() || undefined, receiptPhoto: photo || undefined, countedBy: me,
    });
    setAmount('');
    setCategory('');
    setNote('');
    setPhoto('');
    setTried(false);
  };
  const field = { ...ui.input, minHeight: 44 };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {entries.length > 0 && (
        <ul className="row-list" style={ui.rowList}>
          {entries.map(c => (
            <li key={c.id} style={{ ...ui.listRow, alignItems: 'flex-start', gap: 10 }}>
              <ReceiptThumb src={c.receiptPhoto} />
              <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 }}>
                <span style={{ fontWeight: 600 }}>{c.category ?? 'Paid out'}{c.reason ? `. ${c.reason}` : ''}</span>
                <span style={ui.muted}>From {countPlace(c)}, {whenLabel(c.when)}, {c.countedBy}{c.receiptPhoto ? '. Receipt photo attached' : ''}</span>
              </span>
              <span style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{money(countedOf(c).GBP ?? 0)}</span>
            </li>
          ))}
        </ul>
      )}
      <div role="group" aria-label={label} style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <label style={{ ...ui.field, flex: '0 1 130px' }}>
          <span style={ui.fieldLabel}>Amount</span>
          <input style={field} inputMode="decimal" placeholder="0.00" value={amount} onChange={e => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
        </label>
        <label style={{ ...ui.field, flex: '1 1 180px' }}>
          <span style={ui.fieldLabel}>What for</span>
          <select style={field} value={category} onChange={e => setCategory(e.target.value)}>
            <option value="">Choose one</option>
            {reasons.map(r => <option key={r} value={r}>{r}</option>)}
          </select>
        </label>
        <label style={{ ...ui.field, flex: '0 1 150px' }}>
          <span style={ui.fieldLabel}>Taken from</span>
          <select style={field} value={from} onChange={e => setFrom(e.target.value)}>
            {shop.tills.map(t => <option key={t} value={t}>{t}</option>)}
            <option value={SAFE}>The safe</option>
          </select>
        </label>
        <label style={{ ...ui.field, flex: '1 1 180px' }}>
          <span style={ui.fieldLabel}>{category === 'Other' ? 'Note (required)' : 'Note (optional)'}</span>
          <input style={field} value={note} onChange={e => setNote(e.target.value)} />
        </label>
      </div>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <ReceiptPhoto value={photo} onChange={setPhoto} amount={value} what={category} />
        <button type="button" style={{ ...ui.primaryBtn, minHeight: 44 }} onClick={add}>Add paid out</button>
      </div>
      {tried && problems.length > 0 && (
        <div role="alert" style={{ color: 'var(--color-error)', fontSize: 13, lineHeight: 1.5 }}>{problems.map(p => <div key={p}>{p}</div>)}</div>
      )}
    </div>
  );
}
