'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Clock, Phone, X } from 'lucide-react';
import { Count, Field, PhotoPicker } from '../ClaimSheet';
import type { ClaimPhoto } from '../claims';
import type { POLine } from '../mockData';
import { CLAIM_WARN, cutoffOf, exceptionExplain, exceptionShort, REFUSALS, refusalLabel, settledQty, type RefusalCode } from './bflRules';

/** The door, for Pret's BFL deliveries: the cut-off, lines BFL already settled, refusals and the bad mornings. */

export const CS = 'BFL Customer Services, on the number on your delivery note';

export function DoorCountdown({ now }: { now: Date }) {
  const cutoff = cutoffOf(now);
  const left = Math.round((cutoff.getTime() - now.getTime()) / 60_000);
  const warn = new Date(now);
  warn.setHours(CLAIM_WARN[0], CLAIM_WARN[1], 0, 0);
  const amber = now >= warn;
  if (left <= 0) {
    return <span role="status" style={{ ...PILL, ...PILL_BAD }}><Clock size={13} aria-hidden /> Claims closed at 11:00</span>;
  }
  const h = Math.floor(left / 60);
  const m = left % 60;
  return (
    <span role="status" style={{ ...PILL, ...(amber ? PILL_WARN : PILL_MUTED) }}>
      <Clock size={13} aria-hidden /> Claims close at 11:00 · {h ? `${h}h ` : ''}{m}m left
    </span>
  );
}

export function TooLateNote() {
  return (
    <p role="status" style={{ ...NOTE, ...NOTE_WARN, marginBottom: 14 }}>
      <strong>Too late for a door claim.</strong> BFL rejects claims raised after 11:00. Short and missing lines can be accepted short or wait for another delivery. For quality or damage found in a case, raise a special credit from the accepted delivery.
    </p>
  );
}

/** One line under a settled line's name, in place of the credit action. */
export function SettledNote({ line }: { line: POLine }) {
  const e = line.bflException;
  if (!e) return null;
  const charged = settledQty(e, line.expectedQty, line.asn ?? line.expectedQty);
  return (
    <span title={exceptionExplain(e, charged)} style={{ display: 'block', marginTop: 4, fontSize: 12.5, fontWeight: 500, lineHeight: 1.4, color: 'var(--color-text-secondary)' }}>
      {exceptionShort(e, charged)}
    </span>
  );
}

export function RefusedChip({ code, qty, unit, onRemove }: { code: string; qty: number; unit: string; onRemove: () => void }) {
  const label = `${qty} ${unit} refused: ${refusalLabel(code).toLowerCase()}, code ${code}. The driver took ${qty === 1 ? 'it' : 'them'} back. BFL credits it.`;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, marginTop: 6, padding: '2px 2px 2px 10px', borderRadius: 12, background: 'var(--color-success-light)', border: '1px solid var(--color-success-border)', fontSize: 12.5, fontWeight: 600, color: 'var(--color-text-primary)', maxWidth: 360 }}>
      <span>{label}</span>
      <button type="button" onClick={onRemove} aria-label={`Undo refusal: ${label}`} style={{ display: 'grid', placeItems: 'center', width: 28, height: 28, flexShrink: 0, padding: 0, border: 'none', borderRadius: 100, background: 'none', color: 'var(--color-text-secondary)', cursor: 'pointer' }}>
        <X size={12} aria-hidden />
      </button>
    </span>
  );
}

// ─── S17: a whole commodity missing ─────────────────────────────────────────

export type CommodityOutcome = 'today' | 'tomorrow' | 'lost';

export const OUTCOMES: { id: CommodityOutcome; label: string; then: string }[] = [
  { id: 'today', label: 'Recovering today', then: 'The lines stay open on the order, to receive when the van comes back.' },
  { id: 'tomorrow', label: 'Adding to tomorrow', then: "The lines move onto tomorrow's delivery." },
  { id: 'lost', label: "Can't recover", then: 'Edify claims the lines and marks them BFL will investigate.' },
];

export function CommodityBanner({ label, lines, outcome, onOutcome }: { label: string; lines: number; outcome?: CommodityOutcome; onOutcome: (o: CommodityOutcome) => void }) {
  const [open, setOpen] = useState(false);
  const chosen = OUTCOMES.find((o) => o.id === outcome);
  return (
    <section aria-labelledby="commodity-title" style={{ ...CARD, borderColor: 'var(--color-error-border)', background: 'var(--color-error-light)', marginBottom: 14 }}>
      <h2 id="commodity-title" style={{ ...H2, display: 'flex', alignItems: 'center', gap: 8 }}>
        <AlertTriangle size={17} aria-hidden style={{ color: 'var(--color-error)' }} /> All {label} is missing
      </h2>
      <p style={P}>
        None of the {lines} {label} {lines === 1 ? 'line' : 'lines'} came, though BFL&apos;s notice says {lines === 1 ? 'it was' : 'they were'} sent. Call BFL before you accept.
      </p>
      <p style={{ ...P, display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}><Phone size={14} aria-hidden /> {CS}</p>
      {chosen && !open ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ ...PILL, ...PILL_INFO }}>BFL said: {chosen.label.toLowerCase()}</span>
          <span style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{chosen.then}</span>
          <button type="button" onClick={() => setOpen(true)} style={LINK}>Change</button>
        </div>
      ) : open ? (
        <div role="group" aria-label="What BFL said" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {OUTCOMES.map((o) => (
            <button key={o.id} type="button" aria-pressed={outcome === o.id} onClick={() => { onOutcome(o.id); setOpen(false); }} style={{ ...OPTION, ...(outcome === o.id ? OPTION_ON : null) }}>
              <strong style={{ fontSize: 14 }}>{o.label}</strong>
              <span style={{ fontSize: 12.5, fontWeight: 500 }}>{o.then}</span>
            </button>
          ))}
        </div>
      ) : (
        <div>
          <button type="button" onClick={() => setOpen(true)} style={BTN_PRIMARY}>Record what BFL said</button>
        </div>
      )}
    </section>
  );
}

// ─── S18: delivered while closed ────────────────────────────────────────────

export type ClosedProblem = 'wrong-place' | 'door-open' | 'unit-off';

export const PROBLEMS: { id: ClosedProblem; label: string; photo: string; probe: boolean }[] = [
  { id: 'wrong-place', label: 'Left in the wrong place', photo: 'where it was left', probe: false },
  { id: 'door-open', label: 'Fridge or freezer door open', photo: 'the open door', probe: true },
  { id: 'unit-off', label: 'Unit switched off', photo: 'the unit', probe: true },
];

export const closedProblemLabel = (id: string) => PROBLEMS.find((p) => p.id === id)?.label ?? id;

export type ClosedCheck = { on: boolean; problems: Partial<Record<ClosedProblem, ClaimPhoto | null>>; reading: string };

export function closedBlocker(c: ClosedCheck): string | null {
  if (!c.on) return null;
  const picked = PROBLEMS.filter((p) => p.id in c.problems);
  if (!picked.length) return 'Say what went wrong with the delivery while you were closed.';
  const noPhoto = picked.find((p) => !c.problems[p.id]);
  if (noPhoto) return `Add a photo of ${noPhoto.photo}.`;
  if (picked.some((p) => p.probe) && !c.reading.trim()) return 'Add the probe reading from the fridge or freezer.';
  return null;
}

export function ClosedPanel({ value, onChange }: { value: ClosedCheck; onChange: (v: ClosedCheck) => void }) {
  const toggle = (id: ClosedProblem) => {
    const problems = { ...value.problems };
    if (id in problems) delete problems[id];
    else problems[id] = null;
    onChange({ ...value, problems });
  };
  const picked = PROBLEMS.filter((p) => p.id in value.problems);
  return (
    <section aria-label="Delivered while closed" style={{ ...CARD, marginBottom: 14 }}>
      <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, fontWeight: 700, cursor: 'pointer', minHeight: 40 }}>
        <input type="checkbox" checked={value.on} onChange={(e) => onChange({ ...value, on: e.target.checked })} style={{ width: 20, height: 20 }} />
        Delivered while we were closed
      </label>
      {value.on && (
        <>
          <Field label="What went wrong?" labelId="closed-what">
            <div role="group" aria-labelledby="closed-what" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {PROBLEMS.map((p) => (
                <button key={p.id} type="button" aria-pressed={p.id in value.problems} onClick={() => toggle(p.id)} style={{ ...CHIP, ...(p.id in value.problems ? CHIP_ON : null) }}>{p.label}</button>
              ))}
            </div>
          </Field>
          {picked.map((p) => (
            <Field key={p.id} label={`Photo: ${p.photo}`} note="BFL needs this">
              <PhotoPicker photo={value.problems[p.id] ?? undefined} of={p.photo} onChange={(photo) => onChange({ ...value, problems: { ...value.problems, [p.id]: photo ?? null } })} />
            </Field>
          ))}
          {picked.some((p) => p.probe) && (
            <Field label="Probe reading" htmlFor="closed-reading">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input id="closed-reading" inputMode="decimal" value={value.reading} onChange={(e) => onChange({ ...value, reading: e.target.value.replace(/[^\d.-]/g, '') })} style={{ ...INPUT, width: 110 }} />
                <span style={{ fontSize: 15, fontWeight: 600 }}>°C</span>
              </div>
            </Field>
          )}
          {picked.length > 0 && (
            <p style={{ ...NOTE, ...NOTE_WARN }}>
              <strong>Call {CS}</strong> and tell them what you found. Claim the lines that were spoiled below: Edify marks them BFL will investigate.
            </p>
          )}
        </>
      )}
    </section>
  );
}

// ─── S07: refuse at the door ────────────────────────────────────────────────

export function RefuseSheet({ line, max, defaultCode, onSave, onClose }: { line: POLine; max: number; defaultCode?: RefusalCode; onSave: (r: { code: string; qty: number }) => void; onClose: () => void }) {
  const [code, setCode] = useState<RefusalCode>(defaultCode ?? 'P');
  const [qty, setQty] = useState(Math.min(max, max > 0 ? max : 0));
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onClose]);
  return createPortal(
    <div role="presentation" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} style={OVERLAY}>
      <div role="dialog" aria-modal aria-labelledby="refuse-title" style={SHEET}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <h2 id="refuse-title" style={{ margin: 0, fontSize: 19, fontWeight: 700 }}>Refuse at the door</h2>
            <p style={{ margin: '4px 0 0', fontSize: 14, color: 'var(--color-text-secondary)' }}><strong style={{ color: 'var(--color-text-primary)' }}>{line.name}</strong> · {max} arrived</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" style={ICON_BTN}><X size={18} aria-hidden /></button>
        </div>
        <Field label="Why?" labelId="refuse-why">
          <div role="group" aria-labelledby="refuse-why" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {REFUSALS.map((r) => (
              <button key={r.code} type="button" aria-pressed={code === r.code} onClick={() => setCode(r.code)} style={{ ...CHIP, ...(code === r.code ? CHIP_ON : null) }}>{r.label}</button>
            ))}
          </div>
        </Field>
        <Field label="How many go back?">
          <Count value={qty} max={max} onChange={setQty} label={`How many ${line.name} go back`} />
        </Field>
        <p style={{ ...P, color: 'var(--color-text-secondary)' }}>No photo needed. The driver takes {qty === 1 ? 'it' : 'them'} back, code {code}, and BFL credits {qty === 1 ? 'it' : 'them'} when the van gets back to the depot.</p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" onClick={onClose} style={BTN}>Cancel</button>
          <button type="button" disabled={qty <= 0} onClick={() => onSave({ code, qty })} style={{ ...BTN_PRIMARY, opacity: qty <= 0 ? 0.45 : 1 }}>Refuse {qty}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

const PILL: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 10px', borderRadius: 999, borderWidth: 1, borderStyle: 'solid', fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap' };
const PILL_MUTED: CSSProperties = { background: 'var(--color-bg-hover)', borderColor: 'var(--color-border-subtle)', color: 'var(--color-text-secondary)' };
const PILL_WARN: CSSProperties = { background: 'var(--color-warning-light)', borderColor: 'var(--color-warning-border)', color: 'var(--color-warning)' };
const PILL_BAD: CSSProperties = { background: 'var(--color-error-light)', borderColor: 'var(--color-error-border)', color: 'var(--color-error)' };
const PILL_INFO: CSSProperties = { background: 'var(--color-bg-hover)', borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' };
const NOTE: CSSProperties = { margin: 0, padding: '10px 14px', borderRadius: 10, borderWidth: 1, borderStyle: 'solid', fontSize: 13.5, lineHeight: 1.45, color: 'var(--color-text-primary)' };
const NOTE_WARN: CSSProperties = { background: 'var(--color-warning-light)', borderColor: 'var(--color-warning-border)' };
const CARD: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 12, padding: 16, borderRadius: 10, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border-subtle)', background: '#fff' };
const H2: CSSProperties = { margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--color-text-primary)' };
const P: CSSProperties = { margin: 0, fontSize: 14, lineHeight: 1.5, color: 'var(--color-text-primary)' };
const LINK: CSSProperties = { border: 'none', background: 'none', padding: '6px 4px', font: 'inherit', fontSize: 13, fontWeight: 600, textDecoration: 'underline', color: 'var(--color-text-primary)', cursor: 'pointer' };
const OPTION: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'flex-start', textAlign: 'left', padding: '10px 14px', borderRadius: 10, borderWidth: 1.5, borderStyle: 'solid', borderColor: 'var(--color-border)', background: '#fff', color: 'var(--color-text-primary)', fontFamily: 'var(--font-primary)', cursor: 'pointer' };
const OPTION_ON: CSSProperties = { borderColor: 'var(--color-accent-active)', background: 'var(--color-accent-active)', color: '#fff' };
const CHIP: CSSProperties = { display: 'inline-flex', alignItems: 'center', minHeight: 40, padding: '0 14px', borderRadius: 100, border: '1.5px solid var(--color-border)', background: '#fff', color: 'var(--color-text-primary)', fontSize: 14, fontWeight: 600, fontFamily: 'var(--font-primary)', cursor: 'pointer' };
const CHIP_ON: CSSProperties = { borderColor: 'var(--color-accent-active)', background: 'var(--color-accent-active)', color: '#fff' };
const INPUT: CSSProperties = { minHeight: 44, padding: '8px 12px', boxSizing: 'border-box', borderRadius: 10, border: '1.5px solid var(--color-border)', background: '#fff', fontSize: 15, fontWeight: 500, fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)' };
const BTN: CSSProperties = { display: 'inline-flex', alignItems: 'center', minHeight: 44, padding: '0 18px', borderRadius: 100, border: '1.5px solid var(--color-border)', background: '#fff', fontSize: 14, fontWeight: 600, fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)', cursor: 'pointer' };
const BTN_PRIMARY: CSSProperties = { ...BTN, border: 'none', background: 'var(--color-accent-active)', color: '#fff', fontWeight: 700 };
const ICON_BTN: CSSProperties = { display: 'grid', placeItems: 'center', width: 40, height: 40, flexShrink: 0, padding: 0, border: 'none', borderRadius: 100, background: 'none', color: 'var(--color-text-secondary)', cursor: 'pointer' };
const OVERLAY: CSSProperties = { position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, background: 'rgba(0,0,0,0.4)' };
const SHEET: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16, width: '100%', maxWidth: 480, maxHeight: 'calc(100dvh - 32px)', overflowY: 'auto', boxSizing: 'border-box', padding: '20px 22px', borderRadius: 14, background: '#fff', boxShadow: '0 12px 40px rgba(0,0,0,0.15)', fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)' };
