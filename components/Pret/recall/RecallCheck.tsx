'use client';

import { useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowLeft, CheckCircle2 } from 'lucide-react';
import NumberStepper from '@/components/Pret/NumberStepper';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import { personFor } from '@/components/Pret/people';
import { PhotoPicker } from '@/components/Receiving/ClaimSheet';
import type { ClaimPhoto } from '@/components/Receiving/claims';
import { hm, useLiveEdits, useNow } from '@/components/Stock/live/liveStock';
import { briefOf, fromLot, hasRecipes, isRepack, kindOf, linesValue, lotOf, recallLines, shopState, stockOf, submitRecallCheck, usedWith, useRecalls, type Recall, type RecallShop } from './recallStore';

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
  const [made, setMade] = useState<Record<string, number>>({});
  const [photos, setPhotos] = useState<Record<string, ClaimPhoto>>({});
  const [tried, setTried] = useState(false);
  const item = stockOf(shop.siteId, recall.productId, edits);
  const state = shopState(recall, shop, now);
  const me = personFor(shop.siteId);
  const product = !!recall.productId;
  const recipes = hasRecipes(recall);
  const kind = kindOf(recall.productId);
  const used = usedWith(kind);
  const repack = isRepack(recall);
  const redo = kind === 'label' ? 'relabel' : 'repack';
  const lines = recallLines(recall, shop, found, made);
  const offShelf = lines.filter((l) => l.key !== 'on-hand').reduce((n, l) => n + l.qty, 0);
  const value = linesValue(lines);
  const any = lines.length > 0;
  const unphotographed = lines.filter((l) => !photos[l.key]).map((l) => l.name);
  const problem = !any
    ? 'Count what you took away first, or press None found.'
    : unphotographed.length
      ? `Add a photo of the label for ${unphotographed.length > 2 ? `${unphotographed.slice(0, -1).join(', ')} and ${unphotographed.at(-1)}` : unphotographed.join(' and ')}.`
      : null;
  const photoFor = (key: string, name: string) => (
    <div style={{ ...FIELD, gap: 6 }}>
      <span style={{ ...LABEL, fontSize: 14 }}>
        Photo of the label<span aria-hidden style={{ color: 'var(--color-error)' }}> *</span><span className="sr-only">, required</span>
      </span>
      <PhotoPicker photo={photos[key]} of={`the ${name} label`} onChange={(p) => setPhotos((prev) => { const next = { ...prev }; if (p) next[key] = p; else delete next[key]; return next; })} />
    </div>
  );
  const lineKey = (name: string) => lines.find((l) => l.name === name)?.key;

  const send = (none?: boolean) => {
    setTried(true);
    if (none) submitRecallCheck(recall.id, shop.siteId, 0);
    else if (!problem) submitRecallCheck(recall.id, shop.siteId, found, Object.fromEntries(lines.map((l) => [l.key, photos[l.key]])), made);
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
          {product
            ? `Stop using ${recall.product}, ${lotOf(recall)}${recipes ? `, and ${repack ? `${redo} ` : ''}anything ${used}` : ''}`
            : `Take ${recall.product} off the shelf, ${lotOf(recall)}`}
        </h1>
        <p style={{ margin: '6px 0 0', fontSize: 14, lineHeight: 1.5 }}>{recall.why}</p>
        <ol style={{ margin: '12px 0 0', padding: 0, listStyle: 'none' }}>
          {briefOf(recall).steps.map((s, k) => (
            <li key={k} style={STEP}>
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
          {(product || !shop.made) && (
            <p style={P}>
              {shop.found
                ? `${shop.doneBy?.split(' ')[0]} set aside ${units(shop.found, shop.unit)} ${fromLot(recall)}${recall.packagingAction === 'collect' ? ' for BFL to collect' : ''}. ${shop.found === 1 ? 'It' : 'They'} came out of stock straight away.`
                : shop.made ? `${shop.doneBy?.split(' ')[0]} found no ${recall.product} on hand.` : `${shop.doneBy?.split(' ')[0]} found none ${fromLot(recall)}.`}
            </p>
          )}
          {shop.made && (
            <p style={P}>
              {repack ? `${redo === 'relabel' ? 'Relabelled' : 'Repacked'}, still on sale` : 'Off the shelf, logged as recall, not waste'}: {Object.entries(shop.made).map(([name, n]) => `${n} ${name}`).join(', ')}.
            </p>
          )}
          {!!shop.cnRefs?.length && (
            <p style={P}>
              {shop.cnRefs.length === 1 ? 'Recall credit' : 'Recall credits'} <strong>{shop.cnRefs.join(', ')}</strong> went to BFL for {gbp(shop.credited ?? 0)}
              {recall.ref ? `, under recall ${recall.ref}` : ''}, code V (to confirm).
            </p>
          )}
          <p style={{ ...P, color: 'var(--color-text-secondary)' }}>{recall.raisedBy.split(' ')[0]} can see you&apos;ve finished.</p>
        </section>
      ) : (
        <section aria-labelledby="rck-count" style={{ ...CARD, gap: 20 }}>
          <h2 id="rck-count" style={H2}>What you found</h2>

          {product && (
            <div style={FIELD}>
              <Count
                id="rck-qty"
                label={`${shop.unit[0].toUpperCase() + shop.unit.slice(1)} ${fromLot(recall)}`}
                one={`${shop.unit.replace(/s$/, '')} ${fromLot(recall)}`}
                hint={item ? `Live stock says ${Math.round(item.currentStock * 10) / 10}` : undefined}
                value={found}
                onChange={setFound}
              />
              {found > 0 && photoFor('on-hand', recall.product)}
            </div>
          )}

          {recipes && (
            <div style={FIELD}>
              <div>
                <h3 style={LABEL}>{!product ? 'On the shelf' : repack ? `${used[0].toUpperCase()}${used.slice(1)}, to ${redo}` : `${used[0].toUpperCase()}${used.slice(1)}, on the shelf`}</h3>
                {product && <p style={HINT}>If you can’t tell which {recall.batch ? 'batch' : 'use-by date'} {kind === 'food' ? 'went in' : kind === 'label' ? 'the label is from' : 'it’s packed in'}, count it anyway.</p>}
              </div>
              {(recall.madeWith ?? []).map((m, i) => {
                const key = lineKey(m.name);
                return (
                  <div key={m.name} style={FIELD}>
                    <Count
                      id={`rck-made-${i}`}
                      label={m.name}
                      value={made[m.name] ?? 0}
                      onChange={(n) => setMade((prev) => ({ ...prev, [m.name]: n }))}
                      small
                    />
                    {key && photoFor(key, m.name)}
                  </div>
                );
              })}
            </div>
          )}

          <div style={{ ...FIELD, gap: 12, paddingTop: 16, borderTop: '1px solid var(--color-border-subtle)' }}>
            {any && (
              <p style={P} aria-live="polite">
                {[
                  found > 0 ? `${units(found, shop.unit)} ${found === 1 ? 'comes' : 'come'} out of stock` : product && recipes ? `No ${recall.product} on hand` : '',
                  offShelf > 0
                    ? repack
                      ? `${units(offShelf, 'items')} to ${redo}, ${offShelf === 1 ? 'it stays' : 'they stay'} on sale`
                      : `${units(offShelf, 'items')} ${offShelf === 1 ? 'comes' : 'come'} off the shelf, logged as recall, not waste`
                    : '',
                ].filter(Boolean).join('. ')}.
                {value > 0 && ` A ${gbp(value)} recall credit goes to BFL${offShelf > 0 && !repack ? ', with what came off the shelf at its full recipe cost' : ''}.`}
              </p>
            )}
            {tried && problem && <p role="alert" style={{ margin: 0, fontSize: 13, fontWeight: 600, color: 'var(--color-error)' }}>{problem}</p>}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" onClick={() => send()} style={BTN_PRIMARY}>
                {!any ? 'Send the count' : recipes && value > 0 ? `Send: ${gbp(value)} to claim` : found > 0 && !recipes ? `Send: ${units(found, shop.unit)} set aside` : 'Send the count'}
              </button>
              <button type="button" onClick={() => send(true)} style={BTN}>None found</button>
            </div>
            <p style={HINT}>Sent as {me.name}.</p>
          </div>
        </section>
      )}
    </div>
  );
}

function Count({ id, label, one = label, hint, value, onChange, small }: {
  id: string; label: string; one?: string; hint?: string; value: number; onChange: (n: number) => void; small?: boolean;
}) {
  return (
    <div style={FIELD}>
      <div>
        <label htmlFor={id} style={small ? { ...LABEL, fontSize: 14 } : LABEL}>{label}</label>
        {hint && <p style={HINT}>{hint}</p>}
      </div>
      <div style={{ alignSelf: 'flex-start' }}>
        <NumberStepper id={id} name={one} value={value} onChange={onChange} />
      </div>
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
const H2: CSSProperties = { margin: 0, fontSize: 18, fontWeight: 700 };
const P: CSSProperties = { margin: 0, fontSize: 14, lineHeight: 1.5 };
const LABEL: CSSProperties = { display: 'block', margin: 0, fontSize: 15, fontWeight: 700 };
const HINT: CSSProperties = { margin: '2px 0 0', fontSize: 13, color: 'var(--color-text-secondary)' };
const FIELD: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8 };
const NOTE: CSSProperties = { margin: 0, padding: '10px 14px', borderRadius: 10, borderWidth: 1, borderStyle: 'solid', fontSize: 13, lineHeight: 1.45 };
const NOTE_GOOD: CSSProperties = { background: 'var(--color-success-light)', borderColor: 'var(--color-success-border)' };
const BTN: CSSProperties = { height: 44, padding: '0 18px', borderRadius: 10, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', background: '#fff', color: 'var(--color-text-primary)', font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer' };
const BTN_PRIMARY: CSSProperties = { ...BTN, background: 'var(--color-accent-active)', borderColor: 'var(--color-accent-active)', color: '#fff' };
