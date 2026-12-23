'use client';

import type { CSSProperties } from 'react';
import Link from 'next/link';
import { reasonById, type ClaimReasonId } from '@/components/Receiving/claims';
import { useAllClaims } from '@/components/Receiving/pret/bflClaims';
import { creditValue } from '@/components/Receiving/pret/bflDeliveries';
import { CREDIT_REASONS_REPORT, CREDIT_REASONS_TITLE, useScheduledReports } from '@/components/ScheduledReports/scheduledReportsStore';

const gbp = (n: number) => `£${n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Today's credit requests across the estate, by reason, for the Support Centre to follow up with BFL. */
export default function CreditReasonsTile() {
  const claims = useAllClaims();
  const { reports, saveReport } = useScheduledReports();
  if (!claims) return null;
  const today = new Date().toDateString();
  const todays = claims.filter((c) => new Date(c.at).toDateString() === today);
  const byReason = new Map<ClaimReasonId, { n: number; sites: Set<string>; value: number }>();
  for (const c of todays) {
    const row = byReason.get(c.reason) ?? { n: 0, sites: new Set<string>(), value: 0 };
    row.n += 1;
    row.sites.add(c.siteId);
    row.value += creditValue(c);
    byReason.set(c.reason, row);
  }
  const rows = [...byReason].sort((a, b) => b[1].value - a[1].value);
  const total = rows.reduce((n, [, r]) => n + r.value, 0);
  const email = reports.find((r) => r.active && r.contents.includes(CREDIT_REASONS_TITLE));

  return (
    <div style={BODY}>
      {rows.length ? (
        <table style={TABLE}>
          <caption className="sr-only">Today&apos;s credit requests by reason</caption>
          <thead>
            <tr>
              <th scope="col" style={TH}>Reason</th>
              <th scope="col" style={{ ...TH, textAlign: 'right' }}>Requests</th>
              <th scope="col" style={{ ...TH, textAlign: 'right' }}>Sites</th>
              <th scope="col" style={{ ...TH, textAlign: 'right' }}>Value</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([id, r]) => (
              <tr key={id}>
                <th scope="row" style={{ ...TD, fontWeight: 600, textAlign: 'left' }}>{reasonById(id).label}</th>
                <td style={NUM}>{r.n}</td>
                <td style={NUM}>{r.sites.size}</td>
                <td style={NUM}>{gbp(r.value)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" style={{ ...TD, fontWeight: 700, textAlign: 'left', borderBottom: 'none' }}>Total</th>
              <td style={{ ...NUM, fontWeight: 700, borderBottom: 'none' }}>{todays.length}</td>
              <td style={{ ...NUM, borderBottom: 'none' }}>{new Set(todays.map((c) => c.siteId)).size}</td>
              <td style={{ ...NUM, fontWeight: 700, borderBottom: 'none' }}>{gbp(total)}</td>
            </tr>
          </tfoot>
        </table>
      ) : (
        <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>No credit requests today.</p>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        {email ? (
          <p style={SUB}>Emailed daily at {email.sendTime} to {email.recipients.join(', ')}.</p>
        ) : (
          <button type="button" onClick={() => saveReport({ ...CREDIT_REASONS_REPORT, lastSentLabel: 'Not sent yet' })} style={LINK}>Email this to the Support Centre every day</button>
        )}
        <Link href="/credit-notes" style={LINK}>See the credit notes</Link>
      </div>
    </div>
  );
}

const BODY: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 10, fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)' };
const TABLE: CSSProperties = { width: '100%', borderCollapse: 'collapse', fontSize: 13.5 };
const TH: CSSProperties = { padding: '6px 8px 6px 0', fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)', textAlign: 'left', borderBottom: '1px solid var(--color-border-subtle)' };
const TD: CSSProperties = { padding: '8px 8px 8px 0', borderBottom: '1px solid var(--color-border-subtle)' };
const NUM: CSSProperties = { ...TD, textAlign: 'right', fontVariantNumeric: 'tabular-nums' };
const SUB: CSSProperties = { margin: 0, fontSize: 12.5, color: 'var(--color-text-secondary)' };
const LINK: CSSProperties = { display: 'inline-flex', alignItems: 'center', minHeight: 44, padding: 0, border: 'none', background: 'none', font: 'inherit', fontSize: 14, fontWeight: 600, color: 'var(--color-link)', textDecoration: 'underline', cursor: 'pointer' };
