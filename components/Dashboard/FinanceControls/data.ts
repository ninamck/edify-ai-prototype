export const COMPANY = 'Yard Sale Pizza';
export const SITE_COUNT = 19;
export const PERIOD_LABEL = 'November 2026';
export const AS_AT = 'Wed 11 Nov, 17:00';
export const MONTH_END = 'Mon 30 Nov';
/** Invoices more than this far over the contract price raise an alert. */
export const PRICE_TOLERANCE_PCT = 2;

// ─── Delivery times ──────────────────────────────────────────────────────────

/** Average order-to-door time Yard Sale holds every shop to. */
export const DELIVERY_TARGET_MINS = 30;
export const DELIVERY_PERIOD = '1 to 11 Nov';

export type DeliveryShop = {
  shop: string;
  /** Delivery orders this month. Collections are left out. */
  orders: number;
  /** Order placed to out the door, average minutes. */
  kitchen: number;
  /** Out the door to marked delivered, average minutes. */
  road: number;
  /** Share of delivery orders at the door within the target. */
  withinPct: number;
  /** Average order to door in October. */
  lastMonth: number;
};

export const DELIVERY_BY_SHOP: DeliveryShop[] = [
  { shop: 'Crystal Palace', orders: 1180, kitchen: 12.8, road: 20.1, withinPct: 48, lastMonth: 31.6 },
  { shop: 'Hackney Road', orders: 1620, kitchen: 16.4, road: 15.2, withinPct: 54, lastMonth: 29.8 },
  { shop: 'Chiswick', orders: 940, kitchen: 12.1, road: 19.0, withinPct: 56, lastMonth: 31.9 },
  { shop: 'Battersea', orders: 1310, kitchen: 14.9, road: 15.6, withinPct: 59, lastMonth: 28.7 },
  { shop: 'Earlsfield', orders: 870, kitchen: 12.6, road: 17.7, withinPct: 61, lastMonth: 30.8 },
  { shop: 'Bermondsey', orders: 1050, kitchen: 13.4, road: 16.2, withinPct: 63, lastMonth: 29.9 },
  { shop: 'Balham', orders: 1120, kitchen: 12.9, road: 16.3, withinPct: 65, lastMonth: 29.0 },
  { shop: 'Clapton', orders: 1490, kitchen: 13.8, road: 15.1, withinPct: 67, lastMonth: 28.4 },
  { shop: 'Walthamstow', orders: 1240, kitchen: 12.4, road: 16.2, withinPct: 68, lastMonth: 29.3 },
  { shop: 'Finsbury Park', orders: 1380, kitchen: 13.1, road: 15.2, withinPct: 70, lastMonth: 28.1 },
  { shop: 'Tottenham', orders: 820, kitchen: 11.9, road: 16.1, withinPct: 71, lastMonth: 28.9 },
  { shop: 'East Dulwich', orders: 1270, kitchen: 12.7, road: 15.0, withinPct: 72, lastMonth: 27.9 },
  { shop: 'Tufnell Park', orders: 910, kitchen: 12.2, road: 15.3, withinPct: 73, lastMonth: 28.2 },
  { shop: 'Crofton Park', orders: 760, kitchen: 11.8, road: 15.4, withinPct: 74, lastMonth: 27.6 },
  { shop: 'Leytonstone', orders: 990, kitchen: 12.0, road: 14.9, withinPct: 75, lastMonth: 27.4 },
  { shop: 'Hither Green', orders: 700, kitchen: 11.6, road: 15.0, withinPct: 76, lastMonth: 27.0 },
  { shop: 'East Finchley', orders: 640, kitchen: 11.4, road: 14.8, withinPct: 78, lastMonth: 27.8 },
  { shop: 'Queens Park', orders: 680, kitchen: 11.2, road: 14.6, withinPct: 79, lastMonth: 26.9 },
  { shop: 'Angel', orders: 1060, kitchen: 11.9, road: 13.4, withinPct: 81, lastMonth: 26.1 },
];

export function orderToDoor(row: DeliveryShop): number {
  return row.kitchen + row.road;
}

/** Average order to door across all shops, by the hour the order was placed. */
export const DELIVERY_BY_HOUR: { hour: string; week: number; weekend: number }[] = [
  { hour: '16:00', week: 24.1, weekend: 26.2 },
  { hour: '17:00', week: 26.0, weekend: 29.4 },
  { hour: '18:00', week: 28.9, weekend: 33.7 },
  { hour: '19:00', week: 30.4, weekend: 36.8 },
  { hour: '20:00', week: 28.2, weekend: 34.1 },
  { hour: '21:00', week: 25.6, weekend: 29.0 },
];

// ─── Price change alerts ─────────────────────────────────────────────────────

export type AlertStatus = 'new' | 'credit' | 'disputed' | 'accepted';

export type PriceAlert = {
  id: string;
  product: string;
  pack: string;
  supplier: string;
  contractPrice: number;
  invoicedPrice: number;
  /** Packs bought at the higher price this month. */
  quantity: number;
  invoices: number;
  sites: number;
  firstSeen: string;
  contractEnds: string;
  status: AlertStatus;
};

export const PRICE_ALERTS: PriceAlert[] = [
  { id: 'pa-fdl', product: 'Fior di latte', pack: '1 kg', supplier: 'Latteria Fresca', contractPrice: 7.85, invoicedPrice: 8.45, quantity: 1340, invoices: 38, sites: 19, firstSeen: 'Mon 2 Nov', contractEnds: '31 Mar 2027', status: 'new' },
  { id: 'pa-peroni', product: 'Peroni Nastro Azzurro', pack: '30 l keg', supplier: 'Northfield Drinks', contractPrice: 118, invoicedPrice: 124.5, quantity: 122, invoices: 23, sites: 19, firstSeen: 'Tue 3 Nov', contractEnds: '30 Jun 2027', status: 'new' },
  { id: 'pa-tomato', product: 'San Marzano tomatoes', pack: '2.5 kg tin', supplier: 'Campania Imports', contractPrice: 4.95, invoicedPrice: 5.4, quantity: 1090, invoices: 19, sites: 19, firstSeen: 'Mon 2 Nov', contractEnds: '31 Jan 2027', status: 'disputed' },
  { id: 'pa-boxes', product: 'Pizza boxes, 12 inch', pack: 'case of 100', supplier: 'Kraftpak', contractPrice: 18.5, invoicedPrice: 21.75, quantity: 130, invoices: 8, sites: 19, firstSeen: 'Wed 4 Nov', contractEnds: '31 Dec 2026', status: 'credit' },
  { id: 'pa-oil', product: 'Rapeseed oil', pack: '20 l', supplier: 'Northfield Foodservice', contractPrice: 27.6, invoicedPrice: 31.2, quantity: 84, invoices: 15, sites: 17, firstSeen: 'Thu 5 Nov', contractEnds: '31 Oct 2027', status: 'new' },
  { id: 'pa-flour', product: 'Caputo Pizzeria 00 flour', pack: '25 kg sack', supplier: 'Campania Imports', contractPrice: 21.4, invoicedPrice: 23.1, quantity: 176, invoices: 19, sites: 19, firstSeen: 'Mon 2 Nov', contractEnds: '31 Jan 2027', status: 'credit' },
  { id: 'pa-nduja', product: 'Nduja', pack: '1 kg', supplier: 'Calabria Fine Foods', contractPrice: 14.2, invoicedPrice: 16.9, quantity: 96, invoices: 11, sites: 14, firstSeen: 'Fri 6 Nov', contractEnds: '28 Feb 2027', status: 'new' },
  { id: 'pa-basil', product: 'Fresh basil', pack: '100 g', supplier: 'Market Row Produce', contractPrice: 1.1, invoicedPrice: 1.35, quantity: 800, invoices: 46, sites: 19, firstSeen: 'Mon 2 Nov', contractEnds: 'rolling', status: 'accepted' },
  { id: 'pa-parm', product: 'Parmigiano Reggiano', pack: '1 kg', supplier: 'Latteria Fresca', contractPrice: 18.9, invoicedPrice: 19.6, quantity: 148, invoices: 19, sites: 19, firstSeen: 'Tue 10 Nov', contractEnds: '31 Mar 2027', status: 'new' },
];

export function overContract(alert: PriceAlert): number {
  return (alert.invoicedPrice - alert.contractPrice) * alert.quantity;
}

export function variancePct(alert: PriceAlert): number {
  return ((alert.invoicedPrice - alert.contractPrice) / alert.contractPrice) * 100;
}

// ─── Month-end accruals (goods received, not invoiced) ──────────────────────

export type AccrualRow = {
  supplier: string;
  deliveries: number;
  sites: number;
  /** Received value by age of the oldest un-invoiced delivery note. */
  recent: number;
  month: number;
  older: number;
  oldestDelivery: string;
  note: string;
};

export const ACCRUALS: AccrualRow[] = [
  { supplier: 'Latteria Fresca', deliveries: 54, sites: 19, recent: 16420, month: 6890, older: 0, oldestDelivery: 'Mon 26 Oct', note: 'Invoices weekly, next due Mon 16 Nov' },
  { supplier: 'Campania Imports', deliveries: 38, sites: 19, recent: 12980, month: 7610, older: 0, oldestDelivery: 'Tue 27 Oct', note: 'Holding 2 invoices over the tomato price dispute' },
  { supplier: 'Northfield Foodservice', deliveries: 46, sites: 19, recent: 8640, month: 6380, older: 1240, oldestDelivery: 'Thu 8 Oct', note: '1 delivery at Chiswick has no invoice yet' },
  { supplier: 'Northfield Drinks', deliveries: 29, sites: 19, recent: 10650, month: 5920, older: 0, oldestDelivery: 'Fri 30 Oct', note: 'Invoices fortnightly' },
  { supplier: 'Kraftpak', deliveries: 12, sites: 19, recent: 0, month: 4150, older: 4680, oldestDelivery: 'Mon 5 Oct', note: 'Invoice queried: boxes billed over contract' },
  { supplier: 'Market Row Produce', deliveries: 86, sites: 19, recent: 5040, month: 2410, older: 0, oldestDelivery: 'Wed 28 Oct', note: 'Daily deliveries, invoices each Friday' },
  { supplier: 'Calabria Fine Foods', deliveries: 10, sites: 14, recent: 1960, month: 1740, older: 0, oldestDelivery: 'Thu 22 Oct', note: 'Invoices monthly' },
  { supplier: 'Hygiene Supplies Co.', deliveries: 8, sites: 19, recent: 0, month: 0, older: 3210, oldestDelivery: 'Fri 2 Oct', note: 'Bills quarterly in arrears' },
];

export function accrualTotal(row: AccrualRow): number {
  return row.recent + row.month + row.older;
}

// ─── Approvals and audit trail ───────────────────────────────────────────────

/** Must match the roles and review triggers in components/Approvals/approvalsStore.ts. */
export type OrderingRole = 'New employee' | 'Trusted staff' | 'Manager';

export type ReviewOutcome = 'Waiting' | 'Approved' | 'Approved with edits' | 'Declined';

export type ReviewedOrder = {
  po: string;
  site: string;
  supplier: string;
  raisedBy: string;
  raisedRole: OrderingRole;
  total: number;
  trigger: string;
  detail: string;
  outcome: ReviewOutcome;
  reviewer?: string;
  reviewerTitle?: string;
  note?: string;
  reviewTime: string;
};

export const REVIEWED_ORDERS: ReviewedOrder[] = [
  { po: 'PO-YS-2187', site: 'Hackney Road', supplier: 'Market Row Produce', raisedBy: 'Jade Morris', raisedRole: 'New employee', total: 386.4, trigger: 'New employee', detail: 'Jade has placed 3 orders so far', outcome: 'Waiting', reviewTime: '2h 10m so far' },
  { po: 'PO-YS-2184', site: 'Clapton', supplier: 'Latteria Fresca', raisedBy: 'Chiara Russo', raisedRole: 'Trusted staff', total: 1240, trigger: 'Supplier weekly limit', detail: 'Week to date £ 3,180 of £ 3,000', outcome: 'Approved', reviewer: 'Marco Bellini', reviewerTitle: 'General manager', reviewTime: '48m' },
  { po: 'PO-YS-2179', site: 'Battersea', supplier: 'Kraftpak', raisedBy: 'Luca Ferraro', raisedRole: 'Trusted staff', total: 261, trigger: 'Product weekly cap', detail: 'Pizza boxes 12 inch: £ 652 of £ 500 cap', outcome: 'Approved with edits', reviewer: 'Rosa Mancini', reviewerTitle: 'General manager', note: 'Cut from 20 to 12 cases', reviewTime: '1h 05m' },
  { po: 'PO-YS-2176', site: 'Hackney Road', supplier: 'Northfield Drinks', raisedBy: 'Ben Hughes', raisedRole: 'Trusted staff', total: 2980, trigger: 'Supplier weekly limit', detail: 'Week to date £ 5,960 of £ 4,000', outcome: 'Declined', reviewer: 'Giulia Romano', reviewerTitle: 'Area manager', note: 'Duplicate of Friday’s order', reviewTime: '2h 40m' },
  { po: 'PO-YS-2171', site: 'Chiswick', supplier: 'Calabria Fine Foods', raisedBy: 'Noah Price', raisedRole: 'New employee', total: 162, trigger: 'New employee', detail: 'Also £ 38 below the £ 200 supplier minimum', outcome: 'Approved', reviewer: 'Kate Lowe', reviewerTitle: 'General manager', reviewTime: '25m' },
  { po: 'PO-YS-2164', site: 'Clapton', supplier: 'Campania Imports', raisedBy: 'Chiara Russo', raisedRole: 'Trusted staff', total: 2140, trigger: 'Supplier weekly limit', detail: 'Week to date £ 4,610 of £ 4,000', outcome: 'Approved', reviewer: 'Giulia Romano', reviewerTitle: 'Area manager', reviewTime: '3h 15m' },
];

export const APPROVAL_STATS = {
  reviewed: 86,
  approved: 76,
  edited: 5,
  declined: 4,
  waiting: 1,
};

/** Counts reopened after submit, last 6 weeks. Value is stock moved at cost. */
export const REOPENS_BY_SITE: { site: string; reopens: number; value: number }[] = [
  { site: 'Battersea', reopens: 6, value: 640 },
  { site: 'Crystal Palace', reopens: 4, value: 310 },
  { site: 'Clapton', reopens: 3, value: 220 },
  { site: 'Finsbury Park', reopens: 2, value: 140 },
  { site: 'Chiswick', reopens: 2, value: 95 },
  { site: 'East Dulwich', reopens: 1, value: 60 },
  { site: 'Hackney Road', reopens: 1, value: 45 },
  { site: 'Tufnell Park', reopens: 0, value: 0 },
  { site: 'Walthamstow', reopens: 0, value: 0 },
  { site: 'Angel', reopens: 0, value: 0 },
  { site: 'Balham', reopens: 0, value: 0 },
  { site: 'Bermondsey', reopens: 0, value: 0 },
  { site: 'Crofton Park', reopens: 0, value: 0 },
  { site: 'Earlsfield', reopens: 0, value: 0 },
  { site: 'East Finchley', reopens: 0, value: 0 },
  { site: 'Hither Green', reopens: 0, value: 0 },
  { site: 'Leytonstone', reopens: 0, value: 0 },
  { site: 'Queens Park', reopens: 0, value: 0 },
  { site: 'Tottenham', reopens: 0, value: 0 },
];

export type ChangeType = 'count' | 'price' | 'approval' | 'access';

export const CHANGE_LABELS: Record<ChangeType, string> = {
  count: 'Count',
  price: 'Price',
  approval: 'Approval',
  access: 'Rule or role',
};

export type AuditEntry = {
  id: string;
  when: string;
  who: string;
  role: string;
  site: string;
  type: ChangeType;
  what: string;
  before: string;
  after: string;
  reason: string;
  /** Changed after the count was submitted. */
  afterSubmit?: boolean;
  /** Stock value moved by a count change, at cost. */
  value?: number;
};

export const AUDIT_LOG: AuditEntry[] = [
  { id: 'a1', when: 'Wed 11 Nov, 14:32', who: 'Aisha Khan', role: 'Head chef', site: 'Finsbury Park', type: 'count', what: 'Fior di latte, walk-in fridge', before: '18 kg', after: '12 kg', reason: 'Recounted after the delivery was put away', value: 50.7 },
  { id: 'a2', when: 'Wed 11 Nov, 11:05', who: 'Tom Reid', role: 'Finance', site: 'All shops', type: 'price', what: 'Rapeseed oil 20 l, contract price', before: '£ 26.90', after: '£ 27.60', reason: 'New Northfield contract from 1 Nov' },
  { id: 'a3', when: 'Wed 11 Nov, 09:48', who: 'Marco Bellini', role: 'General manager', site: 'Clapton', type: 'approval', what: 'PO-YS-2184, Latteria Fresca', before: 'Waiting', after: 'Approved, £ 1,240', reason: 'Latteria Fresca over its £ 3,000 weekly limit' },
  { id: 'a4', when: 'Wed 11 Nov, 08:40', who: 'Rosa Mancini', role: 'General manager', site: 'Battersea', type: 'count', what: 'Pizza boxes 12 inch, dry store', before: '14 cases', after: '4 cases', reason: 'Close count was off, recounted before opening', afterSubmit: true, value: 217.5 },
  { id: 'a5', when: 'Tue 10 Nov, 16:20', who: 'Sam Patel', role: 'Ops director', site: 'Chiswick', type: 'access', what: 'Fior di latte weekly cap', before: '£ 400', after: '£ 600', reason: 'Christmas trading, until 4 Jan' },
  { id: 'a6', when: 'Tue 10 Nov, 10:02', who: 'Sam Patel', role: 'Ops director', site: 'All shops', type: 'access', what: 'Finance team', before: 'View prices', after: 'Edit contract prices', reason: 'Finance now owns supplier contracts' },
  { id: 'a7', when: 'Mon 9 Nov, 17:40', who: 'Giulia Romano', role: 'Area manager', site: 'Hackney Road', type: 'approval', what: 'PO-YS-2176, Northfield Drinks', before: 'Waiting', after: 'Declined, £ 2,980', reason: 'Duplicate of Friday’s order' },
  { id: 'a8', when: 'Mon 9 Nov, 08:15', who: 'Priya Shah', role: 'Head chef', site: 'East Dulwich', type: 'count', what: 'San Marzano tomatoes, dry store', before: '36 tins', after: '30 tins', reason: 'Six tins dented, moved to waste', value: 32.4 },
  { id: 'a9', when: 'Fri 6 Nov, 15:12', who: 'Tom Reid', role: 'Finance', site: 'All shops', type: 'price', what: 'Fresh basil 100 g, agreed price', before: '£ 1.10', after: '£ 1.35', reason: 'Winter price agreed with Market Row until 31 Dec' },
  { id: 'a10', when: 'Thu 5 Nov, 23:04', who: 'Dan Okoro', role: 'General manager', site: 'Crystal Palace', type: 'count', what: 'Caputo 00 flour, dry store', before: '11 sacks', after: '7 sacks', reason: 'Sacks used for a dough batch before the count', afterSubmit: true, value: 92.4 },
  { id: 'a11', when: 'Wed 4 Nov, 12:30', who: 'Sam Patel', role: 'Ops director', site: 'Tufnell Park', type: 'access', what: 'Ellis Grant', before: 'New employee', after: 'Trusted staff', reason: 'Ten orders placed without changes' },
  { id: 'a12', when: 'Mon 2 Nov, 09:10', who: 'Giulia Romano', role: 'Area manager', site: 'Clapton', type: 'approval', what: 'PO-YS-2164, Campania Imports', before: 'Waiting', after: 'Approved, £ 2,140', reason: 'Campania Imports over its £ 4,000 weekly limit' },
];
