'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import { RECALL } from '@/components/Pret/dayplan/planner';
import { hm, useNow } from '@/components/Stock/live/liveStock';
import {
  bflProducts,
  clearRecalls,
  isLive,
  liftRecall,
  liveRecallOf,
  raiseRecall,
  recallCandidates,
  shopState,
  submitRecallCheck,
  useRecalls,
  RECALL_DUE_MINUTES,
  type Recall,
} from './recallStore';

const units = (n: number, unit: string) => `${n} ${n === 1 ? unit.replace(/s$/, '') : unit}`;
const gbp = (n: number) => `£${n.toFixed(2)}`;
const at = (iso: string) => hm(new Date(iso));
const dayOf = (iso: string, now: Date) => {
  const d = new Date(iso);
  return d.toDateString() === now.toDateString() ? "this morning's delivery" : `${d.toLocaleDateString('en-GB', { weekday: 'long' })}'s delivery`;
};

/** Live recalls, top of the Support Centre Tasks page, so Leah sees which shops still owe a count. */
export function LiveRecalls() {
  const now = useNow();
  const [recalls] = useRecalls();
  const live = recalls.filter(isLive);
  if (!now || live.length === 0) return null;

  return (
    <div className="rdk" style={BODY}>
      <style>{CSS}</style>
      {live.length > 1 && (
        <p role="status" style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>
          {live.length} recalls live, {live.reduce((n, r) => n + r.shops.filter((s) => !s.doneAt).length, 0)} shop checks still to come in.
        </p>
      )}
      {live.map((r) => <LiveRecall key={r.id} recall={r} now={now} />)}
    </div>
  );
}

/** The recall form inside Send a task: pick the BFL product and batch, Edify ticks the shops that got it. */
export function RecallForm({ onDone }: { onDone: () => void }) {
  const now = useNow();
  const [recalls] = useRecalls();
  if (!now) return null;
  return (
    <div className="rdk" style={BODY}>
      <style>{CSS}</style>
      <RaiseRecall now={now} recalls={recalls} onCancel={onDone} onSent={onDone} />
    </div>
  );
}

/** Recalls BFL has given the all-clear on, with what was found and credited. */
export function LiftedRecalls() {
  const [recalls] = useRecalls();
  const past = recalls.filter((r) => !isLive(r));
  if (recalls.length === 0) return null;

  return (
    <div className="rdk" style={BODY}>
      <style>{CSS}</style>
      {past.length > 0 && (
        <section aria-labelledby="rdk-past" style={CARD}>
          <h2 id="rdk-past" style={H2}>Lifted recalls</h2>
          <ul style={LIST}>
            {past.map((r) => {
              const found = r.shops.reduce((n, s) => n + (s.found ?? 0), 0);
              const value = r.shops.reduce((n, s) => n + (s.cnRef ? (s.found ?? 0) * s.price : 0), 0);
              return (
                <li key={r.id} style={ROW}>
                  <div style={{ flex: '1 1 260px', minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{r.product}, batch {r.batch}</div>
                    <div style={SUB}>Raised {at(r.raisedAt)}, lifted {at(r.liftedAt!)} by {r.liftedBy?.split(' ')[0]}</div>
                  </div>
                  <span style={SUB}>{units(found, r.shops[0]?.unit ?? 'units')} found · {gbp(value)} credited</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button type="button" onClick={clearRecalls} style={LINK_BTN}>Demo: clear all recalls</button>
      </div>
    </div>
  );
}

function RaiseRecall({ now, recalls, onCancel, onSent }: { now: Date; recalls: Recall[]; onCancel: () => void; onSent: () => void }) {
  const products = useMemo(() => bflProducts(now), [now]);
  const demoLive = !!liveRecallOf(recalls, RECALL.productId, RECALL.batch);
  const [productId, setProductId] = useState(RECALL.productId);
  const [batch, setBatch] = useState(demoLive ? '' : RECALL.batch);
  const [why, setWhy] = useState(demoLive ? '' : RECALL.why);
  const [block, setBlock] = useState(true);
  const candidates = useMemo(() => recallCandidates(productId, now), [productId, now]);
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const chosen = picked ?? new Set(candidates.filter((c) => c.delivery).map((c) => c.siteId));
  const [tried, setTried] = useState(false);
  const product = products.find((p) => p.productId === productId)?.name ?? '';
  const already = batch.trim() ? liveRecallOf(recalls, productId, batch) : undefined;
  const problem = !batch.trim()
    ? 'Add the batch code from BFL’s notice.'
    : already
      ? `${already.product} batch ${already.batch} is already recalled, sent at ${at(already.raisedAt)}.`
      : chosen.size === 0
        ? 'Pick at least one shop.'
        : null;

  const toggle = (id: string) => {
    const next = new Set(chosen);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPicked(next);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="rdk-grid">
        <label style={FIELD}>
          <span style={LABEL}>BFL product</span>
          <select value={productId} onChange={(e) => { setProductId(e.target.value); setPicked(null); }} style={INPUT}>
            {products.map((p) => <option key={p.productId} value={p.productId}>{p.name}</option>)}
          </select>
        </label>
        <label style={FIELD}>
          <span style={LABEL}>Batch code</span>
          <input value={batch} onChange={(e) => setBatch(e.target.value)} placeholder="From BFL's notice" style={INPUT} />
        </label>
      </div>
      <label style={FIELD}>
        <span style={LABEL}>What shops need to know</span>
        <textarea value={why} onChange={(e) => setWhy(e.target.value)} rows={3} style={{ ...INPUT, height: 'auto', padding: '10px 12px', resize: 'vertical' }} />
      </label>

      <fieldset style={{ border: 0, margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <legend style={{ ...LABEL, padding: 0, marginBottom: 2 }}>Shops</legend>
        <span style={SUB}>Edify ticked the shops BFL delivered {product.replace(/\s*\(.*\)$/, '')} to in the last three days.</span>
        <ul style={{ ...LIST, borderTop: '1px solid var(--color-border-subtle)' }}>
          {candidates.map((c) => (
            <li key={c.siteId}>
              <label style={{ ...ROW, cursor: 'pointer' }}>
                <input type="checkbox" checked={chosen.has(c.siteId)} onChange={() => toggle(c.siteId)} style={{ width: 18, height: 18 }} />
                <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>{c.siteName}</div>
                  <div style={SUB}>
                    {c.delivery && c.line
                      ? `${units(c.line.received * c.line.packSize, c.line.stockUnit)} on ${dayOf(c.delivery.acceptedAt, now)}, ${c.delivery.grnNumber}`
                      : 'No delivery of it in the last three days'}
                  </div>
                </div>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 14, cursor: 'pointer' }}>
        <input type="checkbox" checked={block} onChange={(e) => setBlock(e.target.checked)} style={{ width: 18, height: 18, marginTop: 1 }} />
        <span>
          <strong>Stop every shop ordering it</strong>
          <span style={{ display: 'block', ...SUB }}>Until you lift the recall. Baskets show it as recalled.</span>
        </span>
      </label>

      {tried && problem && <p role="alert" style={{ margin: 0, fontSize: 13, fontWeight: 600, color: 'var(--color-error)' }}>{problem}</p>}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <button
          type="button"
          style={BTN_PRIMARY}
          onClick={() => {
            setTried(true);
            if (problem) return;
            raiseRecall({ productId, batch, why, siteIds: [...chosen], blockOrdering: block, now: new Date() });
            onSent();
          }}
        >
          Send recall to {chosen.size} {chosen.size === 1 ? 'shop' : 'shops'}
        </button>
        <button type="button" style={BTN} onClick={onCancel}>Cancel</button>
        <span style={SUB}>It goes to the top of each shop&apos;s day plan, due in {RECALL_DUE_MINUTES} minutes.</span>
      </div>
    </div>
  );
}

function LiveRecall({ recall, now }: { recall: Recall; now: Date }) {
  const states = recall.shops.map((s) => ({ shop: s, state: shopState(recall, s, now) }));
  const done = states.filter((s) => s.state === 'done');
  const late = states.filter((s) => s.state === 'late');
  const found = recall.shops.reduce((n, s) => n + (s.found ?? 0), 0);
  const credited = recall.shops.reduce((n, s) => n + (s.cnRef ? (s.found ?? 0) * s.price : 0), 0);
  const unit = recall.shops[0]?.unit ?? 'units';
  const { activeSiteId } = useActiveSite();
  const others = states.filter((s) => s.state !== 'done' && s.shop.siteId !== activeSiteId);

  return (
    <section aria-labelledby={`rdk-${recall.id}`} style={{ ...CARD, gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ ...PILL, ...PILL_BAD }}><AlertTriangle size={12} aria-hidden /> Recall live</span>
            {recall.blockOrdering && <span style={{ ...PILL, ...PILL_MUTED }}>Ordering blocked</span>}
          </div>
          <h2 id={`rdk-${recall.id}`} style={{ ...H2, fontSize: 18, marginTop: 8 }}>{recall.product}, batch {recall.batch}</h2>
          <p style={{ ...SUB, marginTop: 2 }}>Sent by {recall.raisedBy} at {at(recall.raisedAt)} · due by {at(recall.dueAt)}</p>
        </div>
        <button type="button" style={BTN} onClick={() => liftRecall(recall.id)}>Lift recall</button>
      </div>

      <div className="rdk-facts">
        <Fact label="Shops done" value={`${done.length} of ${recall.shops.length}`} />
        <Fact label="Late" value={String(late.length)} bad={late.length > 0} />
        <Fact label={`${unit[0].toUpperCase()}${unit.slice(1)} found`} value={String(found)} />
        <Fact label="Credit sent to BFL" value={gbp(credited)} />
      </div>

      <ul style={{ ...LIST, borderTop: '1px solid var(--color-border-subtle)' }}>
        {states.map(({ shop, state }) => (
          <li key={shop.siteId} style={ROW}>
            <div style={{ flex: '1 1 240px', minWidth: 0 }}>
              <div style={{ fontWeight: 600 }}>{shop.siteName}</div>
              <div style={SUB}>
                {shop.grnNumber ? `${units(shop.received, shop.unit)} on ${dayOf(shop.deliveredAt!, now)}, ${shop.grnNumber}` : 'Added by hand: no delivery to claim against'}
              </div>
            </div>
            {state === 'done' ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                <span style={{ fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <CheckCircle2 size={14} aria-hidden style={{ color: 'var(--color-success)', flex: 'none' }} />
                  {shop.found ? `${units(shop.found, shop.unit)} set aside` : 'None found'} · {shop.doneBy?.split(' ')[0]}, {at(shop.doneAt!)}
                </span>
                {shop.cnRef && <span style={{ ...PILL, ...PILL_GOOD }}>{shop.cnRef}, {gbp((shop.found ?? 0) * shop.price)}</span>}
              </div>
            ) : (
              <span style={{ ...PILL, ...(state === 'late' ? PILL_BAD : PILL_WAIT) }}>
                {state === 'late' ? `Late since ${at(recall.dueAt)}` : `Waiting, due ${at(recall.dueAt)}`}
              </span>
            )}
          </li>
        ))}
      </ul>

      <p style={{ margin: 0, fontSize: 12.5, color: 'var(--color-text-secondary)' }}>
        Credits show in <Link href="/credit-notes">Credit notes</Link> as each shop finishes. Lift the recall when BFL gives the all-clear: ordering opens again and shops are told.
      </p>

      {others.length > 0 && (
        <div style={DEMO}>
          <span style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Demo, not part of the product</span>
          <button
            type="button"
            style={{ ...BTN, height: 32, fontSize: 12 }}
            onClick={() => others.forEach(({ shop }) => {
              const found = DEMO_FOUND[shop.siteId] ?? 1;
              submitRecallCheck(recall.id, shop.siteId, found, found ? DEMO_PHOTO : undefined);
            })}
          >
            The other shops send their counts
          </button>
        </div>
      )}
    </section>
  );
}

const DEMO_PHOTO = { src: 'demo', name: 'IMG_4471.jpg', takenAt: '' };
const DEMO_FOUND: Record<string, number> = { 'fitzroy-heathrow': 2, 'fitzroy-gatwick': 1, 'fitzroy-islington': 0, 'fitzroy-kings-cross': 0, 'fitzroy-espresso': 1 };

function Fact({ label, value, bad }: { label: string; value: string; bad?: boolean }) {
  return (
    <div style={{ borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border-subtle)', borderRadius: 10, padding: '10px 12px' }}>
      <div style={FACT_LABEL}>{label}</div>
      <div style={{ fontSize: 17, fontWeight: 700, marginTop: 4, color: bad ? 'var(--color-error)' : undefined }}>{value}</div>
    </div>
  );
}

const CSS = `
.rdk-grid { display: grid; grid-template-columns: 2fr 1fr; gap: 12px; }
.rdk-facts { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
.rdk button:focus-visible, .rdk a:focus-visible, .rdk input:focus-visible, .rdk select:focus-visible, .rdk textarea:focus-visible { outline: 2px solid var(--color-accent-active); outline-offset: 2px; }
@media (max-width: 700px) { .rdk-grid { grid-template-columns: 1fr; } .rdk-facts { grid-template-columns: 1fr 1fr; } }
`;

const BODY: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 14, fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)' };
const CARD: CSSProperties = { background: '#ffffff', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border-subtle)', borderRadius: 12, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 };
const H2: CSSProperties = { margin: 0, fontSize: 16, fontWeight: 700 };
const LIST: CSSProperties = { listStyle: 'none', margin: 0, padding: 0 };
const ROW: CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '10px 0', borderBottom: '1px solid var(--color-border-subtle)', fontSize: 14 };
const SUB: CSSProperties = { fontSize: 12.5, color: 'var(--color-text-secondary)' };
const FIELD: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 };
const LABEL: CSSProperties = { fontSize: 13, fontWeight: 700 };
const FACT_LABEL: CSSProperties = { fontSize: 11, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--color-text-secondary)' };
const INPUT: CSSProperties = { height: 40, padding: '0 12px', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', borderRadius: 8, background: '#fff', font: 'inherit', fontSize: 14, color: 'var(--color-text-primary)', minWidth: 0 };
const PILL: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 10px', borderRadius: 999, borderWidth: 1, borderStyle: 'solid', fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap' };
const PILL_BAD: CSSProperties = { background: 'var(--color-error-light)', borderColor: 'var(--color-error-border)', color: 'var(--color-error)' };
const PILL_WAIT: CSSProperties = { background: 'var(--color-warning-light)', borderColor: 'var(--color-warning-border)', color: 'var(--color-warning)' };
const PILL_GOOD: CSSProperties = { background: 'var(--color-success-light)', borderColor: 'var(--color-success-border)', color: 'var(--color-success)' };
const PILL_MUTED: CSSProperties = { background: 'var(--color-bg-hover)', borderColor: 'var(--color-border-subtle)', color: 'var(--color-text-secondary)' };
const BTN: CSSProperties = { height: 40, padding: '0 16px', borderRadius: 8, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', background: '#fff', color: 'var(--color-text-primary)', font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' };
const BTN_PRIMARY: CSSProperties = { ...BTN, background: 'var(--color-accent-active)', borderColor: 'var(--color-accent-active)', color: '#fff' };
const LINK_BTN: CSSProperties = { border: 0, background: 'none', padding: 4, font: 'inherit', fontSize: 12.5, fontWeight: 600, color: 'var(--color-link)', cursor: 'pointer' };
const DEMO: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', padding: '8px 12px', border: '1.5px dashed var(--color-border)', borderRadius: 10 };
