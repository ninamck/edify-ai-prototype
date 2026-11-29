'use client';

import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import { personFor, TEAM_MEMBER } from '@/components/Pret/people';
import { useLiveEdits } from '@/components/Stock/live/liveStock';
import StockDemoPanel, { BTN, HINT, Label, ON } from '@/components/Stock/live/LiveStockDemo';
import { bflDeliveries, useDeliveryCredits, useDeliveryDemo } from './bflDeliveries';

/** Demo controls for Deliveries. Not part of the product. */
export default function DeliveryDemoPanel() {
  const { activeSiteId, activeSite, isSpoke } = useActiveSite();
  const [demo, setDemo] = useDeliveryDemo();
  const [credits, setCredits] = useDeliveryCredits();
  const [, setEdits] = useLiveEdits();
  const manager = personFor(activeSiteId);
  const todayId = () => bflDeliveries({ id: activeSiteId, name: activeSite.name, spoke: isSpoke }, new Date())[0]?.id;
  const matchedToday = Object.keys(demo.matched).length > 0;

  const roles = [
    { id: 'manager' as const, label: `${manager.name}, ${manager.role}` },
    { id: 'team' as const, label: `${TEAM_MEMBER.name}, ${TEAM_MEMBER.role}` },
  ];

  return (
    <StockDemoPanel>
      <Label>Deliveries</Label>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={HINT}>Claim as</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {roles.map((r) => (
            <button key={r.id} type="button" aria-pressed={demo.raiseAs === r.id} onClick={() => setDemo((d) => ({ ...d, raiseAs: r.id }))} style={{ ...BTN, ...(demo.raiseAs === r.id ? ON : null) }}>
              {r.label}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          <button
            type="button"
            style={BTN}
            onClick={() => {
              const id = todayId();
              if (!id) return;
              setDemo((d) => (matchedToday ? { ...d, matched: {} } : { ...d, matched: { [id]: new Date().toISOString() } }));
            }}
          >
            {matchedToday ? 'Unmatch today’s invoice' : 'Match today’s BFL invoice now'}
          </button>
          <button
            type="button"
            style={{ ...BTN, opacity: credits.length ? 1 : 0.45 }}
            disabled={!credits.length}
            onClick={() => {
              setCredits([]);
              setEdits((prev) => prev.filter((e) => e.kind !== 'credit'));
            }}
          >
            Clear claims{credits.length ? ` (${credits.length})` : ''}
          </button>
        </div>
        <span style={HINT}>
          A manager&apos;s claim goes straight to BFL. A team member&apos;s waits for the manager. Matching the invoice closes the delivery for claims.
        </span>
      </div>
    </StockDemoPanel>
  );
}
