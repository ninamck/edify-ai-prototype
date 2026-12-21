'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { Count, Field, PhotoPicker } from '../ClaimSheet';
import { claimValue, type Claim, type ClaimReasonId } from '../claims';
import {
  BFL_REASONS,
  bflClaimProblem,
  bflCode,
  DOOR_REASONS,
  photosNeeded,
  shopType,
  shortLifeCheck,
  SPECIAL_REASONS,
  type SeventyFiveB,
} from './bflRules';

type Line = { id: string; name: string; unit: string; price: number };

type Props = {
  line: Line;
  /** How many arrived (at the door) or were accepted (after). The claim can't be for more. */
  arrived: number;
  claimedElsewhere: number;
  claim?: Claim;
  /** Door: a normal credit, before 11:00. Special: after the delivery was accepted. */
  mode: 'door' | 'special';
  siteId: string;
  deliveredOn: Date;
  /** A live 75B that allows short life credits on this product. */
  allowance?: SeventyFiveB;
  onSave: (claim: Claim) => void;
  onClose: () => void;
  saveLabel?: string;
};

const gbp = (n: number) => `£${n.toFixed(2)}`;
const FRANCHISE_BLOCK = 'Franchise shops can claim special credits for recalls and quality only.';

/** Pret's claim to BFL: every reason asks for exactly the evidence BFL needs, so nothing comes back as Insufficient Information. */
export default function BflClaimSheet({ line, arrived, claimedElsewhere, claim, mode, siteId, deliveredOn, allowance, onSave, onClose, saveLabel }: Props) {
  const franchise = shopType(siteId) === 'franchise';
  const special = mode === 'special';
  const ids = special ? SPECIAL_REASONS.filter((r) => r !== 'short-life' || allowance) : DOOR_REASONS;
  const most = Math.max(0, arrived - claimedElsewhere);
  const [draft, setDraft] = useState<Claim>(() => claim ?? { id: `claim-${Date.now()}`, lineId: line.id, reason: special ? 'quality' : 'damaged', qty: Math.min(1, most), price: line.price });
  const [tried, setTried] = useState(false);
  const reason = BFL_REASONS[draft.reason];
  const blocked = special && reason?.equityOnly && franchise;
  const higher = draft.reason === 'price' && !!draft.expected && draft.expected >= line.price;
  const problem = blocked ? FRANCHISE_BLOCK : higher ? `You expected ${gbp(draft.expected!)}, which isn't below the invoice price, so there's nothing to claim.` : bflClaimProblem(draft, { name: line.name, deliveredOn });
  const set = (patch: Partial<Claim>) => setDraft((d) => ({ ...d, ...patch }));
  const life = draft.reason === 'short-life' ? shortLifeCheck(line.name, draft.useBy, deliveredOn) : null;
  const neverLife = draft.reason === 'short-life' && !!life && !life.ok && !draft.useBy;
  const code = bflCode(draft, line.name);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onClose]);

  const pick = (id: ClaimReasonId) => {
    if (id === draft.reason) return;
    setTried(false);
    setDraft((d) => ({ id: d.id, lineId: d.lineId, qty: d.qty, price: line.price, reason: id }));
  };

  const save = () => {
    setTried(true);
    if (problem) return;
    onSave({ ...draft, code, ...(draft.reason === 'price' ? { price: Math.round((line.price - (draft.expected ?? line.price)) * 100) / 100 } : {}) });
  };

  return createPortal(
    <div role="presentation" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} style={overlay}>
      <div role="dialog" aria-modal aria-labelledby="bfl-claim-title" style={sheet} className="bfl-sheet">
        <style>{`.bfl-sheet button:focus-visible, .bfl-sheet input:focus-visible, .bfl-sheet textarea:focus-visible { outline: 2px solid var(--color-accent-active); outline-offset: 2px; }
@keyframes bfl-sheet-in { from { transform: translateX(100%); } to { transform: translateX(0); } }
.bfl-sheet { animation: bfl-sheet-in 0.22s cubic-bezier(0.25, 0.1, 0.25, 1); }
@media (prefers-reduced-motion: reduce) { .bfl-sheet { animation: none; } }`}</style>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '20px 22px 14px' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2 id="bfl-claim-title" style={{ margin: 0, fontSize: 19, fontWeight: 700, color: 'var(--color-text-primary)' }}>{special ? 'Special credit' : 'Request credit'}</h2>
            <p style={{ margin: '4px 0 0', fontSize: 14, fontWeight: 500, color: 'var(--color-text-secondary)' }}>
              <strong style={{ fontWeight: 700, color: 'var(--color-text-primary)' }}>{line.name}</strong> · {arrived} {special ? 'accepted' : 'arrived'} · {gbp(line.price)} each
            </p>
            {special && (
              <p style={{ margin: '6px 0 0', fontSize: 13, lineHeight: 1.45, color: 'var(--color-text-secondary)' }}>
                The delivery is accepted, so this goes to BFL as a special credit: quality{franchise ? '' : ' or a damaged part case'}{allowance ? `, or short life under ${allowance.ref}` : ''}.
              </p>
            )}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" style={iconBtn}><X size={18} aria-hidden /></button>
        </div>

        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 18, padding: '4px 22px 20px', overflowY: 'auto' }}>
          <Field label="What's wrong?" labelId="bfl-claim-reason">
            <div role="group" aria-labelledby="bfl-claim-reason" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {ids.map((id) => {
                const r = BFL_REASONS[id];
                const on = id === draft.reason;
                const off = special && r.equityOnly && franchise;
                return (
                  <button key={id} type="button" aria-pressed={on} aria-describedby={off ? 'bfl-franchise' : undefined} onClick={() => pick(id)} style={{ ...chip, ...(on ? chipOn : null), ...(off ? chipOff : null) }}>
                    {r.label}
                  </button>
                );
              })}
            </div>
            {blocked && <span id="bfl-franchise" role="note" style={{ ...hint, fontWeight: 600, color: 'var(--color-text-primary)' }}>{FRANCHISE_BLOCK}</span>}
          </Field>

          {!blocked && !neverLife && (
            <>
              <Field label="How many?" below={`Of the ${arrived} that ${special ? 'were accepted' : 'arrived'}${claimedElsewhere ? `, ${claimedElsewhere} already claimed` : ''}`}>
                <Count value={draft.qty} max={most} onChange={(qty) => set({ qty })} label={`How many ${line.name}`} />
              </Field>

              {reason?.whatCame && (
                <Field label="What came instead" htmlFor="bfl-came">
                  <input id="bfl-came" value={draft.detail ?? ''} onChange={(e) => set({ detail: e.target.value })} placeholder="e.g. Semi-skimmed milk 2L" style={input} />
                </Field>
              )}

              {reason?.kept && (
                <Field label="Did you keep it?" labelId="bfl-kept">
                  <div role="group" aria-labelledby="bfl-kept" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    <button type="button" aria-pressed={draft.kept === true} onClick={() => set({ kept: true })} style={{ ...chip, ...(draft.kept === true ? chipOn : null) }}>Kept it</button>
                    <button type="button" aria-pressed={draft.kept === false} onClick={() => set({ kept: false })} style={{ ...chip, ...(draft.kept === false ? chipOn : null) }}>Sent it back with the driver</button>
                  </div>
                  {draft.kept === true && <span style={hint}>BFL recharges you for what came, so Edify adds it to the delivery at BFL&apos;s price. The claim is for the {line.name.replace(/\s*\(.*\)$/, '')} that didn&apos;t come.</span>}
                  {draft.kept === false && <span style={hint}>It went back with the driver, so it&apos;s recorded as a door refusal, code K.</span>}
                </Field>
              )}

              {reason?.reading && (
                <Field label="Probe reading" htmlFor="bfl-reading">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input id="bfl-reading" inputMode="decimal" value={draft.detail ?? ''} onChange={(e) => set({ detail: e.target.value.replace(/[^\d.-]/g, '') })} placeholder="e.g. 9" style={{ ...input, width: 110 }} />
                    <span style={{ fontSize: 15, fontWeight: 600 }}>°C</span>
                  </div>
                </Field>
              )}

              {reason?.price && (
                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                  <Field label="On the invoice" style={{ flex: '1 1 140px' }}>
                    <span style={{ ...input, display: 'flex', alignItems: 'center', background: 'var(--color-bg-hover)' }}>{gbp(line.price)}</span>
                  </Field>
                  <Field label="Price you expected" htmlFor="bfl-expected" style={{ flex: '1 1 140px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: 15, fontWeight: 600 }}>£</span>
                      <input id="bfl-expected" inputMode="decimal" value={draft.expected ?? ''} onChange={(e) => set({ expected: Number(e.target.value.replace(/[^\d.]/g, '')) || undefined })} style={input} />
                    </div>
                  </Field>
                </div>
              )}

              {(reason?.useBy || reason?.batch) && (
                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                  {reason.useBy && (
                    <Field label="Use-by" htmlFor="bfl-useby" style={{ flex: '1 1 160px' }}>
                      <input id="bfl-useby" type="date" value={draft.useBy ?? ''} onChange={(e) => set({ useBy: e.target.value || undefined })} style={input} />
                    </Field>
                  )}
                  {reason.batch && (
                    <Field label="Batch code" htmlFor="bfl-batch" style={{ flex: '1 1 160px' }}>
                      <input id="bfl-batch" value={draft.batch ?? ''} onChange={(e) => set({ batch: e.target.value })} placeholder="From the label" style={input} />
                    </Field>
                  )}
                </div>
              )}
              {life && draft.useBy && (
                <p role="status" style={{ ...note, ...(life.ok ? noteGood : noteWarn) }}>{life.text}</p>
              )}

              {reason?.underweight && (
                <Field label="Is it underweight?" labelId="bfl-under">
                  <div role="group" aria-labelledby="bfl-under" style={{ display: 'flex', gap: 8 }}>
                    <button type="button" aria-pressed={!draft.underweight} onClick={() => set({ underweight: false })} style={{ ...chip, ...(!draft.underweight ? chipOn : null) }}>No</button>
                    <button type="button" aria-pressed={!!draft.underweight} onClick={() => set({ underweight: true })} style={{ ...chip, ...(draft.underweight ? chipOn : null) }}>Yes, lighter than the label</button>
                  </div>
                </Field>
              )}

              {reason?.comment && (
                <Field label="What's wrong, in a few words" htmlFor="bfl-comment">
                  <textarea id="bfl-comment" rows={2} value={draft.comment ?? ''} onChange={(e) => set({ comment: e.target.value })} placeholder="e.g. tub cracked, bag split" style={{ ...input, resize: 'vertical' }} />
                </Field>
              )}

              {photosNeeded(draft, line.name).map((p) => (
                <Field key={p.key} label={`Photo: ${p.label.toLowerCase()}`}>
                  <PhotoPicker photo={draft.photos?.[p.key]} of={p.of} onChange={(photo) => set({ photos: { ...(draft.photos ?? {}), ...(photo ? { [p.key]: photo } : {}) } })} />
                </Field>
              ))}

            </>
          )}
          {neverLife && life && <p role="status" style={{ ...note, ...noteWarn }}>{life.text}</p>}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '14px 22px 18px', borderTop: '1px solid var(--color-border-subtle)', background: '#FCFCFD' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13.5, fontWeight: 500, color: 'var(--color-text-secondary)' }}>
              {draft.reason === 'price' ? 'BFL corrects the invoice' : code ? `BFL code ${code}${code === 'V' ? ', to confirm' : ''}` : 'BFL sets the code when it decides'}
            </span>
            <span aria-live="polite" style={{ fontSize: 17, fontWeight: 700, color: 'var(--color-text-primary)' }}>
              {draft.reason === 'price' ? `${gbp(Math.max(0, (line.price - (draft.expected ?? line.price)) * draft.qty))} back` : `${gbp(claimValue(draft))} credit`}
            </span>
          </div>
          {tried && problem && <p role="alert" style={{ margin: 0, fontSize: 14, fontWeight: 600, color: 'var(--color-error)' }}>{problem}</p>}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" onClick={onClose} style={secondaryBtn}>Cancel</button>
            <button type="button" onClick={save} disabled={blocked || neverLife} style={{ ...primaryBtn, opacity: blocked || neverLife ? 0.45 : 1, cursor: blocked || neverLife ? 'not-allowed' : 'pointer' }}>
              {saveLabel ?? (claim ? 'Save' : 'Add claim')}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

const overlay: CSSProperties = { position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', justifyContent: 'flex-end', background: 'rgba(0, 28, 53, 0.18)' };
const sheet: CSSProperties = { display: 'flex', flexDirection: 'column', width: 'min(520px, 100vw)', height: '100dvh', background: '#fff', boxShadow: '-20px 0 60px rgba(0, 28, 53, 0.16)', fontFamily: 'var(--font-primary)', overflow: 'hidden' };
const input: CSSProperties = { width: '100%', minHeight: 44, padding: '8px 12px', boxSizing: 'border-box', borderRadius: 10, border: '1.5px solid var(--color-border)', background: '#fff', fontSize: 15, fontWeight: 500, fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)' };
const iconBtn: CSSProperties = { display: 'grid', placeItems: 'center', width: 40, height: 40, flexShrink: 0, padding: 0, border: 'none', borderRadius: 100, background: 'none', color: 'var(--color-text-secondary)', cursor: 'pointer' };
const hint: CSSProperties = { marginTop: -2, fontSize: 13, fontWeight: 500, lineHeight: 1.45, color: 'var(--color-text-secondary)' };
const chip: CSSProperties = { display: 'inline-flex', alignItems: 'center', minHeight: 40, padding: '0 14px', borderRadius: 100, borderWidth: 1.5, borderStyle: 'solid', borderColor: 'var(--color-border)', background: '#fff', color: 'var(--color-text-primary)', fontSize: 14, fontWeight: 600, fontFamily: 'var(--font-primary)', cursor: 'pointer' };
const chipOn: CSSProperties = { borderColor: 'var(--color-accent-active)', background: 'var(--color-accent-active)', color: '#fff' };
const chipOff: CSSProperties = { borderStyle: 'dashed', color: 'var(--color-text-secondary)', background: 'var(--color-bg-hover)' };
const note: CSSProperties = { margin: 0, padding: '10px 14px', borderRadius: 10, borderWidth: 1, borderStyle: 'solid', fontSize: 13.5, lineHeight: 1.45 };
const noteGood: CSSProperties = { background: 'var(--color-success-light)', borderColor: 'var(--color-success-border)' };
const noteWarn: CSSProperties = { background: 'var(--color-warning-light)', borderColor: 'var(--color-warning-border)' };
const secondaryBtn: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 44, padding: '0 18px', borderRadius: 100, border: '1.5px solid var(--color-border)', background: '#fff', fontSize: 14, fontWeight: 600, fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)', cursor: 'pointer' };
const primaryBtn: CSSProperties = { ...secondaryBtn, border: 'none', background: 'var(--color-accent-active)', color: '#fff', fontWeight: 700 };
