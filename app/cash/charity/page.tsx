'use client';

import Link from 'next/link';
import { cashNow } from '@/components/Pret/cashClock';
import { useState } from 'react';
import * as ui from '@/components/Pret/supportCentreUi';
import { useCashShop } from '@/components/Pret/cash/useCashShop';
import { NoShop, Notice, SignOff, usePasswordSignOff, type Signature } from '@/components/Pret/cash/CashUi';
import { CHARITY_NAME, dayLabel, dayPhrase, lastCharityDay, money, round2 } from '@/components/Pret/cashFixtures';
import { allBags, dayOf, newId, timeOf } from '@/components/Pret/cashStore';

/** The charity box, banked every two weeks in a coin-only bag with its own paying-in slip. */
export default function CashCharityPage() {
  const cash = useCashShop();
  const { shop, rules } = cash;
  const [bagNo, setBagNo] = useState('');
  const [slipNo, setSlipNo] = useState('');
  const [valueText, setValueText] = useState('');
  const sign: Signature = { name: cash.me.name };
  const [tried, setTried] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const { ask, dialog } = usePasswordSignOff();

  if (!shop) return <NoShop />;
  const now = cashNow();
  const past = allBags(shop.siteId, cash.closes, cash.collections, cash.corrections, now, cash.counts).filter(b => b.kind === 'charity').reverse();
  const last = Math.max(lastCharityDay(shop.siteId), ...past.map(b => b.day));
  const due = last + rules.charityEveryDays;
  const doneToday = past.some(b => b.day === 0);

  const value = round2(Number(valueText) || 0);
  const problems: string[] = [];
  if (value <= 0) problems.push('Enter the total value of the bagged coins.');
  if (!/^\d{5,}$/.test(bagNo)) problems.push('Enter the coin-only bag number from the bag seal.');
  if (!/^\d{4,}$/.test(slipNo)) problems.push('Enter the paying-in slip number.');
  const save = () => {
    setTried(true);
    if (problems.length) return;
    ask({ action: 'Charity banking', signers: [sign.name], onSigned: commit });
  };

  const commit = () => {
    cash.setCounts(prev => [...prev, {
      id: newId('count'), siteId: shop.siteId, when: now.toISOString(), kind: 'charity', qty: {}, totals: { GBP: value },
      countedBy: sign.name, managerSigned: true, bagNo, slipNo, category: CHARITY_NAME,
    }]);
    setSaved(`Charity box of ${money(value)} banked in bag ${bagNo}, slip ${slipNo}. It goes in the safe for Loomis.`);
    setBagNo('');
    setSlipNo('');
    setValueText('');
    setTried(false);
  };

  return (
    <div style={ui.page}>
      <div>
        <Link href="/cash/today" style={{ ...ui.muted, textDecoration: 'none' }}>← Cash today</Link>
        <h1 style={{ ...ui.h1, marginTop: 6 }}>Charity banking</h1>
      </div>
      {saved && <Notice tone="good">{saved}</Notice>}

      <section style={ui.card} aria-labelledby="charity-h">
        <h2 id="charity-h" style={ui.h2}>{CHARITY_NAME} box</h2>
        <p style={ui.muted}>
          Every {rules.charityEveryDays} days. Last banked {dayPhrase(last, now)}.{' '}
          {doneToday ? 'Done today.' : due <= 0 ? 'Due now.' : `Next due ${dayPhrase(due, now)}.`}
        </p>
        <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6 }}>
          Record it below as a charity paid in, with the bagged coins as one total. You don&apos;t count them coin by coin; the bank counts them too.
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <label style={{ ...ui.field, flex: '1 1 160px' }}>
            <span style={ui.fieldLabel}>Coin-only bag number</span>
            <input style={ui.input} inputMode="numeric" placeholder="From the bag seal" value={bagNo} onChange={e => setBagNo(e.target.value.replace(/\D/g, ''))} />
          </label>
          <label style={{ ...ui.field, flex: '1 1 160px' }}>
            <span style={ui.fieldLabel}>Paying-in slip number</span>
            <input style={ui.input} inputMode="numeric" value={slipNo} onChange={e => setSlipNo(e.target.value.replace(/\D/g, ''))} />
          </label>
          <label style={{ ...ui.field, flex: '1 1 160px' }}>
            <span style={ui.fieldLabel}>Bagged coin, total value</span>
            <input
              style={{ ...ui.input, fontVariantNumeric: 'tabular-nums' }}
              inputMode="decimal"
              placeholder="£"
              value={valueText}
              onChange={e => setValueText(e.target.value.replace(/[^\d.]/g, ''))}
            />
          </label>
        </div>
        <SignOff name={sign.name} />
        {tried && problems.length > 0 && (
          <div role="alert" style={{ color: 'var(--color-error)', fontSize: 13, lineHeight: 1.5 }}>
            {problems.map(p => <div key={p}>{p}</div>)}
          </div>
        )}
        <button type="button" style={{ ...ui.primaryBtn, alignSelf: 'flex-start' }} onClick={save}>Authorise and bank the charity box</button>
      </section>

      <section style={ui.card} aria-labelledby="past-h">
        <h2 id="past-h" style={ui.h2}>Past charity bankings</h2>
        {past.length === 0 ? <p style={ui.muted}>None in the last two weeks.</p> : (
          <ul className="row-list" style={ui.rowList}>
            {past.map(b => {
              const count = cash.counts.find(c => c.id === b.closeId);
              return (
                <li key={b.bagNo} style={ui.listRow}>
                  <span>
                    {dayLabel(b.day, now)}{count ? ` ${timeOf(count.when)}` : ''}: bag {b.shownBagNo}{b.slipNo ? `, slip ${b.slipNo}` : ''}
                    <span style={{ ...ui.muted, display: 'block' }}>{b.collectedBy ? `Collected ${dayPhrase(dayOf(b.collectedBy.when, now), now)}` : 'In the safe'}</span>
                  </span>
                  <span style={{ fontVariantNumeric: 'tabular-nums' }}>{money(b.value)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {dialog}
    </div>
  );
}
