'use client';

import { Fragment, useState, type ReactNode } from 'react';
import { cashNow } from '@/components/Pret/cashClock';
import { IdCard, ListChecks, Package, Receipt } from 'lucide-react';
import * as ui from '@/components/Pret/supportCentreUi';
import { useCashShop } from '@/components/Pret/cash/useCashShop';
import { NoShop, Notice, PersonSelect, SignOff, WitnessSelect, usePasswordSignOff, type Signature } from '@/components/Pret/cash/CashUi';
import {
  BAG_KIND_LABEL, COLLECTION_COMPANY, TENDER_LABEL, WEEKDAY, dayLabel, money, round2, type BagCheck, type Collection, type Tender,
} from '@/components/Pret/cashFixtures';
import { COLLECTION_WINDOW, allBags, allCollections, bagGbp, exposureFor, newId } from '@/components/Pret/cashStore';
import { whenLabel } from '@/components/Pret/countStore';
import { asDeposit, coveredDays, useDunkinCash, useOperatorCash, usePretProcess } from '@/components/Pret/cashOperators';
import SlipField, { SlipCell } from '@/components/Pret/cash/SlipField';
import { useReplaceBag } from '@/components/Pret/cash/ReplaceBag';

export default function CashCollectionPage() {
  const cash = useCashShop();
  const { shop, rules, me } = cash;
  const [unticked, setUnticked] = useState<Set<string>>(new Set());
  const [outerBag, setOuterBag] = useState('');
  const [collector, setCollector] = useState('');
  const [handedChoice, setHanded] = useState('');
  const [witnessText, setWitness] = useState('');
  const witness = witnessText.trim();
  const [tried, setTried] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [methodChoice, setMethod] = useState<'collector' | 'bank-run'>('collector');
  const [reference, setReference] = useState('');
  const [bankName, setBankName] = useState('');
  const [comment, setComment] = useState('');
  const [slip, setSlip] = useState('');
  const [checks, setChecks] = useState<Record<string, BagCheck>>({});
  const sign: Signature = { name: me.name };
  const { ask, dialog } = usePasswordSignOff();
  const pub = useOperatorCash();
  const dunkin = useDunkinCash();
  const pret = usePretProcess();
  const operators = pub || dunkin;
  const [replacedMsg, setReplacedMsg] = useState('');
  const takenNos = shop ? allBags(shop.siteId, cash.closes, cash.collections, cash.corrections, cashNow(), cash.counts).flatMap(b => [b.bagNo, b.shownBagNo]) : [];
  const { open: replaceBag, dialog: replaceDialog } = useReplaceBag({
    me: me.name,
    password: pret,
    taken: takenNos,
    onSave: corrs => {
      cash.setCorrections(prev => [...prev, ...corrs]);
      setReplacedMsg(`Bag ${corrs[0].from} replaced with ${corrs[0].to}. The old number stays on the record and Audit has been told.`);
    },
  });

  if (!shop) return <NoShop />;
  const method = dunkin ? 'bank-run' : pub ? methodChoice : 'collector';
  const bankRun = method === 'bank-run';
  const now = cashNow();
  const team = shop.team;
  const handedOverBy = pret ? sign.name : team.includes(handedChoice) ? handedChoice : team.includes(me.name) ? me.name : team[0];
  const exposure = exposureFor(shop.siteId, { ...cash, rules }, now);
  const bags = exposure.bags.filter(b => !dunkin || b.kind === 'takings').sort((a, b) => a.day - b.day || a.banking - b.banking);
  const picked = bags.filter(b => !unticked.has(b.bagNo));
  const pickedValue = round2(picked.reduce((s, b) => s + bagGbp(b), 0));
  const over = pickedValue > rules.maxOuterBag;
  const history = allCollections(shop.siteId, cash.collections).slice().reverse().map(c => (dunkin ? asDeposit(c) : c));
  const allShopBags = allBags(shop.siteId, cash.closes, cash.collections, cash.corrections, now);
  const saved = savedId ? cash.collections.find(c => c.id === savedId) : undefined;

  const problems: string[] = [];
  if (!picked.length) problems.push('Select at least one bag.');
  if (over && !bankRun) problems.push(`Over the ${money(rules.maxOuterBag)} outer bag limit.`);
  if (!bankRun && !/^OB-?\d{4,}$/i.test(outerBag.trim())) problems.push('Enter the outer bag number, for example OB-7731.');
  if (!bankRun && collector.trim().length < 2) problems.push("Enter the collector's name.");
  if (bankRun && bankName.trim().length < 3) problems.push('Enter the bank and branch.');
  if (bankRun && reference.trim().length < 4) problems.push('Enter the paying-in reference.');
  if (dunkin && !slip) problems.push('Add a photo of the paying-in slip.');
  if (pret) {
    const unchecked = picked.filter(b => !checks[b.bagNo]);
    if (unchecked.length) problems.push(`Check the number and total on ${unchecked.length === 1 ? `bag ${unchecked[0].shownBagNo}` : `${unchecked.length} bags`}.`);
    if (picked.some(b => checks[b.bagNo] && !checks[b.bagNo].matches && (checks[b.bagNo].note ?? '').trim().length < 4)) {
      problems.push('Say what is wrong with each bag that does not match.');
    }
    if (picked.some(b => checks[b.bagNo] && !checks[b.bagNo].matches && !checks[b.bagNo].photo)) problems.push('Add a photo of each bag that does not match.');
    if (!witness) problems.push('Choose who witnessed the handover.');
    if (witness.toLowerCase() === sign.name.toLowerCase()) problems.push('The witness must be someone other than the manager.');
  } else if (rules.dualConfirm && !witness) problems.push(bankRun ? 'Choose who checked the bags.' : 'Choose a witness.');
  const mismatched = picked.filter(b => checks[b.bagNo] && !checks[b.bagNo].matches);

  const save = () => {
    setTried(true);
    if (problems.length) return;
    if (pret) ask({ action: `${picked.length} ${picked.length === 1 ? 'bag' : 'bags'} to ${COLLECTION_COMPANY}`, signers: [sign.name], witness, onSigned: commit });
    else commit();
  };

  const commit = () => {
    const record: Collection = {
      id: newId('coll'),
      siteId: shop.siteId,
      when: now.toISOString(),
      company: bankRun ? bankName.trim() : COLLECTION_COMPANY,
      collector: bankRun ? handedOverBy : collector.trim(),
      outerBag: bankRun ? '' : outerBag.trim().toUpperCase(),
      bagNos: picked.map(b => b.bagNo),
      value: pickedValue,
      handedOverBy,
      witnessedBy: witness || undefined,
      ...(operators
        ? { method, reference: reference.trim() || undefined, bankName: bankRun ? bankName.trim() : undefined, comment: comment.trim() || undefined }
        : {}),
      ...(slip ? { slip } : {}),
      ...(pret ? { bagChecks: picked.map(b => checks[b.bagNo]), managerSigned: true } : {}),
    };
    cash.setCollections(prev => [...prev, record]);
    setSavedId(record.id);
    setTried(false);
    setOuterBag('');
    setCollector('');
    setReference('');
    setComment('');
    setSlip('');
    setUnticked(new Set());
    setChecks({});
    setWitness('');
  };
  const setCheck = (bagNo: string, patch: Partial<BagCheck>) =>
    setChecks(prev => ({ ...prev, [bagNo]: { ...(prev[bagNo] ?? { bagNo, matches: true }), ...patch } }));
  const activeBtn = { background: 'var(--color-accent-active)', color: 'var(--color-text-on-active)', border: '1px solid var(--color-accent-active)' };

  return (
    <div style={ui.page}>
      <div>
        <h1 style={ui.h1}>{dunkin ? 'Bank deposit' : 'Collection'}</h1>
      </div>

      {saved && (
        <Notice tone="good">
          {saved.method === 'bank-run'
            ? `${dunkin ? 'Deposit' : 'Bank run'} saved: ${saved.bagNos.length} ${saved.bagNos.length === 1 ? 'bag' : 'bags'}, ${money(saved.value)}, ${saved.bankName}, ref ${saved.reference}.`
            : `Collection saved: ${saved.bagNos.length} bags, ${money(saved.value)}, outer bag ${saved.outerBag}.`}
          {saved.bagChecks?.some(c => !c.matches) && ` ${saved.bagChecks.filter(c => !c.matches).length} bag did not match. Audit has the photo and will tell Finance.`}
        </Notice>
      )}
      {replacedMsg && <Notice tone="good">{replacedMsg}</Notice>}

      {pub && (
        <div role="radiogroup" aria-label="Method" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {([['collector', 'Cash collector'], ['bank-run', 'Bank run']] as const).map(([id, label]) => (
            <button key={id} type="button" role="radio" aria-checked={method === id} onClick={() => setMethod(id)} style={{ ...ui.ghostBtn, ...(method === id ? activeBtn : {}) }}>
              {label}
            </button>
          ))}
        </div>
      )}

      {!bankRun && <section aria-labelledby="instr-h" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'baseline' }}>
          <h2 id="instr-h" style={ui.h2}>Handover checks</h2>
          <span style={ui.muted}>Collected {rules.collectionDays.map(d => WEEKDAY[d]).join(' and ')}, {COLLECTION_WINDOW}</span>
        </div>
        <ol style={{
          ...ui.card, padding: 0, margin: 0, listStyle: 'none', overflow: 'hidden', display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 1, background: 'var(--color-border-subtle)',
        }}>
          {(pret ? [
            { Icon: ListChecks, title: 'Check every inner bag' },
            { Icon: Package, title: 'Seal the outer bag' },
            { Icon: IdCard, title: 'Check their ID, get a receipt' },
          ] : [
            { Icon: IdCard, title: 'Check their ID', detail: `Their ${COLLECTION_COMPANY} badge.` },
            { Icon: Package, title: 'Seal in front of them', detail: <>All inner bags, charity too, in one outer bag. <strong>Max {money(rules.maxOuterBag)}.</strong></> },
            { Icon: Receipt, title: 'Get a receipt', detail: 'It must show the outer bag number.' },
          ] as { Icon: typeof IdCard; title: string; detail?: ReactNode }[]).map(({ Icon, title, detail }, i) => (
            <li key={title} style={{ background: '#ffffff', padding: '14px 18px', display: 'flex', gap: 12, alignItems: detail ? 'flex-start' : 'center' }}>
              <span aria-hidden style={{ width: 36, height: 36, borderRadius: 999, background: 'var(--color-bg-hover)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                <Icon size={18} />
              </span>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ fontSize: 14, fontWeight: 700 }}>{i + 1}. {title}</span>
                {detail && <span style={{ fontSize: 13, lineHeight: 1.45, color: 'var(--color-text-secondary)' }}>{detail}</span>}
              </span>
            </li>
          ))}
        </ol>
      </section>}

      <section style={ui.card} aria-labelledby="bags-h">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'baseline' }}>
          <h2 id="bags-h" style={ui.h2}>{dunkin ? 'Waiting to be banked' : 'Bags in the safe'}</h2>
          <span style={ui.muted}>{picked.length} of {bags.length} selected, {money(pickedValue)}</span>
        </div>
        {bags.length === 0 ? (
          <p style={ui.muted}>{dunkin ? 'Nothing waiting. End of day records the deposit when you bank the same day.' : 'No bags in the safe.'}</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={ui.table}>
              <thead>
                <tr>
                  <th style={ui.th}><span className="sr-only">Going with the collector</span></th>
                  <th style={ui.th}>{dunkin ? 'End of day' : 'Banked'}</th>
                  {!dunkin && <th style={ui.th}>Banking</th>}
                  <th style={ui.th}>{dunkin ? 'Bag number' : 'Inner bag'}</th>
                  {pret && <th style={ui.th}>Paying-in slip</th>}
                  <th style={ui.thNum}>Value</th>
                  {pret && <th style={ui.th}>Number and total on the bag</th>}
                  <th style={ui.th}><span className="sr-only">Replace</span></th>
                </tr>
              </thead>
              <tbody>
                {bags.map(b => {
                  const on = !unticked.has(b.bagNo);
                  const age = -b.day;
                  const check = checks[b.bagNo];
                  return (
                    <Fragment key={b.bagNo}>
                    <tr>
                      <td style={ui.td}>
                        <input
                          type="checkbox"
                          checked={on}
                          aria-label={`Bag ${b.shownBagNo} goes ${bankRun ? 'in this deposit' : 'with the collector'}`}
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
                        {age >= 3 && !dunkin && <span style={{ ...ui.pill('warn'), marginLeft: 6 }}>{age} days</span>}
                      </td>
                      {!dunkin && (
                        <td style={ui.td}>
                          {pret ? `${BAG_KIND_LABEL[b.kind]}${b.till ? `, ${b.till}` : ''}` : b.kind === 'charity' ? 'Charity' : b.banking === 1 ? 'First' : 'Second'}
                        </td>
                      )}
                      <td style={ui.td}>
                        {b.shownBagNo}
                        {b.replaced && <div style={ui.muted}>Replaced, was <s>{b.replaced.from}</s></div>}
                      </td>
                      {pret && <td style={ui.td}>{b.shownSlipNo ?? <span style={ui.muted}>None</span>}</td>}
                      <td style={ui.tdNum}>
                        {money(b.value)}
                        {b.foreign && (Object.keys(b.foreign) as Tender[]).map(t => (
                          <div key={t} style={ui.muted}>{TENDER_LABEL[t]} {money(b.foreign?.[t] ?? 0, t)}</div>
                        ))}
                      </td>
                      {pret && (
                        <td style={ui.td}>
                          {on ? (
                            <div role="radiogroup" aria-label={`Bag ${b.shownBagNo} number and total`} style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              {([[true, 'Matches'], [false, 'Does not match']] as const).map(([v, label]) => (
                                <button key={label} type="button" role="radio" aria-checked={check?.matches === v}
                                  onClick={() => setCheck(b.bagNo, { matches: v })}
                                  style={{ ...ui.ghostBtn, ...(check?.matches === v ? activeBtn : {}) }}>
                                  {label}
                                </button>
                              ))}
                            </div>
                          ) : <span style={ui.muted}>Not going</span>}
                        </td>
                      )}
                      <td style={ui.td}>
                        <button type="button" style={ui.textBtn} aria-label={`Replace bag ${b.shownBagNo}`}
                          onClick={() => { setReplacedMsg(''); replaceBag(b.target); }}>
                          Replace bag
                        </button>
                      </td>
                    </tr>
                    {pret && on && check && !check.matches && (
                      <tr>
                        <td colSpan={8} style={{ ...ui.td, background: 'var(--color-bg-surface)' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            <label style={ui.field}>
                              <span style={ui.fieldLabel}>What is wrong with bag {b.shownBagNo}</span>
                              <input style={ui.input} value={check.note ?? ''} placeholder="For example, the total on the bag is £20 less"
                                onChange={e => setCheck(b.bagNo, { note: e.target.value })} />
                            </label>
                            <SlipField id={`photo-${b.bagNo}`} label="Photo of the bag" value={check.photo ?? ''} onChange={photo => setCheck(b.bagNo, { photo })}
                              amount={b.value} reference={`Bag ${b.shownBagNo}`} shop={shop.name} required />                          </div>
                        </td>
                      </tr>
                    )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {over && !bankRun && (
          <Notice tone="warn">
            {money(pickedValue)} is over the {money(rules.maxOuterBag)} outer bag limit. Deselect the newest bags for the next collection.
          </Notice>
        )}

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {bankRun ? (
            <label style={{ ...ui.field, flex: '1 1 180px' }}>
              <span style={ui.fieldLabel}>Bank and branch</span>
              <input style={ui.input} value={bankName} placeholder={dunkin ? 'Barclays, Camden' : 'Barclays, Bury St Edmunds'} onChange={e => setBankName(e.target.value)} />
            </label>
          ) : (
            <>
              <label style={{ ...ui.field, flex: '1 1 180px' }}>
                <span style={ui.fieldLabel}>Outer bag number</span>
                <input style={ui.input} value={outerBag} placeholder="OB-7731" onChange={e => setOuterBag(e.target.value)} />
              </label>
              <label style={{ ...ui.field, flex: '1 1 180px' }}>
                <span style={ui.fieldLabel}>Collector&apos;s name</span>
                <input style={ui.input} value={collector} onChange={e => setCollector(e.target.value)} />
              </label>
            </>
          )}
          {operators && (
            <label style={{ ...ui.field, flex: '1 1 180px' }}>
              <span style={ui.fieldLabel}>{bankRun ? 'Paying-in reference' : 'Receipt reference (optional)'}</span>
              <input style={ui.input} value={reference} placeholder={dunkin ? 'From the slip' : 'HCS 16.11.26 - 4798664'} onChange={e => setReference(e.target.value)} />
            </label>
          )}
          {!pret && (
            <>
              <div style={{ flex: '1 1 180px' }}>
                <PersonSelect id="handed" label={dunkin ? 'Deposited by' : bankRun ? 'Taken by' : 'Handed over by'} value={handedOverBy} onChange={setHanded} people={team} />
              </div>
              <div style={{ flex: '1 1 180px' }}>
                <PersonSelect
                  id="witness"
                  label={`${dunkin ? 'Checked by' : bankRun ? 'Bags checked by' : 'Witnessed by'} ${rules.dualConfirm ? '(required)' : '(optional)'}`}
                  value={witnessText}
                  onChange={setWitness}
                  people={team.filter(p => p !== handedOverBy)}
                  allowNone
                />
              </div>
            </>
          )}
        </div>
        {pret && mismatched.length > 0 && (
          <Notice tone="warn">
            {mismatched.length} {mismatched.length === 1 ? 'bag does' : 'bags do'} not match. {mismatched.length === 1 ? 'It goes' : 'They go'} with {COLLECTION_COMPANY} and Audit gets the photo.
          </Notice>
        )}
        {pret && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 180px' }}>
              <SignOff name={sign.name} />
            </div>
            <div style={{ flex: '1 1 180px' }}>
              <WitnessSelect id="witness" label="Witness, at the handover" value={witnessText} onChange={setWitness} people={team.filter(p => p !== sign.name)} />
            </div>
          </div>
        )}
        {dunkin && bags.length > 0 && (
          <SlipField id="deposit-slip" value={slip} onChange={setSlip} amount={pickedValue} reference={reference} shop={shop.name} required />
        )}
        {operators && (
          <label style={ui.field}>
            <span style={ui.fieldLabel}>Comment (optional)</span>
            <input style={ui.input} value={comment} onChange={e => setComment(e.target.value)} />
          </label>
        )}
        {tried && problems.length > 0 && (
          <div role="alert" style={{ color: 'var(--color-error)', fontSize: 13, lineHeight: 1.5 }}>
            {problems.map(p => <div key={p}>{p}</div>)}
          </div>
        )}
        <button type="button" style={{ ...ui.primaryBtn, alignSelf: 'flex-start' }} onClick={save} disabled={!bags.length}>
          {dunkin ? 'Record deposit' : bankRun ? 'Record bank run' : 'Record collection'}
        </button>
      </section>

      <section style={ui.card} aria-labelledby="past-h">
        <h2 id="past-h" style={ui.h2}>{dunkin ? 'Past deposits' : 'Past collections'}</h2>
        <div style={{ overflowX: 'auto' }} tabIndex={0} role="region" aria-labelledby="past-h">
          <table style={ui.table}>
            <thead>
              <tr>
                <th style={ui.th}>When</th>
                <th style={ui.th}>{dunkin ? 'Reference' : 'Outer bag'}</th>
                {dunkin ? <th style={ui.th}>Covers</th> : <th style={ui.thNum}>Inner bags</th>}
                <th style={ui.thNum}>Value</th>
                <th style={ui.th}>{dunkin ? 'Bank' : 'Collector'}</th>
                <th style={ui.th}>{dunkin ? 'Deposited by' : 'Handed over by'}</th>
                {dunkin && <th style={ui.th}>Slip</th>}
              </tr>
            </thead>
            <tbody>
              {history.map(c => (
                <tr key={c.id}>
                  <td style={ui.td}>{whenLabel(c.when)}</td>
                  <td style={ui.td}>
                    {dunkin ? c.reference ?? <span style={ui.muted}>None</span> : (
                      <>
                        {c.method === 'bank-run' ? 'Bank run' : c.outerBag}
                        {c.reference && <div style={ui.muted}>Ref {c.reference}</div>}
                      </>
                    )}
                  </td>
                  {dunkin ? <td style={ui.td}>{coveredDays(c, allShopBags, now)}</td> : <td style={ui.tdNum}>{c.bagNos.length}</td>}
                  <td style={ui.tdNum}>{money(c.value)}</td>
                  <td style={ui.td}>
                    {c.method === 'bank-run' ? c.company : `${c.collector}, ${c.company}`}
                    {c.comment && <div style={ui.muted}>{c.comment}</div>}
                  </td>
                  <td style={ui.td}>
                    {c.handedOverBy}
                    {c.witnessedBy && <div style={ui.muted}>{dunkin ? 'Checked by' : 'Witness:'} {c.witnessedBy}</div>}
                    {c.bagChecks?.some(x => !x.matches) && (
                      <div><span style={ui.pill('warn')}>{c.bagChecks.filter(x => !x.matches).length} bag did not match, sent to Audit</span></div>
                    )}
                  </td>
                  {dunkin && <td style={ui.td}><SlipCell c={c} /></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {dialog}
      {replaceDialog}
    </div>
  );
}
