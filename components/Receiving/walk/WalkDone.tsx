'use client';

import { useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';
import { T } from '@/components/Stock/voice/parts';
import { reasonById } from '../claims';
import { countedText, creditValue, useDeliveryCredits, useReceivedDeliveries } from '../pret/bflDeliveries';
import { exceptionChip, refusalLabel } from '../pret/bflRules';

type Props = { deliveryId: string; temps: string[]; onHome: () => void; onOpen: () => void };

const noop = () => () => {};
const gbp = (n: number) => `£${n.toFixed(2)}`;
const plural = (n: number, unit: string) => `${n} ${n === 1 ? unit : `${unit}s`}`;
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The end of the walk: what went into stock and where each claim went, in the walk's own look. */
export default function WalkDone({ deliveryId, temps, onHome, onOpen }: Props) {
  const [received] = useReceivedDeliveries();
  const [credits] = useDeliveryCredits();
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  if (!mounted) return null;

  const delivery = received.find((d) => d.id === deliveryId);
  const mine = credits.filter((c) => c.deliveryId === deliveryId);
  const checking = mine.filter((c) => c.route === 'door' && c.status === 'investigating');
  const sent = mine.filter((c) => c.route === 'door' && c.status !== 'investigating');
  const byBfl = mine.filter((c) => c.route === 'settled' || c.route === 'refused');
  const notCharged = delivery?.lines.filter((l) => l.exception && !['driver-missing', 'driver-damaged', 'substitute'].includes(l.exception.kind)) ?? [];
  const asIs = delivery?.lines.filter((l) => !l.exception && !l.refused && !mine.some((c) => c.lineId === l.id)).length ?? 0;
  const claims = sent.length + checking.length;
  const sum = (xs: typeof mine) => xs.reduce((s, c) => s + creditValue(c), 0);

  return createPortal(
    <div style={SHELL}>
      <header style={TOP}>
        <div style={{ fontSize: 17, fontWeight: 700 }}>BFL delivery{delivery ? ` · ${delivery.poNumber}` : ''}</div>
      </header>
      <main style={{ flex: 1, minHeight: 0, overflow: 'auto', padding: '32px 24px 48px' }}>
        <div style={{ maxWidth: 760, margin: '0 auto' }}>
          {!delivery ? (
            <>
              <h1 style={H1}>Edify can&apos;t find this delivery.</h1>
              <p style={{ ...LEAD, marginTop: 8 }}>It may have been accepted on another device. Check the accepted deliveries.</p>
            </>
          ) : (
            <>
              <span aria-hidden style={{ display: 'grid', placeItems: 'center', width: 48, height: 48, borderRadius: '50%', background: INK, color: T.white, marginBottom: 16 }}><Check size={26} /></span>
              <h1 style={H1}>{claims ? `Done. ${plural(claims, 'claim')} with BFL.` : 'Done. Everything went into stock.'}</h1>
              <p style={{ ...LEAD, marginTop: 8 }}>
                {plural(asIs, 'line')} went into stock as {asIs === 1 ? 'it was' : 'they were'}.{temps.length ? ` ${temps.join(', ')}.` : ''}
              </p>

              <div style={{ display: 'grid', gap: 14, marginTop: 24 }}>
                {delivery.commodity && (
                  <p style={{ ...CARD, margin: 0, fontSize: 15, lineHeight: 1.45 }}>
                    {delivery.commodity.outcome === 'lost'
                      ? `All the ${delivery.commodity.group} was missing and BFL couldn't recover it, so it's claimed for BFL to investigate.`
                      : `All the ${delivery.commodity.group} was missing. BFL is ${delivery.commodity.outcome === 'today' ? 'bringing it back today' : "adding it to tomorrow's delivery"}, so those lines stay on the order.`}
                  </p>
                )}
                {delivery.closed && (
                  <p style={{ ...CARD, margin: 0, fontSize: 15, lineHeight: 1.45 }}>
                    Delivered while the shop was closed: {delivery.closed.problems.join(', ').toLowerCase()}{delivery.closed.reading ? `, reading ${delivery.closed.reading}` : ''}.
                  </p>
                )}
                {sent.length > 0 && (
                  <Group title="Sent to BFL" total={gbp(sum(sent))} foot="BFL aims to answer each claim within 10 working days. You'll see its answer on the delivery.">
                    {sent.map((c) => (
                      <Row key={c.id} name={c.lineName} what={`${countedText(c)} ${reasonById(c.reason).label.toLowerCase()}${c.status === 'accepted' ? '. BFL accepted it straight away' : ''}`} value={gbp(creditValue(c))} />
                    ))}
                  </Group>
                )}
                {checking.length > 0 && (
                  <Group title="BFL checks these first" total={gbp(sum(checking))} foot="BFL checks before it decides, which can include CCTV of the delivery. Follow it on the delivery.">
                    {checking.map((c) => (
                      <Row key={c.id} name={c.lineName} what={`${countedText(c)} ${reasonById(c.reason).label.toLowerCase()}`} why={c.investigate ? `${capital(c.investigate)}.` : undefined} value={gbp(creditValue(c))} />
                    ))}
                  </Group>
                )}
                {(byBfl.length > 0 || notCharged.length > 0) && (
                  <Group title="BFL credits these itself" foot="Nothing to do. BFL credits these when the driver gets back to the depot, or didn't charge for them.">
                    {notCharged.map((l) => <Row key={l.id} name={l.name} what={exceptionChip(l.exception!)} value="Not charged" />)}
                    {byBfl.map((c) => (
                      <Row key={c.id} name={c.lineName} what={c.route === 'refused' ? `${countedText(c)} sent back: ${refusalLabel(c.code ?? '').toLowerCase()}` : `${countedText(c)} noted by the driver`} value={gbp(creditValue(c))} />
                    ))}
                  </Group>
                )}
              </div>
            </>
          )}

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 26 }}>
            <button type="button" onClick={onHome} style={PRIMARY_BTN}>Back to deliveries</button>
            {delivery && <button type="button" onClick={onOpen} style={SECONDARY_BTN}>See the delivery</button>}
          </div>
        </div>
      </main>
    </div>,
    document.body,
  );
}

function Group({ title, total, foot, children }: { title: string; total?: string; foot: string; children: ReactNode }) {
  return (
    <section aria-label={title} style={CARD}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
        <h2 style={H2}>{title}</h2>
        {total && <span style={{ fontSize: 17, fontWeight: 700 }}>{total}</span>}
      </div>
      <ul style={{ listStyle: 'none', margin: '10px 0 0', padding: 0, display: 'grid', gap: 10 }}>{children}</ul>
      <p style={{ ...SMALL, margin: '12px 0 0' }}>{foot}</p>
    </section>
  );
}

function Row({ name, what, why, value }: { name: string; what: string; why?: string; value: string }) {
  return (
    <li style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 15 }}>
      <span>
        <span style={{ fontWeight: 600 }}>{name.replace(/\s*\(.*\)$/, '')}</span>: {what}
        {why && <span style={{ display: 'block', ...SMALL }}>{why}</span>}
      </span>
      <span style={{ whiteSpace: 'nowrap', fontWeight: 700 }}>{value}</span>
    </li>
  );
}

const INK = T.navy;
const SHELL: CSSProperties = { position: 'fixed', inset: 0, zIndex: 5000, display: 'flex', flexDirection: 'column', background: T.surface, color: INK, fontFamily: 'var(--font-primary)' };
const TOP: CSSProperties = { display: 'flex', alignItems: 'center', minHeight: 68, padding: '12px 18px', borderBottom: `1px solid ${T.hair}`, background: T.white, boxSizing: 'border-box' };
const H1: CSSProperties = { margin: 0, fontSize: 34, fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.15 };
const H2: CSSProperties = { margin: 0, fontSize: 18, fontWeight: 700 };
const LEAD: CSSProperties = { margin: 0, fontSize: 17, color: T.caption, lineHeight: 1.45 };
const SMALL: CSSProperties = { fontSize: 14, color: T.caption, lineHeight: 1.45 };
const CARD: CSSProperties = { padding: 18, borderRadius: 12, background: T.white, borderWidth: 1, borderStyle: 'solid', borderColor: T.hair };
const BTN: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 44, padding: '0 18px', borderRadius: 8, fontSize: 16, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', borderWidth: 1, borderStyle: 'solid' };
const PRIMARY_BTN: CSSProperties = { ...BTN, background: INK, color: T.white, borderColor: INK };
const SECONDARY_BTN: CSSProperties = { ...BTN, background: T.white, color: INK, borderColor: INK };
