import { applyReceiptToPOs, recordCompletedDeliveryFromReceiving, type DeliveryCommitExtra, type DeliveryCommitLine, type PO, type POLine } from '../mockData';
import { reasonById, type Claim, type ClaimPhoto } from '../claims';
import { recordDoorReceipt } from '../pret/bflClaims';
import { settledQty } from '../pret/bflRules';
import { closedProblemLabel, type ClosedCheck, type CommodityOutcome } from '../pret/BflDoor';
import { commodityOf } from '../pret/pretPos';
import type { ZoneId } from './walkZones';

export type TempReading = { reading: string; photos?: Record<string, ClaimPhoto> };

/** Everything said and photographed so far. Kept in the browser so a customer at the till doesn't lose it. */
export type WalkDraft = {
  claims: Claim[];
  /** Lines sent back with the driver, with BFL's refusal code. */
  /** `what` is set when a wrong product went back: BFL files it as code K. */
  refusals: Record<string, { code: string; qty: number; what?: string }>;
  temps: Partial<Record<'chilled' | 'frozen', TempReading>>;
  done: ZoneId[];
  ok: string[];
  /** S17: a whole commodity at nought, and what BFL said when the shop called. */
  commodity?: { group: string; label: string; outcome?: CommodityOutcome };
  /** S18: delivered while the shop was closed. */
  closed?: ClosedCheck;
};

export const EMPTY_DRAFT: WalkDraft = { claims: [], refusals: {}, temps: {}, done: [], ok: [] };

/** What BFL charges for: a settled line only what it says it sent. */
export const expectedOf = (l: POLine) => (l.bflException ? settledQty(l.bflException, l.expectedQty, l.asn ?? l.expectedQty) : l.expectedQty);
export const arrivedOf = (l: POLine) => l.arrived ?? (l.bflException ? expectedOf(l) : l.asn ?? l.expectedQty);

const isCount = (c: Claim) => !!reasonById(c.reason).fromCount;
/** A price query corrects the invoice; the goods still go into stock. */
const takesStock = (c: Claim) => !isCount(c) && c.reason !== 'price';

/** The lines of a commodity that went missing as a whole. */
export const inCommodity = (l: POLine, group?: string) => !!group && !l.bflException && commodityOf(l.name)?.id === group;

/** Saves the delivery the same way the line-by-line screen does. Returns the walk's own confirmation URL. */
export function acceptWalk(po: PO, siteId: string, d: WalkDraft, investigate: Record<string, string> = {}): string {
  const ordered = po.lines.map((l) => ({ ...l }));
  const comingLater = (l: POLine) => inCommodity(l, d.commodity?.group) && (d.commodity?.outcome === 'today' || d.commodity?.outcome === 'tomorrow');
  const rows = ordered.map((line) => {
    const on = d.claims.filter((c) => c.lineId === line.id);
    const arrived = Math.max(0, arrivedOf(line) - on.filter(isCount).reduce((n, c) => n + c.qty, 0));
    const out = on.filter(takesStock).reduce((n, c) => n + c.qty, 0) + (d.refusals[line.id]?.qty ?? 0);
    return { line, arrived, intoStock: Math.max(0, arrived - out), claimed: on.length > 0, later: comingLater(line) };
  });

  const grnLines: DeliveryCommitLine[] = rows.map((r) => ({
    poLineId: r.line.id,
    receivedQty: r.later ? 0 : r.intoStock,
    ...(r.later ? { resolution: 'Coming in another delivery' as const } : r.claimed ? { resolution: 'Request credit note' as const } : {}),
  }));
  // A wrong product kept goes into stock at BFL's price, so BFL can recharge it.
  const extras: DeliveryCommitExtra[] = d.claims.filter((c) => c.reason === 'wrong' && c.kept).map((c) => {
    const line = ordered.find((l) => l.id === c.lineId)!;
    return { id: `recharge-${c.id}`, productId: 'bfl-recharge', name: `${c.detail?.trim() || 'Wrong product kept'} (kept, BFL recharges)`, sku: 'BFL-RECHARGE', unit: line.unit, qty: c.qty, price: line.price };
  });
  const grn = recordCompletedDeliveryFromReceiving({ pos: [po], lines: grnLines, alternatives: [], extras });
  applyReceiptToPOs({ pos: [po], lines: grnLines, alternatives: [] });

  const closedOn = d.closed?.on && Object.keys(d.closed.problems).length > 0;
  const { delivery } = recordDoorReceipt({
    po: { ...po, lines: ordered },
    siteId,
    grnNumber: grn?.grnNumber ?? '',
    lines: rows.map((r) => ({ line: r.line, arrived: r.arrived, intoStock: r.later ? 0 : r.intoStock, refused: d.refusals[r.line.id] })),
    claims: d.claims.map((c) => ({ ...c, investigate: investigate[c.id] })),
    ...(closedOn ? { closed: { problems: Object.keys(d.closed!.problems).map(closedProblemLabel), ...(d.closed!.reading ? { reading: `${d.closed!.reading}°C` } : {}) } } : {}),
    ...(d.commodity?.outcome ? { commodity: { group: d.commodity.label, outcome: d.commodity.outcome } } : {}),
  });

  const temps = (Object.entries(d.temps) as ['chilled' | 'frozen', TempReading][])
    .filter(([, t]) => t.reading.trim())
    .map(([g, t]) => `${g === 'chilled' ? 'Chilled' : 'Frozen'} ${t.reading}°C`);
  const params = new URLSearchParams({ bfl: delivery.id });
  if (temps.length) params.set('temps', temps.join('|'));
  return `/receive/walk/done?${params.toString()}`;
}
