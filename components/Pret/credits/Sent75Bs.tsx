'use client';

import { useState, type CSSProperties } from 'react';
import { ChevronDown } from 'lucide-react';
import * as ui from '@/components/Pret/supportCentreUi';
import { Status } from '@/components/Pret/tasks/TaskBriefing';
import { RowNote, ShopList, shopCount, type ShopRow } from '@/components/Pret/tasks/SentToShops';
import ClaimDrawer, { StatusChip } from '@/components/Receiving/pret/ClaimDrawer';
import { shopNameOf, use75Bs, useAllClaims } from '@/components/Receiving/pret/bflClaims';
import { countedText, creditValue, statusOf, useDeliveryNow, type DeliveryCredit } from '@/components/Receiving/pret/bflDeliveries';
import { SEVENTY_FIVE_B_REASONS, shortDay, toIsoDay, type SeventyFiveB } from '@/components/Receiving/pret/bflRules';

const gbp = (n: number) => `£${n.toFixed(2)}`;
const dayOf = (iso: string) => shortDay(new Date(`${iso}T12:00`));
const reasonOf = (b: SeventyFiveB) => SEVENTY_FIVE_B_REASONS.find((r) => r.id === b.reason)?.label ?? b.reason;
const productsOf = (b: SeventyFiveB) => (b.productNames.length > 2 ? `${b.productNames.slice(0, 2).join(', ')} and ${b.productNames.length - 2} more` : b.productNames.join(' and '));
const productIdOf = (c: DeliveryCredit) => c.lineId.split('|').pop() ?? c.lineId;

/** Special credits shops raised under this 75B: same shop, product and reason, inside its dates. */
function claimsUnder(b: SeventyFiveB, all: DeliveryCredit[]): DeliveryCredit[] {
  return all.filter((c) => {
    const day = toIsoDay(new Date(c.at));
    return c.route === 'special' && c.reason === b.reason && b.siteIds.includes(c.siteId) && b.productIds.includes(productIdOf(c)) && day >= b.from && day <= b.to;
  });
}

type Phase = 'upcoming' | 'live' | 'ended';
const phaseOf = (b: SeventyFiveB, today: string): Phase => (today < b.from ? 'upcoming' : today > b.to ? 'ended' : 'live');

/** 75Bs still running or yet to start, under live recalls on the Support Centre Tasks page. */
export function Live75Bs() {
  const now = useDeliveryNow();
  const [sent] = use75Bs();
  const claims = useAllClaims();
  const [drawer, setDrawer] = useState<string | null>(null);
  if (!now || !claims) return null;
  const today = toIsoDay(now);
  const current = sent.filter((b) => phaseOf(b, today) !== 'ended');
  if (!current.length) return null;

  return (
    <>
      {current.map((b) => <Sent75B key={b.id} b={b} claims={claimsUnder(b, claims)} phase={phaseOf(b, today)} onOpen={setDrawer} />)}
      {drawer && <ClaimDrawer id={drawer} view="pret" onClose={() => setDrawer(null)} />}
    </>
  );
}

/** 75Bs past their end date, with what was claimed under each. */
export function Ended75Bs() {
  const now = useDeliveryNow();
  const [sent] = use75Bs();
  const claims = useAllClaims();
  if (!now || !claims) return null;
  const today = toIsoDay(now);
  const ended = sent.filter((b) => phaseOf(b, today) === 'ended');
  if (!ended.length) return null;

  return (
    <section aria-labelledby="ended-75b" style={ui.card}>
      <h2 id="ended-75b" style={ui.h2}>Ended 75B special credits</h2>
      <ul className="row-list" style={ui.rowList}>
        {ended.map((b) => {
          const mine = claimsUnder(b, claims);
          const shops = new Set(mine.map((c) => c.siteId)).size;
          return (
            <li key={b.id} style={ROW}>
              <div style={{ flex: '1 1 260px', minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: 13.5, fontWeight: 700 }}>{productsOf(b)}</p>
                <p style={{ ...ui.muted, marginTop: 2 }}>{b.ref} · {reasonOf(b)} · {dayOf(b.from)} to {dayOf(b.to)}</p>
              </div>
              <span style={{ ...ui.muted, fontSize: 13 }}>
                {mine.length ? `${shopCount(shops)} claimed · ${gbp(mine.reduce((n, c) => n + creditValue(c), 0))}` : 'No shop claimed'}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Sent75B({ b, claims, phase, onOpen }: { b: SeventyFiveB; claims: DeliveryCredit[]; phase: Phase; onOpen: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const claimed = new Set(claims.map((c) => c.siteId));
  const total = claims.reduce((n, c) => n + creditValue(c), 0);
  const rows: ShopRow[] = b.siteIds.map((siteId) => {
    const mine = claims.filter((c) => c.siteId === siteId);
    if (!mine.length) {
      return { id: siteId, name: shopNameOf(siteId), state: 'waiting', status: <Status tone="neutral">{phase === 'upcoming' ? `Can claim from ${dayOf(b.from)}` : 'No claim yet'}</Status> };
    }
    return {
      id: siteId,
      name: shopNameOf(siteId),
      state: 'done',
      status: <Status tone="good">{mine.length === 1 ? '1 claim' : `${mine.length} claims`}, {gbp(mine.reduce((n, c) => n + creditValue(c), 0))}</Status>,
      detail: mine.map((c) => (
        <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
          <RowNote>{c.lineName.replace(/\s*\(.*\)$/, '')}: {countedText(c)}, {gbp(creditValue(c))}</RowNote>
          <StatusChip c={c} onOpen={() => onOpen(c.id)} />
        </div>
      )),
    };
  });
  const withBfl = claims.filter((c) => ['sent', 'review', 'more-evidence', 'investigating', 'escalated'].includes(statusOf(c))).length;

  return (
    <section aria-label={`75B ${b.ref}: ${productsOf(b)}`} style={{ ...ui.card, gap: 0 }}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} style={HEADER}>
        <div style={{ flex: '1 1 260px', minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--color-text-primary)', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <ChevronDown size={16} aria-hidden style={{ flexShrink: 0, transform: open ? 'none' : 'rotate(-90deg)', color: 'var(--color-text-secondary)' }} />
            {productsOf(b)}
            <span style={{ ...PILL, ...(phase === 'live' ? PILL_INFO : PILL_MUTED) }}>{phase === 'live' ? '75B live' : `Starts ${dayOf(b.from)}`}</span>
          </p>
          <p style={LINE}>{b.ref} · {reasonOf(b)} · {dayOf(b.from)} to {dayOf(b.to)}</p>
          <p style={{ ...LINE, marginTop: 2 }}>Sent by {b.by} · {shopCount(b.siteIds.length)}</p>
        </div>
        <div style={{ flex: '0 0 180px', marginLeft: 'auto' }}>
          <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)' }}>
            {claimed.size ? `${claimed.size} of ${shopCount(b.siteIds.length)} claimed` : 'No claims yet'}
          </p>
          {claims.length > 0 && <p style={{ ...ui.muted, marginTop: 4, fontSize: 13 }}>{gbp(total)}{withBfl ? `, ${withBfl} with BFL` : ''}</p>}
        </div>
      </button>

      {open && (
        <div style={{ marginTop: 12, marginLeft: 22 }}>
          <ShopList
            rows={[...rows.filter((r) => r.state === 'done'), ...rows.filter((r) => r.state !== 'done')]}
            label={`Shops on ${b.ref}`}
            filterLabels={{ done: 'Claimed', waiting: 'No claim' }}
            keepOrder
          />
        </div>
      )}
    </section>
  );
}

const HEADER: CSSProperties = { all: 'unset', cursor: 'pointer', display: 'flex', gap: 16, width: '100%', alignItems: 'flex-start', flexWrap: 'wrap' };
const LINE: CSSProperties = { ...ui.muted, marginTop: 4, marginLeft: 22, fontSize: 13 };
const ROW: CSSProperties = { display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap', padding: '11px 0' };
const PILL: CSSProperties = { display: 'inline-flex', alignItems: 'center', padding: '2px 9px', borderRadius: 999, border: '1px solid', fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap' };
const PILL_INFO: CSSProperties = { background: 'var(--color-info-light)', borderColor: 'var(--color-info-border)', color: 'var(--color-info)' };
const PILL_MUTED: CSSProperties = { background: 'var(--color-bg-hover)', borderColor: 'var(--color-border-subtle)', color: 'var(--color-text-secondary)' };
