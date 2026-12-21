'use client';

import type { CSSProperties, ReactNode } from 'react';
import { reasonById } from '../claims';
import { countedText, creditValue, useDeliveryCredits, useReceivedDeliveries } from './bflDeliveries';
import { exceptionChip, refusalLabel, STATUS } from './bflRules';

/** Screen 3: what happened to each claim when a BFL delivery was accepted at the door. */
export default function BflConfirmation({ deliveryId, onOpenDelivery }: { deliveryId: string; onOpenDelivery: () => void }) {
  const [received] = useReceivedDeliveries();
  const [credits] = useDeliveryCredits();
  const delivery = received.find((d) => d.id === deliveryId);
  if (!delivery) return null;

  const mine = credits.filter((c) => c.deliveryId === deliveryId);
  const investigating = mine.filter((c) => c.status === 'investigating');
  const sent = mine.filter((c) => c.route === 'door' && c.status !== 'investigating');
  const byBfl = mine.filter((c) => c.route === 'settled' || c.route === 'refused');
  const notCharged = delivery.lines.filter((l) => l.exception && !['driver-missing', 'driver-damaged', 'substitute'].includes(l.exception.kind));
  const total = sent.reduce((s, c) => s + creditValue(c), 0);
  const nothing = !sent.length && !byBfl.length && !notCharged.length && !investigating.length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 24 }}>
      {delivery.commodity && (
        <p style={{ ...NOTE, background: 'var(--color-bg-hover)' }}>
          {delivery.commodity.outcome === 'lost'
            ? `All the ${delivery.commodity.group} was missing and BFL couldn't recover it, so it's claimed below for BFL to investigate.`
            : `All the ${delivery.commodity.group} was missing. BFL is ${delivery.commodity.outcome === 'today' ? 'bringing it back today' : 'adding it to tomorrow’s delivery'}, so those lines stay on the order.`}
        </p>
      )}
      {delivery.closed && (
        <p style={{ ...NOTE, background: 'var(--color-bg-hover)' }}>
          Delivered while the shop was closed: {delivery.closed.problems.join(', ').toLowerCase()}{delivery.closed.reading ? `, probe reading ${delivery.closed.reading}` : ''}.
        </p>
      )}

      {sent.length > 0 && (
        <Group title="Sent to BFL" aside={`£${total.toFixed(2)}`}>
          {sent.map((c) => (
            <Row key={c.id} name={c.lineName} what={`${countedText(c)}, ${reasonById(c.reason).label.toLowerCase()}${c.code ? `, code ${c.code}` : ''}`} value={`£${creditValue(c).toFixed(2)}`} status={STATUS[c.status].label} />
          ))}
          <Foot>BFL aims to resolve each claim within 10 working days. You&apos;ll see its answer on the delivery.</Foot>
        </Group>
      )}

      {(byBfl.length > 0 || notCharged.length > 0) && (
        <Group title="BFL credits these itself">
          {notCharged.map((l) => (
            <Row key={l.id} name={l.name} what={exceptionChip(l.exception!)} value="Not charged" />
          ))}
          {byBfl.map((c) => (
            <Row key={c.id} name={c.lineName} what={c.route === 'refused' ? `${countedText(c)} refused: ${refusalLabel(c.code ?? '').toLowerCase()}, code ${c.code}` : `${countedText(c)} noted by the driver, code ${c.code}`} value={`£${creditValue(c).toFixed(2)}`} />
          ))}
          <Foot>Nothing to do. BFL credits these when the driver gets back to the depot, or didn&apos;t charge for them.</Foot>
        </Group>
      )}

      {investigating.length > 0 && (
        <Group title="BFL will investigate">
          {investigating.map((c) => (
            <Row key={c.id} name={c.lineName} what={`${countedText(c)}, ${reasonById(c.reason).label.toLowerCase()}${c.investigate ? `. ${capital(c.investigate)}` : ''}`} value={`£${creditValue(c).toFixed(2)}`} />
          ))}
          <Foot>BFL checks before it decides, which can include CCTV of the delivery. Follow it on the delivery.</Foot>
        </Group>
      )}

      {nothing && <p style={{ margin: 0, fontSize: 14, color: 'var(--color-text-secondary)' }}>No claims on this delivery.</p>}

      <div>
        <button type="button" onClick={onOpenDelivery} style={LINK}>Open the delivery</button>
      </div>
    </div>
  );
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function Group({ title, aside, children }: { title: string; aside?: string; children: ReactNode }) {
  return (
    <section aria-label={title} style={{ border: '1px solid var(--color-border-subtle)', background: '#fff', borderRadius: 12, padding: '16px 20px' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginBottom: 10 }}>
        <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--color-text-primary)' }}>{title}</h3>
        {aside && <span style={{ fontSize: 16, fontWeight: 700 }}>{aside}</span>}
      </div>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>{children}</ul>
    </section>
  );
}

function Row({ name, what, value, status }: { name: string; what: string; value: string; status?: string }) {
  return (
    <li style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 13.5, color: 'var(--color-text-secondary)' }}>
      <span><strong style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>{name}</strong>: {what}{status ? ` · ${status}` : ''}</span>
      <span style={{ whiteSpace: 'nowrap', fontWeight: 600, color: 'var(--color-text-primary)' }}>{value}</span>
    </li>
  );
}

function Foot({ children }: { children: ReactNode }) {
  return <li style={{ marginTop: 4, fontSize: 13, color: 'var(--color-text-secondary)' }}>{children}</li>;
}

const NOTE: CSSProperties = { margin: 0, padding: '10px 14px', borderRadius: 10, border: '1px solid var(--color-border-subtle)', fontSize: 13.5, lineHeight: 1.45, color: 'var(--color-text-primary)' };
const LINK: CSSProperties = { minHeight: 40, padding: '0 4px', border: 'none', background: 'none', font: 'inherit', fontSize: 14, fontWeight: 700, color: 'var(--color-accent-deep)', textDecoration: 'underline', cursor: 'pointer' };
