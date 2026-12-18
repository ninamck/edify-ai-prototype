'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState, type CSSProperties } from 'react';
import { Check } from 'lucide-react';
import { cashNow } from '@/components/Pret/cashClock';
import * as ui from '../supportCentreUi';
import { useCashShop } from './useCashShop';
import CloseSummary from './CloseSummary';
import PaidOutRow from './PaidOutRow';
import SlipField from './SlipField';
import AddPaidOut from './AddPaidOut';
import TillIndicators, { indicatorEvents, indicatorLabel, indicatorSource } from './TillIndicators';
import { Disclosure, NoShop, Notice, PersonSelect, SignOff, VarianceText, usePasswordSignOff } from './CashUi';
import {
  BAG_KIND_LABEL, CASH_SHOPS, DENOMS, POS_EVENT_LABEL, breakdown, cardSalesForDay, cashSalesUpTo, dayLabel, eventsTotal, hasDrawer, hm, hmLabel,
  money, noBagNumber, round2, signedMoney, slipReference, summariseEvents, tillEvents, tillPaidOuts, wasteForDay, zReadAt,
  type BankingLine, type CashShop, type Coinage, type Collection, type DayClose, type DeclaredLine, type Tender,
} from '../cashFixtures';
import {
  COUNT_KIND_LABEL, allBags, allCollections, cashTasksFor, closeToday, corrected, countPlace, countedOf, dayOf, expectedForCount, expectedTills,
  isSafeCount, newId, nowMinute, safeMovementsBefore, tillDataTo, tillsOf, timeOf, todaysCounts, toleranceOf, type CashCount,
} from '../cashStore';
import { DECLARE_LABEL, depositStatus, dunkinCashDue, openTabsFor, otherTendersFor, tabsTotal, usePretProcess } from '../cashOperators';
import {
  ALL_TOGETHER, BAG_NUMBER, SAFE_AT_CLOSE, SLIP_NUMBER, SLIP_PHOTO, useSetupList, useSetupValue, useShopBanking,
} from '../cashSetup';
import { paidOutsFor, usePaidOutNotes, type PaidOut, type PaidOutNote } from '../paidOuts';
import { usePretState } from '../pretStore';
import { useShopName } from '../shopNames';

type StepId = 'paid-outs' | 'tills' | 'count' | 'safe' | 'bank' | 'sign-off';

const STEP_LABEL: Record<StepId, string> = {
  'paid-outs': 'Paid outs',
  tills: 'Close the tills',
  count: 'Count the cash',
  safe: 'Count the safe',
  bank: 'Bank it',
  'sign-off': 'Check and sign off',
};

type Line = { bagNo: string; slipNo: string; value: string };
type Slip = { photo: string; amount: string; reference: string; bag: string };
type Draft = {
  countText: string;
  qty: Record<string, string>;
  countReason: string;
  lines: Line[];
  slip: Slip;
  noBank: boolean;
  varianceReason: string;
  missingReason: string;
  gift: string;
  bacs: string;
  by: string;
  checkedBy: string;
};

const NO_SLIP: Slip = { photo: '', amount: '', reference: '', bag: '' };
const EMPTY_DRAFT: Draft = {
  countText: '', qty: {}, countReason: '', lines: [{ bagNo: '', slipNo: '', value: '' }], slip: NO_SLIP, noBank: false,
  varianceReason: '', missingReason: '', gift: '', bacs: '', by: '', checkedBy: '',
};

/** A till closed on the till system, when the cash is counted all together afterwards. */
type TillMark = { id: string; siteId: string; till: string; when: string; by: string };
const NO_MARKS: TillMark[] = [];
const useTillMarks = () => usePretState('cash-tills-closed', NO_MARKS);

function useCloseSettings() {
  const [paidOuts] = useSetupValue('paid-outs');
  const [closeCount] = useSetupValue('close-count');
  const safeCounts = useSetupList('safe-counts');
  const bankRecords = useSetupList('bank-records');
  const tillIndicators = useSetupList('till-indicators');
  const dayFigures = useSetupList('day-figures');
  const [pin] = useSetupValue('pin-sign-off');
  const [tillClose] = useSetupValue('till-close');
  const [declarations] = useSetupValue('declarations');
  const [openTabs] = useSetupValue('open-tabs');
  const [charity] = useSetupValue('charity');
  const [reportClose] = useSetupValue('report-close');
  const [twoPerson] = useSetupValue('two-person');
  const [currency] = useSetupValue('currency');
  const [countMethod] = useSetupValue('count-method');
  return {
    paidOuts: paidOuts === 'on',
    together: closeCount === ALL_TOGETHER,
    closeSafe: safeCounts.includes(SAFE_AT_CLOSE),
    slipPhoto: bankRecords.includes(SLIP_PHOTO),
    bagNumbers: bankRecords.includes(BAG_NUMBER),
    slipNumbers: bankRecords.includes(SLIP_NUMBER),
    tillIndicators,
    dayFigures,
    pin: pin === 'on',
    tillClose: tillClose === 'on',
    declarations: declarations === 'on',
    openTabs: openTabs === 'on',
    charity: charity === 'on',
    reportClose: reportClose === 'on',
    twoPerson: twoPerson === 'on',
    currency: (currency === 'USD' ? 'USD' : 'GBP') as Coinage,
    byNoteAndCoin: countMethod === 'Note and coin',
  };
}

/** Where the day has got to, for Today and for this page. */
export function useCloseProgress() {
  const cash = useCashShop();
  const [notes] = usePaidOutNotes();
  const { shop, rules } = cash;
  if (!shop) return undefined;
  const now = cashNow();
  const todays = paidOutsFor(shop, notes, now, 0);
  const close = closeToday(shop.siteId, cash.closes, now);
  const deposit = depositStatus(shop, { ...cash, rules }, now);
  const banked = !!close && !deposit.waiting.some(b => b.day === 0);
  return { todays, openPaidOuts: todays.filter(p => !p.explained), close, deposit, banked };
}

/**
 * One close for every customer: paid outs, close the tills, count, safe, bank,
 * then check and sign off. Set-up decides which steps show and what each asks
 * for. Nothing has to be done before moving on; what is still open when the
 * day is signed off needs a note.
 */
export default function CloseFlow() {
  const cash = useCashShop();
  const s = useCloseSettings();
  const pret = usePretProcess();
  const [notes, setNotes] = usePaidOutNotes();
  const [marks, setMarks] = useTillMarks();
  const { bankingFor } = useShopBanking();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [tried, setTried] = useState<StepId[]>([]);
  const [announce, setAnnounce] = useState('');
  const [mocked, setMocked] = useState('');
  const { ask, dialog } = usePasswordSignOff();
  const { shop, rules, me } = cash;
  if (!shop) return <NoShop />;

  const now = cashNow();
  const closed = closeToday(shop.siteId, cash.closes, now);
  if (closed) return <Closed close={closed} slipPhoto={s.slipPhoto} paidOuts={s.paidOuts} wantsDeposit={params.get('step') === 'deposit'} />;

  const set = (p: Partial<Draft>) => setDraft(prev => ({ ...prev, ...p }));
  const team = shop.team;
  const dataTo = Math.min(hm(shop.close), Math.max(0, tillDataTo(shop, now)));
  const today = todaysCounts(cash.counts, shop.siteId, now);

  // Paid outs
  const tillPaidOutsToday = s.paidOuts ? paidOutsFor(shop, notes, now, 0) : [];
  const openPaidOuts = tillPaidOutsToday.filter(p => !p.explained);
  const typedPaidOuts = today.filter(c => c.kind === 'paid-out');
  const savePaidOut = (id: string, note: PaidOutNote) => setNotes(prev => ({ ...prev, [id]: note }));

  // Tills
  const floatOf = (c: CashCount) => c.tillFloat ?? rules.tillFloat * tillsOf(c).length;
  const tillCloses = today.filter(c => c.kind === 'cash-out').map(c => {
    const exp = expectedForCount(c, cash.counts, rules, now);
    return {
      count: c, till: countPlace(c), float: floatOf(c), provisional: !!exp?.provisional,
      counted: corrected(c.id, 'counted', countedOf(c).GBP ?? 0, cash.corrections),
      expected: exp?.amounts.GBP ?? 0,
    };
  });
  const marksToday = marks.filter(m => m.siteId === shop.siteId && dayOf(m.when, now) === 0);
  const closedTills = s.together ? marksToday.map(m => m.till) : tillCloses.flatMap(t => tillsOf(t.count));
  const notClosed = shop.tills.filter(t => !closedTills.includes(t));

  // Count, when the cash is counted all together
  const due = dunkinCashDue(shop, tillPaidOutsToday, dataTo);
  const typedFromTills = typedPaidOuts.filter(c => c.till);
  const typedFromTillsValue = round2(typedFromTills.reduce((t, c) => t + (countedOf(c).GBP ?? 0), 0));
  const cashDue = round2(due.due - typedFromTillsValue);
  const noteTotal = round2(DENOMS[s.currency].reduce((t, d) => t + (Number(draft.qty[d.id]) || 0) * d.value, 0));
  const counted = noteTotal > 0 ? noteTotal : draft.countText === '' ? undefined : round2(Number(draft.countText));
  const countVariance = counted === undefined ? 0 : round2(counted - cashDue);
  const countTol = counted === undefined ? 'ok' : toleranceOf(countVariance, rules);
  const countProblems: string[] = [];
  if (counted === undefined || Number.isNaN(counted)) countProblems.push('Enter the cash you counted.');
  if (countTol === 'reason' && draft.countReason.trim().length < 4) countProblems.push(`The difference is over ${money(rules.reasonAt)}. Say why.`);

  // Safe
  const safeCounts = today.filter(c => isSafeCount(c.kind));
  const safeClosed = safeCounts.some(c => c.kind === 'safe-close');

  // Bank
  const skims = today.filter(c => c.kind === 'skim');
  const looseSkimTotal = round2(skims.filter(c => !c.bagNo).reduce((t, c) => t + corrected(c.id, 'counted', countedOf(c).GBP ?? 0, cash.corrections), 0));
  const unbagged = tillCloses.filter(t => !t.count.bagNo && t.counted - t.float > 0);
  const looseTillTotal = round2(unbagged.reduce((t, x) => t + x.counted - x.float, 0));
  const toBank = s.together ? Math.max(0, counted ?? 0) : round2(looseTillTotal + looseSkimTotal);
  const bankExpected = s.together ? cashDue : round2(unbagged.reduce((t, x) => t + Math.max(0, x.expected - x.float), 0) + looseSkimTotal);
  const foreign: Partial<Record<Tender, number>> = {};
  for (const t of rules.tenders.filter(x => x !== 'GBP')) {
    const v = round2(tillCloses.reduce((sum, r) => sum + (countedOf(r.count)[t] ?? 0), 0));
    if (v) foreign[t] = v;
  }
  const todaysBags = allBags(shop.siteId, cash.closes, cash.collections, cash.corrections, now, cash.counts).filter(b => b.day === 0);
  const lineValues = draft.lines.map((l, i) =>
    i === draft.lines.length - 1 ? round2(toBank - draft.lines.slice(0, -1).reduce((t, x) => t + (Number(x.value) || 0), 0)) : Number(l.value) || 0,
  );
  const { bank, bagNeeded } = bankingFor(shop.siteId);
  const deposit = depositStatus(shop, { ...cash, rules }, now);
  const depositTotal = round2(deposit.waitingValue + toBank);
  const bankProblems: string[] = [];
  if (s.slipPhoto) {
    if (!draft.noBank && depositTotal > 0) bankProblems.push(...slipProblems(draft.slip, bagNeeded, bank));
  } else if (toBank > 0) {
    draft.lines.forEach((l, i) => {
      const which = draft.lines.length > 1 ? ` for bag ${i + 1}` : '';
      if (s.bagNumbers ? !/^\d{5,}$/.test(l.bagNo) : l.bagNo !== '' && !/^\d{3,}$/.test(l.bagNo)) {
        bankProblems.push(`Enter the number from the bag seal${which}${s.bagNumbers ? '' : ', or leave it blank'}.`);
      }
      if (s.slipNumbers && !/^\d{4,}$/.test(l.slipNo)) bankProblems.push(`Enter the paying-in slip number${which}.`);
    });
    if (lineValues.some(v => v < 0)) bankProblems.push('Bag values are more than the cash to bank.');
    const numbers = [...todaysBags.map(b => b.bagNo), ...draft.lines.map(l => l.bagNo).filter(Boolean)];
    const slips = [...todaysBags.map(b => b.slipNo ?? ''), ...draft.lines.map(l => l.slipNo)].filter(Boolean);
    const twice = [...new Set([...numbers.filter((n, i) => numbers.indexOf(n) !== i), ...slips.filter((n, i) => slips.indexOf(n) !== i)])];
    if (twice.length) bankProblems.push(`Used twice today: ${twice.join(', ')}.`);
  }
  const charityTask = s.charity ? cashTasksFor(shop.siteId, { ...cash, rules }, now).find(t => t.id === 'charity' && t.status !== 'done') : undefined;

  // The day in numbers
  const takingsCash = round2(shop.tills.reduce((t, _, i) => t + (cashSalesUpTo(shop, i, 0, dataTo, ['GBP']).GBP ?? 0), 0));
  const takingsCard = cardSalesForDay(shop, 0, takingsCash);
  const events = tillEvents(shop, 0).filter(e => e.minute <= dataTo);
  const summary = summariseEvents(events);
  const waste = wasteForDay(shop, 0);
  const zAt = zReadAt(shop);
  const zCash = round2(shop.tills.reduce((t, _, i) => t + (cashSalesUpTo(shop, i, 0, hm(shop.close), ['GBP']).GBP ?? 0), 0));
  const takenOut = round2(skims.reduce((t, c) => t + (countedOf(c).GBP ?? 0), 0) + tillCloses.reduce((t, x) => t + Math.max(0, x.counted - x.float), 0));
  const showDeclarations = s.declarations && !s.tillClose;
  const otherTenders = otherTendersFor(shop, 0);
  const paidOutTotal = eventsTotal(tillPaidOuts(shop, 0, { upTo: dataTo }));
  const figureValue = (name: string): string => {
    if (name === 'Cash takings') return money(takingsCash);
    if (name === 'Card takings') return money(takingsCard);
    if (name === 'Waste') return money(waste);
    if (name === 'Paid outs') return money(round2(paidOutTotal + typedPaidOuts.reduce((t, c) => t + (countedOf(c).GBP ?? 0), 0)));
    const evs = indicatorEvents(name === 'Deliveries' ? indicatorSource(shop, 0).filter(e => e.minute <= dataTo) : events, name);
    return name === 'No-sales' ? String(evs.length) : `${evs.length}, ${money(eventsTotal(evs))}`;
  };
  const cashDeclared = s.together ? counted ?? 0 : round2(tillCloses.reduce((t, x) => t + Math.max(0, x.counted - x.float), 0) + looseSkimTotal);
  const declarations: DeclaredLine[] = [
    { id: 'cash', label: DECLARE_LABEL.cash, expected: bankExpected, declared: cashDeclared, auto: true },
    { id: 'card', label: DECLARE_LABEL.card, expected: takingsCard, declared: takingsCard, auto: true },
    ...(paidOutTotal ? [{ id: 'paid-out', label: DECLARE_LABEL['paid-out'], expected: paidOutTotal, declared: paidOutTotal, auto: true }] : []),
    { id: 'gift', label: DECLARE_LABEL.gift, expected: otherTenders.gift, declared: round2(Number(draft.gift) || 0) },
    { id: 'bacs', label: DECLARE_LABEL.bacs, expected: otherTenders.bacs, declared: round2(Number(draft.bacs) || 0) },
  ];
  const tabsCarried = openTabsFor(shop, 0);
  const tabsBrought = tabsTotal(openTabsFor(shop, -1));

  // Sign-off
  const variance = s.together ? countVariance : round2(tillCloses.reduce((t, x) => t + x.counted - x.expected, 0));
  const tillsExplained = tillCloses.every(t => !!t.count.reason || toleranceOf(round2(t.counted - t.expected), rules) !== 'reason');
  const needsVarianceReason = !s.together && toleranceOf(variance, rules) === 'reason' && !tillsExplained;
  const missing: string[] = [
    ...(notClosed.length ? [`${notClosed.join(', ')} not closed`] : []),
    ...(s.closeSafe && !safeClosed ? ['Closing safe count'] : []),
  ];
  const by = s.pin ? me.name : team.includes(draft.by) ? draft.by : team.includes(me.name) ? me.name : team[0];
  const checkRequired = !s.pin && (s.together ? s.twoPerson : rules.dualConfirm);
  const signProblems: string[] = [];
  if (s.together ? countProblems.length > 0 : !tillCloses.length) signProblems.push(s.together ? 'Count the cash first.' : 'Close at least one till first.');
  if (bankProblems.length) signProblems.push(`Finish Bank it first. ${bankProblems[0]}`);
  if (needsVarianceReason && draft.varianceReason.trim().length < 4) signProblems.push(`The day is over ${money(rules.reasonAt)} out. Say why.`);
  if (missing.length && draft.missingReason.trim().length < 4) signProblems.push(`Say what is still open and why${s.reportClose ? '. It goes to Audit' : ''}.`);
  if (showDeclarations && (draft.gift === '' || draft.bacs === '')) signProblems.push('Enter gift cards and BACS, or 0.');
  if (checkRequired && !draft.checkedBy) signProblems.push('Choose who checked the cash.');
  if (draft.checkedBy && draft.checkedBy === by) signProblems.push('The checker must be someone else.');

  // Steps
  const steps = ([
    s.paidOuts && 'paid-outs', 'tills', s.together && 'count', s.closeSafe && 'safe', 'bank', 'sign-off',
  ] as (StepId | false)[]).filter((x): x is StepId => !!x);
  const oneTill = shop.tills.length === 1;
  const labelOf = (id: StepId) => (id === 'tills' && oneTill ? 'Close the till' : STEP_LABEL[id]);
  const asked = params.get('step') as StepId | null;
  const step = asked && steps.includes(asked) ? asked : steps[0];
  const at = steps.indexOf(step);
  const finished: Record<StepId, boolean> = {
    'paid-outs': openPaidOuts.length === 0,
    tills: notClosed.length === 0,
    count: countProblems.length === 0,
    safe: safeClosed,
    bank: (s.slipPhoto && draft.noBank) || ((s.slipPhoto ? depositTotal : toBank) > 0
      ? !bankProblems.length
      : s.together ? counted !== undefined : notClosed.length === 0),
    'sign-off': false,
  };
  const problemsFor: Partial<Record<StepId, string[]>> = { count: countProblems, bank: bankProblems };
  const go = (id: StepId, message = '') => {
    router.replace(`${pathname}?step=${id}`, { scroll: false });
    setAnnounce(message);
    window.scrollTo({ top: 0 });
  };
  const next = () => {
    if (problemsFor[step]?.length) {
      setTried(prev => [...prev, step]);
      return;
    }
    const n = steps[at + 1];
    if (n) go(n, `Step ${at + 2} of ${steps.length}: ${labelOf(n).toLowerCase()}.`);
  };
  const back = at > 0 ? () => go(steps[at - 1]) : undefined;
  const showProblems = (id: StepId) => tried.includes(id) && (problemsFor[id]?.length ?? 0) > 0;
  const backTo = (kind: string) => `/cash/count?kind=${kind}&back=close`;

  /** Demo only: closes every open till at its expected cash. */
  const mockTills = () => {
    const added: CashCount[] = [];
    const when = now.toISOString();
    const witness = team.find(p => p !== me.name);
    for (const till of notClosed) {
      const float = hasDrawer(shop, till) ? rules.tillFloat : 0;
      const exp = expectedTills(shop, [till], nowMinute(now), cash.counts, rules, now).amounts;
      const base = { id: newId('count'), siteId: shop.siteId, when, kind: 'cash-out' as const, till, countedBy: me.name };
      if (!float) {
        added.push({ ...base, qty: {}, tillFloat: 0, managerSigned: pret || undefined, reason: exp.GBP ? 'Card pressed as cash.' : undefined });
        continue;
      }
      const gbp = pret ? Math.max(0, round2((exp.GBP ?? 0) - float)) : exp.GBP ?? 0;
      const qty: CashCount['qty'] = { GBP: breakdown(gbp, 'GBP', 20) };
      if (exp.EUR) qty.EUR = breakdown(exp.EUR, 'EUR', 20);
      if (exp.USD) qty.USD = breakdown(exp.USD, 'USD', 20);
      added.push({ ...base, qty, vouchers: exp.VOUCHER || undefined, ...(pret ? { tillFloat: float, restocked: true, managerSigned: true, witness } : {}) });
    }
    cash.setCounts(prev => [...prev, ...added]);
    setMocked(added.length ? `Demo: closed ${added.length} ${added.length === 1 ? 'till' : 'tills'} at the expected cash.` : 'Demo: every till was already closed.');
  };
  /** Demo only: a closing safe count at the expected amount. */
  const mockSafe = () => {
    const expectedSafe = round2(rules.safeFloat + safeMovementsBefore(shop.siteId, nowMinute(now) + 1, cash.counts, now));
    cash.setCounts(prev => [...prev, {
      id: newId('count'), siteId: shop.siteId, when: now.toISOString(), kind: 'safe-close', qty: { GBP: breakdown(expectedSafe, 'GBP', 20) }, countedBy: me.name,
      ...(pret ? { managerSigned: true } : {}),
    }]);
  };
  const markClosed = (tills: string[]) => setMarks(prev => [
    ...prev, ...tills.map(till => ({ id: newId('till'), siteId: shop.siteId, till, when: now.toISOString(), by: me.name })),
  ]);

  const commit = () => {
    const id = newId('close');
    const banking: BankingLine[] = toBank <= 0
      ? []
      : s.slipPhoto
        ? [{ bagNo: noBagNumber(id), value: toBank }]
        : draft.lines.map((l, i) => ({
          bagNo: l.bagNo.trim() || noBagNumber(i ? `${id}-${i}` : id),
          value: lineValues[i],
          kind: 'takings' as const,
          ...(s.slipNumbers ? { slipNo: l.slipNo } : {}),
          ...(i === 0 && Object.keys(foreign).length ? { foreign } : {}),
        }));
    const record: DayClose = {
      id,
      siteId: shop.siteId,
      day: 0,
      when: now.toISOString(),
      by,
      checkedBy: draft.checkedBy || undefined,
      tills: s.together
        ? [{ till: 'All tills', expected: cashDue, counted: counted ?? 0, countedBy: by }]
        : tillCloses.map(t => ({ till: t.till, expected: t.expected, counted: t.counted, countedBy: t.count.countedBy })),
      takingsCash,
      takingsCard,
      ...summary,
      waste,
      variance,
      varianceReason: (s.together ? draft.countReason : [draft.varianceReason, ...tillCloses.map(t => t.count.reason ?? '')].filter(Boolean).join(' ')).trim() || undefined,
      missing,
      missingReason: missing.length ? draft.missingReason.trim() : undefined,
      banking,
      ...(s.pin ? { managerSigned: true } : {}),
      ...(showDeclarations ? { declarations } : {}),
      ...(s.openTabs ? { tabsCarried: tabsTotal(tabsCarried), tabsBrought } : {}),
    };
    cash.setCloses(prev => [...prev, record]);
    if (s.slipPhoto && !draft.noBank && draft.slip.photo) {
      const collection: Collection = {
        id: newId('coll'), siteId: shop.siteId, when: now.toISOString(), company: bank, collector: by, outerBag: draft.slip.bag.trim(),
        bagNos: [...deposit.waiting.map(b => b.bagNo), ...banking.map(b => b.bagNo)], value: round2(Number(draft.slip.amount)),
        handedOverBy: by, method: 'bank-run', reference: draft.slip.reference.trim(), bankName: bank, slip: draft.slip.photo,
      };
      cash.setCollections(prev => [...prev, collection]);
    }
    router.replace(pathname, { scroll: false });
    window.scrollTo({ top: 0 });
  };
  const signOff = () => {
    setTried(prev => [...prev, 'sign-off']);
    if (signProblems.length) return;
    if (s.pin) ask({ action: 'Close the day', signers: [me.name], onSigned: commit });
    else commit();
  };

  const nav = (
    <div style={actions}>
      {step !== 'sign-off' && (
        <button type="button" style={btn(ui.primaryBtn)} onClick={next}>Next: {labelOf(steps[at + 1]).toLowerCase()}</button>
      )}
      {back && <button type="button" style={btn(ui.ghostBtn)} onClick={back}>Back</button>}
    </div>
  );
  const errors = (list: string[]) => (
    <div role="alert" style={{ color: 'var(--color-error)', fontSize: 13, lineHeight: 1.5 }}>
      {list.map(p => <div key={p}>{p}</div>)}
    </div>
  );
  const heading = (title: string, help: string) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <p style={{ ...ui.muted, margin: 0, fontWeight: 700 }}>Step {at + 1} of {steps.length}</p>
      <h2 style={{ ...ui.h2, fontSize: 20 }}>{title}</h2>
      <p style={{ ...ui.muted, margin: 0 }}>{help}</p>
    </div>
  );

  return (
    <div style={ui.page}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          <Link href="/cash/today" style={{ ...ui.muted, textDecoration: 'none' }}>← Cash today</Link>
          <h1 style={{ ...ui.h1, marginTop: 6 }}>Close the day</h1>
        </div>
        <StepBar steps={steps} current={step} finished={finished} labelOf={labelOf} onPick={id => go(id)} />
      </div>
      <p role="status" aria-live="polite" style={srOnly}>{announce}</p>
      {dataTo < hm(shop.close) && <Notice tone="warn">Till data runs to {hmLabel(dataTo)}. Expected cash updates when the rest arrives.</Notice>}

      {step === 'paid-outs' && (
        <section style={ui.card} aria-label="Paid outs">
          {heading('What were today\u2019s paid outs for?', 'Pick what each one from the till was for, and add any the till missed.')}
          <h3 style={subhead}>From the till</h3>
          {tillPaidOutsToday.length === 0
            ? <p style={{ margin: 0, fontSize: 14 }}>No paid outs from the till today.</p>
            : <PaidOutList todays={tillPaidOutsToday} me={me.name} onSave={savePaidOut} />}
          {openPaidOuts.length > 0 && (
            <p style={{ margin: 0, fontSize: 14 }}>{openPaidOuts.length} still to explain. You can do it later, even after the day is closed.</p>
          )}
          <h3 style={subhead}>Not on the till</h3>
          <p style={{ ...ui.muted, marginTop: -6 }}>Cash someone took without ringing it through. Only add what isn&rsquo;t listed above.</p>
          <AddPaidOut
            shop={shop} me={me.name} entries={typedPaidOuts} onAdd={c => cash.setCounts(prev => [...prev, c])}
            label="Add a paid out the till missed"
          />
          {nav}
        </section>
      )}

      {step === 'tills' && (
        <section style={ui.card} aria-label={labelOf('tills')}>
          {heading(labelOf('tills'), s.together
            ? oneTill
              ? 'Run the end of day on the till and take the drawer to the office. You count the cash in the next step.'
              : 'Run the end of day on each till and take its drawer to the office. You count the cash in the next step.'
            : oneTill ? 'Close the till on the till system, then count it here.' : 'Close each till on the till system, then count it here.')}
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'baseline' }}>
            {!oneTill && <span style={ui.muted}>{closedTills.length} of {shop.tills.length} closed</span>}
            {!s.together && notClosed.length > 0 && <button type="button" style={ui.textBtn} onClick={mockTills}>Demo: close every till</button>}
          </div>
          {mocked && <Notice tone="good">{mocked}</Notice>}
          {s.together ? (
            <ul className="row-list" style={ui.rowList}>
              {shop.tills.map((till, i) => {
                const mark = marksToday.find(m => m.till === till);
                return (
                  <li key={till} style={{ ...ui.listRow, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: '1 1 220px' }}>
                      <span style={{ fontWeight: 600 }}>{till}</span>
                      <span style={ui.muted}>
                        {mark ? `Closed by ${mark.by} at ${timeOf(mark.when)}` : `Cash sales ${money(cashSalesUpTo(shop, i, 0, dataTo, ['GBP']).GBP ?? 0)}, to ${hmLabel(dataTo)}`}
                      </span>
                    </span>
                    {mark ? (
                      <button type="button" style={btn(ui.ghostBtn)} onClick={() => setMarks(prev => prev.filter(m => m.id !== mark.id))} aria-label={`Undo close of ${till}`}>Undo</button>
                    ) : (
                      <button type="button" style={btn(ui.primaryBtn)} onClick={() => markClosed([till])}>Mark {till} closed</button>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <div style={{ overflowX: 'auto' }} tabIndex={0} role="region" aria-label="Tills">
              <table style={ui.table}>
                <thead>
                  <tr>
                    <th style={ui.th}>Till</th>
                    <th style={ui.thNum}>Expected</th>
                    <th style={ui.thNum}>Counted</th>
                    <th style={ui.th}>Variance</th>
                    <th style={ui.th}>Closed by</th>
                  </tr>
                </thead>
                <tbody>
                  {tillCloses.map(t => (
                    <tr key={t.count.id}>
                      <td style={{ ...ui.td, whiteSpace: 'nowrap' }}>
                        {t.till}
                        <div style={ui.muted}>{tillsOf(t.count).every(x => hasDrawer(shop, x)) ? 'Closed' : 'No cash drawer'}, {timeOf(t.count.when)}</div>
                      </td>
                      <td style={ui.tdNum}>{money(t.expected)}</td>
                      <td style={ui.tdNum}>{money(t.counted)}</td>
                      <td style={ui.td}>
                        <VarianceText variance={round2(t.counted - t.expected)} rules={rules} provisional={t.provisional} explained={!!t.count.reason} />
                        {t.count.reason && <div style={ui.muted}>{t.count.reason}</div>}
                      </td>
                      <td style={ui.td}>{t.count.countedBy}{t.count.checkedBy ? `, checked by ${t.count.checkedBy}` : ''}</td>
                    </tr>
                  ))}
                  {notClosed.map(till => (
                    <tr key={till}>
                      <td style={{ ...ui.td, whiteSpace: 'nowrap' }}>{till}</td>
                      <td style={ui.td} colSpan={4}>
                        <Link href={`${backTo('cash-out')}&till=${encodeURIComponent(till)}`} style={{ ...btn(ui.ghostBtn), display: 'inline-flex' }}>Close {till}</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {s.together && notClosed.length > 1 && (
            <button type="button" style={{ ...btn(ui.ghostBtn), alignSelf: 'flex-start' }} onClick={() => markClosed(notClosed)}>Mark every till closed</button>
          )}
          {s.together && s.tillIndicators.length > 0 && (
            <>
              <h3 style={subhead}>Key indicators</h3>
              <TillIndicators shop={shop} tills={shop.tills} upTo={dataTo} picks={s.tillIndicators} pret={pret} caption={oneTill ? `On ${shop.tills[0]} today` : 'On the tills today'} />
            </>
          )}
          {nav}
        </section>
      )}

      {step === 'count' && (
        <section style={ui.card} aria-label="Count the cash">
          {heading('Count the cash', 'Cash due comes from the till. Enter what you counted.')}
          <table style={ui.table}>
            <tbody>
              <tr><td style={ui.td}>Cash sales<div style={ui.muted}>From the till, to {hmLabel(dataTo)}</div></td><td style={ui.tdNum}>{money(due.sales)}</td></tr>
              {(s.paidOuts || typedFromTills.length > 0) && (
                <tr>
                  <td style={ui.td}>
                    Paid outs
                    <div style={ui.muted}>
                      {[s.paidOuts && `${tillPaidOutsToday.length} from the till`, typedFromTills.length > 0 && `${typedFromTills.length} added by hand`].filter(Boolean).join(', ')}
                    </div>
                  </td>
                  <td style={ui.tdNum}>−{money(round2((s.paidOuts ? due.paidOut : 0) + typedFromTillsValue))}</td>
                </tr>
              )}
              {due.paidIns.length > 0 && (
                <tr>
                  <td style={ui.td}>Paid ins<div style={ui.muted}>{due.paidIns.map(p => `${p.reason}, ${hmLabel(p.minute)}`).join('. ')}</div></td>
                  <td style={ui.tdNum}>+{money(due.paidIn)}</td>
                </tr>
              )}
              <tr><td style={{ ...ui.td, fontWeight: 700 }}>Cash due</td><td style={{ ...ui.tdNum, fontWeight: 700 }}>{money(cashDue)}</td></tr>
            </tbody>
          </table>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <label style={{ ...ui.field, flex: '0 1 220px' }} htmlFor="close-counted">
              <span style={ui.fieldLabel}>Cash counted</span>
              <input
                id="close-counted"
                style={{ ...ui.input, minHeight: 44, fontSize: 18, fontWeight: 700, fontVariantNumeric: 'tabular-nums', background: noteTotal > 0 ? 'var(--color-bg-surface)' : '#ffffff' }}
                inputMode="decimal"
                placeholder="0.00"
                aria-describedby="close-counted-hint"
                readOnly={noteTotal > 0}
                value={noteTotal > 0 ? noteTotal.toFixed(2) : draft.countText}
                onChange={e => set({ countText: e.target.value.replace(/[^\d.]/g, '') })}
              />
            </label>
            {counted !== undefined && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', minHeight: 44 }} aria-live="polite">
                <span style={ui.fieldLabel}>Difference</span>
                <VarianceText variance={countVariance} rules={rules} explained={draft.countReason.trim().length >= 4} />
              </div>
            )}
          </div>
          <span id="close-counted-hint" style={{ ...ui.muted, marginTop: -6 }}>
            {noteTotal > 0 ? `Totalled from ${s.currency === 'USD' ? 'bills' : 'notes'} and coins.` : `Or count ${s.currency === 'USD' ? 'bills' : 'notes'} and coins below.`}
          </span>
          <DenomTables currency={s.currency} qty={draft.qty} open={s.byNoteAndCoin} onChange={qty => set({ qty })} />
          {countTol === 'reason' && (
            <label style={ui.field} htmlFor="close-reason">
              <span style={ui.fieldLabel}>Why is it over {money(rules.reasonAt)} out?</span>
              <textarea id="close-reason" style={{ ...ui.input, minHeight: 56 }} value={draft.countReason} onChange={e => set({ countReason: e.target.value })} />
            </label>
          )}
          {showProblems('count') && errors(countProblems)}
          {nav}
        </section>
      )}

      {step === 'safe' && (
        <section style={ui.card} aria-label="Count the safe">
          {heading('Count the safe', 'The closing safe count, after the tills are closed.')}
          {safeCounts.length === 0 ? <p style={{ margin: 0, fontSize: 14 }}>No safe counts yet today.</p> : (
            <ul className="row-list" style={ui.rowList}>
              {safeCounts.map(c => {
                const exp = expectedForCount(c, cash.counts, rules, now)?.amounts.GBP ?? 0;
                const got = countedOf(c).GBP ?? 0;
                return (
                  <li key={c.id} style={{ ...ui.listRow, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: '1 1 220px' }}>
                      <span style={{ fontWeight: 600 }}>{COUNT_KIND_LABEL[c.kind]}, {timeOf(c.when)}</span>
                      <span style={ui.muted}>{money(got)} counted by {c.countedBy}, expected {money(exp)}</span>
                    </span>
                    <VarianceText variance={round2(got - exp)} rules={rules} explained={!!c.reason} />
                  </li>
                );
              })}
            </ul>
          )}
          {!safeClosed && (
            <div style={actions}>
              <Link href={backTo('safe-close')} style={btn(ui.ghostBtn)}>Count the safe</Link>
              <button type="button" style={ui.textBtn} onClick={mockSafe}>Demo: count the safe</button>
            </div>
          )}
          {nav}
        </section>
      )}

      {step === 'bank' && (
        <section style={ui.card} aria-label="Bank it">
          {heading(s.slipPhoto ? 'Photograph the bank slip' : 'Bank it', s.slipPhoto
            ? 'Edify reads the amount and reference. Check them.'
            : `Seal what is left to bank${s.bagNumbers ? ' and enter the number from each bag seal' : ''}${s.slipNumbers ? ', with its paying-in slip' : ''}.`)}
          {s.slipPhoto ? (
            depositTotal <= 0 ? <p style={{ margin: 0, fontSize: 14 }}>Nothing waiting to bank.</p> : draft.noBank ? (
              <div style={actions}>
                <p style={{ margin: 0, fontSize: 14 }}>Not going to the bank today. {money(depositTotal)} stays in the safe.</p>
                <button type="button" style={btn(ui.ghostBtn)} onClick={() => set({ noBank: false })}>Bank it today after all</button>
              </div>
            ) : (
              <>
                <SlipForm
                  slip={draft.slip}
                  onChange={slip => set({ slip })}
                  shop={shop}
                  toDeposit={depositTotal}
                  days={[...deposit.waiting.map(b => `${dayLabel(b.day, now)} ${money(b.value)}`), ...(toBank > 0 ? [`Today ${money(toBank)}`] : [])].join(', ')}
                  bank={bank}
                  bagNeeded={bagNeeded}
                />
                <button type="button" style={{ ...btn(ui.ghostBtn), alignSelf: 'flex-start' }} onClick={() => set({ noBank: true, slip: NO_SLIP })}>Not going to the bank today</button>
              </>
            )
          ) : (
            <>
              <p style={{ margin: 0, fontSize: 14 }}>
                To bank: <strong>{money(toBank)}</strong>
                {!s.together && looseSkimTotal > 0 ? `, ${money(looseTillTotal)} from the tills and ${money(looseSkimTotal)} from skims` : ''}
                {bankExpected !== toBank ? `. Expected ${money(bankExpected)}` : ''}.
              </p>
              {todaysBags.length > 0 && (
                <>
                  <h3 style={subhead}>Already bagged today</h3>
                  <ul className="row-list" style={ui.rowList}>
                    {todaysBags.map(b => (
                      <li key={b.bagNo} style={ui.listRow}>
                        <span>{BAG_KIND_LABEL[b.kind]}{b.till ? `, ${b.till}` : ''}: bag {b.shownBagNo}{b.slipNo ? `, slip ${b.slipNo}` : ''}</span>
                        <span style={{ fontVariantNumeric: 'tabular-nums' }}>{money(b.value)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {toBank <= 0 ? <p style={ui.muted}>Nothing left to bag.</p> : (
                <>
                  {draft.lines.map((l, i) => {
                    const setLine = (p: Partial<Line>) => set({ lines: draft.lines.map((x, j) => (j === i ? { ...x, ...p } : x)) });
                    const name = draft.lines.length > 1 ? `Bag ${i + 1}` : 'Bag';
                    return (
                      <div key={i} role="group" aria-label={name} style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                        <label style={{ ...ui.field, flex: '1 1 160px' }}>
                          <span style={ui.fieldLabel}>{name} number{s.bagNumbers ? '' : ' (optional)'}</span>
                          <input style={ui.input} inputMode="numeric" value={l.bagNo} placeholder="From the bag seal" onChange={e => setLine({ bagNo: e.target.value.replace(/\D/g, '') })} />
                        </label>
                        {s.slipNumbers && (
                          <label style={{ ...ui.field, flex: '1 1 160px' }}>
                            <span style={ui.fieldLabel}>Paying-in slip number</span>
                            <input style={ui.input} inputMode="numeric" value={l.slipNo} onChange={e => setLine({ slipNo: e.target.value.replace(/\D/g, '') })} />
                          </label>
                        )}
                        <label style={{ ...ui.field, flex: '1 1 140px' }}>
                          <span style={ui.fieldLabel}>Value</span>
                          {i === draft.lines.length - 1 ? (
                            <span style={{ ...ui.input, display: 'flex', alignItems: 'center', background: 'var(--color-bg-surface)' }} aria-live="polite">
                              {money(lineValues[i])}{draft.lines.length > 1 ? ' (the rest)' : ''}
                            </span>
                          ) : (
                            <input style={ui.input} inputMode="decimal" value={l.value} onChange={e => setLine({ value: e.target.value.replace(/[^\d.]/g, '') })} />
                          )}
                        </label>
                        {draft.lines.length > 1 && (
                          <button type="button" style={btn(ui.ghostBtn)} onClick={() => set({ lines: draft.lines.filter((_, j) => j !== i) })}>Remove {name.toLowerCase()}</button>
                        )}
                      </div>
                    );
                  })}
                  {Object.keys(foreign).length > 0 && (
                    <p style={ui.muted}>Also in the first bag: {(Object.keys(foreign) as Tender[]).map(t => money(foreign[t] ?? 0, t)).join(', ')}.</p>
                  )}
                  {draft.lines.length < 2 && (
                    <button type="button" style={{ ...btn(ui.ghostBtn), alignSelf: 'flex-start' }}
                      onClick={() => set({ lines: [{ ...draft.lines[0], value: String(round2(toBank / 2)) }, { bagNo: '', slipNo: '', value: '' }] })}>
                      Add a second bag
                    </button>
                  )}
                </>
              )}
            </>
          )}
          {charityTask && (
            <Notice tone="neutral">
              Charity banking is due. <Link href="/cash/charity" style={{ color: 'inherit', fontWeight: 700 }}>Bank the charity box</Link>
            </Notice>
          )}
          {showProblems('bank') && errors(bankProblems)}
          {nav}
        </section>
      )}

      {step === 'sign-off' && (
        <>
          <section style={ui.card} aria-label="Check the day">
            {heading('Check and sign off', 'Check the day, then sign it off.')}
            <h3 style={subhead}>The day in numbers</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
              {s.dayFigures.map(f => <Figure key={f} label={indicatorLabel(f, pret)} value={figureValue(f)} />)}
              <Figure label="Variance" value={signedMoney(variance)} />
            </div>
            {s.tillClose && (
              <p style={{ margin: 0, fontSize: 14 }}>
                {nowMinute(now) >= zAt
                  ? `${POS_EVENT_LABEL['z-read']} at ${hmLabel(zAt)}: cash ${money(zCash)}. Skims and till takings come to ${money(takenOut)}${round2(takenOut - zCash) ? `, ${signedMoney(round2(takenOut - zCash))} against it` : ', matching it'}.`
                  : `The Z-read runs once every till is closed, at about ${hmLabel(zAt)}.`}
              </p>
            )}
            {needsVarianceReason && (
              <label style={ui.field}>
                <span style={ui.fieldLabel}>The day is {signedMoney(variance)} out. Why?</span>
                <textarea style={{ ...ui.input, minHeight: 56 }} value={draft.varianceReason} onChange={e => set({ varianceReason: e.target.value })} />
              </label>
            )}
          </section>

          {showDeclarations && (
            <section style={ui.card} aria-labelledby="declare-h">
              <h2 id="declare-h" style={ui.h2}>Declarations</h2>
              <table style={ui.table}>
                <thead>
                  <tr>
                    <th style={ui.th}>Payment type</th>
                    <th style={ui.thNum}>Expected</th>
                    <th style={ui.thNum}>Declared</th>
                    <th style={ui.th}>Difference</th>
                  </tr>
                </thead>
                <tbody>
                  {declarations.map(d => {
                    const typed = d.id === 'gift' ? draft.gift : d.id === 'bacs' ? draft.bacs : undefined;
                    return (
                      <tr key={d.id}>
                        <td style={ui.td}>{d.label}{d.auto && <div style={ui.muted}>Automatic</div>}</td>
                        <td style={ui.tdNum}>{money(d.expected)}</td>
                        <td style={ui.tdNum}>
                          {typed === undefined ? money(d.declared) : (
                            <input aria-label={`Declared ${d.label.toLowerCase()}`} inputMode="decimal" placeholder="0.00" value={typed}
                              onChange={e => {
                                const v = e.target.value.replace(/[^\d.]/g, '');
                                set(d.id === 'gift' ? { gift: v } : { bacs: v });
                              }}
                              style={{ ...ui.input, width: 110, textAlign: 'right' }} />
                          )}
                        </td>
                        <td style={ui.td}>{typed === '' ? <span style={ui.muted}>–</span> : <VarianceText variance={round2(d.declared - d.expected)} rules={rules} />}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          )}

          {s.openTabs && (
            <section style={ui.card} aria-labelledby="tabs-h">
              <h2 id="tabs-h" style={ui.h2}>Open tabs</h2>
              <p style={ui.muted}>Brought forward: {money(tabsBrought)}. Carried forward: {money(tabsTotal(tabsCarried))}{tabsCarried.length ? ` (${tabsCarried.length} open)` : ''}.</p>
              {tabsCarried.length > 0 && (
                <ul className="row-list" style={ui.rowList}>
                  {tabsCarried.map(t => (
                    <li key={`${t.ref}-${t.opened}`} style={ui.listRow}>
                      <span>{t.ref}, opened {t.opened}</span>
                      <span style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{money(t.value)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <section style={ui.card} aria-labelledby="sign-h">
            <h2 id="sign-h" style={ui.h2}>Sign off</h2>
            {missing.length > 0 && (
              <>
                <Notice tone="warn">Still open: {missing.join(', ')}. Go back and finish, or say why below and close.</Notice>
                <label style={ui.field}>
                  <span style={ui.fieldLabel}>What is still open and why{s.reportClose ? ' (goes to Audit)' : ''}</span>
                  <textarea style={{ ...ui.input, minHeight: 64 }} value={draft.missingReason} onChange={e => set({ missingReason: e.target.value })} />
                </label>
              </>
            )}
            {s.pin ? <SignOff name={me.name} /> : (
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 200px' }}><PersonSelect id="close-by" label="Closed by" value={by} onChange={v => set({ by: v })} people={team} /></div>
                <div style={{ flex: '1 1 200px' }}>
                  <PersonSelect id="close-checked" label={checkRequired ? 'Checked by (required)' : 'Checked by (optional)'} value={draft.checkedBy} onChange={v => set({ checkedBy: v })} people={team.filter(p => p !== by)} allowNone />
                </div>
              </div>
            )}
            {tried.includes('sign-off') && signProblems.length > 0 && errors(signProblems)}
            <div style={actions}>
              <button type="button" style={btn(ui.primaryBtn)} onClick={signOff}>
                {missing.length ? (s.reportClose ? 'Report to Audit and close' : 'Close with a note') : s.pin ? 'Authorise and close the day' : 'Close the day'}
              </button>
              {back && <button type="button" style={btn(ui.ghostBtn)} onClick={back}>Back</button>}
            </div>
          </section>
        </>
      )}
      {dialog}
    </div>
  );
}

const srOnly: CSSProperties = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' };
const actions: CSSProperties = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 };
const btn = (style: CSSProperties): CSSProperties => ({ ...style, minHeight: 44, display: 'inline-flex', alignItems: 'center', textDecoration: 'none' });
const subhead: CSSProperties = { ...ui.h2, fontSize: 13, margin: 0 };

/** Every step, with the current one marked. Done steps show a tick so colour is never the only signal. */
function StepBar({ steps, current, finished, labelOf, onPick }: {
  steps: StepId[]; current: StepId; finished: Record<StepId, boolean>; labelOf: (id: StepId) => string; onPick: (id: StepId) => void;
}) {
  return (
    <ol aria-label="Steps" style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {steps.map((id, i) => {
        const here = id === current;
        const done = finished[id] && !here;
        return (
          <li key={id}>
            <button type="button" aria-current={here ? 'step' : undefined} onClick={() => onPick(id)} style={{
              display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 44, padding: '0 14px 0 8px', borderRadius: 999, fontSize: 14, fontWeight: here ? 700 : 600,
              fontFamily: 'inherit', cursor: 'pointer', color: 'var(--color-text-primary)',
              border: here ? '2px solid var(--color-text-primary)' : '1px solid var(--color-border)',
              background: done ? 'var(--color-review-light)' : '#ffffff',
            }}>
              <span aria-hidden style={{
                width: 24, height: 24, borderRadius: '50%', display: 'grid', placeItems: 'center', fontSize: 12.5, fontWeight: 700,
                background: here ? 'var(--color-text-primary)' : '#ffffff', color: here ? '#ffffff' : 'var(--color-text-primary)', border: '1px solid var(--color-text-primary)',
              }}>
                {done ? <Check size={14} /> : i + 1}
              </span>
              {labelOf(id)}
              {done && <span style={srOnly}>, done</span>}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function PaidOutList({ todays, me, onSave }: { todays: PaidOut[]; me: string; onSave: (id: string, note: PaidOutNote) => void }) {
  return (
    <ul className="row-list" style={ui.rowList}>
      {todays.map(p => <PaidOutRow key={`${p.id}-${p.explained?.when ?? 'open'}`} p={p} me={me} onSave={onSave} />)}
    </ul>
  );
}

function DenomTables({ currency, qty, open, onChange }: { currency: Coinage; qty: Record<string, string>; open: boolean; onChange: (q: Record<string, string>) => void }) {
  const any = Object.values(qty).some(v => Number(v) > 0);
  const notes = currency === 'USD' ? 'Bills' : 'Notes';
  return (
    <Disclosure label={`Count by ${notes === 'Bills' ? 'bill' : 'note'} and coin`} defaultOpen={open || any}>
      {any && <button type="button" style={{ ...btn(ui.ghostBtn), alignSelf: 'flex-start' }} onClick={() => onChange({})}>Clear {notes.toLowerCase()} and coins</button>}
      <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        {[
          { title: notes, rows: DENOMS[currency].filter(d => d.id.startsWith('n')) },
          { title: 'Coins', rows: DENOMS[currency].filter(d => d.id.startsWith('c')) },
        ].map(group => (
          <table key={group.title} style={{ ...ui.table, flex: '1 1 260px', width: 'auto' }}>
            <thead>
              <tr>
                <th style={ui.th}>{group.title}</th>
                <th style={ui.th}>How many</th>
                <th style={ui.thNum}>Value</th>
              </tr>
            </thead>
            <tbody>
              {group.rows.map(d => {
                const raw = qty[d.id] ?? '';
                return (
                  <tr key={d.id}>
                    <td style={{ ...ui.td, fontWeight: 600, verticalAlign: 'middle' }}>{d.label}</td>
                    <td style={{ ...ui.td, verticalAlign: 'middle', paddingTop: 4, paddingBottom: 4 }}>
                      <input aria-label={`How many ${d.label}`} inputMode="numeric" value={raw}
                        onChange={e => onChange({ ...qty, [d.id]: e.target.value.replace(/[^\d]/g, '') })}
                        style={{ ...ui.input, width: 90, minHeight: 44 }} />
                    </td>
                    <td style={{ ...ui.tdNum, verticalAlign: 'middle' }}>{money((Number(raw) || 0) * d.value)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ))}
      </div>
    </Disclosure>
  );
}

function slipProblems(slip: Slip, bagNeeded: boolean, bank: string): string[] {
  const out: string[] = [];
  const amount = slip.amount === '' ? undefined : round2(Number(slip.amount));
  if (!slip.photo) out.push('Add a photo of the bank slip, or choose Not going to the bank today.');
  if (slip.photo && (amount === undefined || Number.isNaN(amount))) out.push('Check the amount on the slip.');
  if (slip.photo && slip.reference.trim().length < 4) out.push('Check the reference on the slip.');
  if (bagNeeded && !slip.bag.trim()) out.push('Enter the deposit bag number. This branch needs one.');
  if (!bank) out.push('Add this shop\u2019s bank in Set-up.');
  return out;
}

/** The bank slip photo, with the amount and reference Edify reads from it. */
function SlipForm({ slip, onChange, shop, toDeposit, days, bank, bagNeeded }: {
  slip: Slip; onChange: (s: Slip) => void; shop: CashShop; toDeposit: number; days: string; bank: string; bagNeeded: boolean;
}) {
  const cash = useCashShop();
  const nameOf = useShopName();
  const now = cashNow();
  const readRef = slipReference(shop.siteId, 0);
  const amount = slip.amount === '' ? undefined : round2(Number(slip.amount));
  const ref = slip.reference.trim().toLowerCase();
  const twins = CASH_SHOPS.filter(x => x.siteId !== shop.siteId).flatMap(x =>
    allCollections(x.siteId, cash.collections)
      .filter(c => (ref && c.reference?.toLowerCase() === ref) || (amount !== undefined && dayOf(c.when, now) === 0 && c.value === amount))
      .map(c => ({ shop: nameOf(x.siteId, x.name), c })),
  );
  const off = amount !== undefined && !Number.isNaN(amount) && amount !== toDeposit;
  return (
    <>
      <table style={ui.table}>
        <tbody>
          <tr>
            <td style={ui.td}>To deposit<div style={ui.muted}>{days}</div></td>
            <td style={{ ...ui.tdNum, fontWeight: 700 }}>{money(toDeposit)}</td>
          </tr>
          <tr>
            <td style={ui.td}>Bank</td>
            <td style={{ ...ui.tdNum, fontVariantNumeric: 'normal' }}>
              <span style={{ display: 'block' }}>{bank || 'Not set'}</span>
              <Link href="/cash/setup" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, color: 'inherit', fontWeight: 600, fontSize: 13 }}>Change in Set-up</Link>
            </td>
          </tr>
        </tbody>
      </table>
      <SlipField
        id="close-slip"
        value={slip.photo}
        onChange={photo => onChange(photo ? { ...slip, photo, amount: toDeposit.toFixed(2), reference: readRef } : { ...slip, photo: '', amount: '', reference: '' })}
        amount={toDeposit}
        reference={readRef}
        shop={nameOf(shop.siteId, shop.name)}
        required
      />
      {slip.photo && (
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <label style={{ ...ui.field, flex: '0 1 180px' }} htmlFor="close-amount">
            <span style={ui.fieldLabel}>Amount on the slip</span>
            <input id="close-amount" style={{ ...ui.input, minHeight: 44 }} inputMode="decimal" value={slip.amount} onChange={e => onChange({ ...slip, amount: e.target.value.replace(/[^\d.]/g, '') })} />
          </label>
          <label style={{ ...ui.field, flex: '1 1 240px' }} htmlFor="close-ref">
            <span style={ui.fieldLabel}>Reference on the slip</span>
            <input id="close-ref" style={{ ...ui.input, minHeight: 44 }} value={slip.reference} onChange={e => onChange({ ...slip, reference: e.target.value })} />
          </label>
        </div>
      )}
      {off && <Notice tone="warn">The slip says {money(amount!)} and {money(toDeposit)} is waiting. Check the amount, or save it and the difference shows in History.</Notice>}
      {twins.length > 0 && (
        <Notice tone="warn">
          {twins.map(t => `${t.shop} recorded ${money(t.c.value)} with ref ${t.c.reference ?? 'none'} ${dayLabel(dayOf(t.c.when, now), now).toLowerCase()}.`).join(' ')}{' '}
          Check this slip is from this shop.
        </Notice>
      )}
      {bagNeeded && (
        <label style={{ ...ui.field, maxWidth: 240 }} htmlFor="close-bag">
          <span style={ui.fieldLabel}>Deposit bag number</span>
          <input id="close-bag" style={{ ...ui.input, minHeight: 44 }} value={slip.bag} onChange={e => onChange({ ...slip, bag: e.target.value })} />
        </label>
      )}
    </>
  );
}

/** After the day is closed: the summary, paid outs still to explain, and a deposit if the cash is still in the safe. */
function Closed({ close, slipPhoto, paidOuts, wantsDeposit }: { close: DayClose; slipPhoto: boolean; paidOuts: boolean; wantsDeposit: boolean }) {
  const cash = useCashShop();
  const [notes, setNotes] = usePaidOutNotes();
  const { bankingFor } = useShopBanking();
  const [depositing, setDepositing] = useState(wantsDeposit);
  const [slip, setSlip] = useState<Slip>(NO_SLIP);
  const [tried, setTried] = useState(false);
  const { shop, rules, me } = cash;
  if (!shop) return null;
  const now = cashNow();
  const { bank, bagNeeded } = bankingFor(shop.siteId);
  const { waiting, waitingValue } = depositStatus(shop, { ...cash, rules }, now);
  const deposit = allCollections(shop.siteId, cash.collections).find(c => close.banking.some(b => c.bagNos.includes(b.bagNo)));
  const todays = paidOuts ? paidOutsFor(shop, notes, now, 0) : [];
  const open = todays.filter(p => !p.explained).length;
  const by = shop.team.includes(me.name) ? me.name : shop.team[0];
  const problems = slipProblems(slip, bagNeeded, bank).filter(p => !p.includes('Not going'));
  if (!slip.photo) problems.unshift('Add a photo of the bank slip.');

  const save = () => {
    setTried(true);
    if (problems.length) return;
    cash.setCollections(prev => [...prev, {
      id: newId('coll'), siteId: shop.siteId, when: now.toISOString(), company: bank, collector: by, outerBag: slip.bag.trim(),
      bagNos: waiting.map(b => b.bagNo), value: round2(Number(slip.amount)), handedOverBy: by, method: 'bank-run',
      reference: slip.reference.trim(), bankName: bank, slip: slip.photo,
    }]);
    setDepositing(false);
  };

  return (
    <div style={ui.page}>
      <div>
        <Link href="/cash/today" style={{ ...ui.muted, textDecoration: 'none' }}>← Cash today</Link>
        <h1 style={{ ...ui.h1, marginTop: 6 }}>Day closed</h1>
      </div>
      {deposit ? (
        <Notice tone="good">Closed by {close.by}. {money(deposit.value)} deposited{deposit.bankName ? ` at ${deposit.bankName}` : ''}{deposit.reference ? `, ref ${deposit.reference}` : ''}.</Notice>
      ) : slipPhoto && waitingValue > 0 ? (
        <section style={{ ...ui.card, border: '2px solid var(--color-warning-border)' }} aria-labelledby="safe-h">
          <h2 id="safe-h" style={ui.h2}>Deposit waiting</h2>
          <p style={{ margin: 0, fontSize: 14 }}>{money(waitingValue)} is in the safe until it goes to the bank.</p>
          {depositing ? (
            <>
              <SlipForm slip={slip} onChange={setSlip} shop={shop} toDeposit={waitingValue} days={waiting.map(b => `${dayLabel(b.day, now)} ${money(b.value)}`).join(', ')} bank={bank} bagNeeded={bagNeeded} />
              {tried && problems.length > 0 && (
                <div role="alert" style={{ color: 'var(--color-error)', fontSize: 13, lineHeight: 1.5 }}>{problems.map(p => <div key={p}>{p}</div>)}</div>
              )}
              <div style={actions}><button type="button" style={btn(ui.primaryBtn)} onClick={save}>Save deposit</button></div>
            </>
          ) : (
            <div style={actions}><button type="button" style={btn(ui.primaryBtn)} onClick={() => setDepositing(true)}>Deposit now</button></div>
          )}
        </section>
      ) : null}
      {deposit?.slip && (
        <section style={ui.card} aria-labelledby="slip-h">
          <h2 id="slip-h" style={ui.h2}>Bank slip</h2>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={deposit.slip} alt={`Bank slip, ${deposit.reference}`} style={{ width: 280, maxWidth: '100%', borderRadius: 8, border: '1px solid var(--color-border-subtle)' }} />
        </section>
      )}
      <section style={ui.card}>
        <CloseSummary close={close} corrections={cash.corrections} onCorrect={c => cash.setCorrections(prev => [...prev, c])} team={shop.team} me={me.name} rules={rules} />
      </section>
      {paidOuts && (
        <section style={ui.card} aria-labelledby="po-h">
          <h2 id="po-h" style={ui.h2}>Today&apos;s paid outs</h2>
          <p style={{ ...ui.muted, margin: 0 }}>{open ? `${open} still to explain. ` : ''}You can change what any paid out was for. Each change keeps who made it and when.</p>
          {todays.length === 0 ? <p style={{ margin: 0, fontSize: 14 }}>No paid outs from the till today.</p> : (
            <PaidOutList todays={todays} me={me.name} onSave={(id, note) => setNotes(prev => ({ ...prev, [id]: note }))} />
          )}
        </section>
      )}
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, padding: '8px 10px', border: '1px solid var(--color-border-subtle)', borderRadius: 8 }}>
      <span style={ui.fieldLabel}>{label}</span>
      <span style={{ fontSize: 15, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{value}</span>
    </div>
  );
}
