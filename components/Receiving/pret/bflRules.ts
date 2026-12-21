import { tempGroupOf, type Claim, type ClaimReasonId } from '../claims';

/**
 * Pret's rules for claiming credit from BFL, from Pret Delivery Credit
 * Scenarios v0.2. Scenario numbers (S01 to S25) and BFL's reason codes
 * (A to V) match that document. CREDITS-SCREENS.md explains each rule.
 */

// ─── Shops ───────────────────────────────────────────────────────────────────

export type ShopType = 'equity' | 'franchise';

/** Assumption to confirm with Pret: Heathrow T5 is the demo's franchise shop. */
const FRANCHISE = new Set(['fitzroy-heathrow']);

export const shopType = (siteId: string): ShopType => (FRANCHISE.has(siteId) ? 'franchise' : 'equity');

// ─── Time ────────────────────────────────────────────────────────────────────

/** Normal credits must reach BFL by 11:00 on the day of delivery. */
export const CLAIM_CUTOFF: [number, number] = [11, 0];
/** The countdown turns amber half an hour before. */
export const CLAIM_WARN: [number, number] = [10, 30];

export function cutoffOf(day: Date): Date {
  const d = new Date(day);
  d.setHours(CLAIM_CUTOFF[0], CLAIM_CUTOFF[1], 0, 0);
  return d;
}

export function addWorkingDays(from: Date, days: number): Date {
  const d = new Date(from);
  let left = days;
  while (left > 0) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0 && d.getDay() !== 6) left -= 1;
  }
  return d;
}

export function workingDaysBetween(from: Date, to: Date): number {
  const a = new Date(from);
  a.setHours(12, 0, 0, 0);
  const b = new Date(to);
  b.setHours(12, 0, 0, 0);
  let n = 0;
  while (a < b) {
    a.setDate(a.getDate() + 1);
    if (a.getDay() !== 0 && a.getDay() !== 6) n += 1;
  }
  return n;
}

export const shortDay = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

// ─── Statuses ────────────────────────────────────────────────────────────────

export type CreditStatus =
  | 'waiting'
  | 'declined'
  | 'sent'
  | 'review'
  | 'more-evidence'
  | 'investigating'
  | 'accepted'
  | 'rejected'
  | 'escalated'
  /** Settled or refused at the door: BFL credits it when the driver gets back. */
  | 'pre-approved';

export type Tone = 'wait' | 'good' | 'bad' | 'muted' | 'info';

export const STATUS: Record<CreditStatus, { label: string; tone: Tone; open: boolean }> = {
  waiting: { label: 'Waiting for the manager', tone: 'wait', open: true },
  declined: { label: 'Declined by the manager', tone: 'muted', open: false },
  sent: { label: 'Sent to BFL', tone: 'info', open: true },
  review: { label: 'BFL checking evidence', tone: 'info', open: true },
  'more-evidence': { label: 'More evidence needed', tone: 'wait', open: true },
  investigating: { label: 'Investigating', tone: 'wait', open: true },
  accepted: { label: 'Accepted', tone: 'good', open: false },
  rejected: { label: 'Rejected', tone: 'bad', open: false },
  escalated: { label: 'Escalated to the Support Centre', tone: 'wait', open: true },
  'pre-approved': { label: 'BFL credits it', tone: 'good', open: false },
};

/** Claims under this value go straight to Accepted. Assumption: Pret's document doesn't say at which step. */
export const AUTO_ACCEPT_UNDER = 8;
/** Over 10 items or £150, BFL investigates before it decides. */
export const INVESTIGATE_ITEMS = 10;
export const INVESTIGATE_VALUE = 150;
/** BFL's target to resolve a claim. */
export const BFL_TARGET_DAYS = 10;
/** The Support Centre's age warning. */
export const AGE_WARN_DAYS = 7;

/** StarKIS rejection reasons, with what each means to a shop. */
export const REJECTIONS = [
  { id: 'too-late', label: 'Too Late', meaning: 'Credit raised after 11:00 on the day of delivery' },
  { id: 'stock-correct', label: 'Goods Missing, Stock Levels Correct', meaning: 'No surplus in the BFL warehouse and no other shop reported extra stock' },
  { id: 'not-invoiced', label: 'Not Invoiced', meaning: "The product was not on that day's BFL invoice, so there was no charge to credit" },
  { id: 'shelf-life-correct', label: 'Shelf Life Correct', meaning: 'Shelf life was within the tolerance agreed with Pret' },
  { id: 'no-invoice', label: 'No Invoice Raised', meaning: 'No invoice to credit against, or the addition was placed after the 08:00 cut-off' },
  { id: 'substituted', label: 'Substituted Item', meaning: 'BFL amended the invoice to show an alternative product was sent' },
  { id: 'not-available', label: 'Item Not Available', meaning: 'Invoiced as Not Available, so not charged' },
  { id: 'cancelled', label: 'Item Cancelled', meaning: 'Cancelled by the shop, so not charged' },
  { id: 'insufficient', label: 'Insufficient Information', meaning: 'No valid reason or INC number, or required photos missing' },
  { id: 'as-per-process', label: 'Delivered as per process', meaning: 'Goods were delivered, or recovered after the credit was raised' },
] as const;

export type RejectionId = (typeof REJECTIONS)[number]['id'];

export const rejectionOf = (id?: string) => REJECTIONS.find((r) => r.id === id);

// ─── Lines BFL has already settled (S01 to S06) ─────────────────────────────

export type ExceptionKind = 'not-available' | 'cancelled' | 'part' | 'substituted' | 'substitute' | 'driver-missing' | 'driver-damaged';

export type LineException = {
  kind: ExceptionKind;
  /** Driver noted: how many order units. */
  qty?: number;
  /** Substituted: what came instead. Substitute: what it replaced. */
  otherName?: string;
  otherLineId?: string;
};

export const EXCEPTION_LABEL: Record<ExceptionKind, string> = {
  'not-available': 'Not available',
  cancelled: 'Cancelled',
  part: 'Part supplied',
  substituted: 'Substituted',
  substitute: 'Substitute',
  'driver-missing': 'Driver noted missing',
  'driver-damaged': 'Driver noted damaged',
};

/** The demo panel's toggles, in the order BFL's ASN lists them. */
export const EXCEPTION_TOGGLES: ExceptionKind[] = ['not-available', 'cancelled', 'part', 'substituted', 'driver-missing', 'driver-damaged'];

export function exceptionChip(e: LineException): string {
  if (e.kind === 'driver-missing' || e.kind === 'driver-damaged') return `Driver noted ${e.qty ?? 1} ${e.kind === 'driver-missing' ? 'missing' : 'damaged'}`;
  return EXCEPTION_LABEL[e.kind];
}

/** The one line that replaces the credit action on a settled line. */
export function exceptionExplain(e: LineException, charged: number): string {
  switch (e.kind) {
    case 'not-available':
      return "BFL won't charge for this. A claim would be rejected as Item Not Available.";
    case 'cancelled':
      return "Cancelled, so BFL won't charge for it. A claim would be rejected as Item Cancelled.";
    case 'part':
      return `BFL only charges for the ${charged} it sent. A claim would be rejected as Goods Missing, Stock Levels Correct.`;
    case 'substituted':
      return `BFL sent ${e.otherName ?? 'an alternative'} instead and won't charge for this. A claim would be rejected as Substituted Item.`;
    case 'substitute':
      return `Sent instead of ${e.otherName ?? 'a line on the order'}. Refuse it at the door if you don't want it.`;
    case 'driver-missing':
      return 'The driver noted it on the delivery note, code A. BFL credits it when the driver gets back to the depot.';
    case 'driver-damaged':
      return 'The driver noted it on the delivery note, code L. BFL credits it when the driver gets back to the depot.';
  }
}

/** A few words for a table row; `exceptionExplain` has the full reason. */
export function exceptionShort(e: LineException, charged: number): string {
  switch (e.kind) {
    case 'not-available':
    case 'cancelled':
      return "BFL won't charge for it";
    case 'part':
      return `BFL charges for ${charged}`;
    case 'substituted':
      return `${e.otherName ?? 'An alternative'} sent instead`;
    case 'substitute':
      return `Instead of ${e.otherName ?? 'a line on the order'}`;
    case 'driver-missing':
      return 'BFL credits it, code A';
    case 'driver-damaged':
      return 'BFL credits it, code L';
  }
}

/** What BFL charges for on a settled line, in order units. */
export function settledQty(e: LineException, ordered: number, asn: number): number {
  switch (e.kind) {
    case 'not-available':
    case 'cancelled':
    case 'substituted':
      return 0;
    case 'part':
    case 'substitute':
      return asn;
    case 'driver-missing':
    case 'driver-damaged':
      return Math.max(0, Math.min(ordered, asn) - (e.qty ?? 1));
  }
}

export const isDriverNoted = (e?: LineException) => e?.kind === 'driver-missing' || e?.kind === 'driver-damaged';

// ─── Refused at the door (S07) ───────────────────────────────────────────────

export const REFUSALS = [
  { code: 'P', label: 'Not needed' },
  { code: 'R', label: 'Not ordered' },
  { code: 'M', label: 'Unwanted substitute' },
  { code: 'N', label: 'Unwanted allocation' },
  { code: 'K', label: "Another shop's order" },
] as const;

export type RefusalCode = (typeof REFUSALS)[number]['code'];
export const refusalLabel = (code: string) => REFUSALS.find((r) => r.code === code)?.label ?? 'Refused';

// ─── Claims and their evidence ───────────────────────────────────────────────

const FRESH = /fruit|banana|berr|avocado|tomato|lettuce|herb|basil|cucumber|pepper|onion|lemon|lime|apple|grape|melon|mango|pineapple/i;
export const isFreshOrChilled = (name: string) => tempGroupOf(name)?.id === 'chilled' || FRESH.test(name);
export const isFrozen = (name: string) => tempGroupOf(name)?.id === 'frozen';

type PhotoSlot = { key: string; label: string; of: string; when?: (c: Claim, name: string) => boolean };

export type BflReason = {
  id: ClaimReasonId;
  label: string;
  hint: string;
  photos: PhotoSlot[];
  useBy?: boolean;
  batch?: boolean;
  /** A comment BFL will accept: says what's wrong, not just "damaged". */
  comment?: boolean;
  whatCame?: boolean;
  kept?: boolean;
  reading?: boolean;
  underweight?: boolean;
  price?: boolean;
  /** Only equity shops can claim it as a special credit. */
  equityOnly?: boolean;
};

const LABEL_PHOTO: PhotoSlot = { key: 'label', label: 'The label', of: 'the label' };

export const BFL_REASONS: Record<string, BflReason> = {
  damaged: {
    id: 'damaged', label: 'Damaged', hint: 'Crushed, split, leaking or broken',
    photos: [{ key: 'damage', label: 'The damage', of: 'the damage' }, LABEL_PHOTO], useBy: true, batch: true, comment: true,
  },
  wrong: {
    id: 'wrong', label: 'Wrong product', hint: 'Something else came in its place',
    photos: [{ key: 'label', label: 'The label of what came', of: 'the label of what came' }], whatCame: true, kept: true,
  },
  temperature: {
    id: 'temperature', label: 'Too warm', hint: 'Chilled or frozen arrived above temperature',
    photos: [
      { key: 'found', label: 'Where the box was found', of: 'where the box was found' },
      { key: 'probe', label: 'The probe in the product', of: 'the probe in the product' },
      { key: 'product', label: 'The product', of: 'the product', when: (_c, name) => isFrozen(name) },
    ],
    reading: true,
  },
  'short-life': {
    id: 'short-life', label: 'Short shelf life', hint: 'Use-by too close to sell it',
    photos: [{ key: 'label', label: 'The use-by label', of: 'the use-by label' }], useBy: true,
  },
  quality: {
    id: 'quality', label: 'Poor quality', hint: 'Mouldy, bruised or off, or fewer or lighter than the label says',
    photos: [
      { key: 'product', label: 'The product', of: 'the product' },
      LABEL_PHOTO,
      { key: 'scales', label: 'On the scales', of: 'it on the scales', when: (c) => !!c.underweight },
    ],
    useBy: true, batch: true, comment: true, underweight: true,
  },
  'part-case': {
    id: 'part-case', label: 'Damaged part case', hint: 'Damage found when the case was opened',
    photos: [{ key: 'damage', label: 'The damage', of: 'the damage' }, LABEL_PHOTO], useBy: true, batch: true, comment: true, equityOnly: true,
  },
  price: {
    id: 'price', label: 'Query a price', hint: "The invoice price isn't what you expected. BFL corrects the invoice",
    photos: [], price: true,
  },
};

/** At the door, before 11:00. Short and missing come from the count. Recall comes from the recall check. */
export const DOOR_REASONS: ClaimReasonId[] = ['damaged', 'wrong', 'temperature', 'short-life', 'quality', 'price'];
/** After acceptance: special credits only. Short life needs a live 75B. */
export const SPECIAL_REASONS: ClaimReasonId[] = ['quality', 'part-case', 'short-life'];

export const photosNeeded = (c: Claim, name: string) => (BFL_REASONS[c.reason]?.photos ?? []).filter((p) => !p.when || p.when(c, name));

/** BFL's reason code for a claim. Missing has none until BFL decides (A, C, D or E). */
export function bflCode(c: Pick<Claim, 'reason' | 'kept'>, name: string): string | undefined {
  switch (c.reason) {
    case 'short':
      return 'E';
    case 'missing':
      return undefined;
    case 'wrong':
      return c.kept === false ? 'K' : isFreshOrChilled(name) ? 'D' : 'C';
    case 'damaged':
      return isFreshOrChilled(name) ? 'U' : 'L';
    case 'part-case':
      return 'L';
    case 'temperature':
      return 'O';
    case 'short-life':
      return 'G';
    case 'quality':
      return 'H';
    case 'recall':
      return 'V';
    default:
      return undefined;
  }
}

/** Codes Pret and BFL haven't agreed yet. */
export const codeToConfirm = (code?: string, reason?: ClaimReasonId) => code === 'V' || reason === 'price';

const VAGUE = /^(damaged?|broken|bad|off|faulty|wrong|inc[\s-]*\d*)\.?$/i;

export function commentProblem(text?: string): string | null {
  const t = (text ?? '').trim();
  const example = "Say what's wrong, like 'tub cracked' or 'bag split'.";
  if (!t) return example;
  if (t.split(/\s+/).length < 2 || VAGUE.test(t) || /^inc[\s-]*\d+$/i.test(t)) return `${example} BFL rejects 'damaged' on its own.`;
  return null;
}

const ULTRA_FRESH = /rocket|spinach|leaves|cress|salad|herb|basil|coriander|mint|parsley/i;
const SUNDAY_HERBS = /herb|basil|coriander|mint|parsley|dill|chive/i;
const NEVER_SHORT_LIFE = /carrot juice/i;

export type ShortLifeCheck = { ok: boolean; text: string };

/** Standard lines qualify when the use-by is the day after delivery or earlier. Ultra-fresh only on the day itself. */
export function shortLifeCheck(name: string, useBy: string | undefined, deliveredOn: Date, delisted = false): ShortLifeCheck | null {
  if (NEVER_SHORT_LIFE.test(name)) return { ok: false, text: "BFL never credits short shelf life on carrot juice, so there's no claim to make." };
  if (delisted) return { ok: false, text: "Delisted goods don't qualify for short shelf life." };
  if (deliveredOn.getDay() === 0 && SUNDAY_HERBS.test(name)) return { ok: false, text: "Herbs delivered on a Sunday don't qualify for short shelf life." };
  if (!useBy) return null;
  const day = new Date(deliveredOn);
  day.setHours(12, 0, 0, 0);
  const days = Math.round((new Date(`${useBy}T12:00`).getTime() - day.getTime()) / 86_400_000);
  const ultra = ULTRA_FRESH.test(name);
  if (ultra) {
    return days <= 0
      ? { ok: true, text: 'Dated the day of delivery, so it qualifies. Credited at 100%.' }
      : { ok: false, text: `${name.replace(/\s*\(.*\)$/, '')} is ultra-fresh: it only qualifies when the use-by is the day of delivery. This one has ${days === 1 ? 'a day' : `${days} days`} left.` };
  }
  return days <= 1
    ? { ok: true, text: 'Use-by is the day after delivery or earlier, so it qualifies. Credited at 100%.' }
    : { ok: false, text: `It qualifies only when the use-by is the day after delivery or earlier. This one has ${days} days left.` };
}

export type ClaimContext = { name: string; deliveredOn: Date };

/** What's still missing before a BFL claim can be sent, in the order the shop fills it in. */
export function bflClaimProblem(c: Claim, ctx: ClaimContext): string | null {
  const r = BFL_REASONS[c.reason];
  if (c.qty <= 0) return 'Say how many.';
  if (!r) return null;
  if (r.whatCame && !c.detail?.trim()) return 'Say what came instead.';
  if (r.kept && c.kept === undefined) return 'Say whether you kept it or sent it back.';
  if (r.reading && !c.detail?.trim()) return 'Add the probe reading.';
  if (r.price) {
    if (!c.expected || c.expected <= 0) return 'Add the price you expected.';
    return null;
  }
  if (r.useBy && !c.useBy) return 'Add the use-by date.';
  if (c.reason === 'short-life') {
    const check = shortLifeCheck(ctx.name, c.useBy, ctx.deliveredOn);
    if (check && !check.ok) return check.text;
  }
  if (r.batch && !c.batch?.trim()) return 'Add the batch code from the label.';
  if (r.comment) {
    const p = commentProblem(c.comment);
    if (p) return p;
  }
  const missing = photosNeeded(c, ctx.name).filter((p) => !c.photos?.[p.key]);
  if (missing.length) return `Add a photo of ${missing.map((p) => p.of).join(' and ')}.`;
  return null;
}

// ─── 75B communications (S23) ────────────────────────────────────────────────

export type SeventyFiveBReason = 'short-life' | 'delisted' | 'ingredients';

export const SEVENTY_FIVE_B_REASONS: { id: SeventyFiveBReason; label: string }[] = [
  { id: 'short-life', label: 'Short life special credit' },
  { id: 'delisted', label: 'Delisted goods' },
  { id: 'ingredients', label: "Ingredients wasted when a product wasn't delivered" },
];

export type SeventyFiveB = {
  id: string;
  ref: string;
  reason: SeventyFiveBReason;
  productIds: string[];
  productNames: string[];
  /** ISO dates, inclusive. */
  from: string;
  to: string;
  siteIds: string[];
  by: string;
  at: string;
};

const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const isLive75B = (b: SeventyFiveB, siteId: string, on: Date) => b.siteIds.includes(siteId) && isoDay(on) >= b.from && isoDay(on) <= b.to;

export function live75BFor(all: SeventyFiveB[], siteId: string, productId: string, on: Date): SeventyFiveB | undefined {
  return all.find((b) => isLive75B(b, siteId, on) && b.productIds.includes(productId));
}

export const toIsoDay = isoDay;
