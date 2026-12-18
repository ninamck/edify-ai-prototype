import { usePretState } from './pretStore';
import { PAID_OUT_FOR, useCashAudience, type CashAudience } from './cashOperators';
import type { CashRules } from './cashFixtures';

export const EACH_TILL = 'Each till as it closes';
export const ALL_TOGETHER = 'All together';

/**
 * Cash set-up: one engine, a set-up per type of operator.
 * Every customer runs the same four steps in the same order. What changes is
 * what each step asks for and shows. Steps are never reordered, so every
 * set-up still reconciles. Rules sit apart, ready to move to the Playbook.
 * Who needs what comes from Pret's requirements (CAS-001 to CAS-020), Larry's
 * call (Anglian Country Inns, 19 Nov) and Kyle's call (Dunkin, 20 Nov).
 */

export const SETUP_ORDER: CashAudience[] = ['pret', 'pub', 'dunkin', 'turtle'];

export const SETUP: Record<CashAudience, { name: string; who: string; summary: string }> = {
  pret: { name: 'Pret', who: 'Pret', summary: 'Shared tills, counts through the day, a collector picks up sealed bags.' },
  pub: { name: 'Pub', who: 'Larry, Anglian Country Inns', summary: 'Every payment type declared, open tabs, a safe ledger and an accounts file.' },
  dunkin: { name: 'Dunkin', who: 'Kyle, Dunkin franchisee', summary: 'Three steps to close: paid outs, count, slip. The manager takes the cash to the bank.' },
  turtle: { name: 'Turtle Bay', who: 'Turtle Bay', summary: 'Caribbean restaurants with bars in UK cities. Starts plain, ready to set up.' },
};

/** on: in this set-up. off: not needed. ask: waiting on an answer from the customer. */
export type Use = 'on' | 'off' | 'ask';

type Base = { id: string; label: string; help: string; pretRef?: string; ask?: Partial<Record<CashAudience, string>> };
export type SwitchStep = Base & { kind: 'switch'; use: Record<CashAudience, Use> };
export type ChoiceStep = Base & { kind: 'choice'; options: string[]; value: Record<CashAudience, string> };
/** Any number of options. `fixed` ones are always shown and can't be unticked. */
export type PickStep = Base & { kind: 'pick'; options: string[]; fixed?: string[]; value: Record<CashAudience, string[]> };
/** An amount in the customer's currency. */
export type AmountStep = Base & { kind: 'amount'; value: Record<CashAudience, number> };
export type Step = SwitchStep | ChoiceStep | PickStep | AmountStep;

export type Stage = { id: string; title: string; description: string; steps: Step[] };

const on = (...who: CashAudience[]) =>
  Object.fromEntries(SETUP_ORDER.map(a => [a, who.includes(a) ? 'on' : 'off'])) as Record<CashAudience, Use>;
const every = <T>(v: T): Record<CashAudience, T> => ({ pret: v, pub: v, dunkin: v, turtle: v });

export const SAFE_AT_OPENING = 'At opening';
export const SAFE_AT_HANDOVER = 'At shift handover';
export const SAFE_AT_CLOSE = 'At close';
export const BAG_NUMBER = 'Bag seal number';
export const SLIP_NUMBER = 'Paying-in slip number';
export const SLIP_PHOTO = 'Photo of the slip';
export const COLLECTOR = 'Collector';
export const BANK_RUN = 'Manager to the bank';
export const BY_SHOP = 'Depends on the shop';
export const BY_SHOP_TYPE = 'By shop type';
export const TILL_INDICATORS = ['Cancelled orders', 'Refunds', 'Item voids', 'Discounts', 'No-sales', 'Giveaways', 'Deliveries', 'Paid outs'];
export const FLOAT_STAYS = 'Stays in the till';
export const FLOAT_COUNTED = 'Counted with the takings';
/** Rows a till close can check against the till's sales, besides the cash. */
export const RECONCILE_ROWS = ['Skims', 'Card', 'App and loyalty cards', 'Deliveries', 'Coupons', 'Vouchers', 'Foreign cash'];
export const DAY_FIGURES = ['Cash takings', 'Card takings', 'Deliveries', 'Giveaways', 'Waste', 'Cancelled orders', 'Refunds', 'Item voids', 'Discounts', 'No-sales', 'Paid outs'];

/** What a manager sees and does, in the order of the day. */
export const STAGES: Stage[] = [
  {
    id: 'counting',
    title: 'Counting',
    description: 'How the cash is counted.',
    steps: [
      {
        id: 'count-method', kind: 'choice', label: 'How shops count',
        help: 'Note and coin opens the breakdown on every till count. With a typed total it stays closed, one tap away for anyone who wants it. Safe counts always open it.',
        options: ['Note and coin', 'Typed total'], value: every('Typed total'), pretRef: 'CAS-005',
      },
      {
        id: 'safe-counts', kind: 'pick', label: 'When the safe is counted',
        help: 'Each one is an action on Today. At close also adds a safe count to Close the day. Anyone can count the safe at other times too.',
        options: [SAFE_AT_OPENING, SAFE_AT_HANDOVER, SAFE_AT_CLOSE],
        value: { pret: [SAFE_AT_OPENING, SAFE_AT_HANDOVER, SAFE_AT_CLOSE], pub: [SAFE_AT_OPENING, SAFE_AT_HANDOVER], dunkin: [], turtle: [] }, pretRef: 'CAS-007',
      },
    ],
  },
  {
    id: 'tills',
    title: 'Tills',
    description: 'What happens at the tills during the day and when they close.',
    steps: [
      {
        id: 'close-count', kind: 'choice', label: 'How tills close',
        help: 'Each till as it closes: closing a till is its count. All together: close every till first, then count all the cash in one go.',
        options: [EACH_TILL, ALL_TOGETHER], value: every(EACH_TILL), pretRef: 'CAS-013',
      },
      {
        id: 'till-float', kind: 'choice', label: 'The till float',
        help: 'Stays in the till: the manager counts what is above the float and leaves the float in for tomorrow. Counted with the takings: they count the whole drawer and Edify takes the float off.',
        options: [FLOAT_STAYS, FLOAT_COUNTED], value: { pret: FLOAT_STAYS, pub: FLOAT_COUNTED, dunkin: FLOAT_COUNTED, turtle: FLOAT_COUNTED }, pretRef: 'CAS-007',
      },
      {
        id: 'till-reconcile', kind: 'pick', label: 'What the till close checks',
        help: 'Checked with the cash against the till\'s sales when a till closes. Untick them all to check the cash only.',
        options: RECONCILE_ROWS, value: { pret: RECONCILE_ROWS, pub: ['Skims', 'Card'], dunkin: ['Card'], turtle: [] }, pretRef: 'CAS-005',
      },
      {
        id: 'till-indicators', kind: 'pick', label: 'Key indicators when a till closes',
        help: 'Taken from the till data and shown as each till closes. Untick them all to leave the panel out.',
        options: TILL_INDICATORS, value: { ...every(['Cancelled orders', 'Refunds', 'Item voids', 'Discounts']), turtle: [] }, pretRef: 'CAS-005',
      },
      {
        id: 'till-bank', kind: 'switch', label: 'Bank a till\'s cash when it closes',
        help: 'The manager can bag a till\'s takings as it closes, for a till that closes early. Close the day bags anything left.',
        use: on('pret'),
      },
      {
        id: 'paid-outs', kind: 'switch', label: 'Paid outs',
        help: 'Cash taken from a till or the safe to pay for something. Paid outs the till records come through for the manager to say what each was for. The manager can also add any the till missed.',
        use: on('pub', 'dunkin'), pretRef: 'CAS-012',
      },
    ],
  },
  {
    id: 'close',
    title: 'Closing the day',
    description: 'What the manager checks before signing the day off.',
    steps: [
      {
        id: 'day-figures', kind: 'pick', label: 'The day in numbers',
        help: 'The figures the manager checks before signing off. The variance is always shown.',
        options: DAY_FIGURES, fixed: ['Variance'],
        value: { ...every(['Cash takings', 'Card takings', 'Giveaways', 'Waste', 'Cancelled orders', 'Item voids', 'Discounts']), turtle: [] }, pretRef: 'CAS-014',
      },
    ],
  },
  {
    id: 'banking',
    title: 'Banking',
    description: 'How the money leaves the shop.',
    steps: [
      {
        id: 'banking-method', kind: 'choice', label: 'How cash gets to the bank',
        help: 'A cash-in-transit company collects, or the manager takes it. Depends on the shop: set each shop below.',
        options: [COLLECTOR, BANK_RUN, BY_SHOP], value: { pret: COLLECTOR, pub: BANK_RUN, dunkin: BANK_RUN, turtle: BY_SHOP }, pretRef: 'CAS-010',
      },
      {
        id: 'bank-records', kind: 'pick', label: 'What each banking records', help: 'Asked for at the bank step of Close the day.',
        options: [BAG_NUMBER, SLIP_NUMBER, SLIP_PHOTO], value: { pret: [BAG_NUMBER, SLIP_NUMBER], pub: [BAG_NUMBER], dunkin: [SLIP_PHOTO], turtle: [] }, pretRef: 'CAS-008',
      },
      { id: 'charity', kind: 'switch', label: 'Charity banking', help: 'Charity coins go in their own bag and are banked and reported apart from the takings. How often is set in the Playbook.', use: on('pret'), pretRef: 'CAS-009' },
      { id: 'change-in', kind: 'switch', label: 'Change received', help: 'Shops order change outside Edify. When it arrives, the manager records what came.', use: on('pret', 'pub'), pretRef: 'CAS-007' },
    ],
  },
];

/** Head office's controls. They move to the Playbook, with every other rule. */
export const RULES: Stage = {
  id: 'rules',
  title: 'Rules',
  description: 'Who signs off, who checks, and when a difference matters.',
  steps: [
    { id: 'pin-sign-off', kind: 'switch', label: 'Manager signs off with their password', help: 'The manager on duty re-enters their password on every count, banking and handover.', use: on('pret'), pretRef: 'CAS-004' },
    {
      id: 'witness', kind: 'switch', label: 'A witness at till counts and collections', help: 'The manager names who else was there. The witness does not sign in.',
      use: { pret: 'ask', pub: 'off', dunkin: 'off', turtle: 'off' }, ask: { pret: 'On in the prototype. Pret said on 2 December they would confirm whether a witness is needed, as managers find the sign-offs too many.' },
    },
    { id: 'two-person', kind: 'switch', label: 'Two managers at handover', help: 'The outgoing and incoming managers both count the safe. The outgoing manager names the incoming one and signs it off.', use: on('pret'), pretRef: 'CAS-001' },
    {
      id: 'second-check', kind: 'choice', label: 'A second person checks counts',
      help: 'Someone else checks till counts, safe counts and the close, and adds their name. By shop type follows each shop type\'s rules.',
      options: [BY_SHOP_TYPE, 'Always', 'Never'], value: { pret: BY_SHOP_TYPE, pub: BY_SHOP_TYPE, dunkin: BY_SHOP_TYPE, turtle: 'Never' },
    },
    {
      id: 'blind', kind: 'switch', label: 'Blind counts', help: 'Expected cash stays hidden until the count is saved, so people count what is there.',
      use: { pret: 'ask', pub: 'off', dunkin: 'off', turtle: 'off' }, ask: { pret: 'Pret asked which audit controls are mandatory. This is a common one.' },
    },
    { id: 'flag-at', kind: 'amount', label: 'Flag a difference over', help: 'A till, safe or day out by more than this shows as flagged.', value: every(10) },
    { id: 'reason-at', kind: 'amount', label: 'Comment needed over', help: 'Out by more than this needs a comment before it can be saved. Ops and Audit are told.', value: every(15) },
    { id: 'finance-at', kind: 'amount', label: 'Sent to Audit when the bank is out by more than', help: 'A day\u2019s banking this far from what reached the bank goes to Audit automatically.', value: every(50) },
    { id: 'report-close', kind: 'switch', label: 'Close with a count missing', help: 'The day can close with a till or the safe count still open. The manager says why, and Audit is told.', use: on('pret'), pretRef: 'CAS-013' },
    { id: 'duplicate-slip', kind: 'switch', label: 'Same slip at two shops', help: 'Flags a paying-in slip used at two shops on one day.', use: on('dunkin') },
    { id: 'bank-match', kind: 'switch', label: 'Check it reached the bank', help: 'Each banking is matched to the bank statement, and shortfalls are flagged.', use: on('pret', 'pub', 'dunkin'), pretRef: 'CAS-010' },
    { id: 'deposit-nudge', kind: 'switch', label: 'Remind the manager to bank', help: 'A push to the manager when a banking day is missed.', use: on('pret', 'dunkin'), pretRef: 'CAS-013' },
  ],
};

/** Not on the Set-up page: on for everyone, pub only, or for screens held back from the first release. */
const BEHIND_THE_SCENES: Step[] = [
  { id: 'skims', kind: 'switch', label: 'Skims and spot checks', help: 'An X-read on the till starts a skim. Count any till at any time.', use: on('pret', 'pub', 'dunkin', 'turtle'), pretRef: 'CAS-005' },
  { id: 'till-activity', kind: 'switch', label: 'Till activity', help: 'Voids, refunds, discounts, giveaways and drawer opens from the till.', use: on('pret', 'pub', 'dunkin', 'turtle'), pretRef: 'CAS-014' },
  { id: 'till-close', kind: 'switch', label: 'Till close from the till', help: 'Closing a till on the till system starts its count.', use: on('pret'), pretRef: 'CAS-005' },
  { id: 'handovers', kind: 'switch', label: 'Shift handovers', help: 'Count the tills when a new shift takes over.', use: on('pret'), pretRef: 'CAS-001' },
  { id: 'till-groups', kind: 'switch', label: 'Count tills together, or one early', help: 'A restaurant can cash out hours before the bar.', use: on('pub') },
  { id: 'transfers', kind: 'switch', label: 'Move cash between tills', help: 'Logs who moved how much, so both tills stay right.', use: on('pub') },
  { id: 'tips', kind: 'switch', label: 'Cash tips paid in', help: 'Cash put into the till for gratuities.', use: on('pub') },
  { id: 'declarations', kind: 'switch', label: 'Declare every payment type', help: 'Cash, card, vouchers and others each get an expected and declared figure.', use: on('pret', 'pub'), pretRef: 'CAS-006' },
  { id: 'open-tabs', kind: 'switch', label: 'Open tabs carried forward', help: 'Unpaid tabs move to the next day.', use: on('pub') },
  { id: 'gift-cards', kind: 'switch', label: 'Gift card sales held back', help: 'Gift card sales count when they are spent.', use: on('pub') },
  { id: 'schedules', kind: 'switch', label: 'Collection days and bag limits', help: 'When the collector comes and the most one bag can hold.', use: on('pret'), pretRef: 'CAS-011' },
  { id: 'estate', kind: 'switch', label: 'Estate cash view', help: 'Cash across every shop.', use: on('pret', 'pub', 'dunkin'), pretRef: 'CAS-018' },
  { id: 'variance-trend', kind: 'switch', label: 'Variance trend and streaks', help: 'Alerts after three short days in a row.', use: on('pret', 'pub', 'dunkin'), pretRef: 'CAS-018' },
  { id: 'safe-ledger', kind: 'switch', label: 'Running safe balance', help: 'What went in and out of the safe, day by day.', use: on('pret', 'pub'), pretRef: 'CAS-017' },
  { id: 'paid-out-rate', kind: 'switch', label: 'Paid outs explained, by shop', help: 'The share of paid outs each manager has explained.', use: on('dunkin') },
  { id: 'statement', kind: 'switch', label: 'Statement of trade', help: 'Seven days side by side.', use: on('pub') },
  { id: 'export', kind: 'switch', label: 'Accounts export', help: 'A file that posts each line to the right account.', use: { pret: 'ask', pub: 'on', dunkin: 'on', turtle: 'off' } },
  { id: 'currency', kind: 'choice', label: 'Currency', help: 'The currency shops count and bank in.', options: ['GBP', 'USD'], value: { pret: 'GBP', pub: 'GBP', dunkin: 'USD', turtle: 'GBP' }, pretRef: 'CAS-006' },
];

export const ALL_STEPS: Step[] = [...STAGES.flatMap(s => s.steps), ...RULES.steps, ...BEHIND_THE_SCENES];

/** Changes from each starting set-up, keyed by step id. Pick lists are stored joined. */
export type SetupOverrides = Partial<Record<CashAudience, Record<string, string>>>;

const LIST_SEP = '|';
export const listOf = (v: string) => (v ? v.split(LIST_SEP) : []);
export const joinList = (v: string[]) => v.join(LIST_SEP);

/** A step's starting value for a set-up, as stored. */
export function baseValue(step: Step, a: CashAudience): string {
  if (step.kind === 'switch') return step.use[a];
  if (step.kind === 'pick') return joinList(step.value[a]);
  return String(step.value[a]);
}

/** One set-up value for the chosen customer, with any change made on the Set-up page. */
export function useSetupValue(id: string): [string, (v: string) => void] {
  const [audience] = useCashAudience();
  const [overrides, setOverrides] = usePretState<SetupOverrides>('cash-setup-overrides', {});
  const step = ALL_STEPS.find(s => s.id === id);
  const base = step ? baseValue(step, audience) : '';
  const set = (v: string) => setOverrides(prev => {
    const mine = { ...(prev[audience] ?? {}) };
    if (v === base) delete mine[id];
    else mine[id] = v;
    return { ...prev, [audience]: mine };
  });
  return [overrides[audience]?.[id] ?? base, set];
}

/** A pick list for the chosen customer. */
export function useSetupList(id: string): string[] {
  return listOf(useSetupValue(id)[0]);
}

const RULE_FIELDS = [['flag-at', 'flagAt'], ['reason-at', 'reasonAt'], ['finance-at', 'financeAt']] as const;

/** Amounts changed in Set-up's Rules, laid over each shop's own rules. Unchanged ones leave the shop's rules alone. */
export function useRuleOverrides(): Partial<CashRules> {
  const [audience] = useCashAudience();
  const [overrides] = usePretState<SetupOverrides>('cash-setup-overrides', {});
  const mine = overrides[audience] ?? {};
  const out: Partial<CashRules> = {};
  for (const [id, field] of RULE_FIELDS) if (mine[id] !== undefined) out[field] = Number(mine[id]);
  const secondCheck = mine['second-check'] ?? baseValue(ALL_STEPS.find(s => s.id === 'second-check')!, audience);
  if (secondCheck !== BY_SHOP_TYPE) out.dualConfirm = secondCheck === 'Always';
  return out;
}

const NO_REASON_CHANGES: Partial<Record<CashAudience, string[]>> = {};

/** What a paid out can be for. Each company sets its own list; "Other" asks for a note. */
export function usePaidOutReasons(): [string[], (next: string[] | null) => void] {
  const [audience] = useCashAudience();
  const [lists, setLists] = usePretState('cash-paid-out-reasons', NO_REASON_CHANGES);
  const set = (next: string[] | null) => setLists(prev => {
    const out = { ...prev };
    if (next) out[audience] = next;
    else delete out[audience];
    return out;
  });
  return [lists[audience] ?? PAID_OUT_FOR, set];
}

const NO_CODES: Partial<Record<CashAudience, Record<string, string>>> = {};

/** The account code each paid out reason posts to, keyed by reason, per company. */
export function usePaidOutCodes(): [Record<string, string>, (next: Record<string, string>) => void] {
  const [audience] = useCashAudience();
  const [codes, setCodes] = usePretState('cash-paid-out-codes', NO_CODES);
  return [codes[audience] ?? {}, next => setCodes(prev => ({ ...prev, [audience]: next }))];
}

/** How each shop gets its cash to the bank: collected, or the manager takes it to their branch. */
export type ShopBanking = { bank: string; bagNeeded: boolean; collector: boolean };

const SHOP_BANKING: Partial<Record<CashAudience, Record<string, ShopBanking>>> = {
  dunkin: {
    'fitzroy-espresso': { bank: 'Chase, Fordham Rd', bagNeeded: false, collector: false },
    'fitzroy-kings-cross': { bank: 'TD Bank, Central Park Ave', bagNeeded: false, collector: false },
    'fitzroy-heathrow': { bank: 'Chase, Mamaroneck Ave', bagNeeded: false, collector: false },
    'fitzroy-gatwick': { bank: 'Wells Fargo, Woodruff Rd', bagNeeded: true, collector: false },
    'fitzroy-islington': { bank: 'Bank of America, Lake Murray Blvd', bagNeeded: true, collector: false },
  },
};

const NO_SHOP_BANKING: ShopBanking = { bank: '', bagNeeded: false, collector: true };
const NO_BANKING_CHANGES: Partial<Record<CashAudience, Record<string, Partial<ShopBanking>>>> = {};

/** Each shop's banking for the customer in view, with any changes made in Set-up. */
export function useShopBanking() {
  const [audience] = useCashAudience();
  const [method] = useSetupValue('banking-method');
  const [changes, setChanges] = usePretState('cash-shop-banking-by-customer', NO_BANKING_CHANGES);
  const bankingFor = (siteId: string): ShopBanking => ({ ...NO_SHOP_BANKING, ...SHOP_BANKING[audience]?.[siteId], ...changes[audience]?.[siteId] });
  const setBanking = (siteId: string, p: Partial<ShopBanking>) =>
    setChanges(prev => ({ ...prev, [audience]: { ...prev[audience], [siteId]: { ...prev[audience]?.[siteId], ...p } } }));
  const collectorFor = (siteId: string) => method === COLLECTOR || (method === BY_SHOP && bankingFor(siteId).collector);
  return { bankingFor, setBanking, collectorFor, byShop: method === BY_SHOP };
}
