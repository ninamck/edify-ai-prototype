'use client';

import { useState, useMemo } from 'react';
import Stepper from './Stepper';
import StatusBadge from './StatusBadge';
import ResponsiveDataList, { Column } from './ResponsiveDataList';
import { PO, POLine, VarianceResolution, poItemCount, poTotal } from './mockData';
import AddAlternativeProductModal, { type AlternativeProductPrefill, type StagedAlternative } from './AddAlternativeProductModal';
import { ScanCaptureModal, AddCatalogueItemModal, type CatalogueExtra } from './ReceivingModals';
import { formatPrice } from '@/components/Suppliers/fixtures';
import { BASE_CURRENCY, formatDual, fxRateLabel } from '@/lib/currency';
import { Camera, X } from 'lucide-react';
import ClaimSheet, { PhotoPicker } from './ClaimSheet';
import { TEMP_GROUPS, claimValue, countReason, describeClaim, reasonById, takenOutOfStock, tempGroupOf, tempProblem, tooWarm, type Claim, type TempCheck, type TempGroup } from './claims';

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
  }) => void;
  onBack: () => void;
  onAddPO: () => void;
}

const RESOLUTION_OPTIONS: VarianceResolution[] = [
  'Request credit note',
  'Coming in another delivery',
  'Accept short',
];

function getVarianceLabel(expected: number, received: number): { label: string; variant: 'success' | 'warning' | 'error' } | null {
  if (received === expected) return null;
  if (received < expected) return { label: `Short ${expected - received}`, variant: 'error' };
  return { label: `Over ${received - expected}`, variant: 'warning' };
}

export default function ReceivingScreen({ pos, onConfirm, onBack, onAddPO }: ReceivingScreenProps) {
  const allLines = useMemo(() => pos.flatMap(po => po.lines), [pos]);

  const [receivedMap, setReceivedMap] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    allLines.forEach(l => { map[l.id] = l.expectedQty; });
    return map;
  });

  const [resolutionMap, setResolutionMap] = useState<Record<string, VarianceResolution>>({});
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
  const [priceMap, setPriceMap] = useState<Record<string, number>>({});
  const priceOf = (l: POLine) => priceMap[l.id] ?? l.price;
  // Claims are valued at what the shop is charged, so a corrected price carries into them.
  const setPrice = (lineId: string, price: number) => {
    setPriceMap(prev => ({ ...prev, [lineId]: price }));
    setClaims(prev => prev.map(c => (c.lineId === lineId ? { ...c, price } : c)));
  };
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

  const varianceLines = allLines.filter(
    l => !substitutedLineIds.has(l.id) && (receivedMap[l.id] ?? l.expectedQty) !== l.expectedQty,
  );
  const unresolvedVariances = varianceLines.filter(l => !resolutionMap[l.id]);
  const canConfirm = unresolvedVariances.length === 0;

  // A short line resolved with credit becomes a claim on its own: the count says how many and why.
  const countClaims: Claim[] = varianceLines.flatMap(l => {
    const arrived = receivedMap[l.id] ?? l.expectedQty;
    if (resolutionMap[l.id] !== 'Request credit note' || arrived >= l.expectedQty) return [];
    return [{ id: `count-${l.id}`, lineId: l.id, reason: countReason(arrived), qty: l.expectedQty - arrived, price: priceOf(l) }];
  });
  const claimsOn = (lineId: string) => claims.filter(c => c.lineId === lineId);

  const tempGroups = TEMP_GROUPS.map(g => ({ group: g, lines: allLines.filter(l => !substitutedLineIds.has(l.id) && tempGroupOf(l.name)?.id === g.id) })).filter(t => t.lines.length > 0);
  // Rejecting a warm group claims whatever of it is still going into stock, with the one probe photo as evidence.
  const tempClaims: Claim[] = tempGroups.flatMap(({ group, lines }) => {
    const t = temps[group.id];
    if (!tooWarm(group, t) || t?.action !== 'reject' || !t.photo) return [];
    return lines.flatMap(l => {
      const qty = (receivedMap[l.id] ?? l.expectedQty) - takenOutOfStock(claims, l.id);
      return qty > 0 ? [{ id: `temp-${l.id}`, lineId: l.id, reason: 'temperature' as const, qty, price: priceOf(l), detail: t.reading, photo: t.photo }] : [];
    });
  });
  const stockClaims = [...claims, ...tempClaims];
  const allClaims = [...countClaims, ...stockClaims];
  const creditTotal = allClaims.reduce((s, c) => s + claimValue(c), 0);
  const tempBlocker = tempGroups.map(({ group }) => tempProblem(group, temps[group.id])).find(Boolean) ?? null;
  const setTemp = (id: TempGroup['id'], patch: Partial<TempCheck>) => setTemps(prev => ({ ...prev, [id]: { reading: '', ...prev[id], ...patch } }));
  const canAccept = canConfirm && !tempBlocker;

  const handleConfirm = () => {
    onConfirm({
      invoiceNumber,
      lines: allLines.map(l => ({
        poLineId: l.id,
        receivedQty: (receivedMap[l.id] ?? l.expectedQty) - takenOutOfStock(stockClaims, l.id),
        resolution: resolutionMap[l.id] ?? (stockClaims.some(c => c.lineId === l.id) ? 'Request credit note' : undefined),
        price: priceMap[l.id] !== undefined && priceMap[l.id] !== l.price ? priceMap[l.id] : undefined,
      })),
      alternatives,
      extras,
      claims: allClaims,
      temperatures: tempGroups.map(({ group }) => {
        const t = temps[group.id]!;
        const outcome = !tooWarm(group, t) ? '' : t.action === 'reject' ? ', rejected' : `, kept: ${t.note?.trim()}`;
        return `${group.label} ${t.reading}°C${outcome}`;
      }),
    });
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
              <div style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)' }}>{row.line.sku} · {row.line.unit}</div>
              {claimsOn(row.line.id).map(c => (
                <ClaimChip
                  key={c.id}
                  claim={c}
                  onEdit={() => setClaimFor({ line: { ...row.line, price: priceOf(row.line) }, claim: c })}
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
      header: 'Expected',
      mobileRole: 'subtitle',
      width: '90px',
      render: (row) => {
        if (row.kind !== 'po') return <span style={{ color: 'var(--color-text-muted)', fontSize: '13px' }}>—</span>;
        return <span style={expectedPillStyle}>{row.line.expectedQty}</span>;
      },
    },
    {
      key: 'received',
      header: 'Received',
      width: '160px',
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
      header: 'Unit Price',
      width: '120px',
      render: (row) => {
        if (row.kind === 'po') {
          const currency = poForLine(row.line.id).currency ?? BASE_CURRENCY;
          return (
            <PriceInput
              value={priceOf(row.line)}
              ordered={row.line.price}
              currency={currency}
              label={`Unit price for ${row.line.name}`}
              // Foreign-currency PO lines keep the base equivalent underneath (Supy-style dual display).
              note={currency !== BASE_CURRENCY ? formatDual(priceOf(row.line), currency) : undefined}
              onChange={v => setPrice(row.line.id, v)}
            />
          );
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
        const v = getVarianceLabel(row.line.expectedQty, receivedMap[row.line.id] ?? row.line.expectedQty);
        if (!v) return stockClaims.some(c => c.lineId === row.line.id) ? <StatusBadge status="Claimed" variant="warning" /> : <StatusBadge status="OK" variant="success" />;
        return <StatusBadge status={v.label} variant={v.variant} />;
      },
    },
    {
      key: 'actions',
      header: '',
      width: '140px',
      align: 'right',
      render: (row) => {
        if (row.kind === 'alt') {
          return <button onClick={() => removeAlternative(row.alt.id)} style={removeBtnStyle}>Remove</button>;
        }
        if (row.kind === 'extra') {
          return <button onClick={() => removeExtra(row.extra.id)} style={removeBtnStyle}>Remove</button>;
        }
        if (substitutedLineIds.has(row.line.id)) return null;
        const arrived = receivedMap[row.line.id] ?? row.line.expectedQty;
        const room = arrived - takenOutOfStock(stockClaims, row.line.id);
        if (room <= 0) return null;
        return (
          <button onClick={() => setClaimFor({ line: { ...row.line, price: priceOf(row.line) } })} style={substituteBtnStyle} aria-label={`Request credit on ${row.line.name}`}>
            Request credit
          </button>
        );
      },
    },
  ];

  return (
    <div style={{ fontFamily: 'var(--font-primary)' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '4px' }}>
        <button
          onClick={onBack}
          style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '13px', fontWeight: 600, color: 'var(--color-accent-deep)', fontFamily: 'var(--font-primary)' }}
        >
          ← Back to POs
        </button>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
        <h1 style={{ fontSize: '22px', fontWeight: 700, color: 'var(--color-text-primary)', margin: 0 }}>Receive Items</h1>
        <div style={{ display: 'flex', gap: '8px' }}>
          {/* Less-frequent "add something to this delivery" actions live in
              one menu; the scan flow keeps its own button as the hero path. */}
          <div style={{ position: 'relative' }}>
            <button onClick={() => (addMenuOpen ? closeAddMenu() : setAddMenuOpen(true))} style={secondaryBtnStyle}>
              Add{' '}
              <span aria-hidden style={{ fontSize: '10px', verticalAlign: '1px' }}>▾</span>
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
          <button onClick={() => setScanCapture(true)} style={secondaryBtnStyle}>Add GRN</button>
        </div>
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

      {/* PO summary cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px' }}>
        {pos.map(po => {
          const total = poTotal(po);
          const itemCount = poItemCount(po);
          return (
            <div
              key={po.id}
              style={{
                padding: '16px 18px',
                borderRadius: '10px',
                border: '1px solid var(--color-border-subtle)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 700, fontSize: '15px', color: 'var(--color-text-primary)' }}>{po.poNumber}</span>
                  <StatusBadge status={po.status} />
                </div>
                <span style={{ fontSize: '15px', fontWeight: 700, color: 'var(--color-text-primary)' }}>{total}</span>
              </div>
              <div style={{ display: 'flex', gap: '8px', marginTop: '8px', fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)', flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>{po.supplier}</span>
                <span>·</span>
                <span>{po.site}</span>
                <span>·</span>
                <span>{itemCount} item{itemCount !== 1 ? 's' : ''}</span>
                <span>·</span>
                <span>Sent {po.dateSent}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Line items table */}
      <div style={{ border: '1px solid var(--color-border-subtle)', borderRadius: '10px', overflow: 'hidden', background: '#fff' }}>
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

      {tempGroups.length > 0 && (
        <div style={{ marginTop: '24px', padding: '18px', borderRadius: '10px', border: '1px solid var(--color-border-subtle)', background: '#fff' }}>
          <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--color-text-primary)', margin: '0 0 4px' }}>Temperatures on arrival</h3>
          <p style={{ fontSize: '13.5px', fontWeight: 500, color: 'var(--color-text-secondary)', margin: '0 0 14px' }}>
            Probe one item from each group before you put it away.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {tempGroups.map(({ group, lines }) => (
              <TempRow
                key={group.id}
                group={group}
                names={lines.map(l => l.name)}
                check={temps[group.id]}
                claimed={tempClaims.filter(c => lines.some(l => l.id === c.lineId)).reduce((s, c) => s + claimValue(c), 0)}
                onChange={patch => setTemp(group.id, patch)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Variance resolution section */}
      {varianceLines.length > 0 && (
        <div style={{ marginTop: '24px' }}>
          <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--color-text-primary)', marginBottom: '12px' }}>
            Resolve Variances ({varianceLines.length})
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {varianceLines.map(line => {
              const v = getVarianceLabel(line.expectedQty, receivedMap[line.id]);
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
                  <select
                    value={resolutionMap[line.id] ?? ''}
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
                    {RESOLUTION_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                  </select>
                  {resolutionMap[line.id] === 'Coming in another delivery' && (
                    <div style={{ width: '100%', fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)' }}>
                      The remaining {line.expectedQty - (receivedMap[line.id] ?? line.expectedQty)} stays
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
                  <span><strong style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>{line?.name}</strong>: {describeClaim(c)}{c.photo ? ', photo attached' : ''}</span>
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
        {canConfirm && tempBlocker && (
          <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-text-secondary)' }}>{tempBlocker}</span>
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

      {claimFor && (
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

/** Typed freely, committed on blur, so "3." doesn't snap back mid-edit. Shows the PO price when it changes. */
function PriceInput({ value, ordered, currency, label, note, onChange }: { value: number; ordered: number; currency: string; label: string; note?: string; onChange: (v: number) => void }) {
  const [text, setText] = useState<string | null>(null);
  const symbol = currency === BASE_CURRENCY ? '£' : `${currency} `;
  const changed = Math.abs(value - ordered) > 0.0001;
  const commit = () => {
    const n = Number(text);
    if (text !== null && text.trim() !== '' && Number.isFinite(n) && n >= 0) onChange(Math.round(n * 100) / 100);
    setText(null);
  };
  return (
    <div>
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', height: '36px', padding: '0 8px', boxSizing: 'border-box', borderRadius: '8px', border: `1px solid ${changed ? 'var(--color-warning-border, #E9B949)' : 'var(--color-border)'}`, background: changed ? 'var(--color-warning-light, #FFF7E6)' : '#fff' }}>
        <span aria-hidden style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text-secondary)' }}>{symbol}</span>
        <input
          aria-label={label}
          inputMode="decimal"
          value={text ?? value.toFixed(2)}
          onChange={e => setText(e.target.value.replace(/[^\d.]/g, ''))}
          onFocus={e => e.target.select()}
          onBlur={commit}
          onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') { setText(null); (e.target as HTMLInputElement).blur(); } }}
          style={{ width: '52px', border: 'none', outline: 'none', background: 'transparent', fontSize: '13.5px', fontWeight: 600, fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)' }}
        />
      </div>
      {changed && (
        <div style={{ marginTop: '3px', display: 'flex', gap: '6px', alignItems: 'baseline', fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>
          PO {symbol}{ordered.toFixed(2)}
          <button type="button" onClick={() => onChange(ordered)} style={{ padding: 0, border: 'none', background: 'none', font: 'inherit', fontWeight: 700, color: 'var(--color-accent-deep)', textDecoration: 'underline', cursor: 'pointer' }}>Undo</button>
        </div>
      )}
      {note && <div style={{ marginTop: '3px', fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>{note}</div>}
    </div>
  );
}

function TempRow({ group, names, check, claimed, onChange }: { group: TempGroup; names: string[]; check?: TempCheck; claimed: number; onChange: (patch: Partial<TempCheck>) => void }) {
  const id = `temp-${group.id}`;
  const warm = tooWarm(group, check);
  const within = !!check?.reading.trim() && !warm && !Number.isNaN(Number(check.reading));
  const which = names.length > 2 ? `${names.slice(0, 2).join(', ')} and ${names.length - 2} more` : names.join(' and ');
  const choice = (on: boolean): React.CSSProperties => ({
    minHeight: '36px', padding: '0 14px', borderRadius: '100px', fontSize: '13.5px', fontWeight: 600, fontFamily: 'var(--font-primary)', cursor: 'pointer',
    border: on ? '1.5px solid var(--color-accent-active)' : '1.5px solid var(--color-border)', background: on ? 'var(--color-accent-active)' : '#fff', color: on ? '#fff' : 'var(--color-text-primary)',
  });
  return (
    <div style={{ padding: '12px 14px', borderRadius: '10px', background: warm ? 'var(--color-error-light)' : 'var(--color-bg-hover)', border: `1px solid ${warm ? 'var(--color-error-border)' : 'transparent'}` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 220px', minWidth: 0 }}>
          <label htmlFor={id} style={{ display: 'block', fontSize: '14.5px', fontWeight: 700, color: 'var(--color-text-primary)' }}>{group.label}</label>
          <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--color-text-secondary)' }}>{which} · {group.limit}°C or below</span>
        </div>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <input
            id={id}
            inputMode="decimal"
            value={check?.reading ?? ''}
            onChange={e => onChange({ reading: e.target.value.replace(/[^\d.-]/g, '') })}
            placeholder="—"
            style={{ width: '76px', minHeight: '40px', padding: '0 10px', boxSizing: 'border-box', borderRadius: '8px', border: '1.5px solid var(--color-border)', background: '#fff', fontSize: '16px', fontWeight: 700, fontFamily: 'var(--font-primary)', textAlign: 'right', color: 'var(--color-text-primary)' }}
          />
          <span style={{ fontSize: '15px', fontWeight: 600 }}>°C</span>
        </div>
        {within && <StatusBadge status="Within limit" variant="success" />}
        {warm && <StatusBadge status="Too warm" variant="error" />}
      </div>

      {warm && (
        <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-text-primary)' }}>
            {check!.reading}°C is above {group.limit}°C. What did you do?
          </span>
          <div role="radiogroup" aria-label={`What you did with the warm ${group.label.toLowerCase()} items`} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" role="radio" aria-checked={check?.action === 'reject'} onClick={() => onChange({ action: 'reject' })} style={choice(check?.action === 'reject')}>Rejected them</button>
            <button type="button" role="radio" aria-checked={check?.action === 'keep'} onClick={() => onChange({ action: 'keep' })} style={choice(check?.action === 'keep')}>Kept them</button>
          </div>
          {check?.action === 'reject' && (
            <>
              <span style={{ fontSize: '13.5px', fontWeight: 500, color: 'var(--color-text-secondary)' }}>
                {claimed > 0
                  ? `Edify claims them as too warm, £${claimed.toFixed(2)}, and keeps them out of stock.`
                  : 'Add a photo of the probe reading. Edify claims them as too warm and keeps them out of stock.'}
              </span>
              <PhotoPicker photo={check.photo} of="the probe reading" onChange={photo => onChange({ photo })} />
            </>
          )}
          {check?.action === 'keep' && (
            <input
              aria-label={`Why you kept the ${group.label.toLowerCase()} items`}
              value={check.note ?? ''}
              onChange={e => onChange({ note: e.target.value })}
              placeholder="Why? e.g. Re-probed at 4°C after 10 minutes"
              style={{ width: '100%', minHeight: '40px', padding: '0 12px', boxSizing: 'border-box', borderRadius: '8px', border: '1.5px solid var(--color-border)', background: '#fff', fontSize: '14px', fontWeight: 500, fontFamily: 'var(--font-primary)' }}
            />
          )}
        </div>
      )}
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

const secondaryBtnStyle: React.CSSProperties = {
  padding: '8px 16px',
  borderRadius: '8px',
  background: '#fff',
  border: '1px solid var(--color-border)',
  fontSize: '13px',
  fontWeight: 600,
  fontFamily: 'var(--font-primary)',
  color: 'var(--color-text-primary)',
  cursor: 'pointer',
};

const substituteBtnStyle: React.CSSProperties = {
  padding: '6px 10px',
  borderRadius: '8px',
  background: '#fff',
  border: '1px solid var(--color-border)',
  fontSize: '12px',
  fontWeight: 600,
  fontFamily: 'var(--font-primary)',
  color: 'var(--color-accent-deep)',
  cursor: 'pointer',
  whiteSpace: 'nowrap',
};

const expectedPillStyle: React.CSSProperties = {
  display: 'inline-block',
  padding: '4px 12px',
  borderRadius: '100px',
  background: 'var(--color-bg-hover)',
  fontSize: '14px',
  fontWeight: 700,
  color: 'var(--color-text-primary)',
};

const removeBtnStyle: React.CSSProperties = {
  padding: '6px 10px',
  borderRadius: '8px',
  background: '#fff',
  border: '1px solid var(--color-border)',
  fontSize: '12px',
  fontWeight: 600,
  fontFamily: 'var(--font-primary)',
  color: 'var(--color-text-secondary)',
  cursor: 'pointer',
  flexShrink: 0,
};
