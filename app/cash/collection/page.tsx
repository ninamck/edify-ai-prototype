'use client';

import Link from 'next/link';
import { Fragment, useState, type ReactNode } from 'react';
import { cashNow } from '@/components/Pret/cashClock';
import { Check } from 'lucide-react';
import * as ui from '@/components/Pret/supportCentreUi';
import { useCashShop } from '@/components/Pret/cash/useCashShop';
import { NoShop, Notice, PersonSelect, SignOff, WitnessSelect, usePasswordSignOff, type Signature } from '@/components/Pret/cash/CashUi';
import {
  BAG_KIND_LABEL, COLLECTION_COMPANY, TENDER_LABEL, WEEKDAY, dayLabel, money, round2, type BagCheck, type Collection, type Tender,
} from '@/components/Pret/cashFixtures';
import { COLLECTION_WINDOW, allBags, allCollections, bagGbp, exposureFor, newId, type BagView as Bag } from '@/components/Pret/cashStore';
import { whenLabel } from '@/components/Pret/countStore';
import { asDeposit, coveredDays, useDunkinCash, useOperatorCash, usePretProcess } from '@/components/Pret/cashOperators';
import { useShopBanking } from '@/components/Pret/cashSetup';
import SlipField, { SlipCell } from '@/components/Pret/cash/SlipField';
import { useReplaceBag } from '@/components/Pret/cash/ReplaceBag';
import { useMediaQuery } from '@/hooks/useMediaQuery';

type StepDef = { key: string; title: string; done: boolean; status?: string; body: ReactNode };

const listAnd = (xs: (string | number)[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

export default function CashCollectionPage() {
  const cash = useCashShop();
  const { shop, rules, me } = cash;
  const [unticked, setUnticked] = useState<Set<string>>(new Set());
  const [outerBag, setOuterBag] = useState('');
  const [collector, setCollector] = useState('');
  const [handedChoice, setHanded] = useState('');
  const [witnessText, setWitness] = useState('');
  const witness = witnessText.trim();
  const [savedId, setSavedId] = useState<string | null>(null);
  const [methodChoice, setMethod] = useState<'collector' | 'bank-run'>('collector');
  const [reference, setReference] = useState('');
  const [bankNameTyped, setBankName] = useState<string | null>(null);
  const { bankingFor, collectorFor } = useShopBanking();
  const bankName = bankNameTyped ?? (shop ? bankingFor(shop.siteId).bank : '');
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
  const narrow = useMediaQuery('(max-width: 700px)');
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
  const method = dunkin ? 'bank-run' : pub ? methodChoice : collectorFor(shop.siteId) ? 'collector' : 'bank-run';
  const bankRun = method === 'bank-run';
  const now = cashNow();
  const team = shop.team;
  const handedOverBy = pret ? sign.name : team.includes(handedChoice) ? handedChoice : team.includes(me.name) ? me.name : team[0];
  const exposure = exposureFor(shop.siteId, { ...cash, rules }, now);
  const bags = exposure.bags.filter(b => !dunkin || b.kind === 'takings').sort((a, b) => a.day - b.day || a.banking - b.banking);
  const bagsValue = round2(bags.reduce((s, b) => s + bagGbp(b), 0));
  const picked = bags.filter(b => !unticked.has(b.bagNo));
  const pickedValue = round2(picked.reduce((s, b) => s + bagGbp(b), 0));
  const over = pickedValue > rules.maxOuterBag;
  const history = allCollections(shop.siteId, cash.collections).slice().reverse().map(c => (dunkin ? asDeposit(c) : c));
  const allShopBags = allBags(shop.siteId, cash.closes, cash.collections, cash.corrections, now);
  const saved = savedId ? cash.collections.find(c => c.id === savedId) : undefined;

  const validOuter = /^OB-?\d{4,}$/i.test(outerBag.trim());
  const outerBad = outerBag.trim() !== '' && !validOuter;
  const mismatched = picked.filter(b => checks[b.bagNo] && !checks[b.bagNo].matches);
  const mismatchOpen = mismatched.some(b => (checks[b.bagNo].note ?? '').trim().length < 4 || !checks[b.bagNo].photo);
  const checkedCount = picked.filter(b => checks[b.bagNo]).length;

  const idDone = collector.trim().length >= 2;
  const bagsDone = picked.length > 0 && (!pret || (checkedCount === picked.length && !mismatchOpen));
  const sealDone = validOuter && !over;
  const bankDone = bankName.trim().length >= 3 && reference.trim().length >= 4 && (!dunkin || !!slip);
  const signDone = pret ? !!witness && witness.toLowerCase() !== sign.name.toLowerCase() : !rules.dualConfirm || !!witness;

  const save = () => {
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
    setReplacedMsg('');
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
  const bagsWord = (n: number) => `${n} ${n === 1 ? 'bag' : 'bags'}`;
  const row = { display: 'flex', gap: 12, flexWrap: 'wrap' } as const;
  const cell = { flex: '1 1 220px', maxWidth: 360 } as const;

  const toggleSend = (bagNo: string) => setUnticked(prev => {
    const next = new Set(prev);
    if (next.has(bagNo)) next.delete(bagNo); else next.add(bagNo);
    return next;
  });
  const sendBox = (b: Bag) => (
    <input
      type="checkbox"
      checked={!unticked.has(b.bagNo)}
      aria-label={`Bag ${b.shownBagNo} goes ${bankRun ? 'in this deposit' : 'with the collector'}`}
      style={{ width: 20, height: 20, margin: 0, flexShrink: 0, accentColor: 'var(--color-accent-active)' }}
      onChange={() => toggleSend(b.bagNo)}
    />
  );
  const bagKind = (b: Bag) => (pret ? `${BAG_KIND_LABEL[b.kind]}${b.till ? `, ${b.till}` : ''}` : b.kind === 'charity' ? 'Charity' : b.banking === 1 ? 'First' : 'Second');
  const checkButtons = (b: Bag, stretch = false) => (
    <div role="radiogroup" aria-label={`Bag ${b.shownBagNo} number and total`} style={{ display: 'flex', gap: 6 }}>
      {([[true, 'Matches'], [false, 'Does not match']] as const).map(([v, label]) => (
        <button key={label} type="button" role="radio" aria-checked={checks[b.bagNo]?.matches === v}
          onClick={() => setCheck(b.bagNo, { matches: v })}
          style={{ ...ui.ghostBtn, ...(stretch ? { flex: 1, minHeight: 44 } : {}), ...(checks[b.bagNo]?.matches === v ? activeBtn : {}) }}>
          {label}
        </button>
      ))}
    </div>
  );
  const replaceBtn = (b: Bag) => (
    <button type="button" style={ui.textBtn} aria-label={`Replace bag ${b.shownBagNo}`}
      onClick={() => { setReplacedMsg(''); replaceBag(b.target); }}>
      Replace bag
    </button>
  );
  const mismatchFields = (b: Bag) => {
    const check = checks[b.bagNo];
    if (!pret || unticked.has(b.bagNo) || !check || check.matches) return null;
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 560 }}>
        <label style={ui.field}>
          <span style={ui.fieldLabel}>What is wrong with bag {b.shownBagNo}</span>
          <input style={ui.input} value={check.note ?? ''} placeholder="For example, the total on the bag is £20 less"
            onChange={e => setCheck(b.bagNo, { note: e.target.value })} />
        </label>
        <SlipField id={`photo-${b.bagNo}`} label="Photo of the bag" value={check.photo ?? ''} onChange={photo => setCheck(b.bagNo, { photo })}
          amount={b.value} reference={`Bag ${b.shownBagNo}`} shop={shop.name} required />
      </div>
    );
  };
  const totalLine = `${picked.length} of ${bagsWord(bags.length)} ${bankRun ? 'to bank' : 'going'}`;

  const bagsList = (
    <ul style={{ listStyle: 'none', margin: 0, padding: 0 }} aria-label={dunkin ? 'Waiting to be banked' : 'Bags in the safe'}>
      {bags.map(b => {
        const on = !unticked.has(b.bagNo);
        return (
          <li key={b.bagNo} style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 0', borderBottom: '1px solid var(--color-border-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {sendBox(b)}
              <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 700 }}>{bagKind(b)}</span>
              <span style={{ fontSize: 14, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{money(b.value)}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingLeft: 30 }}>
              <span style={{ flex: 1, minWidth: 0, fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
                Bag {b.shownBagNo}{pret && b.shownSlipNo ? `, slip ${b.shownSlipNo}` : ''}, {dayLabel(b.day, now).toLowerCase()}
                {-b.day >= 3 && !dunkin && <span style={{ ...ui.pill('warn'), marginLeft: 6 }}>{-b.day} days</span>}
                {b.replaced && <span style={{ display: 'block' }}>Replaced, was {b.replaced.from}</span>}
              </span>
              {replaceBtn(b)}
            </div>
            {pret && on && <div style={{ paddingLeft: 30 }}>{checkButtons(b, true)}</div>}
            {mismatchFields(b) && <div style={{ paddingLeft: 30 }}>{mismatchFields(b)}</div>}
          </li>
        );
      })}
      <li style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '12px 0 0', fontSize: 14, fontWeight: 700 }}>
        <span>{totalLine}</span>
        <span style={{ fontVariantNumeric: 'tabular-nums' }}>{money(pickedValue)}</span>
      </li>
    </ul>
  );

  const beforeValue = 3 + (dunkin ? 0 : 1) + (pret ? 1 : 0);
  const afterValue = 1 + (pret ? 1 : 0);
  const bagsTable = (
    <div style={{ overflowX: 'auto' }}>
      <table style={ui.table}>
        <thead>
          <tr>
            <th style={ui.th}>{bankRun ? 'Bank' : 'Send'}</th>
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
            const fields = mismatchFields(b);
            return (
              <Fragment key={b.bagNo}>
                <tr>
                  <td style={ui.td}>{sendBox(b)}</td>
                  <td style={ui.td}>
                    {dayLabel(b.day, now)}
                    {age >= 3 && !dunkin && <span style={{ ...ui.pill('warn'), marginLeft: 6 }}>{age} days</span>}
                  </td>
                  {!dunkin && <td style={ui.td}>{bagKind(b)}</td>}
                  <td style={ui.td}>
                    {b.shownBagNo}
                    {b.replaced && <div style={ui.muted}>Replaced, was {b.replaced.from}</div>}
                  </td>
                  {pret && <td style={ui.td}>{b.shownSlipNo ?? <span style={ui.muted}>None</span>}</td>}
                  <td style={ui.tdNum}>
                    {money(b.value)}
                    {b.foreign && (Object.keys(b.foreign) as Tender[]).map(t => (
                      <div key={t} style={ui.muted}>{TENDER_LABEL[t]} {money(b.foreign?.[t] ?? 0, t)}</div>
                    ))}
                  </td>
                  {pret && <td style={ui.td}>{on ? checkButtons(b) : <span style={ui.muted}>Not going</span>}</td>}
                  <td style={{ ...ui.td, textAlign: 'right' }}>{replaceBtn(b)}</td>
                </tr>
                {fields && (
                  <tr>
                    <td colSpan={beforeValue + 1 + afterValue} style={ui.td}>{fields}</td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={beforeValue} style={{ ...ui.td, fontWeight: 700, borderBottom: 'none' }}>{totalLine}</td>
            <td style={{ ...ui.tdNum, fontWeight: 700, borderBottom: 'none' }}>{money(pickedValue)}</td>
            <td colSpan={afterValue} style={{ ...ui.td, borderBottom: 'none' }} />
          </tr>
        </tfoot>
      </table>
    </div>
  );

  const idStep: StepDef = {
    key: 'id', title: 'Check their ID', done: idDone,
    body: (
      <div style={row}>
        <label style={{ ...ui.field, ...cell }}>
          <span style={ui.fieldLabel}>Name on their {COLLECTION_COMPANY} badge</span>
          <input style={ui.input} value={collector} autoComplete="off" onChange={e => setCollector(e.target.value)} />
        </label>
      </div>
    ),
  };

  const bagsStep: StepDef = {
    key: 'bags', title: pret ? 'Check every inner bag' : bankRun ? 'Choose the bags to bank' : 'Choose the bags',
    done: bagsDone,
    status: pret ? (mismatchOpen ? 'Add what is wrong and a photo' : `${checkedCount} of ${picked.length} checked`) : undefined,
    body: (
      <>
        {narrow ? bagsList : bagsTable}
        {pret && mismatched.length > 0 && (
          <Notice tone="warn">
            {mismatched.length} {mismatched.length === 1 ? 'bag does' : 'bags do'} not match. {mismatched.length === 1 ? 'It goes' : 'They go'} with {COLLECTION_COMPANY} and Audit gets the photo.
          </Notice>
        )}
      </>
    ),
  };

  const sealStep: StepDef = {
    key: 'seal', title: 'Seal the outer bag', done: sealDone, status: over ? 'Over the limit' : undefined,
    body: (
      <>
        <div style={{ ...row, alignItems: 'flex-start' }}>
          <label style={{ ...ui.field, ...cell }}>
            <span style={ui.fieldLabel}>Outer bag number</span>
            <input
              style={{ ...ui.input, ...(outerBad ? { borderColor: 'var(--color-error)' } : {}) }}
              value={outerBag}
              placeholder="OB-7731"
              autoComplete="off"
              aria-invalid={outerBad}
              aria-describedby={outerBad ? 'outer-error' : undefined}
              onChange={e => setOuterBag(e.target.value)}
            />
            {outerBad && <span id="outer-error" style={{ fontSize: 13, color: 'var(--color-error)' }}>Use the number on the seal, like OB-7731.</span>}
          </label>
          <div style={{ ...ui.field, ...cell }}>
            <span style={ui.fieldLabel}>Going in</span>
            <span style={{ minHeight: 44, display: 'flex', alignItems: 'center', gap: 6, fontSize: 15, flexWrap: 'wrap' }}>
              <strong>{bagsWord(picked.length)}, {money(pickedValue)}</strong>
              <span style={ui.muted}>of {money(rules.maxOuterBag)} max</span>
            </span>
          </div>
        </div>
        {over && (
          <Notice tone="warn">
            {money(pickedValue)} is over the {money(rules.maxOuterBag)} outer bag limit. Untick the newest bags for the next collection.
          </Notice>
        )}
      </>
    ),
  };

  const bankStep: StepDef = {
    key: 'bank', title: dunkin ? 'Bank the deposit' : 'Bank the bags', done: bankDone,
    body: (
      <>
        <div style={row}>
          <label style={{ ...ui.field, ...cell }}>
            <span style={ui.fieldLabel}>Bank and branch</span>
            <input style={ui.input} value={bankName} placeholder={dunkin ? 'Barclays, Camden' : 'Barclays, Bury St Edmunds'} onChange={e => setBankName(e.target.value)} />
          </label>
          <label style={{ ...ui.field, ...cell }}>
            <span style={ui.fieldLabel}>Paying-in reference</span>
            <input style={ui.input} value={reference} placeholder={dunkin ? 'From the slip' : 'HCS 16.11.26 - 4798664'} onChange={e => setReference(e.target.value)} />
          </label>
        </div>
        {dunkin && <SlipField id="deposit-slip" value={slip} onChange={setSlip} amount={pickedValue} reference={reference} shop={shop.name} required />}
      </>
    ),
  };

  const signStep: StepDef = {
    key: 'sign', title: bankRun ? 'Sign off' : 'Get a receipt and sign off', done: signDone,
    body: pret ? (
      <div style={row}>
        <div style={cell}><SignOff name={sign.name} /></div>
        <div style={cell}>
          <WitnessSelect id="witness" label="Witness, at the handover" value={witnessText} onChange={setWitness} people={team.filter(p => p !== sign.name)} />
        </div>
      </div>
    ) : (
      <>
        <div style={row}>
          {!bankRun && (
            <label style={{ ...ui.field, ...cell }}>
              <span style={ui.fieldLabel}>Receipt reference (optional)</span>
              <input style={ui.input} value={reference} placeholder="HCS 16.11.26 - 4798664" onChange={e => setReference(e.target.value)} />
            </label>
          )}
          <div style={cell}>
            <PersonSelect id="handed" label={dunkin ? 'Deposited by' : bankRun ? 'Taken by' : 'Handed over by'} value={handedOverBy} onChange={setHanded} people={team} />
          </div>
          <div style={cell}>
            <PersonSelect
              id="witness"
              label={`${dunkin ? 'Checked by' : bankRun ? 'Bags checked by' : 'Witnessed by'} ${rules.dualConfirm ? '(required)' : '(optional)'}`}
              value={witnessText}
              onChange={setWitness}
              people={team.filter(p => p !== handedOverBy)}
              allowNone
            />
          </div>
        </div>
        <label style={{ ...ui.field, maxWidth: 732 }}>
          <span style={ui.fieldLabel}>Comment (optional)</span>
          <input style={ui.input} value={comment} onChange={e => setComment(e.target.value)} />
        </label>
      </>
    ),
  };

  const steps = bankRun ? [bagsStep, bankStep, signStep] : [idStep, bagsStep, sealStep, signStep];
  const blocked = steps.map((s, i) => (s.done ? 0 : i + 1)).filter(Boolean);
  const canRecord = blocked.length === 0;
  const why = blocked.length === 1 ? `Finish step ${blocked[0]} to record it.` : `Finish steps ${listAnd(blocked)} to record it.`;
  const recordLabel = dunkin ? 'Record deposit' : bankRun ? 'Record bank run' : `Record collection of ${bagsWord(picked.length)}`;

  return (
    <div style={ui.page}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <Link href="/cash/today" style={{ ...ui.muted, textDecoration: 'none' }}>← Cash today</Link>
        <h1 style={{ ...ui.h1, marginTop: 2 }}>{dunkin ? 'Bank deposit' : 'Collection'}</h1>
        <p style={ui.muted}>
          {bags.length ? `${bagsWord(bags.length)} ${dunkin ? 'waiting to be banked' : 'in the safe'}, ${money(bagsValue)}.` : ''}
          {!bankRun && ` ${COLLECTION_COMPANY} collects ${rules.collectionDays.map(d => WEEKDAY[d]).join(' and ')}, ${COLLECTION_WINDOW}.`}
        </p>
      </div>

      {saved && (
        <Notice tone="good">
          {saved.method === 'bank-run'
            ? `${dunkin ? 'Deposit' : 'Bank run'} saved: ${bagsWord(saved.bagNos.length)}, ${money(saved.value)}, ${saved.bankName}, ref ${saved.reference}.`
            : `Collection saved: ${bagsWord(saved.bagNos.length)}, ${money(saved.value)}, outer bag ${saved.outerBag}.`}
          {saved.bagChecks?.some(c => !c.matches) && ` ${saved.bagChecks.filter(c => !c.matches).length} bag did not match. Audit has the photo and will tell Finance.`}
        </Notice>
      )}
      {replacedMsg && <Notice tone="good">{replacedMsg}</Notice>}

      {pub && (
        <div role="radiogroup" aria-label="Method" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {([['collector', 'Cash collector'], ['bank-run', 'Bank run']] as const).map(([id, label]) => (
            <button key={id} type="button" role="radio" aria-checked={method === id} onClick={() => setMethod(id)} style={{ ...ui.ghostBtn, minHeight: 44, ...(method === id ? activeBtn : {}) }}>
              {label}
            </button>
          ))}
        </div>
      )}

      {bags.length === 0 ? (
        <section style={ui.card} aria-label={dunkin ? 'Waiting to be banked' : 'Bags in the safe'}>
          <p style={ui.muted}>{dunkin ? 'Nothing waiting. End of day records the deposit when you bank the same day.' : 'No bags in the safe.'}</p>
        </section>
      ) : (
        <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {steps.map((s, i) => (
            <li key={s.key}>
              <Step n={i + 1} id={`step-${s.key}`} title={s.title} done={s.done} status={s.status}>
                {s.body}
                {i === steps.length - 1 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', borderTop: '1px solid var(--color-border-subtle)', paddingTop: 14 }}>
                    <button
                      type="button"
                      style={{ ...ui.primaryBtn, minHeight: 44, opacity: canRecord ? 1 : 0.5, cursor: canRecord ? 'pointer' : 'not-allowed' }}
                      disabled={!canRecord}
                      aria-describedby={canRecord ? undefined : 'record-why'}
                      onClick={save}
                    >
                      {recordLabel}
                    </button>
                    {!canRecord && <span id="record-why" style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{why}</span>}
                  </div>
                )}
              </Step>
            </li>
          ))}
        </ol>
      )}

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

function Step({ n, id, title, done, status, children }: { n: number; id: string; title: string; done: boolean; status?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} style={ui.card}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            aria-hidden
            style={{
              width: 28, height: 28, borderRadius: 999, display: 'grid', placeItems: 'center', flexShrink: 0, fontSize: 13, fontWeight: 700,
              ...(done
                ? { background: 'var(--color-success-light)', color: 'var(--color-success)', border: '1px solid var(--color-success-border)' }
                : { color: 'var(--color-text-primary)', border: '1.5px solid var(--color-text-primary)' }),
            }}
          >
            {done ? <Check size={16} strokeWidth={3} /> : n}
          </span>
          <h2 id={id} style={ui.h2}>
            <span className="sr-only">Step {n}{done ? ', done' : ''}: </span>
            {title}
          </h2>
        </div>
        {done
          ? <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-success)' }}>Done</span>
          : status && <span style={{ fontSize: 13, fontWeight: 700 }}>{status}</span>}
      </div>
      {children}
    </section>
  );
}
