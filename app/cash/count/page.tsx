'use client';

import Link from 'next/link';
import { cashNow } from '@/components/Pret/cashClock';
import { Suspense, useState, type ReactNode } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import * as ui from '@/components/Pret/supportCentreUi';
import { useCashShop } from '@/components/Pret/cash/useCashShop';
import { Check, NoShop, Notice, PersonSelect, SignOff, VarianceText, WitnessSelect, signed, usePasswordSignOff, type Signature } from '@/components/Pret/cash/CashUi';
import RuleNote from '@/components/Pret/rules/RuleNote';
import {
  DENOMS, OTHER_TENDER_LABEL, POS_EVENT_LABEL, TENDER_LABEL, PROFILE_LABEL, TO_GBP, breakdown, eventsTotal, hmLabel, money,
  otherTenders, posEvents, rng, round2, tillEvents, totalOf, type Coinage, type Denom, type OtherTender, type Tender, type TillEventType,
} from '@/components/Pret/cashFixtures';
import {
  COUNT_KIND_LABEL,
  REQUEST_LABEL,
  SAFE_ACTION_LABEL,
  countedOf,
  expectedTills,
  isSafeCount,
  newId,
  nowMinute,
  safeMovementsBefore,
  tillDataTo,
  todaysCounts,
  toleranceOf,
  type CashCount,
  type CashCountKind,
  type Expected,
  type SafeAction,
} from '@/components/Pret/cashStore';
import { useBlindCount, useOperatorCash, usePretProcess } from '@/components/Pret/cashOperators';

const KINDS: CashCountKind[] = ['safe-float', 'handover', 'safe-close', 'spot-check', 'skim', 'cash-out'];
const NO_SIGNATURE: Signature = { name: '' };
const INDICATORS: [string, TillEventType[]][] = [
  ['Cancelled orders', ['cancel']],
  ['Refunds', ['refund']],
  ['Item voids', ['void']],
  ['Discounts', ['discount-staff', 'discount-customer']],
];

/** What the Tellermate counts in a till: the expected cash, give or take a few pence. Heathrow Till 3 and Victoria Till 2 come up short. */
function tellermateOffset(siteId: string, till: string): number {
  if (siteId === 'fitzroy-heathrow' && till === 'Till 3') return -14.6;
  if (siteId === 'fitzroy-espresso' && till === 'Till 2') return -12.4;
  return [0, 0, -0.4, 0.2, -1.2][Math.floor(rng(`${siteId}|${till}|tellermate`)() * 5)];
}

export default function CashCountPage() {
  return (
    <Suspense>
      <CashCountScreen />
    </Suspense>
  );
}

function CashCountScreen() {
  const cash = useCashShop();
  const params = useSearchParams();
  const router = useRouter();
  const { shop, rules, me } = cash;

  const kindParam = params.get('kind') as CashCountKind | null;
  const kind: CashCountKind = kindParam && KINDS.includes(kindParam) ? kindParam : 'spot-check';
  const requestId = params.get('request') ?? undefined;
  const request = requestId ? cash.requests.find(r => r.id === requestId) : undefined;
  const team = shop?.team ?? [];

  const [tillChoice, setTill] = useState(params.get('till') ?? '');
  const [tender, setTender] = useState<Tender>('GBP');
  const [qty, setQty] = useState<Partial<Record<Coinage, Record<string, string>>>>({});
  const [typed, setTyped] = useState<Partial<Record<Coinage, string>>>({});
  const [group, setGroup] = useState<string[]>([]);
  const [vouchers, setVouchers] = useState('');
  const operators = useOperatorCash();
  const pret = usePretProcess();
  const [blindSetting] = useBlindCount();
  const [countedChoice, setCountedBy] = useState('');
  const [checkedBy, setCheckedBy] = useState('');
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);
  const sign1: Signature = { name: me.name };
  const [sign2, setSign2] = useState<Signature>(NO_SIGNATURE);
  const [witnessText, setWitness] = useState('');
  const witness = witnessText.trim();
  const [restocked, setRestocked] = useState(false);
  const [tellermateAt, setTellermateAt] = useState('');
  const [bagNo, setBagNo] = useState('');
  const [slipNo, setSlipNo] = useState('');
  const [safeAction, setSafeAction] = useState<SafeAction | ''>('');
  const [fromTill, setFromTill] = useState('');
  /** Null until someone types a float; the agreed float shows until then. */
  const [floatText, setFloatText] = useState<string | null>(null);
  /** A value typed against a note or coin, keyed "GBP|n50", while it is being typed. */
  const [valueText, setValueText] = useState<Record<string, string>>({});
  const { ask, dialog } = usePasswordSignOff();

  if (!shop) return <NoShop />;
  // The persona loads after the first render, so pick defaults from the shop as it is now.
  const till = shop.tills.includes(tillChoice) ? tillChoice : shop.tills[0];
  const countedBy = pret ? sign1.name : team.includes(countedChoice) ? countedChoice : team.includes(me.name) ? me.name : team[0] ?? '';

  const now = cashNow();
  const safe = isSafeCount(kind);
  const handover = kind === 'handover';
  const tillClose = kind === 'cash-out';
  const tenders: Tender[] = safe || kind === 'skim' ? ['GBP'] : rules.tenders;
  const parsed = (c: Coinage) => {
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(qty[c] ?? {})) {
      const n = Number(v);
      if (Number.isFinite(n) && n > 0) out[k] = Math.floor(n);
    }
    return out;
  };
  // Pret counts the till float apart from the takings; a skim leaves it in the till.
  const floatField = pret && !safe;
  const floatValue = floatField ? (floatText === null ? rules.tillFloat : round2(Number(floatText) || 0)) : 0;
  const byNote = (c: Coinage) => round2(totalOf(parsed(c), c));
  const counted: Partial<Record<Tender, number>> = {};
  for (const t of tenders) {
    if (t === 'VOUCHER') counted.VOUCHER = round2(Number(vouchers) || 0);
    else counted[t] = byNote(t) > 0 ? byNote(t) : round2(Number(typed[t]) || 0);
  }

  const grouping = operators && tillClose;
  const picked = group.filter(t => shop.tills.includes(t));
  const tills = grouping && picked.length ? picked : [till];
  const place = tills.length === 1 ? tills[0] : `${tills.slice(0, -1).join(', ')} and ${tills.at(-1)}`;
  const blind = operators && blindSetting && kind !== 'skim';

  const safeMoves = safe ? safeMovementsBefore(shop.siteId, nowMinute(now) + 1, cash.counts, now) : 0;
  const tillNow: Expected | null = safe ? null : expectedTills(shop, tills, nowMinute(now), cash.counts, rules, now);
  const expected: Expected | null = safe
    ? { amounts: { GBP: round2(rules.safeFloat + safeMoves) }, provisional: false, dataTo: '' }
    : kind === 'skim' && !pret
      ? null
      : tillNow;
  const takings = counted.GBP ?? 0;
  /** Sterling in the till: for a skim, what comes out plus the float left in. */
  const gbpCounted = round2(takings + floatValue);
  const gbpVariance = expected ? round2(gbpCounted - (expected.amounts.GBP ?? 0)) : 0;
  const hasCount = Object.values(counted).some(v => (v ?? 0) > 0);
  const tol = expected && hasCount ? toleranceOf(gbpVariance, rules) : 'ok';
  const provisional = !!expected?.provisional;
  const commentNeeded = tol === 'reason' && !provisional && !blind;

  // The till event that started this count, if any.
  const event = posEvents(shop)
    .filter(e => e.till === till && e.minute <= nowMinute(now) && ((kind === 'skim' && e.kind === 'x-read') || (tillClose && e.kind === 'till-closed')))
    .at(-1);
  const needsWitness = pret && (kind === 'skim' || kind === 'spot-check' || tillClose);

  const dataTo = Math.max(0, Math.min(nowMinute(now), tillDataTo(shop, now)));
  const tillIndex = shop.tills.indexOf(till);
  const indicators = INDICATORS.map(([label, types]) => {
    const evs = tillEvents(shop, 0).filter(e => e.till === till && e.minute <= dataTo && types.includes(e.type));
    return { label, qty: evs.length, value: eventsTotal(evs) };
  });
  const others = otherTenders(shop, Math.max(0, tillIndex), 0, dataTo);
  const otherTotal = round2(Object.values(others).reduce((s, v) => s + v, 0));
  const skimsFromTill = round2(
    todaysCounts(cash.counts, shop.siteId, now).filter(c => c.kind === 'skim' && c.till === till).reduce((s, c) => s + (countedOf(c).GBP ?? 0), 0),
  );
  const foreignCounted = round2((Object.keys(counted) as Tender[]).filter(t => t !== 'GBP').reduce((s, t) => s + (counted[t] ?? 0) * TO_GBP[t], 0));
  const foreignExpected = round2((Object.keys(expected?.amounts ?? {}) as Tender[]).filter(t => t !== 'GBP').reduce((s, t) => s + (expected?.amounts[t] ?? 0) * TO_GBP[t], 0));
  const cashSales = round2((expected?.amounts.GBP ?? 0) - rules.tillFloat + skimsFromTill);
  const tendered = round2(gbpCounted - rules.tillFloat + foreignCounted + skimsFromTill + otherTotal);
  const tillSales = round2(cashSales + foreignExpected + otherTotal);

  const importTellermate = () => {
    const off = tellermateOffset(shop.siteId, till);
    const next: Partial<Record<Coinage, Record<string, string>>> = {};
    for (const t of tenders) {
      if (t === 'VOUCHER') continue;
      const amount = round2((expected?.amounts[t] ?? 0) + (t === 'GBP' ? off - (floatField ? rules.tillFloat : 0) : 0));
      next[t] = Object.fromEntries(Object.entries(breakdown(Math.max(0, amount), t, 20)).map(([k, v]) => [k, String(v)]));
    }
    setQty(next);
    setValueText({});
    setFloatText(null);
    if (tenders.includes('VOUCHER')) setVouchers(String(expected?.amounts.VOUCHER ?? ''));
    setTellermateAt(hmLabel(nowMinute(now)));
  };

  const coinages = tenders.filter(t => t !== 'VOUCHER') as Coinage[];
  const badValues = coinages.flatMap(c => DENOMS[c].filter(d => Number(valueText[`${c}|${d.id}`]) > 0 && !qty[c]?.[d.id]).map(d => (
    `${money(Number(valueText[`${c}|${d.id}`]), c)} is not a whole number of ${d.label} ${d.value >= 5 ? 'notes' : 'coins'}.`
  )));

  const problems: string[] = [...badValues];
  if (takings <= 0) problems.push(kind === 'skim' ? 'Enter what you are taking out.' : floatField ? 'Enter the takings.' : 'Enter the count.');
  if (pret) {
    if (tillClose && !restocked) problems.push('Put the float back and fill in the till slip.');
    if (kind === 'skim' && !/^\d{5,}$/.test(bagNo)) problems.push('Enter the inner bag number from the bag seal.');
    if (kind === 'skim' && !/^\d{4,}$/.test(slipNo)) problems.push('Enter the paying-in slip number.');
    if (handover && rules.dualConfirm && !signed(sign2)) problems.push('Choose the incoming manager.');
    if (handover && sign1.name && sign1.name === sign2.name) problems.push('The incoming manager must be someone else.');
    if (needsWitness && !witness) problems.push('Choose who witnessed the count.');
    if (needsWitness && witness.toLowerCase() === sign1.name.toLowerCase()) problems.push('The witness must be someone other than the manager.');
    if (safe && commentNeeded && !safeAction) problems.push('Say what you did about the difference.');
    if (safeAction === 'from-till' && !shop.tills.includes(fromTill)) problems.push('Choose the till that balanced the safe.');
  } else {
    if (rules.dualConfirm && !checkedBy) problems.push(`Choose who checked the count. ${PROFILE_LABEL[shop.profile]} shops need a second person.`);
    if (checkedBy && checkedBy === countedBy) problems.push('The checker must be a different person.');
  }
  if (commentNeeded && reason.trim().length < 4) problems.push(`More than ${money(rules.reasonAt)} out. Add a comment.`);
  if (!pret && kind === 'skim' && tillNow && takings > (tillNow.amounts.GBP ?? 0) - rules.tillFloat) {
    problems.push(`More than the till holds above its float (${money(Math.max(0, (tillNow.amounts.GBP ?? 0) - rules.tillFloat))}). Recount.`);
  }

  const save = () => {
    setTried(true);
    if (problems.length) return;
    if (!pret) {
      commit();
      return;
    }
    ask({
      action: `${COUNT_KIND_LABEL[kind]}${safe ? '' : `, ${place}`}`,
      signers: [sign1.name],
      witness: needsWitness ? witness : undefined,
      onSigned: commit,
    });
  };

  const commit = () => {
    const typedOnly = coinages.filter(c => byNote(c) === 0 && (counted[c] ?? 0) > 0);
    const record: CashCount = {
      id: newId('count'),
      siteId: shop.siteId,
      when: now.toISOString(),
      kind,
      till: safe || tills.length > 1 ? undefined : tills[0],
      tills: !safe && tills.length > 1 ? tills : undefined,
      qty: Object.fromEntries(coinages.map(c => [c, parsed(c)])) as CashCount['qty'],
      totals: typedOnly.length ? Object.fromEntries(typedOnly.map(c => [c, counted[c]])) : undefined,
      vouchers: counted.VOUCHER || undefined,
      countedBy,
      checkedBy: (pret ? (handover ? sign2.name : '') : checkedBy) || undefined,
      reason: reason.trim() || undefined,
      requestId,
      ...(pret ? {
        managerSigned: true,
        ...(needsWitness ? { witness } : {}),
        ...(floatField ? { tillFloat: floatValue } : {}),
        ...(tillClose ? { restocked, tellermateAt: tellermateAt || undefined } : {}),
        ...(kind === 'skim' ? { bagNo, slipNo } : {}),
        ...(event ? { posEvent: `${POS_EVENT_LABEL[event.kind]} at ${hmLabel(event.minute)}` } : {}),
        ...(safe && safeAction ? { safeAction, fromTill: safeAction === 'from-till' ? fromTill : undefined } : {}),
      } : {}),
    };
    cash.setCounts(prev => [...prev, record]);
    router.push(`/cash/today?saved=${record.id}`);
  };

  const setLine = (c: Coinage, id: string, v: string) => {
    setTellermateAt('');
    setValueText(prev => {
      const next = { ...prev };
      delete next[`${c}|${id}`];
      return next;
    });
    setQty(prev => ({ ...prev, [c]: { ...(prev[c] ?? {}), [id]: v.replace(/[^\d]/g, '') } }));
  };
  /** The Tellermate gives a value per note or coin, such as £1,000 in £50s. */
  const setLineValue = (c: Coinage, d: Denom, v: string) => {
    const clean = v.replace(/[^\d.]/g, '');
    const n = Number(clean) / d.value;
    const whole = clean !== '' && Number.isFinite(n) && Math.abs(n - Math.round(n)) < 1e-6;
    setTellermateAt('');
    setValueText(prev => ({ ...prev, [`${c}|${d.id}`]: clean }));
    setQty(prev => ({ ...prev, [c]: { ...(prev[c] ?? {}), [d.id]: whole ? String(Math.round(n)) : '' } }));
  };
  const clearCount = () => {
    setTellermateAt('');
    setValueText({});
    setQty(prev => ({ ...prev, [tender]: {} }));
  };
  const toggleTill = (t: string) => {
    const next = tills.includes(t) ? tills.filter(x => x !== t) : [...tills, t];
    if (next.length) setGroup(shop.tills.filter(x => next.includes(x)));
  };
  const activeBtn = { background: 'var(--color-accent-active)', color: 'var(--color-text-on-active)', border: '1px solid var(--color-accent-active)' };
  const noteTotal = tender === 'VOUCHER' ? 0 : byNote(tender as Coinage);
  const pretTillClose = pret && tillClose;

  const countCard = (
    <section style={ui.card} aria-label="Count">
      {pretTillClose && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <StepTitle n={1} title="Count on the Tellermate" />
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="button" style={ui.primaryBtn} onClick={importTellermate}>Import count from the Tellermate</button>
            <span style={ui.muted}>Or count by hand below.</span>
          </div>
          {tellermateAt && <Notice tone="good">Counted on the Tellermate at {tellermateAt}. Notes and coins filled in below.</Notice>}
        </div>
      )}
      {tenders.length > 1 && (
        <div role="tablist" aria-label="Tender" style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--color-border-subtle)', paddingBottom: 8, flexWrap: 'wrap' }}>
          {tenders.map(t => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={t === tender}
              onClick={() => setTender(t)}
              style={{
                ...ui.ghostBtn,
                border: undefined,
                borderTop: 'none',
                borderLeft: 'none',
                borderRight: 'none',
                borderBottom: t === tender ? '2px solid var(--color-accent-active)' : '2px solid transparent',
                borderRadius: 0,
                fontWeight: t === tender ? 700 : 500,
              }}
            >
              {TENDER_LABEL[t]} {money(counted[t] ?? 0, t)}
            </button>
          ))}
        </div>
      )}
      {tender === 'VOUCHER' ? (
        <label style={ui.field}>
          <span style={ui.fieldLabel}>Vouchers in the till</span>
          <input style={ui.input} inputMode="decimal" value={vouchers} onChange={e => setVouchers(e.target.value.replace(/[^\d.]/g, ''))} />
        </label>
      ) : (
        <>
          {floatField && tender === 'GBP' && (
            <label style={ui.field} htmlFor="till-float">
              <span style={ui.fieldLabel}>Till float</span>
              <input
                id="till-float"
                inputMode="decimal"
                aria-describedby="till-float-hint"
                value={floatText ?? rules.tillFloat.toFixed(2)}
                onChange={e => setFloatText(e.target.value.replace(/[^\d.]/g, ''))}
                style={{ ...ui.input, fontVariantNumeric: 'tabular-nums', minHeight: 44, maxWidth: 200 }}
              />
              <span id="till-float-hint" style={ui.muted}>
                {kind === 'skim' ? 'Stays in the till.' : 'Counted apart from the takings and put back in the till.'} Agreed float {money(rules.tillFloat)}.
              </span>
            </label>
          )}
          <label style={ui.field} htmlFor="count-total">
            <span style={ui.fieldLabel}>
              {kind === 'skim' ? 'Total taken out' : floatField ? 'Takings, above the float' : 'Total counted'}{tenders.length > 1 ? `, ${TENDER_LABEL[tender].toLowerCase()}` : ''}
            </span>
            <input
              id="count-total"
              inputMode="decimal"
              placeholder="0.00"
              aria-describedby="count-total-hint"
              readOnly={noteTotal > 0}
              value={noteTotal > 0 ? noteTotal.toFixed(2) : typed[tender as Coinage] ?? ''}
              onChange={e => setTyped(prev => ({ ...prev, [tender]: e.target.value.replace(/[^\d.]/g, '') }))}
              style={{ ...ui.input, fontSize: 20, fontWeight: 700, fontVariantNumeric: 'tabular-nums', minHeight: 44, background: noteTotal > 0 ? 'var(--color-bg-surface)' : '#ffffff' }}
            />
            <span id="count-total-hint" style={ui.muted}>
              {noteTotal > 0 ? 'Totalled from notes and coins.' : 'Or count notes and coins below.'}
            </span>
          </label>
          {noteTotal > 0 && (
            <button type="button" style={{ ...ui.ghostBtn, alignSelf: 'flex-start' }} onClick={clearCount}>
              Clear notes and coins
            </button>
          )}
          <h2 style={{ ...ui.h2, fontSize: 13, marginTop: 4 }}>
            {floatField && kind !== 'skim' ? 'Takings by note and coin' : 'Notes and coins'}{pret && (tillClose || kind === 'skim') ? '' : ' (optional)'}
          </h2>
          <p style={ui.muted}>Enter how many, or the value the Tellermate gives for each.</p>
          <table style={ui.table}>
            <thead>
              <tr>
                <th style={ui.th}>Note or coin</th>
                <th style={ui.th}>How many</th>
                <th style={ui.th}>Value</th>
              </tr>
            </thead>
            <tbody>
              {DENOMS[tender as Coinage].map(d => {
                const raw = qty[tender as Coinage]?.[d.id] ?? '';
                const typedValue = valueText[`${tender}|${d.id}`];
                const badValue = Number(typedValue) > 0 && !raw;
                return (
                  <tr key={d.id}>
                    <td style={{ ...ui.td, fontWeight: 600 }}>{d.label}</td>
                    <td style={ui.td}>
                      <input
                        aria-label={`How many ${d.label}`}
                        inputMode="numeric"
                        value={raw}
                        onChange={e => setLine(tender as Coinage, d.id, e.target.value)}
                        style={{ ...ui.input, width: 90 }}
                      />
                    </td>
                    <td style={ui.td}>
                      <input
                        aria-label={`Value of ${d.label}`}
                        aria-invalid={badValue}
                        inputMode="decimal"
                        value={typedValue ?? (raw ? ((Number(raw) || 0) * d.value).toFixed(2) : '')}
                        onChange={e => setLineValue(tender as Coinage, d, e.target.value)}
                        style={{ ...ui.input, width: 110, fontVariantNumeric: 'tabular-nums', ...(badValue ? { borderColor: 'var(--color-error)' } : {}) }}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}
    </section>
  );

  return (
    <div style={ui.page}>
      <div>
        <Link href="/cash/today" style={{ ...ui.muted, textDecoration: 'none' }}>← Cash today</Link>
        <h1 style={{ ...ui.h1, marginTop: 6 }}>
          {COUNT_KIND_LABEL[kind]}{safe ? '' : `, ${place}`}
        </h1>
      </div>

      {request && (
        <Notice tone="warn">
          <strong>{REQUEST_LABEL[request.kind]}, asked by {request.by}.</strong> {request.note}
        </Notice>
      )}
      {pret && event && (
        <Notice tone="neutral">
          {event.kind === 'x-read'
            ? `X-read run on ${till} at ${hmLabel(event.minute)}. Expected cash comes from it: take out everything above the float.`
            : `${till} closed on Micros at ${hmLabel(event.minute)}. Its last X-read is what you reconcile against; the Z-read after close confirms the day.`}
        </Notice>
      )}

      {!safe && !grouping && (
        <div role="radiogroup" aria-label="Till" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {shop.tills.map(t => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={t === till}
              onClick={() => { setTill(t); setTellermateAt(''); }}
              style={{ ...ui.ghostBtn, ...(t === till ? activeBtn : {}) }}
            >
              {t}
            </button>
          ))}
        </div>
      )}
      {grouping && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div role="group" aria-label="Tills counted together" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {shop.tills.map(t => (
              <button key={t} type="button" aria-pressed={tills.includes(t)} onClick={() => toggleTill(t)} style={{ ...ui.ghostBtn, ...(tills.includes(t) ? activeBtn : {}) }}>
                {t}
              </button>
            ))}
          </div>
          <span style={ui.muted}>
            Select the tills you are counting. A {money(rules.tillFloat)} float stays in each.
          </span>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16, alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
          {countCard}

          {pretTillClose && (
            <section style={ui.card} aria-labelledby="recon-h">
              <StepTitle n={2} title="Reconcile against the X-read" id="recon-h" />
              <table style={ui.table}>
                <tbody>
                  <ReconRow label="Takings counted" value={takings} />
                  <ReconRow label="Float counted" value={floatValue} />
                  <ReconRow label="Less the agreed float" value={-rules.tillFloat} />
                  {foreignCounted > 0 && <ReconRow label="Foreign cash and paper vouchers, in sterling" value={foreignCounted} />}
                  <ReconRow label="Skims" value={skimsFromTill} />
                  {(Object.keys(others) as OtherTender[]).map(t => <ReconRow key={t} label={OTHER_TENDER_LABEL[t]} value={others[t]} />)}
                  <ReconRow label="Total tendered" value={tendered} strong />
                  <ReconRow label="Till sales" value={tillSales} strong />
                </tbody>
              </table>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={ui.fieldLabel}>Difference</span>
                {gbpCounted > 0 ? <VarianceText variance={round2(tendered - tillSales)} rules={rules} provisional={provisional} explained={reason.trim().length >= 4} /> : <span style={ui.muted}>Count first</span>}
              </div>
            </section>
          )}

          {pretTillClose && (
            <section style={ui.card} aria-labelledby="ki-h">
              <StepTitle n={3} title="Key indicators" id="ki-h" />
              <table style={ui.table}>
                <thead>
                  <tr>
                    <th style={ui.th}>On {till} today</th>
                    <th style={ui.thNum}>How many</th>
                    <th style={ui.thNum}>Value</th>
                  </tr>
                </thead>
                <tbody>
                  {indicators.map(k => (
                    <tr key={k.label}>
                      <td style={ui.td}>{k.label}</td>
                      <td style={ui.tdNum}>{k.qty}</td>
                      <td style={ui.tdNum}>{money(k.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <span style={ui.muted}>From the till data, up to {hmLabel(dataTo)}.</span>
            </section>
          )}

          {pretTillClose && (
            <section style={ui.card} aria-label="Restock">
              <StepTitle n={4} title="Restock the till" />
              <Check id="restock" label={`${money(floatValue)} float back in ${till} and the till slip filled in`} checked={restocked} onChange={setRestocked} />
            </section>
          )}
        </div>

        <section style={{ ...ui.card, position: 'sticky', top: 12 }} aria-label="Result">
          <div aria-live="polite" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Row label={kind === 'skim' ? 'Taking out' : 'Counted'} value={money(kind === 'skim' ? takings : gbpCounted)} strong />
            {floatField && (
              <p style={ui.muted}>
                {kind === 'skim'
                  ? `Float left in ${till}: ${money(floatValue)}. In the till at the X-read: ${money(gbpCounted)}.`
                  : `Takings ${money(takings)} and float ${money(floatValue)}.`}
              </p>
            )}
            {blind && expected && (
              <p style={ui.muted}>Blind count. Expected cash shows after saving.</p>
            )}
            {expected && !blind && (
              <Row
                label={safe ? (safeMoves ? 'Expected in the safe' : 'Agreed safe float') : tills.length > 1 ? `Expected, ${tills.length} tills` : kind === 'skim' ? 'Expected from the X-read' : 'Expected'}
                value={money(expected.amounts.GBP ?? 0)}
              />
            )}
            {safe && safeMoves > 0 && pret && <p style={ui.muted}>Includes {money(safeMoves)} of Loomis change not paid back yet.</p>}
            {expected && !blind && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={ui.fieldLabel}>Variance</span>
                {gbpCounted > 0 ? <VarianceText variance={gbpVariance} rules={rules} provisional={provisional} explained={reason.trim().length >= 4} /> : <span style={ui.muted}>–</span>}
              </div>
            )}
            {expected && !blind && gbpCounted > 0 && tenders.filter(t => t !== 'GBP').map(t => (
              <div key={t} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={ui.fieldLabel}>{TENDER_LABEL[t]}: {money(counted[t] ?? 0, t)} of {money(expected.amounts[t] ?? 0, t)}</span>
                <span style={{ fontVariantNumeric: 'tabular-nums' }}>{money(round2((counted[t] ?? 0) - (expected.amounts[t] ?? 0)), t)}</span>
              </div>
            ))}
            {kind === 'skim' && !pret && tillNow && (
              <p style={ui.muted}>
                {till} expected now: {money(tillNow.amounts.GBP ?? 0)}. After skim: {money(round2((tillNow.amounts.GBP ?? 0) - takings))}.
              </p>
            )}
            {tillClose && (
              <Row label="To bank" value={money(floatField ? takings : Math.max(0, round2(gbpCounted - rules.tillFloat * tills.length)))} />
            )}
            {provisional && expected && !blind && (
              <Notice tone="warn">
                Till data runs to {expected.dataTo}. Expected cash updates when the rest arrives.
              </Notice>
            )}
          </div>

          {safe && pret && commentNeeded && (
            <fieldset style={{ border: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <legend style={{ ...ui.fieldLabel, marginBottom: 4 }}>What did you do?</legend>
              {(Object.keys(SAFE_ACTION_LABEL) as SafeAction[]).map(a => (
                <label key={a} style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 44, fontSize: 14, cursor: 'pointer' }}>
                  <input type="radio" name="safe-action" checked={safeAction === a} onChange={() => setSafeAction(a)} style={{ width: 18, height: 18, margin: 0 }} />
                  {SAFE_ACTION_LABEL[a]}
                </label>
              ))}
              {safeAction === 'from-till' && (
                <PersonSelect id="from-till" label="Which till" value={fromTill} onChange={setFromTill} people={shop.tills} allowNone />
              )}
            </fieldset>
          )}
          {(tol !== 'ok' || reason) && expected && !provisional && !blind && (
            <label style={ui.field}>
              <span style={ui.fieldLabel}>{tol === 'reason' ? 'Comment (required)' : 'Comment (optional)'}</span>
              <textarea style={{ ...ui.input, minHeight: 64 }} value={reason} onChange={e => setReason(e.target.value)} />
            </label>
          )}
          {pret && commentNeeded && <Notice tone="warn">Over {money(rules.reasonAt)}. Ops and Audit are told when you save.</Notice>}

          {pret && kind === 'skim' && (
            <div role="group" aria-labelledby="skim-bank-h" style={{ display: 'flex', flexDirection: 'column', gap: 10, borderTop: '1px solid var(--color-border-subtle)', paddingTop: 12 }}>
              <h2 id="skim-bank-h" style={ui.h2}>Bank the skim</h2>
              <p style={ui.muted}>Seal it in its own inner bag with a paying-in slip. It goes in the drop safe for Loomis.</p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <label style={{ ...ui.field, flex: '1 1 160px' }}>
                  <span style={ui.fieldLabel}>Inner bag number</span>
                  <input style={ui.input} inputMode="numeric" placeholder="From the bag seal" value={bagNo} onChange={e => setBagNo(e.target.value.replace(/\D/g, ''))} />
                </label>
                <label style={{ ...ui.field, flex: '1 1 160px' }}>
                  <span style={ui.fieldLabel}>Paying-in slip number</span>
                  <input style={ui.input} inputMode="numeric" value={slipNo} onChange={e => setSlipNo(e.target.value.replace(/\D/g, ''))} />
                </label>
              </div>
            </div>
          )}

          {pret ? (
            <>
              <SignOff label={handover ? 'Outgoing manager' : 'Manager on duty'} name={sign1.name} />
              {needsWitness && (
                <WitnessSelect id="witness" label="Witness, at the count" value={witnessText} onChange={setWitness} people={team.filter(p => p !== sign1.name)} />
              )}
              {handover && rules.dualConfirm && (
                <PersonSelect id="sign-2" label="Incoming manager" value={sign2.name} onChange={name => setSign2({ name })} people={team.filter(p => p !== sign1.name)} allowNone />
              )}
            </>
          ) : (
            <>
              <PersonSelect id="counted-by" label="Counted by" value={countedBy} onChange={setCountedBy} people={team} />
              <PersonSelect
                id="checked-by"
                label={rules.dualConfirm ? 'Checked by (required)' : 'Checked by (optional)'}
                value={checkedBy}
                onChange={setCheckedBy}
                people={team.filter(p => p !== countedBy)}
                allowNone
              />
              {rules.dualConfirm && <RuleNote ruleId="cash-second-person" lead="Needs a second person" />}
            </>
          )}

          {tried && problems.length > 0 && (
            <div role="alert" style={{ color: 'var(--color-error)', fontSize: 13, lineHeight: 1.5 }}>
              {problems.map(p => <div key={p}>{p}</div>)}
            </div>
          )}
          <button type="button" style={ui.primaryBtn} onClick={save}>
            {pret ? 'Authorise and save' : `Save ${COUNT_KIND_LABEL[kind].toLowerCase()}`}
          </button>
        </section>
      </div>
      {dialog}
    </div>
  );
}

function StepTitle({ n, title, id }: { n: number; title: string; id?: string }) {
  return (
    <h2 id={id} style={{ ...ui.h2, display: 'flex', alignItems: 'center', gap: 8 }}>
      <span aria-hidden style={{ width: 24, height: 24, borderRadius: 999, background: 'var(--color-bg-hover)', display: 'inline-grid', placeItems: 'center', fontSize: 12 }}>{n}</span>
      <span><span className="sr-only">Step {n}: </span>{title}</span>
    </h2>
  );
}

function ReconRow({ label, value, strong }: { label: ReactNode; value: number; strong?: boolean }) {
  return (
    <tr>
      <td style={{ ...ui.td, fontWeight: strong ? 700 : 400 }}>{label}</td>
      <td style={{ ...ui.tdNum, fontWeight: strong ? 700 : 400 }}>{money(value)}</td>
    </tr>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
      <span style={ui.fieldLabel}>{label}</span>
      <span style={{ fontSize: strong ? 22 : 15, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-primary)' }}>{value}</span>
    </div>
  );
}
