'use client';

import { useState } from 'react';
import * as ui from '@/components/Pret/supportCentreUi';
import { useCashShop } from '@/components/Pret/cash/useCashShop';
import { NoShop, Notice, PersonSelect } from '@/components/Pret/cash/CashUi';
import {
  COLLECTION_COMPANY, TENDER_LABEL, WEEKDAY, dayLabel, money, round2, type Collection, type Tender,
} from '@/components/Pret/cashFixtures';
import { COLLECTION_WINDOW, allCollections, bagGbp, exposureFor, newId } from '@/components/Pret/cashStore';
import { whenLabel } from '@/components/Pret/countStore';

export default function CashCollectionPage() {
  const cash = useCashShop();
  const { shop, rules, me } = cash;
  const [unticked, setUnticked] = useState<Set<string>>(new Set());
  const [outerBag, setOuterBag] = useState('');
  const [collector, setCollector] = useState('');
  const [handedChoice, setHanded] = useState('');
  const [witness, setWitness] = useState('');
  const [tried, setTried] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);

  if (!shop) return <NoShop />;
  const now = new Date();
  const team = shop.team;
  const handedOverBy = team.includes(handedChoice) ? handedChoice : team.includes(me.name) ? me.name : team[0];
  const exposure = exposureFor(shop.siteId, { ...cash, rules }, now);
  const bags = [...exposure.bags].sort((a, b) => a.day - b.day || a.banking - b.banking);
  const picked = bags.filter(b => !unticked.has(b.bagNo));
  const pickedValue = round2(picked.reduce((s, b) => s + bagGbp(b), 0));
  const over = pickedValue > rules.maxOuterBag;
  const history = allCollections(shop.siteId, cash.collections).slice().reverse();
  const saved = savedId ? cash.collections.find(c => c.id === savedId) : undefined;

  const problems: string[] = [];
  if (!picked.length) problems.push('Tick the bags the collector is taking.');
  if (over) problems.push(`The ticked bags come to ${money(pickedValue)}, over the ${money(rules.maxOuterBag)} limit for one outer bag. Untick the newest bags; they go next time.`);
  if (!/^OB-?\d{4,}$/i.test(outerBag.trim())) problems.push('Enter the outer bag number, for example OB-7731.');
  if (collector.trim().length < 2) problems.push("Enter the collector's name from their ID card.");
  if (rules.dualConfirm && !witness) problems.push('Choose who witnessed the handover.');

  const save = () => {
    setTried(true);
    if (problems.length) return;
    const record: Collection = {
      id: newId('coll'),
      siteId: shop.siteId,
      when: now.toISOString(),
      company: COLLECTION_COMPANY,
      collector: collector.trim(),
      outerBag: outerBag.trim().toUpperCase(),
      bagNos: picked.map(b => b.bagNo),
      value: pickedValue,
      handedOverBy,
      witnessedBy: witness || undefined,
    };
    cash.setCollections(prev => [...prev, record]);
    setSavedId(record.id);
    setTried(false);
    setOuterBag('');
    setCollector('');
    setUnticked(new Set());
  };

  return (
    <div style={ui.page}>
      <div>
        <h1 style={ui.h1}>Collection</h1>
        <p style={ui.lede}>
          The collector takes the sealed inner bags from the safe in one outer bag. Tick the bags going, add the outer bag number and the
          collector&apos;s name, and both of you have a record of what left the shop.
        </p>
      </div>

      {saved && (
        <Notice tone="good">
          Collected: {saved.bagNos.length} bags worth {money(saved.value)} in outer bag {saved.outerBag}, handed to {saved.collector} by {saved.handedOverBy}.
        </Notice>
      )}

      <section style={ui.card} aria-labelledby="instr-h">
        <h2 id="instr-h" style={ui.h2}>Before you hand over</h2>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.7, color: 'var(--color-text-primary)' }}>
          <li>Check the collector&apos;s ID card and that they are from {COLLECTION_COMPANY}.</li>
          <li>Put the ticked inner bags, charity bags included, into one outer bag and seal it in front of them.</li>
          <li>No more than {money(rules.maxOuterBag)} in one outer bag.</li>
          <li>Get their receipt with the outer bag number on it.</li>
        </ul>
        <p style={ui.muted}>
          Collection days: {rules.collectionDays.map(d => WEEKDAY[d]).join(', ')}, {COLLECTION_WINDOW}. Set by the Support Centre.
        </p>
      </section>

      <section style={ui.card} aria-labelledby="bags-h">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'baseline' }}>
          <h2 id="bags-h" style={ui.h2}>Bags in the safe</h2>
          <span style={ui.muted}>{picked.length} of {bags.length} ticked, {money(pickedValue)}</span>
        </div>
        {bags.length === 0 ? (
          <p style={ui.muted}>No bags waiting. Close the day to bank today&apos;s takings.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={ui.table}>
              <thead>
                <tr>
                  <th style={ui.th}><span className="sr-only">Going with the collector</span></th>
                  <th style={ui.th}>Banked</th>
                  <th style={ui.th}>Banking</th>
                  <th style={ui.th}>Inner bag</th>
                  <th style={ui.thNum}>Value</th>
                </tr>
              </thead>
              <tbody>
                {bags.map(b => {
                  const on = !unticked.has(b.bagNo);
                  const age = -b.day;
                  return (
                    <tr key={b.bagNo}>
                      <td style={ui.td}>
                        <input
                          type="checkbox"
                          checked={on}
                          aria-label={`Bag ${b.shownBagNo} goes with the collector`}
                          style={{ width: 18, height: 18 }}
                          onChange={() => setUnticked(prev => {
                            const next = new Set(prev);
                            if (next.has(b.bagNo)) next.delete(b.bagNo); else next.add(b.bagNo);
                            return next;
                          })}
                        />
                      </td>
                      <td style={ui.td}>
                        {dayLabel(b.day, now)}
                        {age >= 3 && <span style={{ ...ui.pill('bad'), marginLeft: 6 }}>{age} days in the safe</span>}
                      </td>
                      <td style={ui.td}>{b.kind === 'charity' ? 'Charity' : b.banking === 1 ? 'First banking' : 'Second banking'}</td>
                      <td style={ui.td}>{b.shownBagNo}</td>
                      <td style={ui.tdNum}>
                        {money(b.value)}
                        {b.foreign && (Object.keys(b.foreign) as Tender[]).map(t => (
                          <div key={t} style={ui.muted}>{TENDER_LABEL[t]} {money(b.foreign?.[t] ?? 0, t)}</div>
                        ))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {over && (
          <Notice tone="bad">
            {money(pickedValue)} is over the {money(rules.maxOuterBag)} limit for one outer bag. Untick the newest bags and they wait for the next collection.
          </Notice>
        )}

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <label style={{ ...ui.field, flex: '1 1 180px' }}>
            <span style={ui.fieldLabel}>Outer bag number</span>
            <input style={ui.input} value={outerBag} placeholder="OB-7731" onChange={e => setOuterBag(e.target.value)} />
          </label>
          <label style={{ ...ui.field, flex: '1 1 180px' }}>
            <span style={ui.fieldLabel}>Collector&apos;s name</span>
            <input style={ui.input} value={collector} onChange={e => setCollector(e.target.value)} />
          </label>
          <div style={{ flex: '1 1 180px' }}><PersonSelect id="handed" label="Handed over by" value={handedOverBy} onChange={setHanded} people={team} /></div>
          <div style={{ flex: '1 1 180px' }}>
            <PersonSelect id="witness" label={rules.dualConfirm ? 'Witnessed by (required)' : 'Witnessed by (optional)'} value={witness} onChange={setWitness} people={team.filter(p => p !== handedOverBy)} allowNone />
          </div>
        </div>
        {tried && problems.length > 0 && (
          <div role="alert" style={{ color: 'var(--color-error)', fontSize: 13, lineHeight: 1.5 }}>
            {problems.map(p => <div key={p}>{p}</div>)}
          </div>
        )}
        <button type="button" style={{ ...ui.primaryBtn, alignSelf: 'flex-start' }} onClick={save} disabled={!bags.length}>
          Record collection
        </button>
      </section>

      <section style={ui.card} aria-labelledby="past-h">
        <h2 id="past-h" style={ui.h2}>Past collections</h2>
        <div style={{ overflowX: 'auto' }}>
          <table style={ui.table}>
            <thead>
              <tr>
                <th style={ui.th}>When</th>
                <th style={ui.th}>Outer bag</th>
                <th style={ui.thNum}>Inner bags</th>
                <th style={ui.thNum}>Value</th>
                <th style={ui.th}>Collector</th>
                <th style={ui.th}>Handed over by, witnessed by</th>
              </tr>
            </thead>
            <tbody>
              {history.map(c => (
                <tr key={c.id}>
                  <td style={ui.td}>{whenLabel(c.when)}</td>
                  <td style={ui.td}>{c.outerBag}</td>
                  <td style={ui.tdNum}>{c.bagNos.length}</td>
                  <td style={ui.tdNum}>{money(c.value)}</td>
                  <td style={ui.td}>{c.collector}, {c.company}</td>
                  <td style={ui.td}>{c.handedOverBy}{c.witnessedBy ? `, ${c.witnessedBy}` : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
