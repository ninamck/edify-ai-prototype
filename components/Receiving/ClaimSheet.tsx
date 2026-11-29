'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Check, ChevronDown, ImageIcon, Minus, Plus, X } from 'lucide-react';
import { REASONS_AFTER_ACCEPTING, REASONS_AT_THE_DOOR, claimReady, claimValue, reasonById, type Claim, type ClaimPhoto, type ClaimReason, type ClaimReasonId } from './claims';

type Line = { id: string; name: string; unit: string; price: number };

type Props = {
  line: Line;
  supplier: string;
  /** How many arrived, from the count on the receive screen. The claim can't be for more. */
  arrived: number;
  /** Already claimed on this line under other reasons, so two claims can't cover the same units. */
  claimedElsewhere: number;
  claim?: Claim;
  onSave: (claim: Claim) => void;
  onClose: () => void;
  /** Claiming on a delivery already signed for: the units come out of stock rather than never going in. */
  afterAccepting?: boolean;
  /** Label for the main button. */
  saveLabel?: string;
};

const DEMO_PHOTO = 'demo';
const gbp = (n: number) => `£${n.toFixed(2)}`;

export default function ClaimSheet({ line, supplier, arrived, claimedElsewhere, claim, onSave, onClose, afterAccepting, saveLabel }: Props) {
  const reasons = afterAccepting ? REASONS_AFTER_ACCEPTING : REASONS_AT_THE_DOOR;
  const got = afterAccepting ? 'accepted' : 'arrived';
  const most = Math.max(0, arrived - claimedElsewhere);
  const [draft, setDraft] = useState<Claim>(() => claim ?? { id: `claim-${Date.now()}`, lineId: line.id, reason: 'damaged', qty: Math.min(1, most), price: line.price });
  const [picking, setPicking] = useState(!claim);
  const [tried, setTried] = useState(false);
  const reason = reasonById(draft.reason);
  const problem = claimReady(draft);
  const set = (patch: Partial<Claim>) => setDraft(d => ({ ...d, ...patch }));

  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !picking) onClose(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onClose, picking]);

  const save = () => {
    setTried(true);
    if (!problem) onSave(draft);
  };

  return createPortal(
    <div role="presentation" onClick={e => { if (e.target === e.currentTarget) onClose(); }} style={overlay}>
      <div role="dialog" aria-modal aria-labelledby="claim-title" style={sheet}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '20px 22px 14px' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2 id="claim-title" style={{ margin: 0, fontSize: 19, fontWeight: 700, color: 'var(--color-text-primary)' }}>Request credit</h2>
            <p style={{ margin: '4px 0 0', fontSize: 14, fontWeight: 500, color: 'var(--color-text-secondary)' }}>
              <strong style={{ fontWeight: 700, color: 'var(--color-text-primary)' }}>{line.name}</strong> · {arrived} {got} · {gbp(line.price)} each
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" style={iconBtn}><X size={18} aria-hidden /></button>
        </div>

        <div data-sheet-body style={{ display: 'flex', flexDirection: 'column', gap: 18, padding: '4px 22px 20px', overflowY: 'auto' }}>
          <Field label="What's wrong?">
            <ReasonPicker reasons={reasons} value={draft.reason} open={picking} onOpen={setPicking} onPick={id => { set({ reason: id, detail: undefined, photo: id === draft.reason ? draft.photo : undefined }); setPicking(false); }} />
          </Field>

          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <Field label="How many?" below={`Of the ${arrived} that ${afterAccepting ? 'were accepted' : 'arrived'}${claimedElsewhere ? `, ${claimedElsewhere} already claimed` : ''}`} style={{ flex: '1 1 160px', minWidth: 0 }}>
            <Count value={draft.qty} max={most} onChange={qty => set({ qty })} label={`How many ${line.name} are ${reason.label.toLowerCase()}`} />
          </Field>

          {reason.ask && (
            <Field label={reason.ask.label} note={reason.ask.optional ? 'If it’s on the label' : undefined} htmlFor="claim-detail" style={{ flex: '1 1 160px', minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  id="claim-detail"
                  type={reason.ask.kind === 'date' ? 'date' : reason.ask.kind === 'temp' ? 'number' : 'text'}
                  inputMode={reason.ask.kind === 'temp' ? 'decimal' : undefined}
                  value={draft.detail ?? ''}
                  onChange={e => set({ detail: e.target.value })}
                  placeholder={reason.ask.placeholder}
                  style={{ ...input, width: reason.ask.kind === 'temp' ? 110 : '100%' }}
                />
                {reason.ask.kind === 'temp' && <span style={{ fontSize: 15, fontWeight: 600 }}>°C</span>}
              </div>
            </Field>
          )}
          </div>

          {reason.photo !== 'none' && (
            <Field label={`Photo of ${reason.photoOf ?? 'the problem'}`} note={reason.photo === 'required' ? `${supplier} needs this to approve it` : 'Optional'}>
              <PhotoPicker photo={draft.photo} of={reason.photoOf ?? 'the problem'} onChange={photo => set({ photo })} />
            </Field>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '14px 22px 18px', borderTop: '1px solid var(--color-border-subtle)', background: '#FCFCFD' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
            <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--color-text-secondary)' }}>
              {draft.qty > 0 ? `${draft.qty} ${afterAccepting ? 'come out of stock' : 'won’t go into stock'}` : 'Nothing claimed yet'}
            </span>
            <span aria-live="polite" style={{ fontSize: 17, fontWeight: 700, color: 'var(--color-text-primary)' }}>{gbp(claimValue(draft))} credit</span>
          </div>
          {tried && problem && <p role="alert" style={{ margin: 0, fontSize: 14, fontWeight: 600, color: 'var(--color-error, #B42318)' }}>{problem}</p>}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" onClick={onClose} style={secondaryBtn}>Cancel</button>
            <button type="button" onClick={save} style={primaryBtn}>{saveLabel ?? (claim ? 'Save' : 'Add claim')}</button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Camera on a phone, file picker on a laptop. "Use a demo photo" keeps a demo moving without a real picture. */
export function PhotoPicker({ photo, of, onChange }: { photo?: ClaimPhoto; of: string; onChange: (photo?: ClaimPhoto) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const take = (src: string, name: string) => onChange({ src, name, takenAt: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) });
  return (
    <>
      {photo ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 10, borderRadius: 10, background: 'rgba(0,28,53,0.04)' }}>
          {photo.src === DEMO_PHOTO ? (
            <span aria-hidden style={{ display: 'grid', placeItems: 'center', width: 56, height: 56, borderRadius: 8, background: 'rgba(0,28,53,0.1)', color: 'var(--color-text-secondary)', flexShrink: 0 }}><ImageIcon size={22} /></span>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo.src} alt={`Photo of ${of}`} style={{ width: 56, height: 56, borderRadius: 8, objectFit: 'cover', flexShrink: 0 }} />
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{photo.name}</div>
            <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-secondary)' }}>Taken {photo.takenAt}</div>
          </div>
          <button type="button" onClick={() => fileRef.current?.click()} style={linkBtn}>Retake</button>
          <button type="button" onClick={() => onChange(undefined)} aria-label="Remove photo" style={iconBtn}><X size={16} aria-hidden /></button>
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <button type="button" onClick={() => fileRef.current?.click()} style={secondaryBtn}><Camera size={16} aria-hidden /> Take a photo</button>
          <button type="button" onClick={() => take(DEMO_PHOTO, `IMG_${4000 + Math.floor(Math.random() * 999)}.jpg`)} style={linkBtn}>Use a demo photo</button>
        </div>
      )}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={e => {
          const f = e.target.files?.[0];
          if (f) take(URL.createObjectURL(f), f.name);
          e.target.value = '';
        }}
      />
    </>
  );
}

function ReasonPicker({ reasons, value, open, onOpen, onPick }: { reasons: ClaimReason[]; value: ClaimReasonId; open: boolean; onOpen: (open: boolean) => void; onPick: (id: ClaimReasonId) => void }) {
  const current = reasons.find(r => r.id === value) ?? reasonById(value);
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus({ preventScroll: true });
    const list = listRef.current;
    const body = list?.closest<HTMLElement>('[data-sheet-body]');
    if (list && body) {
      const over = list.getBoundingClientRect().bottom - body.getBoundingClientRect().bottom + 8;
      if (over > 0) body.scrollTop += over;
    }
  }, [open]);
  return (
    <div style={{ position: 'relative' }}>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => onOpen(!open)} style={{ ...input, display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left', cursor: 'pointer', borderColor: open ? 'var(--color-accent-active, #001C35)' : undefined }}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontWeight: 700, color: 'var(--color-text-primary)' }}>{current.label}</span>
          <span style={{ display: 'block', fontSize: 13, fontWeight: 500, color: 'var(--color-text-secondary)' }}>{current.hint}</span>
        </span>
        <ChevronDown size={18} aria-hidden style={{ flexShrink: 0, transform: open ? 'rotate(180deg)' : undefined }} />
      </button>
      {open && (
        <div
          ref={listRef}
          role="listbox"
          aria-label="What's wrong"
          onKeyDown={e => {
            if (e.key === 'Escape') { e.stopPropagation(); onOpen(false); }
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              const items = [...(listRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? [])];
              const at = items.indexOf(document.activeElement as HTMLButtonElement);
              items[(at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
            }
          }}
          style={{ marginTop: 6, padding: '4px 0', borderRadius: 12, background: '#fff', boxShadow: '0 8px 24px rgba(0,28,53,0.16), 0 0 0 1px rgba(0,28,53,0.08)' }}
        >
          {reasons.map(r => {
            const on = r.id === value;
            return (
              <button key={r.id} type="button" role="option" aria-selected={on} onClick={() => onPick(r.id)} style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 48, padding: '6px 14px', border: 'none', background: on ? 'rgba(0,28,53,0.05)' : 'none', textAlign: 'left', cursor: 'pointer', fontFamily: 'var(--font-primary)' }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 14.5, fontWeight: 700, color: 'var(--color-text-primary)' }}>{r.label}</span>
                  <span style={{ display: 'block', fontSize: 13, fontWeight: 500, color: 'var(--color-text-secondary)' }}>{r.hint}</span>
                </span>
                {r.photo === 'required' && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0, padding: '2px 8px', borderRadius: 100, background: 'rgba(0,28,53,0.06)', fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)' }}>
                    <Camera size={13} aria-hidden /> Photo
                  </span>
                )}
                {on && <Check size={16} aria-hidden style={{ flexShrink: 0 }} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Count({ value, max, onChange, label }: { value: number; max: number; onChange: (n: number) => void; label: string }) {
  const btn = (disabled: boolean): CSSProperties => ({ ...iconBtn, width: 44, height: 44, borderRadius: 0, background: 'rgba(0,28,53,0.04)', opacity: disabled ? 0.4 : 1, cursor: disabled ? 'not-allowed' : 'pointer' });
  return (
    <div role="group" aria-label={label} style={{ display: 'inline-flex', alignSelf: 'flex-start', alignItems: 'center', border: '1.5px solid var(--color-border, rgba(0,28,53,0.18))', borderRadius: 10, overflow: 'hidden' }}>
      <button type="button" aria-label="One fewer" disabled={value <= 1} onClick={() => onChange(value - 1)} style={btn(value <= 1)}><Minus size={16} aria-hidden /></button>
      <input
        aria-label={label}
        inputMode="numeric"
        value={value}
        onChange={e => { const n = Number(e.target.value.replace(/\D/g, '')); onChange(Math.min(max, Math.max(0, n))); }}
        style={{ width: 56, height: 44, border: 'none', textAlign: 'center', fontSize: 16, fontWeight: 700, fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)' }}
      />
      <button type="button" aria-label="One more" disabled={value >= max} onClick={() => onChange(value + 1)} style={btn(value >= max)}><Plus size={16} aria-hidden /></button>
    </div>
  );
}

function Field({ label, note, below, htmlFor, style, children }: { label: string; note?: string; below?: string; htmlFor?: string; style?: CSSProperties; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, ...style }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <label htmlFor={htmlFor} style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-text-primary)' }}>{label}</label>
        {note && <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-secondary)' }}>{note}</span>}
      </div>
      {children}
      {below && <span style={{ marginTop: -2, fontSize: 13, fontWeight: 500, color: 'var(--color-text-secondary)' }}>{below}</span>}
    </div>
  );
}

const overlay: CSSProperties = { position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, background: 'rgba(0,0,0,0.4)' };
const sheet: CSSProperties = { display: 'flex', flexDirection: 'column', width: '100%', maxWidth: 480, maxHeight: 'calc(100dvh - 32px)', borderRadius: 14, background: '#fff', boxShadow: '0 12px 40px rgba(0,0,0,0.15)', fontFamily: 'var(--font-primary)', overflow: 'hidden' };
const input: CSSProperties = { width: '100%', minHeight: 44, padding: '8px 12px', boxSizing: 'border-box', borderRadius: 10, border: '1.5px solid var(--color-border, rgba(0,28,53,0.18))', background: '#fff', fontSize: 15, fontWeight: 500, fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)' };
const iconBtn: CSSProperties = { display: 'grid', placeItems: 'center', width: 36, height: 36, flexShrink: 0, padding: 0, border: 'none', borderRadius: 100, background: 'none', color: 'var(--color-text-secondary)', cursor: 'pointer' };
const linkBtn: CSSProperties = { padding: '6px 0', border: 'none', background: 'none', fontSize: 14, fontWeight: 600, fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)', textDecoration: 'underline', textUnderlineOffset: 2, cursor: 'pointer' };
const secondaryBtn: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 44, padding: '0 18px', borderRadius: 100, border: '1.5px solid var(--color-border, rgba(0,28,53,0.18))', background: '#fff', fontSize: 14, fontWeight: 600, fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)', cursor: 'pointer' };
const primaryBtn: CSSProperties = { ...secondaryBtn, border: 'none', background: 'var(--color-accent-active, #001C35)', color: '#fff', fontWeight: 700 };
