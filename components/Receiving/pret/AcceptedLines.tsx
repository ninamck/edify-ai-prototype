'use client';

import type { CSSProperties, ReactNode } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { SIDE_LABEL, type Side } from '@/app/assisted-ordering/basket/side';
import { reasonById } from '../claims';
import { countedText, lineValue, lineVat, type BflDelivery, type DeliveryCredit, type DeliveryLine } from './bflDeliveries';
import { exceptionChip, refusalLabel } from './bflRules';
import { StatusChip } from './ClaimDrawer';

/**
 * Accepted lines laid out as Edify's accepted delivery block: a table on a
 * laptop, flat rows on a phone, "Total Delivered" underneath. Each line shows
 * its claims' status, and can take a special credit at any time.
 */

type Props = {
  delivery: BflDelivery;
  /** Already filtered by search and side, in display order. */
  groups: { side: Side; lines: DeliveryLine[] }[];
  credits: DeliveryCredit[];
  claimedOn: (lineId: string) => number;
  onClaim: (line: DeliveryLine) => void;
  onOpen: (claimId: string) => void;
};

const money = (n: number) => n.toFixed(2);
const gbp = (n: number) => `£${n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const units = (n: number, unit: string) => `${n} ${n === 1 ? unit.replace(/s$/, '') : unit}`;
const deliveredAt = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export default function AcceptedLines({ delivery, groups, credits, claimedOn, onClaim, onOpen }: Props) {
  const all = groups.flatMap((g) => g.lines);
  const total = all.reduce((s, l) => s + lineValue(l) + lineVat(l), 0);

  const notes = (l: DeliveryLine): ReactNode => {
    const out: ReactNode[] = [];
    const settled = (key: string, text: string) => <span key={key} style={SETTLED}>{text}</span>;
    if (l.exception) out.push(settled('exception', exceptionChip(l.exception)));
    if (l.refused) out.push(settled('refused', `${units(l.refused.qty, l.orderUnit)} refused: ${refusalLabel(l.refused.code).toLowerCase()}, code ${l.refused.code}`));
    for (const c of credits.filter((x) => x.lineId === l.id && x.route !== 'bfl')) {
      out.push(<StatusChip key={c.id} c={c} prefix={`${countedText(c)} ${c.route === 'refused' ? 'refused' : reasonById(c.reason).label.toLowerCase()}`} onOpen={() => onOpen(c.id)} />);
    }
    return out.length ? <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>{out}</div> : null;
  };

  const action = (l: DeliveryLine, full?: boolean) => {
    const left = l.received * l.packSize - claimedOn(l.id);
    if (l.received <= 0) return null;
    return (
      <button
        type="button"
        onClick={() => onClaim(l)}
        disabled={left <= 0}
        aria-label={`Raise credit on ${l.name}`}
        style={{ ...BTN, opacity: left > 0 ? 1 : 0.45, ...(full ? { alignSelf: 'flex-start', marginTop: 8 } : null) }}
      >
        Raise credit
      </button>
    );
  };

  const cols = 11;

  return (
    <div>
      <div className="pal-table" style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', minWidth: 1100, tableLayout: 'fixed', borderCollapse: 'collapse', fontSize: 13 }}>
          <colgroup>
            <col />
            <col style={{ width: 176 }} />
            <col style={{ width: 80 }} />
            <col style={{ width: 70 }} />
            <col style={{ width: 76 }} />
            <col style={{ width: 56 }} />
            <col style={{ width: 70 }} />
            <col style={{ width: 64 }} />
            <col style={{ width: 58 }} />
            <col style={{ width: 92 }} />
            <col style={{ width: 184 }} />
          </colgroup>
          <thead>
            <tr>
              <th scope="col" style={TH}>Product</th>
              <th scope="col" style={TH_C}>Delivered</th>
              <th scope="col" style={TH_C}>Ordered</th>
              <th scope="col" style={TH_C}><abbr title="What BFL's advance shipping notice says it sent" style={{ textDecoration: 'none' }}>Sent</abbr></th>
              <th scope="col" style={TH_C}>Received</th>
              <th scope="col" style={TH_C}>UoM</th>
              <th scope="col" style={TH_C}>Price <span style={{ fontWeight: 400 }}>£</span></th>
              <th scope="col" style={TH_C}>VAT <span style={{ fontWeight: 400 }}>£</span></th>
              <th scope="col" style={TH_C}>VAT %</th>
              <th scope="col" style={TH_C}>Line total <span style={{ fontWeight: 400 }}>£</span></th>
              <th scope="col" style={TH}><span className="pdl-sr">Credit</span></th>
            </tr>
          </thead>
          {groups.map((g) => (
            <tbody key={g.side}>
              <tr>
                <th scope="rowgroup" colSpan={cols} style={GROUP}>
                  {SIDE_LABEL[g.side]} <span style={{ fontWeight: 500, color: 'var(--color-text-muted)' }}>{g.lines.length} lines</span>
                </th>
              </tr>
              {g.lines.map((l) => (
                <tr key={l.id} className="pal-row">
                  <td style={TD}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                      <CheckCircle2 size={16} role="img" aria-label="Delivered" style={{ color: 'var(--color-success)', flexShrink: 0 }} />
                      <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{l.name}</span>
                    </div>
                    <div style={CODE}>{l.code}</div>
                    <div style={{ paddingLeft: 24 }}>{notes(l)}</div>
                  </td>
                  <td style={{ ...TD, textAlign: 'center' }}>
                    <div style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{deliveredAt(delivery.acceptedAt)}</div>
                    <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{delivery.acceptedBy}</div>
                  </td>
                  <td style={{ ...TD, textAlign: 'center' }}><span style={EXPECTED}>{l.ordered}</span></td>
                  <td style={{ ...TD, textAlign: 'center' }}>
                    <span style={l.asn < l.ordered ? ASN_SHORT : EXPECTED} title={l.asn < l.ordered ? `BFL sent ${l.asn}, ${l.ordered - l.asn} short` : `BFL sent all ${l.asn}`}>{l.asn}</span>
                  </td>
                  <td style={{ ...TD, ...NUM, textAlign: 'center' }}>{l.received}</td>
                  <td style={{ ...TD, textAlign: 'center', color: 'var(--color-text-muted)' }}>{l.orderUnit}</td>
                  <td style={{ ...TD, ...NUM, textAlign: 'center' }}>{money(l.unitPrice)}</td>
                  <td style={{ ...TD, ...NUM, textAlign: 'center' }}>{money(lineVat(l))}</td>
                  <td style={{ ...TD, ...NUM, textAlign: 'center' }}>{l.vatRate}%</td>
                  <td style={{ ...TD, ...NUM, textAlign: 'center', fontWeight: 600 }}>{money(lineValue(l))}</td>
                  <td style={{ ...TD, textAlign: 'right' }}>{action(l)}</td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>

      <ul className="pal-mobile" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {groups.map((g) => (
          <li key={g.side}>
            <div style={GROUP}>{SIDE_LABEL[g.side]} <span style={{ fontWeight: 500, color: 'var(--color-text-muted)' }}>{g.lines.length} lines</span></div>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {g.lines.map((l) => (
                <li key={l.id} style={{ display: 'flex', flexDirection: 'column', padding: '12px 16px', borderBottom: '1px solid var(--color-border-subtle)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, fontWeight: 600, lineHeight: 1.35 }}>
                    <CheckCircle2 size={16} role="img" aria-label="Delivered" style={{ color: 'var(--color-success)', flexShrink: 0 }} />
                    <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{l.name}</span>
                  </div>
                  <div style={M_SUB}>
                    {l.code} · <span style={{ whiteSpace: 'nowrap' }}>Ordered {l.ordered} · BFL sent {l.asn} · received {l.received} {l.orderUnit}</span>
                  </div>
                  <div style={M_SUB}>{deliveredAt(delivery.acceptedAt)} · {delivery.acceptedBy}</div>
                  {notes(l)}
                  <div style={{ ...M_SUB, ...NUM }}>£{money(l.unitPrice)} each · {gbp(lineValue(l))}</div>
                  {action(l, true)}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>

      <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 12, padding: '12px 14px', fontSize: 13, fontWeight: 600 }}>
        <span>Total Delivered</span>
        <span style={NUM}>{gbp(total)}</span>
      </div>
    </div>
  );
}

export const ACCEPTED_LINES_CSS = `
.pal-mobile { display: none; }
.pal-row:hover { background: var(--color-bg-hover); }
@media (max-width: 640px) { .pal-table { display: none; } .pal-mobile { display: block; } }
`;

const TH: CSSProperties = {
  whiteSpace: 'nowrap',
  borderBottom: '1px solid var(--color-border)',
  padding: '10px 14px',
  textAlign: 'left',
  fontSize: 12,
  fontWeight: 500,
  letterSpacing: '0.04em',
  color: 'var(--color-text-secondary)',
};
const TH_C: CSSProperties = { ...TH, textAlign: 'center' };
const TD: CSSProperties = { borderBottom: '1px solid var(--color-border-subtle)', padding: '12px 14px', verticalAlign: 'middle' };
const NUM: CSSProperties = { fontVariantNumeric: 'tabular-nums' };
const CODE: CSSProperties = { paddingLeft: 24, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 11, color: 'var(--color-text-muted)' };
const SETTLED: CSSProperties = { display: 'inline-flex', alignItems: 'center', padding: '3px 10px', borderRadius: 999, border: '1px solid var(--color-border)', background: 'var(--color-bg-hover)', fontSize: 12, fontWeight: 600, color: 'var(--color-text-primary)', whiteSpace: 'nowrap' };
const EXPECTED: CSSProperties = { display: 'inline-flex', minWidth: 36, justifyContent: 'center', alignItems: 'center', borderRadius: 999, background: 'var(--color-bg-hover)', padding: '4px 10px', fontWeight: 600, fontVariantNumeric: 'tabular-nums' };
const ASN_SHORT: CSSProperties = { ...EXPECTED, background: 'var(--color-warning-light)', color: 'var(--color-warning)', boxShadow: 'inset 0 0 0 1px var(--color-warning-border)' };
const GROUP: CSSProperties = { margin: 0, padding: '10px 16px', textAlign: 'left', fontSize: 13, fontWeight: 700, background: 'var(--color-bg-hover)', borderBottom: '1px solid var(--color-border-subtle)' };
const M_SUB: CSSProperties = { marginTop: 2, fontSize: 14, color: 'var(--color-text-muted)' };
const BTN: CSSProperties = {
  height: 32,
  padding: '0 12px',
  borderRadius: 8,
  borderWidth: 1,
  borderStyle: 'solid',
  borderColor: 'var(--color-border)',
  background: '#ffffff',
  color: 'var(--color-text-primary)',
  font: 'inherit',
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
};
