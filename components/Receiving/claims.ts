import { MOCK_CREDIT_NOTES, type CreditNote, type CreditNoteReason } from '@/components/CreditNotes/mockData';

/**
 * Why a shop is asking the supplier for credit on a delivery line.
 *
 * `photo` is what the supplier needs before it will look at the claim: a picture
 * of the damage, the date label, the probe reading or the batch code. Short and
 * missing need none, because there is nothing to photograph; the signed note is
 * the evidence.
 *
 * `ask` is the one extra fact each reason needs, so the claim reaches the
 * supplier complete and nobody has to phone the shop back.
 */
export type ClaimReasonId = 'short' | 'missing' | 'case-short' | 'damaged' | 'quality' | 'short-life' | 'temperature' | 'wrong' | 'recall' | 'other' | 'part-case' | 'price';

type Ask = { label: string; placeholder: string; kind: 'text' | 'date' | 'temp'; optional?: boolean };

export type ClaimReason = {
  id: ClaimReasonId;
  label: string;
  hint: string;
  /** Replaces `hint` once the delivery is accepted, where the door wording no longer fits. */
  hintLater?: string;
  photo: 'required' | 'optional' | 'none';
  photoOf?: string;
  ask?: Ask;
  /** Short and missing come from the count, so they aren't picked by hand. */
  fromCount?: boolean;
  /** Only found once the case is opened, after the delivery is accepted. */
  afterAccepting?: boolean;
  /** Pret's BFL reasons, offered only on BFL deliveries. */
  bflOnly?: boolean;
  creditNote: CreditNoteReason;
};

export const CLAIM_REASONS: ClaimReason[] = [
  { id: 'short', label: 'Short', hint: 'Fewer arrived than on the delivery note', photo: 'none', fromCount: true, creditNote: 'Short delivery' },
  { id: 'missing', label: 'Missing', hint: 'None arrived', photo: 'none', fromCount: true, creditNote: 'Missing' },
  { id: 'case-short', label: 'Fewer in the case', hint: 'The case held fewer than its label says', photo: 'required', photoOf: 'the opened case and its label', afterAccepting: true, creditNote: 'Short delivery' },
  { id: 'damaged', label: 'Damaged', hint: 'Crushed, split, leaking or broken', photo: 'required', photoOf: 'the damage', creditNote: 'Damaged goods' },
  { id: 'quality', label: 'Poor quality', hint: 'Mouldy, bruised, off or the wrong colour', photo: 'required', photoOf: 'the product', creditNote: 'Quality' },
  { id: 'short-life', label: 'Short life', hint: 'Use-by date too close to sell it', photo: 'required', photoOf: 'the date label', ask: { label: 'Use-by date', placeholder: '', kind: 'date' }, creditNote: 'Short life' },
  { id: 'temperature', label: 'Too warm', hint: 'Chilled or frozen arrived above temperature', hintLater: 'Chilled or frozen was warm when the case was opened', photo: 'required', photoOf: 'the probe reading', ask: { label: 'Probe reading', placeholder: 'e.g. 9', kind: 'temp' }, creditNote: 'Temperature' },
  { id: 'wrong', label: 'Wrong product', hint: 'Something else came and went back with the driver', hintLater: 'Something else was in the case', photo: 'required', photoOf: 'the label of what came', ask: { label: 'What came instead', placeholder: 'e.g. Semi-skimmed milk 2L', kind: 'text' }, creditNote: 'Wrong product' },
  { id: 'recall', label: 'Recall', hint: 'Named in a supplier or Pret recall', photo: 'required', photoOf: 'the batch code', ask: { label: 'Batch code', placeholder: 'e.g. L2491', kind: 'text', optional: true }, creditNote: 'Recall' },
  { id: 'other', label: 'Something else', hint: 'Tell the supplier what happened', photo: 'optional', ask: { label: 'What happened', placeholder: 'One line for the supplier', kind: 'text' }, creditNote: 'Other' },
  { id: 'part-case', label: 'Damaged part case', hint: 'Damage found when the case was opened', photo: 'required', photoOf: 'the damage', afterAccepting: true, bflOnly: true, creditNote: 'Damaged goods' },
  { id: 'price', label: 'Price query', hint: "The invoice price isn't what you expected", photo: 'none', bflOnly: true, creditNote: 'Price variance' },
];

export const reasonById = (id: ClaimReasonId) => CLAIM_REASONS.find(r => r.id === id)!;

export const REASONS_AT_THE_DOOR = CLAIM_REASONS.filter(r => !r.fromCount && !r.afterAccepting && !r.bflOnly);
/** Short and missing were for the door: once it's signed for, what's left is what turns up on opening. */
export const REASONS_AFTER_ACCEPTING = CLAIM_REASONS.filter(r => !r.fromCount && !r.bflOnly).map(r => (r.hintLater ? { ...r, hint: r.hintLater } : r));

export type ClaimPhoto = { src: string; name: string; takenAt: string };

export type Claim = {
  id: string;
  lineId: string;
  reason: ClaimReasonId;
  qty: number;
  price: number;
  detail?: string;
  photo?: ClaimPhoto;
  /** BFL needs more than one picture for most reasons, each of something specific. */
  photos?: Record<string, ClaimPhoto>;
  useBy?: string;
  batch?: string;
  comment?: string;
  /** Wrong product: kept and recharged, or sent back with the driver. */
  kept?: boolean;
  underweight?: boolean;
  /** Price query: the price per unit the shop expected. */
  expected?: number;
  /** BFL's reason code. */
  code?: string;
};

export const claimValue = (c: Claim) => Math.round(c.qty * c.price * 100) / 100;

/** Missing or short, from the count. Nothing to choose, nothing to photograph. */
export const countReason = (arrived: number): ClaimReasonId => (arrived === 0 ? 'missing' : 'short');

/** Claims for anything that arrived take those units out of stock: they were binned or went back with the driver. */
export const takenOutOfStock = (claims: Claim[], lineId: string) =>
  claims.filter(c => c.lineId === lineId && !reasonById(c.reason).fromCount).reduce((n, c) => n + c.qty, 0);

export function claimReady(c: Claim): string | null {
  const r = reasonById(c.reason);
  if (c.qty <= 0) return 'Say how many.';
  if (r.ask && !r.ask.optional && !c.detail?.trim()) return r.id === 'other' ? 'Say what happened.' : `Add the ${r.ask.label.toLowerCase()}.`;
  if (r.photo === 'required' && !c.photo) return `Add a photo of ${r.photoOf}.`;
  return null;
}

export const describeClaim = (c: Claim) => {
  const r = reasonById(c.reason);
  const date = (iso: string) => new Date(`${iso}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  if (c.reason === 'price') return `Price query on ${c.qty}: invoiced at £${(c.price + (c.expected ?? 0)).toFixed(2)}, expected £${(c.expected ?? 0).toFixed(2)}`;
  const extra = !c.detail ? '' : r.ask?.kind === 'temp' ? ` at ${c.detail}°C` : r.ask?.kind === 'date' ? `, use by ${date(c.detail)}` : r.id === 'recall' ? `, batch ${c.detail}` : r.id === 'wrong' ? `, ${c.detail} came instead` : `: ${c.detail}`;
  const more = [
    c.comment?.trim() && `"${c.comment.trim()}"`,
    c.useBy && `use by ${date(c.useBy)}`,
    c.batch?.trim() && `batch ${c.batch.trim()}`,
    c.underweight && 'underweight',
    c.reason === 'wrong' && c.kept !== undefined && (c.kept ? 'kept' : 'sent back'),
  ].filter(Boolean);
  return `${c.qty} ${r.label.toLowerCase()}${extra}${more.length ? `, ${more.join(', ')}` : ''}`;
};

export const photoCount = (c: Claim) => (c.photos ? Object.keys(c.photos).length : 0) + (c.photo ? 1 : 0);

/**
 * Chilled and frozen goods are probed once per delivery, on arrival. The shop's own
 * limit is stricter than what is safe to accept: a reading between the two is kept
 * with a reason, and only a reading over `reject` sends the goods back and claims them.
 */
export type TempGroup = { id: 'chilled' | 'frozen'; label: string; limit: number; reject: number; matches: RegExp; except?: RegExp };

// TODO(Pret): confirm both numbers per group. `reject` is the UK legal ceiling for now.
export const TEMP_GROUPS: TempGroup[] = [
  { id: 'chilled', label: 'Chilled', limit: 5, reject: 8, matches: /milk|cream|butter|yog|cheese|spinach|rocket|salad|leaves|ham|chicken|salmon|houmous/i, except: /oat milk|ice cream/i },
  { id: 'frozen', label: 'Frozen', limit: -18, reject: -15, matches: /frozen|ice cream/i },
];

export const tempGroupOf = (name: string) => TEMP_GROUPS.find(g => g.matches.test(name) && !g.except?.test(name));
/** The catalogue's storage area wins; the name is a guess for lines without one. */
export const tempGroupOfLine = (l: { name: string; storage?: string }) => (l.storage ? TEMP_GROUPS.find(g => g.id === l.storage) : tempGroupOf(l.name));

/** A re-probe that passes is entered as a new reading. */
export type TempCheck = { reading: string; photos?: Record<string, ClaimPhoto>; reason?: string };

/** The pictures a warm group needs before it's claimed. Frozen also needs the product. */
export const tempPhotoSlots = (g: TempGroup) => [
  { key: 'found', label: 'Where the box was found', of: 'where the box was found' },
  { key: 'probe', label: 'The probe in the product', of: 'the probe in the product' },
  ...(g.id === 'frozen' ? [{ key: 'product', label: 'The product', of: 'the product' }] : []),
];
export const tempPhotosDone = (g: TempGroup, t?: TempCheck) => tempPhotoSlots(g).every(s => t?.photos?.[s.key]);

const readingOf = (t?: TempCheck) => (t?.reading.trim() ? Number(t.reading) : NaN);
export const tooWarm = (g: TempGroup, t?: TempCheck) => readingOf(t) > g.reject;
export const overLimit = (g: TempGroup, t?: TempCheck) => readingOf(t) > g.limit && !tooWarm(g, t);

export function tempProblem(g: TempGroup, t?: TempCheck): string | null {
  if (Number.isNaN(readingOf(t))) return `Probe the ${g.label.toLowerCase()} items.`;
  if (tooWarm(g, t) && !tempPhotosDone(g, t)) return `Add the photos for the ${g.label.toLowerCase()} items.`;
  if (overLimit(g, t) && !t?.reason?.trim()) return `Say why the ${g.label.toLowerCase()} read above ${g.limit}°C.`;
  return null;
}

/** One credit note per reason, as the photo delivery flow does, sent to the supplier as soon as the delivery is accepted. */
export function raiseClaims(input: { claims: Claim[]; supplier: string; grnNumber: string; by: string; lineName: (lineId: string) => string }): CreditNote[] {
  const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const time = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const stamp = Date.now();
  const byReason = new Map<CreditNoteReason, Claim[]>();
  for (const c of input.claims) {
    const key = reasonById(c.reason).creditNote;
    byReason.set(key, [...(byReason.get(key) ?? []), c]);
  }
  let cn = Math.max(0, ...MOCK_CREDIT_NOTES.map(n => Number(n.ref.replace(/\D/g, '')) || 0));
  const notes: CreditNote[] = [...byReason].map(([reason, claims], i) => {
    const photos = claims.reduce((n, c) => n + photoCount(c), 0);
    const lines = claims.map(c => `${input.lineName(c.lineId)}: ${describeClaim(c)}, £${claimValue(c).toFixed(2)}`);
    return {
      id: `cn-receive-${stamp}-${i}`,
      ref: `CN-${String(++cn).padStart(3, '0')}`,
      supplier: input.supplier,
      raisedDate: date,
      daysOutstanding: 0,
      amount: Math.round(claims.reduce((s, c) => s + claimValue(c), 0) * 100) / 100,
      reason,
      status: 'Requested',
      originRef: input.grnNumber,
      originType: 'GRN',
      originDate: date,
      chaseHistory: [
        {
          id: `ce-receive-${stamp}-${i}`,
          date: `${date} \u00b7 ${time}`,
          type: 'raised',
          note: `${lines.join('. ')}.${photos ? ` ${photos} ${photos === 1 ? 'photo' : 'photos'} attached.` : ''} Sent to ${input.supplier} when the delivery was accepted.`,
          by: input.by,
        },
      ],
    };
  });
  MOCK_CREDIT_NOTES.unshift(...notes);
  return notes;
}
