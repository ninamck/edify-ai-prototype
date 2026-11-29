'use client';

import { useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowLeft, CheckCircle2, Minus, Plus } from 'lucide-react';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import { RECALL } from '@/components/Pret/dayplan/planner';
import { personFor } from '@/components/Pret/people';
import { PhotoPicker } from '@/components/Receiving/ClaimSheet';
import type { ClaimPhoto } from '@/components/Receiving/claims';
import { hm, useLiveEdits, useNow } from '@/components/Stock/live/liveStock';
import { shopState, stockOf, submitRecallCheck, useRecalls, type Recall, type RecallShop } from './recallStore';

const units = (n: number, unit: string) => `${n} ${n === 1 ? unit.replace(/s$/, '') : unit}`;
const gbp = (n: number) => `£${n.toFixed(2)}`;
const at = (iso: string) => hm(new Date(iso));

/** The shop's half of a recall: take the batch out of use, count it, and send the count. */
export default function RecallCheck({ id }: { id: string }) {
  const now = useNow();
  const { activeSiteId, activeSite } = useActiveSite();
  const [recalls] = useRecalls();
  const recall = recalls.find((r) => r.id === id);
  const shop = recall?.shops.find((s) => s.siteId === activeSiteId);

  if (!now) return null;
  if (!recall || !shop) {
    return (
      <div style={{ ...BODY, textAlign: 'center' }}>
        <p style={{ fontSize: 15, fontWeight: 700 }}>This recall isn&apos;t for {activeSite.name}</p>
        <Link href="/briefing" style={{ fontSize: 13 }}>Back to your day plan</Link>
      </div>
    );
  }
  return <Check key={shop.doneAt ?? 'open'} recall={recall} shop={shop} now={now} />;
}

function Check({ recall, shop, now }: { recall: Recall; shop: RecallShop; now: Date }) {
  const [edits] = useLiveEdits();
  const [found, setFound] = useState(0);
  const [photo, setPhoto] = useState<ClaimPhoto | undefined>();
  const [tried, setTried] = useState(false);
  const item = stockOf(shop.siteId, recall.productId, edits);
  const state = shopState(recall, shop, now);
  const me = personFor(shop.siteId);
  const needPhoto = found > 0 && !photo;

  const send = (n: number) => {
    setTried(true);
    if (n > 0 && !photo) return;
    submitRecallCheck(recall.id, shop.siteId, n, n > 0 ? photo : undefined);
  };

  return (
    <div className="rck" style={BODY}>
      <style>{CSS}</style>
      <Link href="/briefing" style={BACK}><ArrowLeft size={14} aria-hidden /> Day plan</Link>

      <section aria-labelledby="rck-title" style={HERO}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 13, fontWeight: 600 }}>
          <span style={TAG}><AlertTriangle size={13} aria-hidden /> Recall</span>
          <span style={{ color: '#D3DBF7' }}>
            From {recall.raisedBy}, Support Centre · {at(recall.raisedAt)}
            {state !== 'done' ? ` · due by ${at(recall.dueAt)}` : ''}
          </span>
          {state === 'late' && <span style={{ ...TAG, background: '#fff' }}>Late</span>}
        </div>
        <h1 id="rck-title" style={{ margin: '10px 0 0', fontSize: 22, lineHeight: 1.25, fontWeight: 700 }}>
          Stop using {recall.product}, batch {recall.batch}
        </h1>
        <p style={{ margin: '6px 0 0', fontSize: 14, lineHeight: 1.5 }}>{recall.why}</p>
        <ol style={{ margin: '12px 0 0', padding: 0, listStyle: 'none' }}>
          {RECALL.steps.map((s, k) => (
            <li key={s} style={STEP}>
              <span aria-hidden style={NUM}>{k + 1}</span>
              {s}
            </li>
          ))}
        </ol>
        {recall.blockOrdering && !recall.liftedAt && (
          <p style={{ margin: '10px 0 0', fontSize: 12.5, color: '#D3DBF7' }}>
            Nobody can order {recall.product} until {recall.raisedBy.split(' ')[0]} lifts the recall.
          </p>
        )}
      </section>

      {recall.liftedAt && (
        <p role="status" style={{ ...NOTE, ...NOTE_GOOD }}>
          {recall.liftedBy?.split(' ')[0] ?? 'The Support Centre'} lifted this recall at {at(recall.liftedAt)}. You can order {recall.product} again.
        </p>
      )}

      {shop.doneAt ? (
        <section aria-labelledby="rck-done" style={CARD}>
          <h2 id="rck-done" style={{ ...H2, display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={18} aria-hidden style={{ color: 'var(--color-success)' }} /> Done at {at(shop.doneAt)}
          </h2>
          <p style={P}>
            {shop.found
              ? `${shop.doneBy?.split(' ')[0]} set aside ${units(shop.found, shop.unit)} from batch ${recall.batch}. ${shop.found === 1 ? 'It' : 'They'} came out of stock straight away.`
              : `${shop.doneBy?.split(' ')[0]} found none from batch ${recall.batch}.`}
          </p>
          {shop.cnRef && (
            <p style={P}>
              Recall credit <strong>{shop.cnRef}</strong> went to BFL for {gbp((shop.found ?? 0) * shop.price)}, against {shop.grnNumber}.{' '}
              {shop.deliveryId && <Link href={`/receive/delivery/${encodeURIComponent(shop.deliveryId)}`}>See the delivery</Link>}
            </p>
          )}
          <p style={{ ...P, color: 'var(--color-text-secondary)' }}>{recall.raisedBy.split(' ')[0]} can see you&apos;ve finished.</p>
        </section>
      ) : (
        <section aria-labelledby="rck-count" style={CARD}>
          <h2 id="rck-count" style={H2}>What you found</h2>
          <p style={{ ...P, color: 'var(--color-text-secondary)' }}>
            {shop.grnNumber
              ? `BFL delivered ${units(shop.received, shop.unit)} on ${shop.grnNumber}, ${new Date(shop.deliveredAt!).toLocaleDateString('en-GB', { weekday: 'long' })}.`
              : 'BFL has no recent delivery of this to your shop, so there is nothing to claim against. Count it anyway.'}
            {item ? ` Live stock says you have ${units(Math.round(item.currentStock * 10) / 10, shop.unit)}.` : ''}
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label htmlFor="rck-qty" style={LABEL}>{shop.unit[0].toUpperCase() + shop.unit.slice(1)} from batch {recall.batch}</label>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 0, alignSelf: 'flex-start' }}>
              <button type="button" aria-label="One fewer" onClick={() => setFound((n) => Math.max(0, n - 1))} style={STEPPER_BTN}><Minus size={16} aria-hidden /></button>
              <input
                id="rck-qty"
                inputMode="numeric"
                value={found}
                onChange={(e) => setFound(Math.max(0, Number.parseInt(e.target.value, 10) || 0))}
                style={STEPPER_INPUT}
              />
              <button type="button" aria-label="One more" onClick={() => setFound((n) => n + 1)} style={STEPPER_BTN}><Plus size={16} aria-hidden /></button>
            </div>
          </div>

          {found > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={LABEL}>Photo of a batch label</span>
              <span style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>BFL needs this to credit the recall</span>
              <PhotoPicker photo={photo} of="the batch label" onChange={setPhoto} />
            </div>
          )}

          {found > 0 && (
            <p style={{ ...P, fontWeight: 600 }}>
              {units(found, shop.unit)} {found === 1 ? 'comes' : 'come'} out of stock{shop.grnNumber ? `, and a recall credit of ${gbp(found * shop.price)} goes straight to BFL` : ''}.
            </p>
          )}
          {tried && needPhoto && <p role="alert" style={{ margin: 0, fontSize: 13, fontWeight: 600, color: 'var(--color-error)' }}>Add a photo of a batch label first.</p>}

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" onClick={() => send(found)} disabled={found === 0} style={{ ...BTN_PRIMARY, opacity: found === 0 ? 0.45 : 1 }}>
              {found > 0 ? `Send: ${units(found, shop.unit)} set aside` : 'Send the count'}
            </button>
            <button type="button" onClick={() => send(0)} style={BTN}>None found</button>
          </div>
          <p style={{ margin: 0, fontSize: 12, color: 'var(--color-text-secondary)' }}>Sent as {me.name}.</p>
        </section>
      )}
    </div>
  );
}

const CSS = `.rck button:focus-visible, .rck a:focus-visible, .rck input:focus-visible { outline: 2px solid var(--color-accent-active); outline-offset: 2px; }`;

const NAVY = '#001C35';
const BODY: CSSProperties = { width: '100%', maxWidth: 720, margin: '0 auto', padding: '20px 16px 64px', display: 'flex', flexDirection: 'column', gap: 14, boxSizing: 'border-box', fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)' };
const BACK: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)', textDecoration: 'none', alignSelf: 'flex-start' };
const HERO: CSSProperties = { background: NAVY, color: '#fff', borderRadius: 20, padding: '18px 20px' };
const TAG: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 5, background: '#FF5C7A', color: NAVY, borderRadius: 100, padding: '3px 10px', fontWeight: 700 };
const STEP: CSSProperties = { display: 'flex', gap: 10, alignItems: 'center', padding: '8px 0', borderTop: '1px solid rgba(255,255,255,0.18)', fontSize: 14 };
const NUM: CSSProperties = { width: 22, height: 22, flex: 'none', borderRadius: '50%', border: '1.5px solid #fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700 };
const CARD: CSSProperties = { background: '#ffffff', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border-subtle)', borderRadius: 12, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 };
const H2: CSSProperties = { margin: 0, fontSize: 16, fontWeight: 700 };
const P: CSSProperties = { margin: 0, fontSize: 14, lineHeight: 1.5 };
const LABEL: CSSProperties = { fontSize: 14, fontWeight: 700 };
const NOTE: CSSProperties = { margin: 0, padding: '10px 14px', borderRadius: 10, borderWidth: 1, borderStyle: 'solid', fontSize: 13, lineHeight: 1.45 };
const NOTE_GOOD: CSSProperties = { background: 'var(--color-success-light)', borderColor: 'var(--color-success-border)' };
const STEPPER_BTN: CSSProperties = { width: 44, height: 44, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', background: '#fff', color: 'var(--color-text-primary)', cursor: 'pointer' };
const STEPPER_INPUT: CSSProperties = { width: 64, height: 44, boxSizing: 'border-box', textAlign: 'center', borderWidth: '1px 0', borderStyle: 'solid', borderColor: 'var(--color-border)', font: 'inherit', fontSize: 16, fontWeight: 700 };
const BTN: CSSProperties = { height: 44, padding: '0 18px', borderRadius: 10, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', background: '#fff', color: 'var(--color-text-primary)', font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer' };
const BTN_PRIMARY: CSSProperties = { ...BTN, background: 'var(--color-accent-active)', borderColor: 'var(--color-accent-active)', color: '#fff' };
