'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import * as ui from '@/components/Pret/supportCentreUi';
import { reasonById } from '@/components/Receiving/claims';
import ClaimDrawer, { StatusChip, statusLabelOf } from '@/components/Receiving/pret/ClaimDrawer';
import { bulkAccept, isOpen, needsPret, PRET_SHOPS, shopNameOf, useAllClaims } from '@/components/Receiving/pret/bflClaims';
import { countedText, creditValue, statusOf, useDeliveryNow, type DeliveryCredit } from '@/components/Receiving/pret/bflDeliveries';
import { AGE_WARN_DAYS, BFL_TARGET_DAYS, shortDay, STATUS, workingDaysBetween, type CreditStatus } from '@/components/Receiving/pret/bflRules';

/** Screens 9 and 10: every BFL claim across the estate, for the Support Centre to follow, change and settle. */

type View = 'open' | 'needs-pret' | 'five' | 'investigating' | 'old' | 'all';

const VIEWS: { id: View; label: string; test: (c: DeliveryCredit, age: number) => boolean }[] = [
  { id: 'open', label: 'Open', test: (c) => isOpen(c) },
  { id: 'needs-pret', label: 'Needs Pret', test: (c) => needsPret(c) },
  { id: 'five', label: '5+ items', test: (c) => c.qty >= 5 },
  { id: 'investigating', label: 'Investigating', test: (c) => !c.override && c.status === 'investigating' },
  { id: 'old', label: `Over ${BFL_TARGET_DAYS} working days`, test: (c, age) => isOpen(c) && age > BFL_TARGET_DAYS },
  { id: 'all', label: 'Everything', test: () => true },
];

const RECOUNT_NOTE = 'Warehouse recount found surplus';
const gbp = (n: number) => `£${n.toFixed(2)}`;
const SHOP_ROUTES = new Set(['door', 'special', 'recall', undefined]);

/** The day of the delivery a claim is on, from its id: fixtures carry the day number, door receipts a timestamp. */
function deliveredOn(c: DeliveryCredit): Date {
  const n = Number(c.deliveryId.match(/-(\d+)$/)?.[1]);
  if (!n) return new Date(c.at);
  return new Date(n < 1e6 ? n * 86_400_000 : n);
}

export default function SupportCredits() {
  const all = useAllClaims();
  const now = useDeliveryNow();
  const [view, setView] = useState<View>('needs-pret');
  const [shop, setShop] = useState('');
  const [status, setStatus] = useState<CreditStatus | ''>('');
  const [reason, setReason] = useState('');
  const [minAge, setMinAge] = useState(0);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [drawer, setDrawer] = useState<string | null>(null);
  const [recount, setRecount] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  const claims = useMemo(() => (all ?? []).filter((c) => SHOP_ROUTES.has(c.route)), [all]);
  if (!all || !now) return null;

  const ageOf = (c: DeliveryCredit) => workingDaysBetween(new Date(c.at), now);
  const inView = (v: View) => claims.filter((c) => VIEWS.find((x) => x.id === v)!.test(c, ageOf(c)));
  const shown = inView(view).filter((c) =>
    (!shop || c.siteId === shop)
    && (!status || statusOf(c) === status)
    && (!reason || c.reason === reason)
    && ageOf(c) >= minAge,
  );
  const open = claims.filter(isOpen);
  const reasons = [...new Set(claims.map((c) => c.reason))];
  const selected = shown.filter((c) => picked.has(c.id));
  const toggle = (id: string) => setPicked((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const allPicked = shown.length > 0 && shown.every((c) => picked.has(c.id));

  const accept = (list: DeliveryCredit[], note: string) => {
    bulkAccept(list, note);
    setPicked(new Set());
    setDone(`${list.length === 1 ? '1 claim' : `${list.length} claims`} changed to accepted: ${note.toLowerCase()}. BFL's response stays on each.`);
  };

  return (
    <div style={ui.page}>
      <div>
        <h1 style={ui.h1}>Credits</h1>
        <p style={ui.lede}>Every BFL claim from every shop. BFL aims to resolve each within {BFL_TARGET_DAYS} working days. Ages turn amber at {AGE_WARN_DAYS} and red past {BFL_TARGET_DAYS}.</p>
      </div>

      <dl style={HEADLINE}>
        <Cell label="Open" value={String(open.length)} note={gbp(open.reduce((s, c) => s + creditValue(c), 0))} />
        <Cell label="Needs Pret" value={String(claims.filter(needsPret).length)} note="Escalations and look-again requests" />
        <Cell label="Investigating" value={String(claims.filter((c) => !c.override && c.status === 'investigating').length)} />
        <Cell label={`Over ${BFL_TARGET_DAYS} working days`} value={String(open.filter((c) => ageOf(c) > BFL_TARGET_DAYS).length)} />
      </dl>

      {done && <p role="status" style={{ ...NOTE, background: 'var(--color-success-light)', borderColor: 'var(--color-success-border)' }}>{done}</p>}

      <section style={ui.card} aria-label="Claims">
        <div role="group" aria-label="Saved views" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {VIEWS.map((v) => (
            <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => { setView(v.id); setPicked(new Set()); }} style={{ ...SEG, ...(view === v.id ? SEG_ON : null) }}>
              {v.label} <span style={{ opacity: 0.75 }}>{inView(v.id).length}</span>
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <Filter label="Shop" value={shop} onChange={setShop} options={[['', 'All shops'], ...PRET_SHOPS.map((s) => [s.id, s.name] as [string, string])]} />
          <Filter label="Status" value={status} onChange={(v) => setStatus(v as CreditStatus | '')} options={[['', 'Any status'], ...(Object.keys(STATUS) as CreditStatus[]).map((s) => [s, STATUS[s].label] as [string, string])]} />
          <Filter label="Reason" value={reason} onChange={setReason} options={[['', 'Any reason'], ...reasons.map((r) => [r, reasonById(r).label] as [string, string])]} />
          <Filter label="Age" value={String(minAge)} onChange={(v) => setMinAge(Number(v))} options={[['0', 'Any age'], [String(AGE_WARN_DAYS), `${AGE_WARN_DAYS}+ working days`], [String(BFL_TARGET_DAYS + 1), `Over ${BFL_TARGET_DAYS} working days`]]} />
          <span style={{ flex: 1 }} />
          <button type="button" onClick={() => setRecount(true)} style={ui.ghostBtn}>Warehouse recount</button>
        </div>

        {selected.length > 0 && (
          <div role="region" aria-label="Selected claims" style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '10px 12px', borderRadius: 10, background: 'var(--color-bg-hover)' }}>
            <strong style={{ fontSize: 13 }}>{selected.length} selected</strong>
            <button type="button" onClick={() => accept(selected, RECOUNT_NOTE)} style={ui.primaryBtn}>Accept: {RECOUNT_NOTE.toLowerCase()}</button>
            <button type="button" onClick={() => setPicked(new Set())} style={ui.ghostBtn}>Clear</button>
          </div>
        )}

        {shown.length === 0 ? (
          <p style={{ ...ui.muted, fontSize: 13, padding: '16px 0', textAlign: 'center' }}>No claims match.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ ...ui.table, minWidth: 900 }}>
              <thead>
                <tr>
                  <th style={ui.th}>
                    <input type="checkbox" aria-label="Select every claim shown" checked={allPicked} onChange={() => setPicked(allPicked ? new Set() : new Set(shown.map((c) => c.id)))} style={CHECK} />
                  </th>
                  <th style={ui.th}>Shop</th>
                  <th style={ui.th}>Delivered</th>
                  <th style={ui.th}>Product</th>
                  <th style={ui.th}>Reason</th>
                  <th style={ui.thNum}>Value</th>
                  <th style={ui.th}>Status</th>
                  <th style={ui.thNum}>Age</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((c) => {
                  const age = ageOf(c);
                  return (
                    <tr key={c.id}>
                      <td style={ui.td}><input type="checkbox" aria-label={`Select ${c.lineName} at ${shopNameOf(c.siteId)}`} checked={picked.has(c.id)} onChange={() => toggle(c.id)} style={CHECK} /></td>
                      <td style={ui.td}>{shopNameOf(c.siteId)}</td>
                      <td style={{ ...ui.td, whiteSpace: 'nowrap' }}>{shortDay(deliveredOn(c))}</td>
                      <td style={ui.td}>
                        <button type="button" onClick={() => setDrawer(c.id)} aria-label={`Open the claim: ${c.lineName}, ${statusLabelOf(c)}`} style={{ ...ui.textBtn, color: 'var(--color-text-primary)', whiteSpace: 'normal', textAlign: 'left', padding: 0, margin: 0, minHeight: 40 }}>
                          {c.lineName}
                        </button>
                        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{countedText(c)}{c.lookAgain && !c.override ? ' · shop asked to look again' : ''}{c.flag ? ' · flagged' : ''}</div>
                      </td>
                      <td style={ui.td}>{reasonById(c.reason).label}{c.code ? `, ${c.code}` : ''}</td>
                      <td style={ui.tdNum}>{gbp(creditValue(c))}</td>
                      <td style={ui.td}><StatusChip c={c} onOpen={() => setDrawer(c.id)} /></td>
                      <td style={ui.tdNum}>
                        <span style={ui.pill(!isOpen(c) ? 'neutral' : age > BFL_TARGET_DAYS ? 'bad' : age >= AGE_WARN_DAYS ? 'warn' : 'neutral')}>{age} {age === 1 ? 'day' : 'days'}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {drawer && <ClaimDrawer id={drawer} view="pret" onClose={() => setDrawer(null)} />}
      {recount && <Recount claims={claims.filter((c) => isOpen(c) && (c.reason === 'short' || c.reason === 'missing'))} now={now} onClose={() => setRecount(false)} onAccept={(list) => { accept(list, RECOUNT_NOTE); setRecount(false); }} />}
    </div>
  );
}

/** S24: pick a product, dates and shops, and accept every open claim that matches. */
function Recount({ claims, now, onClose, onAccept }: { claims: DeliveryCredit[]; now: Date; onClose: () => void; onAccept: (list: DeliveryCredit[]) => void }) {
  const products = [...new Set(claims.map((c) => c.lineName))].sort();
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const [product, setProduct] = useState(products[0] ?? '');
  const [from, setFrom] = useState(iso(new Date(now.getTime() - 14 * 86_400_000)));
  const [to, setTo] = useState(iso(now));
  const [shops, setShops] = useState<Set<string>>(new Set(PRET_SHOPS.map((s) => s.id)));
  const match = claims.filter((c) => c.lineName === product && shops.has(c.siteId) && iso(deliveredOn(c)) >= from && iso(deliveredOn(c)) <= to);

  return createPortal(
    <div role="presentation" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} style={OVERLAY}>
      <div role="dialog" aria-modal aria-labelledby="recount-title" style={SHEET}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <h2 id="recount-title" style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Warehouse recount</h2>
            <p style={{ ...ui.muted, fontSize: 13, marginTop: 4 }}>BFL recounted its stock and found surplus, so the shops&apos; short and missing claims stand. Accept them all at once. BFL&apos;s response stays on each claim.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" style={ICON_BTN}><X size={18} aria-hidden /></button>
        </div>
        {products.length === 0 ? (
          <p style={{ margin: 0, fontSize: 14 }}>No open short or missing claims.</p>
        ) : (
          <>
            <Filter label="Product" value={product} onChange={setProduct} options={products.map((p) => [p, p] as [string, string])} />
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <label style={ui.field}><span style={ui.fieldLabel}>Delivered from</span><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} style={{ ...ui.input, minHeight: 40 }} /></label>
              <label style={ui.field}><span style={ui.fieldLabel}>to</span><input type="date" value={to} onChange={(e) => setTo(e.target.value)} style={{ ...ui.input, minHeight: 40 }} /></label>
            </div>
            <fieldset style={{ border: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <legend style={{ ...ui.fieldLabel, marginBottom: 4 }}>Shops</legend>
              {PRET_SHOPS.map((s) => (
                <label key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 36, fontSize: 13.5 }}>
                  <input type="checkbox" checked={shops.has(s.id)} onChange={() => setShops((prev) => { const next = new Set(prev); if (next.has(s.id)) next.delete(s.id); else next.add(s.id); return next; })} style={CHECK} />
                  {s.name}
                </label>
              ))}
            </fieldset>
            <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>{match.length === 1 ? '1 open claim matches.' : `${match.length} open claims match.`}</p>
          </>
        )}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" onClick={onClose} style={ui.ghostBtn}>Cancel</button>
          <button type="button" disabled={!match.length} onClick={() => onAccept(match)} style={{ ...ui.primaryBtn, opacity: match.length ? 1 : 0.45 }}>Accept {match.length || ''}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function Filter({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <label style={ui.field}>
      <span style={ui.fieldLabel}>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} style={{ ...ui.input, minHeight: 40 }}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

function Cell({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div style={{ background: '#ffffff', padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 4 }}>
      <dt style={{ ...ui.muted, fontSize: 13 }}>{label}</dt>
      <dd style={{ margin: 0, fontSize: 22, fontWeight: 700, lineHeight: 1.2, fontVariantNumeric: 'tabular-nums' }}>{value}</dd>
      {note && <dd style={{ ...ui.muted, margin: 0, fontSize: 13 }}>{note}</dd>}
    </div>
  );
}

const HEADLINE: CSSProperties = { ...ui.card, padding: 0, margin: 0, overflow: 'hidden', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 1, background: 'var(--color-border-subtle)' };
const NOTE: CSSProperties = { margin: 0, padding: '10px 14px', borderRadius: 10, borderWidth: 1, borderStyle: 'solid', fontSize: 13.5 };
const SEG: CSSProperties = { ...ui.ghostBtn, border: undefined, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', minHeight: 40, borderRadius: 999 };
const SEG_ON: CSSProperties = { background: 'var(--color-accent-active)', borderColor: 'var(--color-accent-active)', color: '#fff' };
const CHECK: CSSProperties = { width: 18, height: 18 };
const OVERLAY: CSSProperties = { position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, background: 'rgba(0,0,0,0.4)' };
const SHEET: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 14, width: '100%', maxWidth: 480, maxHeight: 'calc(100dvh - 32px)', overflowY: 'auto', boxSizing: 'border-box', padding: '20px 22px', borderRadius: 14, background: '#fff', boxShadow: '0 12px 40px rgba(0,0,0,0.15)', fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)' };
const ICON_BTN: CSSProperties = { display: 'grid', placeItems: 'center', width: 40, height: 40, flexShrink: 0, padding: 0, border: 'none', borderRadius: 100, background: 'none', color: 'var(--color-text-secondary)', cursor: 'pointer' };
