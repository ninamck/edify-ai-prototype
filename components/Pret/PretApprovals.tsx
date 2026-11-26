'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import { closesIn, cutOffUrgency, formatCutOffLabel, formatMoney, formatShortDate, formatTime, plural } from '@/app/assisted-ordering/basket/format';
import { useDeskActions, useShopOrders, type DeskAction, type ShopOrders } from './orderDesk';
import { personFor, SUPPORT_CENTRE } from './people';
import * as ui from './supportCentreUi';

/** Null until mounted, so the server render doesn't disagree with the clock. */
function useNow(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function HeldOrder({ shop, now, canApprove, onAct }: { shop: ShopOrders; now: Date; canApprove: boolean; onAct: (kind: DeskAction['kind']) => void }) {
  const { next } = shop;
  const left = closesIn(next.cutOffAt, now);
  const urgent = cutOffUrgency(next.cutOffAt, now) === 'urgent';
  const extra = next.held.reduce((sum, h) => sum + h.money, 0);
  const [actions] = useDeskActions();
  const nudged = (actions[shop.siteId] ?? []).find((a) => a.kind === 'nudge');
  const first = next.approver.name.split(' ')[0];

  return (
    <section style={ui.card} aria-labelledby={`held-${shop.siteId}`}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div>
          <h2 id={`held-${shop.siteId}`} style={ui.h2}>{shop.siteName} · BFL order for {formatShortDate(next.deliveryDate)}</h2>
          <p style={{ ...ui.muted, marginTop: 4 }}>
            Sent for approval by {next.heldBy} at {next.heldAt ? formatTime(next.heldAt) : ''} · {next.lines} lines · {formatMoney(next.total)}
          </p>
        </div>
        <span style={ui.pill(urgent ? 'bad' : 'warn')}>
          Goes to BFL {formatCutOffLabel(next.cutOffAt, now)}{left ? `, in ${left}` : ''}
        </span>
      </div>

      <table style={ui.table}>
        <thead>
          <tr>
            <th scope="col" style={ui.th}>Product</th>
            <th scope="col" style={ui.th}>Edify suggests</th>
            <th scope="col" style={ui.th}>{next.heldBy?.split(' ')[0]} asked for</th>
            <th scope="col" style={ui.thNum}>Times Edify&apos;s</th>
            <th scope="col" style={ui.thNum}>Extra cost</th>
          </tr>
        </thead>
        <tbody>
          {next.held.map((h) => (
            <tr key={h.name}>
              <td style={ui.td}><strong>{h.name}</strong></td>
              <td style={ui.td}>{h.edify}</td>
              <td style={ui.td}>{h.asked}</td>
              <td style={ui.tdNum}>{h.times.toFixed(1).replace('.0', '')}</td>
              <td style={ui.tdNum}>{formatMoney(h.money)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p style={{ margin: 0, fontSize: 13 }}>
        {`If nobody approves by ${formatCutOffLabel(next.cutOffAt, now)}, ${plural(next.held.length, 'this line goes', 'these lines go')} at Edify's figure and the rest of the order goes as it is. ${first} is told either way.`}
      </p>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {canApprove ? (
          <>
            <button type="button" style={ui.primaryBtn} onClick={() => onAct('approved')}>
              Approve, {formatMoney(extra)} more
            </button>
            <button type="button" style={ui.ghostBtn} onClick={() => onAct('edify')}>Use Edify&apos;s figures</button>
          </>
        ) : nudged ? (
          <span style={ui.muted}>Nudged {first} at {formatTime(new Date(nudged.at))}</span>
        ) : (
          <button type="button" style={ui.ghostBtn} onClick={() => onAct('nudge')}>Nudge {first}</button>
        )}
      </div>
    </section>
  );
}

function Approvals({ now }: { now: Date }) {
  const { activeSiteId } = useActiveSite();
  const estate = activeSiteId === 'all-sites';
  const me = estate ? SUPPORT_CENTRE : personFor(activeSiteId);
  const shops = useShopOrders(now);
  const [actions, setActions] = useDeskActions();
  const mine = shops.filter((s) => estate || s.siteId === activeSiteId);
  const held = mine.filter((s) => s.next.status === 'held');
  const reviewed = mine.flatMap((s) => (actions[s.siteId] ?? [])
    .filter((a) => a.kind === 'approved' || a.kind === 'edify')
    .map((a) => ({ shop: s, action: a })));

  const act = (shop: ShopOrders, kind: DeskAction['kind']) => {
    setActions((prev) => ({ ...prev, [shop.siteId]: [...(prev[shop.siteId] ?? []), { kind, at: new Date().toISOString(), by: me.name }] }));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, fontFamily: 'var(--font-primary)' }}>
      <header>
        <h1 style={ui.h1}>{estate ? 'Waiting for approval across shops' : 'Waiting for your approval'}</h1>
        <p style={ui.lede}>
          A line over 3 times Edify&apos;s figure needs the shop manager&apos;s approval, unless the manager placed it. That&apos;s{' '}
          <Link href="/support-centre/rules" style={{ color: 'inherit' }}>Pret&apos;s rule</Link>. Nothing here has gone to BFL yet. If nobody
          approves by cut-off, the flagged lines go at Edify&apos;s figure so the shop still gets its delivery.
        </p>
      </header>

      {held.length === 0 ? (
        <section style={ui.card}>
          <p style={{ margin: 0, fontSize: 13 }}>
            {estate
              ? 'Nothing is waiting for approval in any shop.'
              : `Nothing is waiting for you. Orders show here when someone in your team sends a line over 3 times Edify's figure. Your own orders go straight to BFL.`}
          </p>
        </section>
      ) : held.map((shop) => (
        <HeldOrder key={shop.siteId} shop={shop} now={now} canApprove={!estate} onAct={(kind) => act(shop, kind)} />
      ))}

      {reviewed.length > 0 && (
        <section style={ui.card} aria-labelledby="reviewed">
          <h2 id="reviewed" style={ui.h2}>Reviewed</h2>
          <ul className="row-list" style={ui.rowList}>
            {reviewed.map(({ shop, action }) => (
              <li key={`${shop.siteId}-${action.at}`} style={ui.listRow}>
                <span>
                  <strong>{shop.siteName}</strong> · {action.kind === 'approved' ? 'Approved' : "Went back to Edify's figures"} by {action.by} at{' '}
                  {formatTime(new Date(action.at))}
                </span>
                <span style={ui.pill(action.kind === 'approved' ? 'good' : 'neutral')}>Goes at cut-off</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default function PretApprovals() {
  const now = useNow();
  if (!now) return null;
  return <Approvals now={now} />;
}
