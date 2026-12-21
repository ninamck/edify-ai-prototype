'use client';

import { Fragment, useState, useMemo } from 'react';
import Stepper from './Stepper';
import StatusBadge from './StatusBadge';
import ResponsiveDataList, { Column } from './ResponsiveDataList';
import { PO, POLine, VarianceResolution, poItemCount, poTotal } from './mockData';
import AddAlternativeProductModal, { type AlternativeProductPrefill, type StagedAlternative } from './AddAlternativeProductModal';
import { ScanCaptureModal, AddCatalogueItemModal, type CatalogueExtra } from './ReceivingModals';
import { formatPrice } from '@/components/Suppliers/fixtures';
import { BASE_CURRENCY, formatDual, formatMoney, fxRateLabel, type CurrencyCode } from '@/lib/currency';
import { Camera, Check, ChevronDown, Plus, X } from 'lucide-react';
import ClaimSheet, { PhotoPicker } from './ClaimSheet';
import { TEMP_GROUPS, claimValue, countReason, describeClaim, photoCount, reasonById, overLimit, takenOutOfStock, tempGroupOfLine, tempPhotoSlots, tempPhotosDone, tempProblem, tooWarm, type Claim, type TempCheck, type TempGroup } from './claims';
import BflClaimSheet from './pret/BflClaimSheet';
import { CommodityBanner, DoorCountdown, RefuseSheet, RefusedChip, SettledNote, TooLateNote, type CommodityOutcome } from './pret/BflDoor';
import { useDeliveryNow } from './pret/bflDeliveries';
import { cutoffOf, exceptionChip, settledQty } from './pret/bflRules';
import { PRET_PO_PREFIX, commodityOf } from './pret/pretPos';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';

/** What a Pret BFL delivery adds at the door: refusals, the bad-morning records, and which claims BFL investigates. */
export type BflDoorResult = {
  refusals: Record<string, { code: string; qty: number }>;
  /** Claim id to why BFL investigates it. */
  investigate: Record<string, string>;
  arrived: Record<string, number>;
  closed?: { problems: string[]; reading?: string };
  commodity?: { group: string; outcome: CommodityOutcome };
};

/** What BFL charges for on a settled line; everything else is charged as ordered. */
const expectedOf = (l: POLine) => (l.bflException ? settledQty(l.bflException, l.expectedQty, l.asn ?? l.expectedQty) : l.expectedQty);

interface ReceivedLine {
  poLineId: string;
  receivedQty: number;
  resolution?: VarianceResolution;
  price?: number;
}

/**
 * A row in the receiving table — a real PO line, a staged alternative
 * the supplier sent in place of (or on top of) the order, or an
 * existing catalogue item added to the order after the PO went out.
 */
type DisplayRow =
  | { kind: 'po'; line: POLine }
  | { kind: 'alt'; alt: StagedAlternative }
  | { kind: 'extra'; extra: CatalogueExtra };

interface ReceivingScreenProps {
  pos: PO[];
  onConfirm: (data: {
    invoiceNumber: string;
    lines: ReceivedLine[];
    alternatives: StagedAlternative[];
    extras: CatalogueExtra[];
    claims: Claim[];
    /** "Chilled 3°C", one per group probed, for the delivery record. */
    temperatures: string[];
    /** Pret's BFL deliveries only. */
    bfl?: BflDoorResult;
  }) => void;
  onBack: () => void;
  onAddPO: () => void;
}

const RESOLUTION_OPTIONS: VarianceResolution[] = [
  'Request credit note',
  'Coming in another delivery',
  'Accept short',
];

/** "Short 2 · £3.80": the units, then what they're worth at the order price. */
function getVarianceLabel(expected: number, received: number, price: number, currency: CurrencyCode = BASE_CURRENCY): { label: string; variant: 'success' | 'warning' | 'error' } | null {
  if (received === expected) return null;
  const units = Math.abs(expected - received);
  const worth = formatMoney(units * price, currency);
  if (received < expected) return { label: `Short ${units} · ${worth}`, variant: 'error' };
  return { label: `Over ${units} · ${worth}`, variant: 'warning' };
}

export default function ReceivingScreen({ pos, onConfirm, onBack, onAddPO }: ReceivingScreenProps) {
  const allLines = useMemo(() => pos.flatMap(po => po.lines), [pos]);

  const [receivedMap, setReceivedMap] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    allLines.forEach(l => { map[l.id] = l.arrived ?? (l.bflException ? expectedOf(l) : l.asn ?? l.expectedQty); });
    return map;
  });

  // A line the supplier's ASN already says it sent short is settled as short until someone says otherwise.
  const [resolutionMap, setResolutionMap] = useState<Record<string, VarianceResolution>>(() =>
    Object.fromEntries(allLines.filter(l => !l.bflException && l.asn !== undefined && l.asn < l.expectedQty).map(l => [l.id, 'Accept short' as const])),
  );

  // Pret's BFL deliveries: the 11:00 cut-off, refusals, and a whole commodity missing.
  const bfl = pos.some(p => p.id.startsWith(PRET_PO_PREFIX) && p.supplier === 'BFL');
  const { activeSiteId } = useActiveSite();
  const now = useDeliveryNow();
  const late = bfl && !!now && now >= cutoffOf(now);
  const [refusals, setRefusals] = useState<Record<string, { code: string; qty: number }>>({});
  const [refuseFor, setRefuseFor] = useState<POLine | null>(null);
  const [commodityOutcome, setCommodityOutcome] = useState<CommodityOutcome | undefined>();
  const refusedOn = (lineId: string) => refusals[lineId]?.qty ?? 0;
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [attachedFile, setAttachedFile] = useState<string | null>(null);
  const [alternatives, setAlternatives] = useState<StagedAlternative[]>([]);
  const [extras, setExtras] = useState<CatalogueExtra[]>([]);
  const [catalogueModalOpen, setCatalogueModalOpen] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [pickingSubstitute, setPickingSubstitute] = useState(false);
  const closeAddMenu = () => { setAddMenuOpen(false); setPickingSubstitute(false); };
  const [altModal, setAltModal] = useState<{ open: boolean; line?: POLine; initialValues?: AlternativeProductPrefill; autoScan?: boolean } | null>(null);
  const [scanCapture, setScanCapture] = useState(false);
  const [scanImageUrl, setScanImageUrl] = useState<string | null>(null);
  const [grnFile, setGrnFile] = useState<{ name: string; image: string | null } | null>(null);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [claimFor, setClaimFor] = useState<{ line: POLine; claim?: Claim } | null>(null);
  const [temps, setTemps] = useState<Partial<Record<TempGroup['id'], TempCheck>>>({});

  const poForLine = (lineId: string): PO => pos.find(p => p.lines.some(l => l.id === lineId)) ?? pos[0];
  const modalPO = altModal?.line ? poForLine(altModal.line.id) : pos[0];

  const addAlternative = (alt: StagedAlternative) => {
    setAlternatives(prev => [...prev, alt]);
    // When the alternative substitutes an ordered line, that line wasn't
    // delivered — drop its received qty to 0 (it gets a "Substitution sent"
    // tag instead of a short-variance flag).
    if (alt.originPoLineId) {
      const originId = alt.originPoLineId;
      setReceivedMap(prev => ({ ...prev, [originId]: 0 }));
    }
    setAltModal(null);
  };
  const removeAlternative = (id: string) => {
    const removed = alternatives.find(a => a.id === id);
    setAlternatives(prev => prev.filter(a => a.id !== id));
    // Restore the substituted line's expected qty if nothing else replaces it.
    if (removed?.originPoLineId) {
      const stillSubstituted = alternatives.some(
        a => a.id !== id && a.originPoLineId === removed.originPoLineId,
      );
      if (!stillSubstituted) {
        const line = allLines.find(l => l.id === removed.originPoLineId);
        if (line) setReceivedMap(prev => ({ ...prev, [line.id]: line.expectedQty }));
      }
    }
  };

  // A claim can't cover more than arrived, so a lower count trims the claims on that line.
  const setQty = (lineId: string, qty: number) => {
    setReceivedMap(prev => ({ ...prev, [lineId]: qty }));
    setClaims(prev => {
      let room = qty;
      return prev.flatMap(c => {
        if (c.lineId !== lineId) return [c];
        const kept = Math.min(c.qty, room);
        room -= kept;
        return kept > 0 ? [{ ...c, qty: kept }] : [];
      });
    });
  };

  const setAltQty = (altId: string, qty: number) => {
    setAlternatives(prev => prev.map(a => (a.id === altId ? { ...a, receivedQty: qty } : a)));
  };

  const addExtra = (extra: CatalogueExtra) => {
    setExtras(prev => [...prev, extra]);
  };
  const removeExtra = (id: string) => {
    setExtras(prev => prev.filter(e => e.id !== id));
  };
  const setExtraQty = (id: string, qty: number) => {
    setExtras(prev => prev.map(e => (e.id === id ? { ...e, qty } : e)));
  };

  const setResolution = (lineId: string, res: VarianceResolution) => {
    setResolutionMap(prev => ({ ...prev, [lineId]: res }));
  };

  const scanEggLine = useMemo(
    () => allLines.find(l => l.masterProductId === 'mp-eggs') ?? allLines.find(l => l.sku === 'FRE-15'),
    [allLines],
  );
  const scanPO = scanEggLine ? poForLine(scanEggLine.id) : pos[0];

  // "Scan GRN" → capture a photo (camera/upload) → run the mock scan that
  // prefills the editable alternative-product form, so the user just confirms.
  const handleScanCaptured = (imageUrl: string | null) => {
    if (!scanEggLine || !scanPO) return;
    setScanImageUrl(imageUrl);
    setGrnFile({ name: 'scanned-grn-bidfood-eggs.jpg', image: imageUrl });
    setScanCapture(false);
    setAltModal({ open: true, line: scanEggLine, autoScan: true });
  };

  const substitutedLineIds = useMemo(
    () => new Set(alternatives.filter(a => a.originPoLineId).map(a => a.originPoLineId!)),
    [alternatives],
  );

  // Interleave alternatives directly under the PO line they replace; any
  // standalone (off-PO) alternatives and catalogue extras fall to the
  // bottom of the order.
  const tableData = useMemo<DisplayRow[]>(() => {
    const rows: DisplayRow[] = [];
    for (const line of allLines) {
      rows.push({ kind: 'po', line });
      alternatives
        .filter(a => a.originPoLineId === line.id)
        .forEach(alt => rows.push({ kind: 'alt', alt }));
    }
    alternatives
      .filter(a => !a.originPoLineId)
      .forEach(alt => rows.push({ kind: 'alt', alt }));
    extras.forEach(extra => rows.push({ kind: 'extra', extra }));
    return rows;
  }, [allLines, alternatives, extras]);

  // Substituted lines are intentionally at 0 — don't treat them as shorts.
  // Foreign-currency deliveries lock the FX rate at receipt — surfaced as a
  // banner so the operator knows the inventory value will match the invoice.
  const foreignCurrency = pos.find(p => p.currency && p.currency !== BASE_CURRENCY)?.currency;
  // The four figures the shop checks against the delivery note. A substitute line isn't
  // part of the order, only of what was sent. Mixed currencies can't add up to one total.
  const figures = (() => {
    const lines = pos.flatMap(p => p.lines);
    const ordered = lines.filter(l => l.bflException?.kind !== 'substitute');
    const sum = (ls: POLine[], qty: (l: POLine) => number) => ls.reduce((s, l) => s + qty(l), 0);
    const money = (ls: POLine[], qty: (l: POLine) => number) => (foreignCurrency ? null : formatMoney(ls.reduce((s, l) => s + l.price * qty(l), 0), BASE_CURRENCY));
    const sentQty = (l: POLine) => l.asn ?? l.expectedQty;
    const sender = pos.length === 1 ? pos[0].supplier : 'Supplier';
    const out: { label: string; value: string }[] = [
      { label: 'Items ordered', value: String(sum(ordered, l => l.expectedQty)) },
    ];
    const orderedValue = pos.length === 1 && foreignCurrency ? poTotal(pos[0]) : money(ordered, l => l.expectedQty);
    if (orderedValue) out.push({ label: 'Ordered total', value: orderedValue });
    if (lines.some(l => l.asn !== undefined)) {
      out.push({ label: `Items ${sender} sent`, value: String(sum(lines, sentQty)) });
      const sentValue = money(lines, sentQty);
      if (sentValue) out.push({ label: `${sender} total`, value: sentValue });
    }
    return out;
  })();

  // A whole commodity (all the bread) at nought, though BFL's notice says it was sent.
  const missing = (() => {
    if (!bfl) return null;
    const byGroup = new Map<string, { label: string; lines: POLine[] }>();
    for (const l of allLines) {
      const g = !l.bflException && commodityOf(l.name);
      if (!g) continue;
      const entry = byGroup.get(g.id) ?? { label: g.label, lines: [] };
      entry.lines.push(l);
      byGroup.set(g.id, entry);
    }
    for (const [id, g] of byGroup) {
      if (g.lines.every(l => (receivedMap[l.id] ?? 0) === 0 && (l.asn ?? l.expectedQty) > 0)) return { id, ...g };
    }
    return null;
  })();
  const commodityIds = new Set(missing?.lines.map(l => l.id));
  const resolutionOf = (l: POLine): VarianceResolution | undefined => {
    if (missing && commodityIds.has(l.id)) return commodityOutcome ? (commodityOutcome === 'lost' ? 'Request credit note' : 'Coming in another delivery') : undefined;
    const r = resolutionMap[l.id];
    return late && r === 'Request credit note' ? undefined : r;
  };

  const varianceLines = allLines.filter(
    l => !substitutedLineIds.has(l.id) && (receivedMap[l.id] ?? l.expectedQty) !== expectedOf(l),
  );
  const unresolvedVariances = varianceLines.filter(l => !resolutionOf(l));
  const canConfirm = unresolvedVariances.length === 0;

  // A short line resolved with credit becomes a claim on its own: the count says how many and why.
  const countClaims: Claim[] = varianceLines.flatMap(l => {
    const arrived = receivedMap[l.id] ?? l.expectedQty;
    const expected = expectedOf(l);
    if (resolutionOf(l) !== 'Request credit note' || arrived >= expected) return [];
    // Below the ASN, the credit is for what the supplier said it sent and didn't.
    const sent = !l.bflException && l.asn !== undefined && arrived < l.asn ? l.asn : expected;
    return [{ id: `count-${l.id}`, lineId: l.id, reason: countReason(arrived), qty: sent - arrived, price: l.price }];
  });
  const claimsOn = (lineId: string) => claims.filter(c => c.lineId === lineId);

  const tempGroups = TEMP_GROUPS.map(g => ({ group: g, lines: allLines.filter(l => !substitutedLineIds.has(l.id) && tempGroupOfLine(l)?.id === g.id) })).filter(t => t.lines.length > 0);
  // Rejecting a warm group claims whatever of it is still going into stock, with the one probe photo as evidence.
  const tempClaims: Claim[] = tempGroups.flatMap(({ group, lines }) => {
    const t = temps[group.id];
    if (!tooWarm(group, t) || !tempPhotosDone(group, t)) return [];
    return lines.flatMap(l => {
      const qty = (receivedMap[l.id] ?? l.expectedQty) - takenOutOfStock(claims, l.id) - refusedOn(l.id);
      return qty > 0 ? [{ id: `temp-${l.id}`, lineId: l.id, reason: 'temperature' as const, qty, price: l.price, detail: t!.reading, photos: t!.photos }] : [];
    });
  });
  const stockClaims = [...claims, ...tempClaims];
  const allClaims = [...countClaims, ...stockClaims];
  const creditTotal = allClaims.reduce((s, c) => s + claimValue(c), 0);
  const tempBlocker = tempGroups.map(({ group }) => tempProblem(group, temps[group.id])).find(Boolean) ?? null;
  const setTemp = (id: TempGroup['id'], patch: Partial<TempCheck>) => setTemps(prev => ({ ...prev, [id]: { reading: '', ...prev[id], ...patch } }));
  const outOfStock = (lineId: string) => takenOutOfStock(stockClaims, lineId) + refusedOn(lineId);
  const bflBlocker = bfl && missing && !commodityOutcome ? `Record what BFL said about the missing ${missing.label} before you accept.` : null;
  const canAccept = canConfirm && !tempBlocker && !bflBlocker;

  // A refusal or a claim can't take more out than arrived.
  const roomOn = (lineId: string, except?: string) => {
    const arrived = receivedMap[lineId] ?? 0;
    return arrived - takenOutOfStock(stockClaims.filter(c => c.id !== except), lineId) - refusedOn(lineId);
  };

  const bflResult = (): BflDoorResult => {
    const investigate: Record<string, string> = {};
    for (const c of allClaims) {
      if (missing && commodityOutcome === 'lost' && commodityIds.has(c.lineId)) investigate[c.id] = `All the ${missing.label} was missing and BFL couldn't recover it`;
    }
    return {
      refusals,
      investigate,
      arrived: Object.fromEntries(allLines.map(l => [l.id, receivedMap[l.id] ?? l.expectedQty])),
      ...(missing && commodityOutcome ? { commodity: { group: missing.label, outcome: commodityOutcome } } : {}),
    };
  };

  const handleConfirm = () => {
    onConfirm({
      invoiceNumber,
      lines: allLines.map(l => ({
        poLineId: l.id,
        receivedQty: (receivedMap[l.id] ?? l.expectedQty) - outOfStock(l.id),
        resolution: resolutionOf(l) ?? (stockClaims.some(c => c.lineId === l.id) ? 'Request credit note' : undefined),
      })),
      alternatives,
      extras,
      claims: allClaims,
      temperatures: tempGroups.map(({ group }) => {
        const t = temps[group.id]!;
        return `${group.label} ${t.reading}°C${tooWarm(group, t) ? ', rejected' : overLimit(group, t) ? `, kept: ${t.reason!.trim()}` : ''}`;
      }),
      ...(bfl ? { bfl: bflResult() } : {}),
    });
  };

  // A wrong product sent back becomes a refusal (code K); one kept is added to the delivery so BFL can recharge it.
  const saveBflClaim = (line: POLine, claim: Claim) => {
    if (claim.reason === 'wrong' && claim.kept === false) {
      setRefusals(prev => ({ ...prev, [line.id]: { code: 'K', qty: (prev[line.id]?.qty ?? 0) + claim.qty } }));
      setClaims(prev => prev.filter(c => c.id !== claim.id));
      setExtras(prev => prev.filter(e => e.id !== `recharge-${claim.id}`));
      setClaimFor(null);
      return;
    }
    setClaims(prev => (prev.some(c => c.id === claim.id) ? prev.map(c => (c.id === claim.id ? claim : c)) : [...prev, claim]));
    setExtras(prev => {
      const rest = prev.filter(e => e.id !== `recharge-${claim.id}`);
      if (claim.reason !== 'wrong' || !claim.kept) return rest;
      const name = claim.detail?.trim() || 'Wrong product kept';
      return [...rest, { id: `recharge-${claim.id}`, productId: 'bfl-recharge', name: `${name} (kept, BFL recharges)`, sku: 'BFL-RECHARGE', unit: line.unit, qty: claim.qty, price: line.price }];
    });
    setClaimFor(null);
  };

  const columns: Column<DisplayRow>[] = [
    {
      key: 'name',
      header: 'Item',
      mobileRole: 'title',
      render: (row) => {
        if (row.kind === 'po') {
          const substituted = substitutedLineIds.has(row.line.id);
          return (
            <div>
              <div style={{ fontWeight: 600, fontSize: '13px', color: substituted ? 'var(--color-text-secondary)' : 'var(--color-text-primary)', textDecoration: substituted ? 'line-through' : 'none' }}>
                {row.line.name}
              </div>
              <div title={row.line.sku} style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '160px' }}>{row.line.sku} · {row.line.unit}</div>
              {bfl && <SettledNote line={row.line} />}
              {refusals[row.line.id] && (
                <RefusedChip
                  code={refusals[row.line.id].code}
                  qty={refusals[row.line.id].qty}
                  unit={row.line.unit}
                  onRemove={() => setRefusals(prev => { const next = { ...prev }; delete next[row.line.id]; return next; })}
                />
              )}
              {claimsOn(row.line.id).map(c => (
                <ClaimChip
                  key={c.id}
                  claim={c}
                  onEdit={() => setClaimFor({ line: row.line, claim: c })}
                  onRemove={() => setClaims(prev => prev.filter(x => x.id !== c.id))}
                />
              ))}
            </div>
          );
        }
        if (row.kind === 'extra') {
          return (
            <div>
              <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--color-text-primary)' }}>{row.extra.name}</div>
              <div style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)' }}>{row.extra.sku} · {row.extra.unit}</div>
            </div>
          );
        }
        const { alt } = row;
        return (
          <div>
            <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--color-text-primary)' }}>{alt.productName}</div>
            <div style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)' }}>
              {alt.supplierCode} · {alt.singleUnitType === 'Each' ? 'EA' : alt.singleUnitType}
            </div>
          </div>
        );
      },
    },
    {
      key: 'expected',
      header: 'Ordered',
      width: '72px',
      render: (row) => {
        if (row.kind !== 'po') return <span style={{ color: 'var(--color-text-muted)', fontSize: '13px' }}>—</span>;
        return <span style={expectedPillStyle}>{row.line.expectedQty}</span>;
      },
    },
    {
      key: 'asn',
      header: 'Sent',
      width: '72px',
      render: (row: DisplayRow) => {
        if (row.kind !== 'po' || row.line.asn === undefined) return <span style={{ color: 'var(--color-text-muted)', fontSize: '13px' }} title="No shipping notice for this line">—</span>;
        const short = row.line.expectedQty - row.line.asn;
        return (
          <span
            style={short > 0 ? asnShortPillStyle : expectedPillStyle}
            title={short > 0 ? `${poForLine(row.line.id).supplier}'s shipping notice: ${row.line.asn} sent, ${short} short` : `${poForLine(row.line.id).supplier}'s shipping notice: all ${row.line.asn} sent`}
          >
            {row.line.asn}
          </span>
        );
      },
    },
    {
      key: 'received',
      header: 'Received',
      width: '140px',
      align: 'center',
      render: (row) => {
        if (row.kind === 'alt') {
          return (
            <Stepper
              value={row.alt.receivedQty}
              onChange={(v) => setAltQty(row.alt.id, v)}
              label={row.alt.productName}
            />
          );
        }
        if (row.kind === 'extra') {
          return (
            <Stepper
              value={row.extra.qty}
              onChange={(v) => setExtraQty(row.extra.id, v)}
              label={row.extra.name}
            />
          );
        }
        if (substitutedLineIds.has(row.line.id)) {
          // Pinned at 0 (the alternative was sent instead) — rendered as
          // a disabled stepper so the number lines up with editable rows.
          return <Stepper value={0} onChange={() => {}} label={row.line.name} disabled />;
        }
        const arrived = receivedMap[row.line.id] ?? row.line.expectedQty;
        const out = takenOutOfStock(stockClaims, row.line.id);
        return (
          <div>
            <Stepper value={arrived} onChange={(v) => setQty(row.line.id, v)} label={row.line.name} />
            {out > 0 && (
              <div style={{ marginTop: 4, fontSize: '12.5px', fontWeight: 600, color: 'var(--color-text-secondary)' }}>
                {arrived - out} into stock
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'price',
      header: 'Unit price',
      width: '90px',
      render: (row) => {
        if (row.kind === 'po') {
          const currency = poForLine(row.line.id).currency ?? BASE_CURRENCY;
          // Foreign-currency PO lines show the supplier amount with the
          // base equivalent underneath (Supy-style dual display).
          if (currency !== BASE_CURRENCY) {
            return <span style={{ whiteSpace: 'nowrap' }}>{formatDual(row.line.price, currency)}</span>;
          }
          return <span>£{row.line.price.toFixed(2)}</span>;
        }
        if (row.kind === 'extra') return <span>{formatPrice(row.extra.price)}</span>;
        return <span>{formatPrice(row.alt.packCost)}</span>;
      },
    },
    {
      key: 'variance',
      header: 'Variance',
      mobileRole: 'badge',
      width: '150px',
      render: (row) => {
        if (row.kind === 'alt') {
          return <StatusBadge status="New product" variant="warning" />;
        }
        if (row.kind === 'extra') {
          return <StatusBadge status="Added to order" variant="info" />;
        }
        if (substitutedLineIds.has(row.line.id)) {
          return <StatusBadge status="Substitution sent" variant="warning" />;
        }
        const v = getVarianceLabel(expectedOf(row.line), receivedMap[row.line.id] ?? row.line.expectedQty, row.line.price, poForLine(row.line.id).currency);
        if (!v && row.line.bflException) return <StatusBadge status={exceptionChip(row.line.bflException)} variant="info" />;
        if (!v && refusals[row.line.id]) return <StatusBadge status="Refused" variant="warning" />;
        if (!v) return stockClaims.some(c => c.lineId === row.line.id) ? <StatusBadge status="Claimed" variant="warning" /> : <span style={OK_STYLE}><Check size={15} aria-hidden /> OK</span>;
        return <StatusBadge status={v.label} variant={v.variant} />;
      },
    },
    {
      key: 'actions',
      header: '',
      width: '130px',
      align: 'right',
      render: (row) => {
        if (row.kind === 'alt') {
          return <button className="rs-ghost" onClick={() => removeAlternative(row.alt.id)} style={removeBtnStyle}>Remove</button>;
        }
        if (row.kind === 'extra') {
          return <button className="rs-ghost" onClick={() => removeExtra(row.extra.id)} style={removeBtnStyle}>Remove</button>;
        }
        if (substitutedLineIds.has(row.line.id)) return null;
        const room = roomOn(row.line.id);
        if (room <= 0) return null;
        const e = row.line.bflException;
        const canClaim = !late && (!e || e.kind === 'substitute' || e.kind === 'part');
        const canRefuse = bfl && (!e || e.kind === 'substitute' || e.kind === 'part');
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-end' }}>
            {canClaim && (
              <button className="rs-ghost" onClick={() => setClaimFor({ line: row.line })} style={substituteBtnStyle} aria-label={`Request credit on ${row.line.name}`}>
                Request credit
              </button>
            )}
            {canRefuse && (
              <button className="rs-ghost" onClick={() => setRefuseFor(row.line)} style={substituteBtnStyle} aria-label={`Refuse ${row.line.name} at the door`}>
                Refuse
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div style={{ fontFamily: 'var(--font-primary)', ...COOL_TOKENS } as React.CSSProperties}>
      <style>{`.rs-ghost:hover { background: rgba(0, 28, 53, 0.06); color: var(--color-text-primary) !important }`}</style>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '4px' }}>
        <button
          onClick={onBack}
          style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '13px', fontWeight: 600, color: 'var(--color-accent-deep)', fontFamily: 'var(--font-primary)' }}
        >
          ← Back to POs
        </button>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '6px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <h1 style={{ fontSize: '22px', fontWeight: 700, color: 'var(--color-text-primary)', margin: 0 }}>{pos.length === 1 ? [pos[0].supplier, pos[0].drop].filter(Boolean).join(' · ') : `Receive ${pos.length} orders`}</h1>
          {bfl && now && <DoorCountdown now={now} />}
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          {/* Less-frequent "add something to this delivery" actions live in
              one menu; the scan flow keeps its own button as the hero path. */}
          <div style={{ position: 'relative' }}>
            <button onClick={() => (addMenuOpen ? closeAddMenu() : setAddMenuOpen(true))} aria-expanded={addMenuOpen} aria-haspopup="menu" style={secondaryBtnStyle}>
              <Plus size={16} aria-hidden /> Add <ChevronDown size={14} aria-hidden style={{ marginLeft: '-2px', color: 'var(--color-text-secondary)' }} />
            </button>
            {addMenuOpen && (
              <>
                <div
                  style={{ position: 'fixed', inset: 0, zIndex: 50 }}
                  onClick={closeAddMenu}
                />
                <div
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 6px)',
                    right: 0,
                    zIndex: 51,
                    width: '280px',
                    background: '#fff',
                    borderRadius: '10px',
                    border: '1px solid var(--color-border-subtle)',
                    boxShadow: '0 8px 28px rgba(0,0,0,0.12)',
                    overflow: 'hidden',
                  }}
                >
                  {pickingSubstitute ? (
                    <div role="group" aria-label="Which item did it replace?">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '10px 14px', borderBottom: '1px solid var(--color-border-subtle)' }}>
                        <button type="button" onClick={() => setPickingSubstitute(false)} aria-label="Back" style={{ padding: 0, border: 'none', background: 'none', cursor: 'pointer', fontSize: '15px', color: 'var(--color-text-secondary)' }}>←</button>
                        <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-text-primary)' }}>Which item did it replace?</span>
                      </div>
                      <div style={{ maxHeight: '280px', overflowY: 'auto' }}>
                        {allLines.filter(l => !substitutedLineIds.has(l.id)).map(l => (
                          <AddMenuItem
                            key={l.id}
                            title={l.name}
                            desc={`${l.expectedQty} ordered · ${poForLine(l.id).poNumber}`}
                            onClick={() => { closeAddMenu(); setAltModal({ open: true, line: l }); }}
                          />
                        ))}
                      </div>
                    </div>
                  ) : (
                  <>
                  <AddMenuItem
                    title="Purchase order"
                    desc="Receive another PO in this delivery."
                    onClick={() => { closeAddMenu(); onAddPO(); }}
                  />
                  <AddMenuItem
                    title="Substitute"
                    desc="They sent something different for an item you ordered."
                    onClick={() => setPickingSubstitute(true)}
                  />
                  <AddMenuItem
                    title="Catalogue item"
                    desc="Already in your catalogue — added to the order after the PO was sent."
                    onClick={() => { closeAddMenu(); setCatalogueModalOpen(true); }}
                  />
                  <AddMenuItem
                    title="New product"
                    desc="Not in your catalogue yet — log it and link it to a master product."
                    onClick={() => { closeAddMenu(); setAltModal({ open: true }); }}
                  />
                  </>
                  )}
                </div>
              </>
            )}
          </div>
          <button onClick={() => setScanCapture(true)} style={secondaryBtnStyle}><Camera size={16} aria-hidden /> Add GRN</button>
        </div>
      </div>

      {/* What's being received: one line per order, no box */}
      <div style={{ display: 'grid', gap: '16px', marginBottom: '20px' }}>
        <div style={{ display: 'grid', gap: '4px', minWidth: 0 }}>
          {pos.map(po => {
            const itemCount = poItemCount(po);
            const parts = [
              po.poNumber,
              `${itemCount} line${itemCount !== 1 ? 's' : ''}`,
              po.site,
              `Sent ${po.dateSent}`,
              ...(po.lines.every(l => l.asn === undefined) ? ['No ASN'] : []),
            ];
            return (
              <div key={po.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                {pos.length > 1 && <span style={{ fontWeight: 700, color: 'var(--color-text-primary)' }}>{[po.supplier, po.drop].filter(Boolean).join(' · ')}</span>}
                {parts.map((p, i) => <Fragment key={p}>{i > 0 && <span aria-hidden>·</span>}<span>{p}</span></Fragment>)}
                {pos.length > 1 && <><span aria-hidden>·</span><span style={{ fontWeight: 700, color: 'var(--color-text-primary)' }}>{poTotal(po)}</span></>}
                {po.status !== 'Sent' && <StatusBadge status={po.status} />}
              </div>
            );
          })}
        </div>
        <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px 24px', margin: 0 }}>
          {figures.map(f => (
            <div key={f.label} style={{ minWidth: 0 }}>
              <dt style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-text-secondary)' }}>{f.label}</dt>
              <dd style={{ margin: '2px 0 0', fontSize: '24px', fontWeight: 700, lineHeight: 1.15, color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums' }}>{f.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      {/* FX rate-lock banner for foreign-currency deliveries */}
      {foreignCurrency && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap',
          padding: '10px 14px', borderRadius: '10px', marginBottom: '14px',
          background: 'rgba(25, 20, 132, 0.06)',
          border: '1px solid rgba(25, 20, 132, 0.25)',
          fontSize: '12.5px', color: 'var(--color-text-secondary)',
        }}>
          <span style={{
            padding: '2px 9px', borderRadius: '100px',
            background: 'var(--color-info)', color: '#fff',
            fontSize: '11px', fontWeight: 700, letterSpacing: '0.02em',
          }}>
            {foreignCurrency} delivery
          </span>
          <span style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>
            {fxRateLabel(foreignCurrency)} — locked at this receipt
          </span>
          <span>
            Inventory is valued at this rate so it matches the supplier&apos;s invoice, even if the daily rate moves.
          </span>
        </div>
      )}

      {tempGroups.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '16px', padding: '12px 16px', borderRadius: '10px', border: '1px solid var(--color-border-subtle)', background: '#fff' }}>
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px 24px' }}>
            <div style={{ flex: '1 1 220px', minWidth: 0 }}>
              <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--color-text-primary)', margin: 0 }}>Temperatures on arrival</h3>
              <p style={{ fontSize: '13px', fontWeight: 500, color: 'var(--color-text-secondary)', margin: '2px 0 0' }}>Probe one item from each group.</p>
            </div>
            {tempGroups.map(({ group }) => (
              <TempInput key={group.id} group={group} check={temps[group.id]} onChange={patch => setTemp(group.id, patch)} />
            ))}
          </div>
          {tempGroups.map(({ group }) => (
            <TempNote key={group.id} group={group} check={temps[group.id]} onChange={patch => setTemp(group.id, patch)} />
          ))}
        </div>
      )}

      {late && <TooLateNote />}
      {missing && <CommodityBanner label={missing.label} lines={missing.lines.length} outcome={commodityOutcome} onOutcome={setCommodityOutcome} />}
      {/* Line items table */}
      <div style={{ border: '1px solid var(--color-border-subtle)', borderRadius: '12px', overflowX: 'auto', background: '#fff' }}>
        <ResponsiveDataList
          columns={columns}
          data={tableData}
          getRowKey={(row) => {
            if (row.kind === 'po') return row.line.id;
            if (row.kind === 'extra') return row.extra.id;
            return row.alt.id;
          }}
          emptyText="No line items"
        />
      </div>

      {/* Variance resolution section */}
      {varianceLines.length > 0 && (
        <div style={{ marginTop: '24px' }}>
          <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--color-text-primary)', marginBottom: '12px' }}>
            Resolve Variances ({varianceLines.length})
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {varianceLines.map(line => {
              const v = getVarianceLabel(expectedOf(line), receivedMap[line.id], line.price, poForLine(line.id).currency);
              const byBfl = commodityIds.has(line.id);
              const resolution = resolutionOf(line);
              return (
                <div
                  key={line.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    padding: '12px 16px',
                    borderRadius: '10px',
                    background: v?.variant === 'error' ? 'var(--color-error-light)' : 'var(--color-warning-light)',
                    border: `1px solid ${v?.variant === 'error' ? 'var(--color-error-border)' : 'var(--color-warning-border)'}`,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                    <span style={{ fontWeight: 600, fontSize: '13px', color: 'var(--color-text-primary)' }}>{line.name}</span>
                    {v && <StatusBadge status={v.label} variant={v.variant} />}
                  </div>
                  {byBfl ? (
                    <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                      {resolution ?? 'Waiting for what BFL said'}
                    </span>
                  ) : (
                  <select
                    value={resolution ?? ''}
                    aria-label={`Resolve ${line.name}`}
                    onChange={(e) => setResolution(line.id, e.target.value as VarianceResolution)}
                    style={{
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: '1px solid var(--color-border)',
                      fontSize: '13px',
                      fontFamily: 'var(--font-primary)',
                      background: '#fff',
                      cursor: 'pointer',
                      minWidth: '200px',
                    }}
                  >
                    <option value="" disabled>Select resolution…</option>
                    {RESOLUTION_OPTIONS.filter(opt => !(late && opt === 'Request credit note')).map(opt => <option key={opt} value={opt}>{opt}</option>)}
                  </select>
                  )}
                  {!line.bflException && !byBfl && line.asn !== undefined && line.asn < line.expectedQty && (
                    <div style={{ width: '100%', fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)' }}>
                      {`${poForLine(line.id).supplier}'s shipping notice already says ${line.expectedQty - line.asn} short${resolutionMap[line.id] === 'Accept short' ? ', so it starts as Accept short' : ''}.`}
                    </div>
                  )}
                  {resolution === 'Coming in another delivery' && (
                    <div style={{ width: '100%', fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)' }}>
                      The remaining {expectedOf(line) - (receivedMap[line.id] ?? line.expectedQty)} stays
                      on {poForLine(line.id).poNumber} — it&rsquo;ll be waiting in Awaiting Delivery to
                      receive when the rest arrives.
                    </div>
                  )}
                  {countClaims.filter(c => c.lineId === line.id).map(c => (
                    <div key={c.id} style={{ width: '100%', fontSize: '13px', fontWeight: 500, color: 'var(--color-text-secondary)' }}>
                      <strong style={{ fontWeight: 700, color: 'var(--color-text-primary)' }}>£{claimValue(c).toFixed(2)} credit</strong> for {c.qty} {reasonById(c.reason).label.toLowerCase()}. No photo needed: your count is the evidence.
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Invoice details */}
      <div
        style={{
          marginTop: '24px',
          padding: '18px',
          borderRadius: '10px',
          border: '1px solid var(--color-border-subtle)',
          background: '#fff',
        }}
      >
        <h3 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-text-primary)', margin: '0 0 14px' }}>
          Invoice
        </h3>
        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <div style={{ flex: '1 1 240px', minWidth: '200px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: '6px', fontFamily: 'var(--font-primary)' }}>
              Reference #
            </label>
            <input
              type="text"
              placeholder="e.g. INV-4521"
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: '8px',
                border: '1px solid var(--color-border)',
                fontSize: '14px',
                fontFamily: 'var(--font-primary)',
                outline: 'none',
                background: '#fff',
                boxSizing: 'border-box',
              }}
            />
          </div>

          <div style={{ flex: '1 1 280px', minWidth: '220px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: '6px', fontFamily: 'var(--font-primary)' }}>
              Attach file
            </label>
            {attachedFile ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  background: 'var(--color-bg-hover)',
                  border: '1px solid var(--color-border-subtle)',
                }}
              >
                <span style={{ fontSize: '16px' }}>📄</span>
                <span style={{ flex: 1, fontSize: '13px', fontWeight: 600, color: 'var(--color-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {attachedFile}
                </span>
                <button
                  type="button"
                  onClick={() => setAttachedFile(null)}
                  style={{
                    background: 'none',
                    border: 'none',
                    fontSize: '16px',
                    cursor: 'pointer',
                    color: 'var(--color-text-secondary)',
                    padding: '0 2px',
                    lineHeight: 1,
                  }}
                  aria-label="Remove file"
                >
                  ✕
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAttachedFile('invoice-bidfood-2901.pdf')}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  border: '2px dashed var(--color-border)',
                  background: 'var(--color-bg-hover)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  fontFamily: 'var(--font-primary)',
                  fontSize: '13px',
                  fontWeight: 600,
                  color: 'var(--color-text-secondary)',
                  boxSizing: 'border-box',
                }}
              >
                <span style={{ fontSize: '15px' }}>📎</span>
                Drop or click to attach — PDF, PNG, JPG
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Goods received note (GRN) */}
      {grnFile && (
        <div
          style={{
            marginTop: '16px',
            padding: '18px',
            borderRadius: '10px',
            border: '1px solid var(--color-border-subtle)',
            background: '#fff',
          }}
        >
          <h3 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-text-primary)', margin: '0 0 14px' }}>
            Goods received note (GRN)
          </h3>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '10px 14px',
              borderRadius: '8px',
              background: 'var(--color-bg-hover)',
              border: '1px solid var(--color-border-subtle)',
            }}
          >
            {grnFile.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={grnFile.image}
                alt="GRN"
                style={{ width: 40, height: 40, borderRadius: 6, objectFit: 'cover', flexShrink: 0, border: '1px solid var(--color-border-subtle)' }}
              />
            ) : (
              <span style={{ fontSize: '16px' }}>📄</span>
            )}
            <span style={{ flex: 1, fontSize: '13px', fontWeight: 600, color: 'var(--color-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {grnFile.name}
            </span>
            <button
              type="button"
              onClick={() => setGrnFile(null)}
              style={{
                background: 'none',
                border: 'none',
                fontSize: '16px',
                cursor: 'pointer',
                color: 'var(--color-text-secondary)',
                padding: '0 2px',
                lineHeight: 1,
              }}
              aria-label="Remove GRN"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {allClaims.length > 0 && (
        <div style={{ marginTop: '24px', padding: '18px', borderRadius: '10px', border: '1px solid var(--color-border-subtle)', background: '#fff' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '12px', marginBottom: '10px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--color-text-primary)', margin: 0 }}>Credit to claim from {pos[0]?.supplier}</h3>
            <span style={{ fontSize: '17px', fontWeight: 700, color: 'var(--color-text-primary)' }}>£{creditTotal.toFixed(2)}</span>
          </div>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {allClaims.map(c => {
              const line = allLines.find(l => l.id === c.lineId);
              return (
                <li key={c.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: '13.5px', fontWeight: 500, color: 'var(--color-text-secondary)' }}>
                  <span><strong style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>{line?.name}</strong>: {describeClaim(c)}{photoCount(c) > 1 ? `, ${photoCount(c)} photos attached` : photoCount(c) ? ', photo attached' : ''}</span>
                  <span style={{ whiteSpace: 'nowrap', fontWeight: 600, color: 'var(--color-text-primary)' }}>£{claimValue(c).toFixed(2)}</span>
                </li>
              );
            })}
          </ul>
          <p style={{ margin: '12px 0 0', fontSize: '13px', fontWeight: 500, color: 'var(--color-text-secondary)' }}>
            {`Edify sends these to ${pos[0]?.supplier} when you accept. Claimed items don’t go into stock.`}
          </p>
        </div>
      )}

      {/* Confirm button */}
      <div style={{ marginTop: '28px', display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
        {canConfirm && (tempBlocker || bflBlocker) && (
          <span role="status" style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-text-secondary)' }}>{tempBlocker || bflBlocker}</span>
        )}
        <button
          disabled={!canAccept}
          onClick={handleConfirm}
          style={{
            padding: '12px 32px',
            borderRadius: '8px',
            background: canAccept ? 'var(--color-accent-active)' : 'var(--color-bg-hover)',
            color: canAccept ? '#fff' : 'var(--color-text-secondary)',
            border: canAccept ? 'none' : '1px solid var(--color-border)',
            fontWeight: 700,
            fontSize: '15px',
            fontFamily: 'var(--font-primary)',
            cursor: canAccept ? 'pointer' : 'not-allowed',
            transition: 'all 0.15s',
          }}
        >
          {creditTotal > 0 ? `Accept and claim £${creditTotal.toFixed(2)}` : 'Accept Delivery'}
        </button>
      </div>

      {claimFor && bfl && (
        <BflClaimSheet
          line={claimFor.line}
          arrived={receivedMap[claimFor.line.id] ?? claimFor.line.expectedQty}
          claimedElsewhere={claimsOn(claimFor.line.id).filter(c => c.id !== claimFor.claim?.id).reduce((n, c) => n + c.qty, 0) + refusedOn(claimFor.line.id)}
          claim={claimFor.claim}
          mode="door"
          siteId={activeSiteId}
          deliveredOn={now ?? new Date()}
          onSave={c => saveBflClaim(claimFor.line, c)}
          onClose={() => setClaimFor(null)}
        />
      )}
      {refuseFor && (
        <RefuseSheet
          line={refuseFor}
          max={roomOn(refuseFor.id)}
          defaultCode={refuseFor.bflException?.kind === 'substitute' ? 'M' : undefined}
          onSave={r => {
            setRefusals(prev => ({ ...prev, [refuseFor.id]: { code: r.code, qty: (prev[refuseFor.id]?.code === r.code ? prev[refuseFor.id].qty : 0) + r.qty } }));
            setRefuseFor(null);
          }}
          onClose={() => setRefuseFor(null)}
        />
      )}
      {claimFor && !bfl && (
        <ClaimSheet
          line={claimFor.line}
          supplier={poForLine(claimFor.line.id).supplier}
          arrived={receivedMap[claimFor.line.id] ?? claimFor.line.expectedQty}
          claimedElsewhere={claimsOn(claimFor.line.id).filter(c => c.id !== claimFor.claim?.id).reduce((n, c) => n + c.qty, 0)}
          claim={claimFor.claim}
          onSave={c => {
            setClaims(prev => (prev.some(x => x.id === c.id) ? prev.map(x => (x.id === c.id ? c : x)) : [...prev, c]));
            setClaimFor(null);
          }}
          onClose={() => setClaimFor(null)}
        />
      )}

      {scanCapture && (
        <ScanCaptureModal
          po={scanPO}
          onCaptured={handleScanCaptured}
          onClose={() => setScanCapture(false)}
        />
      )}
      {catalogueModalOpen && (
        <AddCatalogueItemModal
          supplierName={pos[0]?.supplier ?? ''}
          onAdd={addExtra}
          onClose={() => setCatalogueModalOpen(false)}
        />
      )}
      {altModal?.open && (
        <AddAlternativeProductModal
          originLine={altModal.line}
          initialValues={altModal.initialValues}
          autoScan={altModal.autoScan}
          scanImageUrl={altModal.autoScan ? scanImageUrl : null}
          supplierName={modalPO.supplier}
          site={modalPO.site}
          onSave={addAlternative}
          onClose={() => setAltModal(null)}
        />
      )}
    </div>
  );
}

function TempInput({ group, check, onChange }: { group: TempGroup; check?: TempCheck; onChange: (patch: Partial<TempCheck>) => void }) {
  const id = `temp-${group.id}`;
  const warm = tooWarm(group, check);
  const over = overLimit(group, check);
  const within = !!check?.reading.trim() && !warm && !over && !Number.isNaN(Number(check.reading));
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <label htmlFor={id} style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-text-primary)' }}>{group.label}</label>
      <div style={{ display: 'inline-flex', alignItems: 'center', width: '96px', height: '40px', padding: '0 10px', boxSizing: 'border-box', borderRadius: '8px', border: `1.5px solid ${warm ? 'var(--color-error)' : over ? 'var(--color-warning)' : 'var(--color-border)'}`, background: '#fff' }}>
        <input
          id={id}
          inputMode="decimal"
          value={check?.reading ?? ''}
          onChange={e => onChange({ reading: e.target.value.replace(/[^\d.-]/g, '') })}
          placeholder={String(group.limit)}
          aria-describedby={`${id}-limit`}
          style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', fontSize: '15px', fontWeight: 600, fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)' }}
        />
        <span aria-hidden style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-text-secondary)' }}>°C</span>
      </div>
      <span id={`${id}-limit`} hidden>{group.limit}°C or below</span>
      {within && <span style={OK_STYLE}><Check size={15} aria-hidden /> OK</span>}
      {over && <StatusBadge status="Above limit" variant="warning" />}
      {warm && <StatusBadge status="Rejected" variant="error" />}
    </div>
  );
}

/** What a reading outside the limit needs: a reason, or the photos before the group goes back. */
function TempNote({ group, check, onChange }: { group: TempGroup; check?: TempCheck; onChange: (patch: Partial<TempCheck>) => void }) {
  const id = `temp-${group.id}`;
  if (tooWarm(group, check)) {
    const slots = tempPhotoSlots(group);
    return (
      <div role="group" aria-label={`${group.label} photos`} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <strong style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--color-text-primary)' }}>
          {group.label}: add {slots.length === 2 ? 'both' : `all ${slots.length}`} photos
        </strong>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(300px, 100%), 1fr))', gap: '8px 12px' }}>
          {slots.map(s => (
            <div key={s.key} style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '6px', minWidth: 0 }}>
              <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--color-text-secondary)' }}>{s.label}</span>
              <PhotoPicker
                photo={check?.photos?.[s.key]}
                of={s.of}
                onChange={photo => {
                  const next = { ...check?.photos };
                  if (photo) next[s.key] = photo; else delete next[s.key];
                  onChange({ photos: next });
                }}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (!overLimit(group, check)) return null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      <label htmlFor={`${id}-why`} style={{ fontSize: '13.5px', fontWeight: 500, color: 'var(--color-text-secondary)' }}>
        <strong style={{ color: 'var(--color-text-primary)' }}>{group.label} at {check!.reading}°C is over your {group.limit}°C limit, but safe up to {group.reject}°C.</strong>{' '}
        Keep it and say why it read high. No credit is raised.
      </label>
      <input
        id={`${id}-why`}
        value={check?.reason ?? ''}
        onChange={e => onChange({ reason: e.target.value })}
        placeholder="What happened?"
        style={{ height: '40px', padding: '0 12px', boxSizing: 'border-box', borderRadius: '8px', border: '1.5px solid var(--color-border)', background: '#fff', fontSize: '14px', fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)' }}
      />
    </div>
  );
}

function ClaimChip({ claim, onEdit, onRemove }: { claim: Claim; onEdit: () => void; onRemove: () => void }) {
  const label = `${describeClaim(claim)} · £${claimValue(claim).toFixed(2)}`;
  return (
    <span style={{ whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '2px', marginTop: '6px', marginRight: '6px', padding: '0 2px 0 10px', minHeight: '28px', borderRadius: '100px', background: 'var(--color-error-light, #FDECEC)', border: '1px solid var(--color-error-border, #F5C2C0)', fontSize: '13px', fontWeight: 600, color: 'var(--color-text-primary)' }}>
      <button type="button" onClick={onEdit} aria-label={`Edit claim: ${label}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: 0, border: 'none', background: 'none', font: 'inherit', color: 'inherit', cursor: 'pointer' }}>
        {claim.photo && <Camera size={13} aria-label="Photo attached" />}
        {label}
      </button>
      <button type="button" onClick={onRemove} aria-label={`Remove claim: ${label}`} style={{ display: 'grid', placeItems: 'center', width: '24px', height: '24px', padding: 0, border: 'none', borderRadius: '100px', background: 'none', color: 'var(--color-text-secondary)', cursor: 'pointer' }}>
        <X size={12} aria-hidden />
      </button>
    </span>
  );
}

function AddMenuItem({ title, desc, onClick }: { title: string; desc: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: 'block',
        width: '100%',
        padding: '11px 14px',
        border: 'none',
        borderBottom: '1px solid var(--color-border-subtle)',
        background: '#fff',
        cursor: 'pointer',
        textAlign: 'left',
        fontFamily: 'var(--font-primary)',
      }}
    >
      <span style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--color-text-primary)' }}>
        {title}
      </span>
      <span style={{ display: 'block', fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)', marginTop: '2px', lineHeight: 1.4 }}>
        {desc}
      </span>
    </button>
  );
}

/** Navy-tinted hairlines and navy grey text, in place of the warm grey tokens (UI standards D2). */
const COOL_TOKENS = {
  '--color-border-subtle': 'rgba(0, 28, 53, 0.12)',
  '--color-border': 'rgba(0, 28, 53, 0.22)',
  '--color-text-secondary': 'rgba(0, 28, 53, 0.75)',
  '--color-text-muted': 'rgba(0, 28, 53, 0.75)',
  '--color-bg-hover': '#F3F5F9',
};

const OK_STYLE: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '13px', fontWeight: 600, color: 'var(--color-success)' };

const secondaryBtnStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  minHeight: '40px',
  padding: '0 16px',
  borderRadius: '8px',
  background: '#fff',
  border: '1px solid var(--color-border)',
  fontSize: '13px',
  fontWeight: 700,
  fontFamily: 'var(--font-primary)',
  color: 'var(--color-text-primary)',
  cursor: 'pointer',
};

const substituteBtnStyle: React.CSSProperties = {
  minHeight: '40px',
  padding: '0 10px',
  borderRadius: '8px',
  background: 'transparent',
  border: 'none',
  fontSize: '13px',
  fontWeight: 600,
  fontFamily: 'var(--font-primary)',
  color: 'var(--color-text-secondary)',
  cursor: 'pointer',
  whiteSpace: 'nowrap',
};

const expectedPillStyle: React.CSSProperties = {
  display: 'inline-block',
  padding: '4px 0',
  fontSize: '15px',
  fontVariantNumeric: 'tabular-nums',
  fontWeight: 700,
  color: 'var(--color-text-primary)',
};

const asnShortPillStyle: React.CSSProperties = {
  ...expectedPillStyle,
  padding: '4px 12px',
  borderRadius: '100px',
  background: 'var(--color-warning-light)',
  color: 'var(--color-warning)',
  boxShadow: 'inset 0 0 0 1px var(--color-warning-border)',
};

const removeBtnStyle: React.CSSProperties = {
  minHeight: '40px',
  padding: '0 10px',
  borderRadius: '8px',
  background: 'transparent',
  border: 'none',
  fontSize: '13px',
  fontWeight: 600,
  fontFamily: 'var(--font-primary)',
  color: 'var(--color-text-secondary)',
  cursor: 'pointer',
  flexShrink: 0,
};
