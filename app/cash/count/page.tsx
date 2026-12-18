'use client';

import Link from 'next/link';
import { cashNow } from '@/components/Pret/cashClock';
import { Suspense, useEffect, useState, type ReactNode } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import * as ui from '@/components/Pret/supportCentreUi';
import { useCashShop } from '@/components/Pret/cash/useCashShop';
import { Check, Disclosure, NoShop, Notice, PersonSelect, SignOff, VarianceText, WitnessSelect, signed, usePasswordSignOff, type Signature } from '@/components/Pret/cash/CashUi';
import RuleNote from '@/components/Pret/rules/RuleNote';
import {
  DENOMS, DRAWERLESS_CASH, OTHER_TENDER_LABEL, POS_EVENT_LABEL, TENDER_LABEL, PROFILE_LABEL, TO_GBP, cashSalesUpTo, drawerTills,
  eventsTotal, hasDrawer, hmLabel, money, otherTenders, posEvents, round2, tillPaidOuts, totalOf, zReadLandsAt,
  type Coinage, type Denom, type OtherTender, type Tender,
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
import { FLOAT_STAYS, RECONCILE_ROWS, SLIP_NUMBER, useSetupList, useSetupValue } from '@/components/Pret/cashSetup';
import TillIndicators from '@/components/Pret/cash/TillIndicators';

const KINDS: CashCountKind[] = ['safe-float', 'handover', 'safe-close', 'safe-check', 'spot-check', 'skim', 'cash-out'];
const SAFE_TYPES: { kind: CashCountKind; label: string }[] = [
  { kind: 'safe-float', label: 'Opening' },
  { kind: 'handover', label: 'Handover' },
  { kind: 'safe-close', label: 'Closing' },
  { kind: 'safe-check', label: 'Ad hoc' },
];
const STRAY_CASH_REASONS = ['Card pressed as cash', 'Something else'] as const;
const NO_SIGNATURE: Signature = { name: '' };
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
  const fromClose = params.get('back') === 'close';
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
  const [countMethod] = useSetupValue('count-method');
  const indicators = useSetupList('till-indicators');
  const reconcile = useSetupList('till-reconcile');
  const bankRecords = useSetupList('bank-records');
  const [floatSetting] = useSetupValue('till-float');
  const [tillBankSetting] = useSetupValue('till-bank');
  const [pinSetting] = useSetupValue('pin-sign-off');
  const [witnessSetting] = useSetupValue('witness');
  const [paidOutsSetting] = useSetupValue('paid-outs');
  const pin = pinSetting === 'on';
  const [countedChoice, setCountedBy] = useState('');
  const [checkedBy, setCheckedBy] = useState('');
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);
  const sign1: Signature = { name: me.name };
  const [sign2, setSign2] = useState<Signature>(NO_SIGNATURE);
  const [witnessText, setWitness] = useState('');
  const witness = witnessText.trim();
  const [restocked, setRestocked] = useState(false);
  const [bagNo, setBagNo] = useState('');
  const [slipNo, setSlipNo] = useState('');
  const [safeAction, setSafeAction] = useState<SafeAction | ''>('');
  const [fromTill, setFromTill] = useState('');
  const [strayReason, setStrayReason] = useState<(typeof STRAY_CASH_REASONS)[number]>('Card pressed as cash');
  /** A value typed against a note or coin, keyed "GBP|n50", while it is being typed. */
  const [valueText, setValueText] = useState<Record<string, string>>({});
  const { ask, dialog } = usePasswordSignOff();
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 15000);
    return () => clearInterval(id);
  }, []);

  if (!shop) return <NoShop />;
  // The persona loads after the first render, so pick defaults from the shop as it is now.
  const tillOptions = kind === 'cash-out' ? shop.tills : drawerTills(shop);
  const till = tillOptions.includes(tillChoice) ? tillChoice : tillOptions[0];
  const countedBy = pin ? sign1.name : team.includes(countedChoice) ? countedChoice : team.includes(me.name) ? me.name : team[0] ?? '';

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
  const drawer = hasDrawer(shop, till);
  const tillFloat = drawer ? rules.tillFloat : 0;
  // With the float staying in the till, only the cash above it is declared. Edify knows the float.
  const floatField = !safe && (kind === 'skim' ? pret : floatSetting === FLOAT_STAYS);
  const floatValue = floatField ? tillFloat : 0;
  const drawerless = pret && tillClose && !drawer;
  const byNoteAndCoin = safe || countMethod === 'Note and coin';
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
  /** The float is never counted, so a variance only means something once cash above it is entered. */
  const shownCount = floatField ? takings : gbpCounted;
  const hasCount = Object.values(counted).some(v => (v ?? 0) > 0);
  const tol = expected && hasCount ? toleranceOf(gbpVariance, rules) : 'ok';
  const provisional = !!expected?.provisional;
  const commentNeeded = tol === 'reason' && !provisional && !blind;

  // The till event that started this count, if any.
  const event = posEvents(shop)
    .filter(e => e.till === till && e.minute <= nowMinute(now) && ((kind === 'skim' && e.kind === 'x-read') || (tillClose && e.kind === 'till-closed')))
    .at(-1);
  const zReadWaiting = pret && tillClose && event?.kind === 'till-closed' && zReadLandsAt(shop, event) > nowMinute(now);
  const needsWitness = witnessSetting !== 'off' && !drawerless && (kind === 'skim' || kind === 'spot-check' || tillClose);
  const restockNeeded = tillClose && floatField && !drawerless;
  const bagged = (pret && kind === 'skim') || (tillClose && tillBankSetting === 'on' && !drawerless);
  const slipNeeded = kind === 'skim' || bankRecords.includes(SLIP_NUMBER);
  /** A till closed early can wait for Close the day, which bags whatever is left. */
  const bagging = bagged && (kind === 'skim' || bagNo !== '' || slipNo !== '');
  const strayCash = drawerless ? cashSalesUpTo(shop, shop.tills.indexOf(till), 0, nowMinute(now), ['GBP']).GBP ?? 0 : 0;
  const straySale = strayCash ? DRAWERLESS_CASH[shop.siteId] : undefined;

  const dataTo = Math.max(0, Math.min(nowMinute(now), tillDataTo(shop, now)));
  const tillIndex = shop.tills.indexOf(till);
  const others = otherTenders(shop, Math.max(0, tillIndex), 0, dataTo);
  const skimsFromTill = round2(
    todaysCounts(cash.counts, shop.siteId, now).filter(c => c.kind === 'skim' && c.till === till).reduce((s, c) => s + (countedOf(c).GBP ?? 0), 0),
  );
  const foreignCounted = round2((Object.keys(counted) as Tender[]).filter(t => t !== 'GBP').reduce((s, t) => s + (counted[t] ?? 0) * TO_GBP[t], 0));
  const foreignExpected = round2((Object.keys(expected?.amounts ?? {}) as Tender[]).filter(t => t !== 'GBP').reduce((s, t) => s + (expected?.amounts[t] ?? 0) * TO_GBP[t], 0));
  const withSkims = reconcile.includes('Skims');
  const withForeign = reconcile.includes('Foreign cash');
  const shownOthers = (Object.keys(others) as OtherTender[]).filter(t => reconcile.some(r => RECONCILE_TENDER[r] === t));
  const othersShown = round2(shownOthers.reduce((t, k) => t + others[k], 0));
  const paidFromTill = paidOutsSetting === 'on' ? round2(
    eventsTotal(tillPaidOuts(shop, 0, { till, upTo: dataTo }))
    + todaysCounts(cash.counts, shop.siteId, now).filter(c => c.kind === 'paid-out' && c.till === till).reduce((t, c) => t + (countedOf(c).GBP ?? 0), 0),
  ) : 0;
  const takenOut = floatField ? takings : round2(takings - tillFloat);
  const cashSales = round2((expected?.amounts.GBP ?? 0) - tillFloat + (withSkims ? skimsFromTill : 0) + paidFromTill);
  const tendered = round2(takenOut + (withForeign ? foreignCounted : 0) + (withSkims ? skimsFromTill : 0) + paidFromTill + othersShown);
  const tillSales = round2(cashSales + (withForeign ? foreignExpected : 0) + othersShown);
  const tillSteps = tillClose && !drawerless
    ? ['count', reconcile.length > 0 && tills.length === 1 && 'reconcile', indicators.length > 0 && 'indicators', restockNeeded && 'restock'].filter(Boolean)
    : [];
  const stepNo = (k: string) => tillSteps.indexOf(k) + 1;

  const coinages = tenders.filter(t => t !== 'VOUCHER') as Coinage[];
  const badValues = coinages.flatMap(c => DENOMS[c].filter(d => Number(valueText[`${c}|${d.id}`]) > 0 && !qty[c]?.[d.id]).map(d => (
    `${money(Number(valueText[`${c}|${d.id}`]), c)} is not a whole number of ${d.label} ${d.value >= 5 ? 'notes' : 'coins'}.`
  )));

  const problems: string[] = [...badValues];
  if (drawerless) {
    if (strayCash && strayReason === 'Something else' && reason.trim().length < 4) problems.push('Say what happened to the cash sale.');
  } else if (takings <= 0) problems.push(kind === 'skim' || (tillClose && floatField) ? 'Enter what you are taking out.' : floatField ? 'Enter the cash above the float.' : 'Enter the count.');
  if (restockNeeded && !restocked) problems.push('Restock the till and fill in the till slip.');
  if (bagging && !(pret ? /^\d{5,}$/ : /^\d{3,}$/).test(bagNo)) problems.push(`Enter the ${pret ? 'inner bag' : 'bag'} number from the bag seal.`);
  if (bagging && slipNeeded && !/^\d{4,}$/.test(slipNo)) problems.push('Enter the paying-in slip number.');
  if (needsWitness && !witness) problems.push('Choose who witnessed the count.');
  if (needsWitness && witness.toLowerCase() === countedBy.toLowerCase()) problems.push('The witness must be someone other than the person counting.');
  if (pret) {
    if (handover && rules.dualConfirm && !signed(sign2)) problems.push('Choose the incoming manager.');
    if (handover && sign1.name && sign1.name === sign2.name) problems.push('The incoming manager must be someone else.');
    if (safe && commentNeeded && !safeAction) problems.push('Say what you did about the difference.');
    if (safeAction === 'from-till' && !shop.tills.includes(fromTill)) problems.push('Choose the till that balanced the safe.');
  }
  if (!pin) {
    if (rules.dualConfirm && !checkedBy) problems.push(`Choose who checked the count. ${PROFILE_LABEL[shop.profile]} shops need a second person.`);
    if (checkedBy && checkedBy === countedBy) problems.push('The checker must be a different person.');
  }
  if (commentNeeded && reason.trim().length < 4) problems.push(`More than ${money(rules.reasonAt)} out. Add a comment.`);
  if (!pret && kind === 'skim' && tillNow && takings > (tillNow.amounts.GBP ?? 0) - rules.tillFloat) {
    problems.push(`More than the till holds above its float (${money(Math.max(0, (tillNow.amounts.GBP ?? 0) - rules.tillFloat))}). Recount.`);
  }

  const save = () => {
    setTried(true);
    if (problems.length || zReadWaiting) return;
    if (!pin) {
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
      checkedBy: (pin ? (handover ? sign2.name : '') : checkedBy) || undefined,
      reason: (strayCash && strayReason === 'Card pressed as cash' ? `${strayReason}.` : reason.trim()) || undefined,
      requestId,
      ...(pin ? { managerSigned: true } : {}),
      ...(needsWitness ? { witness } : {}),
      ...(floatField ? { tillFloat: floatValue } : {}),
      ...(restockNeeded ? { restocked } : {}),
      ...(bagging ? { bagNo, slipNo: slipNo || undefined } : {}),
      ...(pret && event ? { posEvent: `${POS_EVENT_LABEL[event.kind]} at ${hmLabel(event.minute)}` } : {}),
      ...(pret && safe && safeAction ? { safeAction, fromTill: safeAction === 'from-till' ? fromTill : undefined } : {}),
    };
    cash.setCounts(prev => [...prev, record]);
    router.push(fromClose ? `/cash/close?step=${tillClose ? 'tills' : 'safe'}` : `/cash/today?saved=${record.id}`);
  };

  const setLine = (c: Coinage, id: string, v: string) => {
    setValueText(prev => {
      const next = { ...prev };
      delete next[`${c}|${id}`];
      return next;
    });
    setQty(prev => ({ ...prev, [c]: { ...(prev[c] ?? {}), [id]: v.replace(/[^\d]/g, '') } }));
  };
  /** A value per note or coin, such as £1,000 in £50s, has to be a whole number of them. */
  const setLineValue = (c: Coinage, d: Denom, v: string) => {
    const clean = v.replace(/[^\d.]/g, '');
    const n = Number(clean) / d.value;
    const whole = clean !== '' && Number.isFinite(n) && Math.abs(n - Math.round(n)) < 1e-6;
    setValueText(prev => ({ ...prev, [`${c}|${d.id}`]: clean }));
    setQty(prev => ({ ...prev, [c]: { ...(prev[c] ?? {}), [d.id]: whole ? String(Math.round(n)) : '' } }));
  };
  const clearCount = () => {
    setValueText({});
    setQty(prev => ({ ...prev, [tender]: {} }));
  };
  const toggleTill = (t: string) => {
    const next = tills.includes(t) ? tills.filter(x => x !== t) : [...tills, t];
    if (next.length) setGroup(shop.tills.filter(x => next.includes(x)));
  };
  const activeBtn = { background: 'var(--color-accent-active)', color: 'var(--color-text-on-active)', border: '1px solid var(--color-accent-active)' };
  const noteTotal = tender === 'VOUCHER' ? 0 : byNote(tender as Coinage);

  const countCard = (
    <section style={ui.card} aria-label="Count">
      {tillSteps.length > 1 && <StepTitle n={1} title="Count the till" />}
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
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, padding: '10px 12px', borderRadius: 8, background: 'var(--color-bg-hover)' }}>
              <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-text-primary)' }}>Leave {money(tillFloat)} in coins in {till}</span>
              <span style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>Edify knows the float. Count only the cash above it.</span>
            </div>
          )}
          <label style={ui.field} htmlFor="count-total">
            <span style={ui.fieldLabel}>
              {kind === 'skim' || (tillClose && floatField) ? 'Total taken out' : floatField ? 'Cash above the float' : 'Total counted'}{tenders.length > 1 ? `, ${TENDER_LABEL[tender].toLowerCase()}` : ''}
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
          <Disclosure
            label={floatField && kind !== 'skim' ? 'Count the cash above the float by note and coin' : 'Count by note and coin'}
            defaultOpen={byNoteAndCoin || noteTotal > 0}
          >
          <p style={ui.muted}>Enter how many, or the value of each.</p>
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
          </Disclosure>
        </>
      )}
    </section>
  );

  return (
    <div style={ui.page}>
      <div>
        <Link href={fromClose ? `/cash/close?step=${tillClose ? 'tills' : 'safe'}` : '/cash/today'} style={{ ...ui.muted, textDecoration: 'none' }}>
          ← {fromClose ? 'Close the day' : 'Cash today'}
        </Link>
        <h1 style={{ ...ui.h1, marginTop: 6 }}>
          {COUNT_KIND_LABEL[kind]}{safe ? '' : `, ${place}`}
        </h1>
      </div>

      {request && (
        <Notice tone="warn">
          <strong>{REQUEST_LABEL[request.kind]}, asked by {request.by}.</strong> {request.note}
        </Notice>
      )}
      {pret && safe && !request && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span id="safe-type-label" style={ui.fieldLabel}>Count type</span>
          <div role="radiogroup" aria-labelledby="safe-type-label" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {SAFE_TYPES.map(t => (
              <button key={t.kind} type="button" role="radio" aria-checked={t.kind === kind}
                onClick={() => router.replace(`/cash/count?kind=${t.kind}${fromClose ? '&back=close' : ''}`, { scroll: false })}
                style={{ ...ui.ghostBtn, minHeight: 44, ...(t.kind === kind ? activeBtn : {}) }}>
                {t.label}
              </button>
            ))}
          </div>
          <span style={ui.muted}>
            {kind === 'safe-check'
              ? `Count the safe whenever you need to${pret ? ', and every time you take change from it' : ''}. There is no limit on safe counts in a day.`
              : 'Picked the wrong one? Switch here. Your count stays.'}
          </span>
        </div>
      )}

      {pret && event && !zReadWaiting && !drawerless && (
        <Notice tone="neutral">
          {event.kind === 'x-read'
            ? `X-read run on ${till} at ${hmLabel(event.minute)}. Expected cash comes from it: take out everything above the float.`
            : `${till} closed at ${hmLabel(event.minute)} and its figures are in from the till. Count against them.`}
        </Notice>
      )}

      {!safe && !grouping && tillOptions.length > 1 && (
        <div role="radiogroup" aria-label="Till" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {tillOptions.map(t => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={t === till}
              onClick={() => setTill(t)}
              style={{ ...ui.ghostBtn, minHeight: 44, ...(t === till ? activeBtn : {}) }}
            >
              {t}{hasDrawer(shop, t) ? '' : ', no drawer'}
            </button>
          ))}
        </div>
      )}

      {zReadWaiting && event && (
        <section style={{ ...ui.card, maxWidth: 560 }} aria-live="polite" aria-labelledby="zwait-h">
          <h2 id="zwait-h" style={ui.h2}>Waiting for the till</h2>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>
            {till} closed at {hmLabel(event.minute)}. Its figures take 2 to 3 minutes to reach Edify. This page opens the count when they arrive.
          </p>
        </section>
      )}

      {drawerless && !zReadWaiting && (
        <section style={{ ...ui.card, maxWidth: 560 }} aria-labelledby="nodrawer-h">
          <h2 id="nodrawer-h" style={ui.h2}>{till} has no cash drawer</h2>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>Micros has it set up for card only. There is no float and nothing to count.</p>
          {strayCash > 0 && (
            <>
              <Notice tone="warn">
                <strong>Micros recorded {money(strayCash)} taken as cash on {till}{straySale ? ` at ${straySale.time}, logged in as ${straySale.login}` : ''}.</strong> A till with no drawer can&apos;t hold cash. It shows as a {money(strayCash)} variance on {till}.
              </Notice>
              <fieldset style={{ border: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <legend style={{ ...ui.fieldLabel, marginBottom: 4 }}>What happened?</legend>
                {STRAY_CASH_REASONS.map(r => (
                  <label key={r} style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 44, fontSize: 14, cursor: 'pointer' }}>
                    <input type="radio" name="stray-cash" checked={strayReason === r} onChange={() => setStrayReason(r)} style={{ width: 18, height: 18, margin: 0 }} />
                    {r}
                  </label>
                ))}
              </fieldset>
              {strayReason === 'Something else' && (
                <label style={ui.field}>
                  <span style={ui.fieldLabel}>What happened (required)</span>
                  <textarea style={{ ...ui.input, minHeight: 64 }} value={reason} onChange={e => setReason(e.target.value)} />
                </label>
              )}
            </>
          )}
          <SignOff label="Manager on duty" name={sign1.name} />
          {tried && problems.length > 0 && (
            <div role="alert" style={{ color: 'var(--color-error)', fontSize: 13, lineHeight: 1.5 }}>
              {problems.map(p => <div key={p}>{p}</div>)}
            </div>
          )}
          <button type="button" style={{ ...ui.primaryBtn, alignSelf: 'flex-start', minHeight: 44 }} onClick={save}>
            Confirm no cash drawer
          </button>
        </section>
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

      {!zReadWaiting && !drawerless && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16, alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
          {countCard}

          {tillSteps.includes('reconcile') && (
            <section style={ui.card} aria-labelledby="recon-h">
              <StepTitle n={stepNo('reconcile')} title="Reconcile against the till" id="recon-h" />
              <table style={ui.table}>
                <tbody>
                  {floatField ? <ReconRow label="Cash taken out" value={takenOut} /> : <>
                    <ReconRow label="Cash counted" value={takings} />
                    <ReconRow label="Less the float" value={-tillFloat} />
                  </>}
                  {withForeign && foreignCounted > 0 && <ReconRow label="Foreign cash and paper vouchers, in sterling" value={foreignCounted} />}
                  {withSkims && <ReconRow label="Skims" value={skimsFromTill} />}
                  {paidFromTill > 0 && <ReconRow label="Paid outs from the till" value={paidFromTill} />}
                  {shownOthers.map(t => <ReconRow key={t} label={pret ? OTHER_TENDER_LABEL[t] : RECONCILE_ROWS.find(r => RECONCILE_TENDER[r] === t)} value={others[t]} />)}
                  <ReconRow label="Total tendered" value={tendered} strong />
                  <ReconRow label="Till sales" value={tillSales} strong />
                </tbody>
              </table>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={ui.fieldLabel}>Difference</span>
                {shownCount > 0 ? <VarianceText variance={round2(tendered - tillSales)} rules={rules} provisional={provisional} explained={reason.trim().length >= 4} /> : <span style={ui.muted}>Count first</span>}
              </div>
            </section>
          )}

          {tillSteps.includes('indicators') && (
            <section style={ui.card} aria-labelledby="ki-h">
              <StepTitle n={stepNo('indicators')} title="Key indicators" id="ki-h" />
              <TillIndicators shop={shop} tills={tills} upTo={dataTo} picks={indicators} pret={pret} caption={tills.length > 1 ? 'On these tills today' : `On ${till} today`} />
            </section>
          )}

          {tillSteps.includes('restock') && (
            <section style={ui.card} aria-label="Restock">
              <StepTitle n={stepNo('restock')} title="Restock the till" />
              <Check id="restock" label={`${money(floatValue)} float left in ${till} in coins and the till slip filled in`} checked={restocked} onChange={setRestocked} />
            </section>
          )}
        </div>

        <section style={{ ...ui.card, position: 'sticky', top: 12 }} aria-label="Result">
          <div aria-live="polite" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Row label={kind === 'skim' || (tillClose && floatField) ? 'Taking out' : floatField ? 'Cash above the float' : 'Counted'} value={money(kind === 'skim' || floatField ? takings : gbpCounted)} strong />
            {floatField && kind === 'skim' && (
              <p style={ui.muted}>Float left in {till}: {money(floatValue)}. In the till at the X-read: {money(gbpCounted)}.</p>
            )}
            {blind && expected && (
              <p style={ui.muted}>Blind count. Expected cash shows after saving.</p>
            )}
            {expected && !blind && (
              <Row
                label={safe ? (safeMoves ? 'Expected in the safe' : 'Agreed safe float') : tills.length > 1 ? `Expected, ${tills.length} tills` : kind === 'skim' ? 'Expected from the X-read' : floatField ? 'Expected above the float' : 'Expected'}
                value={money(round2((expected.amounts.GBP ?? 0) - (floatField && kind !== 'skim' ? floatValue : 0)))}
              />
            )}
            {safe && safeMoves > 0 && pret && <p style={ui.muted}>Includes {money(safeMoves)} of Loomis change not paid back yet.</p>}
            {expected && !blind && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={ui.fieldLabel}>Variance</span>
                {shownCount > 0 ? <VarianceText variance={gbpVariance} rules={rules} provisional={provisional} explained={reason.trim().length >= 4} /> : <span style={ui.muted}>–</span>}
              </div>
            )}
            {expected && !blind && shownCount > 0 && tenders.filter(t => t !== 'GBP').map(t => (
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
            {tillClose && !floatField && (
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

          {bagged && (
            <div role="group" aria-labelledby="skim-bank-h" style={{ display: 'flex', flexDirection: 'column', gap: 10, borderTop: '1px solid var(--color-border-subtle)', paddingTop: 12 }}>
              <h2 id="skim-bank-h" style={ui.h2}>{kind === 'skim' ? 'Bank the skim' : 'Bank the takings (optional)'}</h2>
              <p style={ui.muted}>
                {kind === 'skim'
                  ? 'Seal it in its own inner bag with a paying-in slip. It goes in the drop safe for Loomis.'
                  : 'Closing the till early? You can bag its takings now, or leave them. Anything not bagged here is bagged at Close the day.'}
              </p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <label style={{ ...ui.field, flex: '1 1 160px' }}>
                  <span style={ui.fieldLabel}>{pret ? 'Inner bag number' : 'Bag number'}</span>
                  <input style={ui.input} inputMode="numeric" placeholder="From the bag seal" value={bagNo} onChange={e => setBagNo(e.target.value.replace(/\D/g, ''))} />
                </label>
                {slipNeeded && (
                  <label style={{ ...ui.field, flex: '1 1 160px' }}>
                    <span style={ui.fieldLabel}>Paying-in slip number</span>
                    <input style={ui.input} inputMode="numeric" value={slipNo} onChange={e => setSlipNo(e.target.value.replace(/\D/g, ''))} />
                  </label>
                )}
              </div>
            </div>
          )}

          {pin ? (
            <>
              <SignOff label={handover ? 'Outgoing manager' : 'Manager on duty'} name={sign1.name} />
              {handover && pret && rules.dualConfirm && (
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
          {needsWitness && (
            <WitnessSelect id="witness" label="Witness, at the count" value={witnessText} onChange={setWitness} people={team.filter(p => p !== countedBy)} />
          )}

          {tried && problems.length > 0 && (
            <div role="alert" style={{ color: 'var(--color-error)', fontSize: 13, lineHeight: 1.5 }}>
              {problems.map(p => <div key={p}>{p}</div>)}
            </div>
          )}
          <button type="button" style={ui.primaryBtn} onClick={save}>
            {pin ? 'Authorise and save' : `Save ${COUNT_KIND_LABEL[kind].toLowerCase()}`}
          </button>
        </section>
      </div>}
      {dialog}
    </div>
  );
}

const RECONCILE_TENDER: Record<string, OtherTender> = {
  Card: 'card', 'App and loyalty cards': 'pret-card', Deliveries: 'deliveries', Coupons: 'icoupon', Vouchers: 'vouchers',
};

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
