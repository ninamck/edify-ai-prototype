import type { CurrencyCode } from '@/lib/currency';

/** One day of expected use, in stock units. */
export type UseDay = {
  date: string;
  quantity: number;
  /** A normal day's use. Shown when it differs from `quantity` by 10% or more. */
  usual: number;
};

/** A delivery already on its way, in stock units. */
export type Delivery = {
  date: string;
  quantity: number;
  orderedOn: string;
  /** Part of Edify's everyday ordering, so it doesn't need calling out on the row. */
  routine?: boolean;
};

export type PastOrder = {
  date: string;
  /** In order units. Zero means nothing was ordered that day. */
  quantity: number;
};

/** The sum behind Edify's suggestion, in stock units. */
export type Workings = {
  /** The next delivery after this one: the order has to last until then. */
  needUntil: string;
  need: number;
  onHand: number;
  onHandGuessed: boolean;
  coming: number;
  safety: number;
  /** Stock units to order before rounding to whole packs. */
  units: number;
  packs: number;
};

export type BasketLine = {
  id: string;
  productId: string;
  name: string;
  /** "bag", "case", "bottle". The pack the supplier sells. */
  orderUnit: string;
  orderUnitPlural: string;
  /** Stock units in one order unit. */
  packSize: number;
  /** "kg", "l", "units". The unit stock is counted in. */
  stockUnit: string;
  /** Per order unit, in the supplier's currency. */
  unitPrice: number;
  /** Frozen lines can still go on a delivery after its cut-off; fresh lines can't. */
  frozen?: boolean;
  /** Edify's suggestion, in order units. Zero for lines the user added. */
  suggested: number;
  /** Stock units on hand. Null when nobody knows. */
  onHand: number | null;
  /** The count is too old to trust. */
  stockWeak: boolean;
  stockAsOf: string;
  stockSource: 'live' | 'stocktake';
  forecast: UseDay[];
  /** The next delivery after this one. Every line has to last until then, whoever added it. */
  needUntil?: string;
  incoming: Delivery[];
  overdue: Delivery[];
  lastOrders: PastOrder[];
  /** Percentage rise since the last order. */
  priceUp?: number;
  /** The line exists only to reach the supplier's minimum. */
  forMinimum?: boolean;
  addedByYou?: boolean;
  rule?: { name: string; from: number; to: number; setBy: string };
  /** Times the user removed this line on the same weekday recently. */
  recentRemovals?: { removed: number; of: number };
  startsRemoved?: boolean;
  lastChangedBy?: string;
  /** Use on the last 3 same weekdays, oldest first, in stock units. */
  lastUse: { date: string; quantity: number }[];
  /** Average daily use, in stock units. */
  dailyAverage: number;
  workings?: Workings;
  /**
   * Tomorrow's use comes from the production plan, not the forecast. At a Hub
   * the plan is its own shop plus every Spoke's order, so it's split here.
   */
  production?: { date: string; quantity: number; split?: { shop: number; spokes: number; spokeCount: number } };
  /** For lines counted in one unit and used in another: 16 slices a loaf. */
  recipeUnit?: string;
  recipePerCount?: number;
  /** Counted from the order with the quick count. */
  counted?: { at: string; by: string };
  /** A late delivery that has now arrived. */
  arrived?: { quantity: number; at: string };
  /** The shop took this off an order Edify placed, so that delivery brings none. */
  leftOff?: { orderedOn: string; date: string };
};

export type BasketOrder = {
  id: string;
  supplierId: string;
  supplierName: string;
  currency: CurrencyCode;
  minimum: number;
  deliveryDate: string | null;
  /** Edify guessed the date from the supplier's usual days. */
  dateEstimated?: boolean;
  /** The first-choice date whose cut-off passed. */
  movedFrom?: string;
  cutOffAt: Date | null;
  noDeliveryDays?: string;
  /** Built from scratch by the user rather than suggested. */
  builtByYou?: boolean;
  /** Orders over the site's limit wait for an approver. */
  needsApproval?: boolean;
  /** Frozen lines added to a delivery whose cut-off has passed. */
  addOnFor?: string;
  lines: BasketLine[];
};

export type ForecastTile = {
  date: string;
  amount: number | null;
  /** Percentage change against the same weekday last week. */
  change: number | null;
  stale?: boolean;
};

export type CatalogueProduct = {
  productId: string;
  supplierId: string;
  name: string;
  orderUnit: string;
  orderUnitPlural: string;
  packSize: number;
  stockUnit: string;
  unitPrice: number;
  frozen?: boolean;
};

export type SupplierSummary = {
  id: string;
  name: string;
  currency: CurrencyCode;
  minimum: number;
  categories: string[];
  deliveryDays: string[];
  cutOffTime: string;
  leadTimeDays: number;
};

export type DemandChange = { name: string; date: string; percent: number };

export type BasketFixtures = {
  today: string;
  siteName: string;
  /** When Edify last worked the suggestions out. */
  workedOutAt: string;
  /** The stock reading the suggestions used. */
  stockAt: string;
  /** Which forecast the suggestions follow. */
  forecastSource: string;
  orders: BasketOrder[];
  forecast: ForecastTile[];
  demandChange: DemandChange | null;
  catalogue: CatalogueProduct[];
  suppliers: SupplierSummary[];
};
