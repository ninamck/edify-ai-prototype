'use client';

import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { cashNow } from '@/components/Pret/cashClock';
import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import * as ui from '../supportCentreUi';
import { money, signedMoney, type CashRules, type Tender } from '../cashFixtures';
import {
  TOLERANCE_LABEL,
  TOLERANCE_PILL,
  newId,
  timeOf,
  toleranceOf,
  type Correction,
} from '../cashStore';
import { whenLabel } from '../countStore';

export function NoShop() {
  return (
    <div style={ui.page}>
      <div style={ui.card}>
        <h1 style={ui.h1}>Choose a shop</h1>
        <p style={ui.lede}>Cash is recorded per shop. Pick one in the shop switcher.</p>
      </div>
    </div>
  );
}

/** Shown on pages the current demo set-up doesn't have. */
export function OperatorOnly({ setUp = 'Pub' }: { setUp?: string }) {
  return (
    <div style={ui.page}>
      <div style={ui.card}>
        <h1 style={ui.h1}>Not available in this set-up</h1>
        <p style={ui.lede}>
          Set Cash features to {setUp} in demo controls on the home page.
        </p>
        <Link href="/cash/today" style={{ color: 'var(--color-accent-active)', fontWeight: 700 }}>Back to cash today</Link>
      </div>
    </div>
  );
}

const TONE: Record<string, { bg: string; fg: string; border: string }> = {
  good: { bg: 'var(--color-success-light)', fg: 'var(--color-success)', border: 'var(--color-success-border)' },
  warn: { bg: 'var(--color-warning-light)', fg: 'var(--color-warning)', border: 'var(--color-warning-border)' },
  bad: { bg: 'var(--color-error-light)', fg: 'var(--color-error)', border: 'var(--color-error-border)' },
  neutral: { bg: '#ffffff', fg: 'var(--color-text-primary)', border: 'var(--color-border-subtle)' },
};

export function Notice({ tone = 'neutral', children }: { tone?: keyof typeof TONE; children: ReactNode }) {
  const t = TONE[tone];
  return (
    <div
      role="status"
      style={{
        padding: '10px 14px', borderRadius: 10, border: `1px solid ${t.border}`, background: t.bg, color: t.fg,
        fontSize: 13, lineHeight: 1.5,
      }}
    >
      {children}
    </div>
  );
}

/** A headline figure. Any tone but neutral fills the card. */
export function Stat({ label, value, sub, tone = 'neutral' }: { label: string; value: ReactNode; sub?: ReactNode; tone?: keyof typeof TONE }) {
  const t = TONE[tone];
  return (
    <div
      style={{
        ...ui.card, gap: 4, flex: '1 1 200px', minWidth: 0,
        ...(tone === 'neutral' ? {} : { background: t.bg, border: `1px solid ${t.border}` }),
      }}
    >
      <span style={ui.fieldLabel}>{label}</span>
      <span style={{ fontSize: 20, fontWeight: 700, color: tone === 'neutral' ? 'var(--color-text-primary)' : t.fg, fontVariantNumeric: 'tabular-nums' }}>{value}</span>
      {sub && <span style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{sub}</span>}
    </div>
  );
}

/** Variance amount; a pill with a word only when it needs attention, so it never relies on colour alone. `explained`: a comment has been given. */
export function VarianceText({ variance, rules, provisional, tender = 'GBP', explained }: { variance: number; rules: CashRules; provisional?: boolean; tender?: Tender; explained?: boolean }) {
  if (provisional) {
    return <span style={{ color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums' }}>{signedMoney(variance, tender)} provisional</span>;
  }
  const tol = toleranceOf(variance, rules);
  if (tol === 'ok') return <span style={{ fontVariantNumeric: 'tabular-nums' }}>{signedMoney(variance, tender)}</span>;
  const done = tol === 'reason' && explained;
  return (
    <span style={{ ...ui.pill(done ? 'neutral' : TOLERANCE_PILL[tol]), fontVariantNumeric: 'tabular-nums' }}>
      {signedMoney(variance, tender)} {done ? 'Explained' : TOLERANCE_LABEL[tol]}
    </span>
  );
}

export function PersonSelect({
  label, value, onChange, people, allowNone, id,
}: { label: string; value: string; onChange: (v: string) => void; people: string[]; allowNone?: boolean; id: string }) {
  return (
    <label style={ui.field} htmlFor={id}>
      <span style={ui.fieldLabel}>{label}</span>
      <select id={id} style={ui.input} value={value} onChange={e => onChange(e.target.value)}>
        {allowNone && <option value="">Choose a person</option>}
        {people.map(p => (
          <option key={p} value={p}>{p}</option>
        ))}
      </select>
    </label>
  );
}

const SOMEONE_ELSE = '__someone-else__';

/** A witness can be anyone in the shop at the time, so a name can be typed when they aren't on the list. */
export function WitnessSelect({
  id, label, value, onChange, people,
}: { id: string; label: string; value: string; onChange: (v: string) => void; people: string[] }) {
  const [typing, setTyping] = useState(() => !!value && !people.includes(value));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <label style={ui.field} htmlFor={id}>
        <span style={ui.fieldLabel}>{label}</span>
        <select
          id={id}
          style={ui.input}
          value={typing ? SOMEONE_ELSE : value}
          onChange={e => {
            const picked = e.target.value;
            setTyping(picked === SOMEONE_ELSE);
            onChange(picked === SOMEONE_ELSE ? '' : picked);
          }}
        >
          <option value="">Choose a person</option>
          {people.map(p => <option key={p} value={p}>{p}</option>)}
          <option value={SOMEONE_ELSE}>Someone else</option>
        </select>
      </label>
      {typing && (
        <label style={ui.field} htmlFor={`${id}-name`}>
          <span style={ui.fieldLabel}>Witness&apos;s full name</span>
          <input id={`${id}-name`} style={ui.input} autoFocus autoComplete="off" value={value} onChange={e => onChange(e.target.value)} />
        </label>
      )}
    </div>
  );
}

export type Signature = { name: string };

export const signed = (s: Signature) => !!s.name;

/** The manager on duty is whoever is signed in to Edify; the password pop-up proves it was them. */
export function SignOff({ label = 'Manager on duty', name }: { label?: string; name: string }) {
  return (
    <div style={ui.field}>
      <span style={ui.fieldLabel}>{label}</span>
      <span style={{ minHeight: 44, display: 'flex', alignItems: 'center', fontSize: 15 }}>
        <strong>{name}</strong>&nbsp;<span style={ui.muted}>(you)</span>
      </span>
    </div>
  );
}

export type PasswordRequest = {
  /** What is being signed off, such as "Skim, Till 2". */
  action: string;
  /** Managers who re-enter their password: one, or both at a handover. */
  signers: string[];
  witness?: string;
  onSigned: () => void;
};

/** Demo only: any password this long signs. */
export const MOCK_PASSWORD_MIN = 4;

/**
 * The manager proves it was them by re-entering their password, as they do in
 * Pret's current system. A witness is named, not asked to sign in.
 */
export function usePasswordSignOff() {
  const [request, setRequest] = useState<PasswordRequest | null>(null);
  // Taken before the dialog mounts: the password field's autofocus would otherwise be remembered as the opener.
  const opener = useRef<HTMLElement | null>(null);
  const ask = (r: PasswordRequest) => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setRequest(r);
  };
  const close = () => {
    setRequest(null);
    const back = opener.current;
    requestAnimationFrame(() => { if (back?.isConnected) back.focus(); });
  };
  const dialog = request ? <PasswordDialog request={request} onClose={close} /> : null;
  return { ask, dialog };
}

function PasswordDialog({ request, onClose }: { request: PasswordRequest; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [passwords, setPasswords] = useState<string[]>(request.signers.map(() => ''));
  const [tried, setTried] = useState(false);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  const missing = request.signers.filter((_, i) => passwords[i].length < MOCK_PASSWORD_MIN);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (missing.length) return;
    onClose();
    request.onSigned();
  };
  return (
    <dialog
      ref={ref}
      aria-labelledby="sign-off-title"
      aria-describedby="sign-off-lead"
      onCancel={e => { e.preventDefault(); onClose(); }}
      style={{ border: 'none', borderRadius: 14, padding: 0, margin: 'auto', width: 'min(420px, calc(100vw - 32px))', boxShadow: '0 12px 40px rgba(0,0,0,0.18)' }}
    >
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: 20 }}>
        <h2 id="sign-off-title" style={{ ...ui.h2, fontSize: 17 }}>Sign off: {request.action}</h2>
        <p id="sign-off-lead" style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>
          {request.signers.length > 1 ? 'Each manager enters their Edify password.' : `${request.signers[0]}, enter your Edify password to sign this off.`}
          {request.witness ? ` Witnessed by ${request.witness}.` : ''}
        </p>
        {request.signers.map((name, i) => (
          <label key={name} style={ui.field}>
            <span style={ui.fieldLabel}>{request.signers.length > 1 ? `${name}, password` : 'Password'}</span>
            <input
              type="password"
              autoComplete="current-password"
              autoFocus={i === 0}
              value={passwords[i]}
              aria-invalid={tried && passwords[i].length < MOCK_PASSWORD_MIN}
              onChange={e => setPasswords(prev => prev.map((p, j) => (j === i ? e.target.value : p)))}
              style={{ ...ui.input, minHeight: 44 }}
            />
          </label>
        ))}
        <p style={ui.muted}>Demo: any password of {MOCK_PASSWORD_MIN} or more characters works.</p>
        {tried && missing.length > 0 && (
          <div role="alert" style={{ color: 'var(--color-error)', fontSize: 13, lineHeight: 1.5 }}>
            {missing.map(n => <div key={n}>Enter {request.signers.length > 1 ? `${n}'s` : 'your'} password.</div>)}
          </div>
        )}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <button type="button" style={ui.ghostBtn} onClick={onClose}>Cancel</button>
          <button type="submit" style={ui.primaryBtn}>Sign off</button>
        </div>
      </form>
    </dialog>
  );
}

/** A tick box for a step done on paper or at the till, such as putting the float back. */
export function Check({ id, label, checked, onChange }: { id: string; label: ReactNode; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label htmlFor={id} style={{ display: 'flex', gap: 10, alignItems: 'center', minHeight: 44, fontSize: 14, cursor: 'pointer' }}>
      <input id={id} type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} style={{ width: 20, height: 20, margin: 0, accentColor: 'var(--color-accent-active)' }} />
      <span>{label}</span>
    </label>
  );
}

/** A section that opens on tap. `defaultOpen` can change after load; once the user taps, their choice sticks. */
export function Disclosure({ label, defaultOpen = false, children }: { label: ReactNode; defaultOpen?: boolean; children: ReactNode }) {
  const [choice, setChoice] = useState<boolean | null>(null);
  const open = choice ?? defaultOpen;
  const id = useId();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setChoice(!open)}
        style={{ ...ui.textBtn, display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 44, alignSelf: 'flex-start', fontSize: 14, fontWeight: 600 }}
      >
        <ChevronRight size={18} aria-hidden style={{ transform: open ? 'rotate(90deg)' : 'none', transition: 'transform 120ms', flexShrink: 0 }} />
        {label}
      </button>
      <div id={id} hidden={!open} style={{ display: open ? 'flex' : 'none', flexDirection: 'column', gap: 10 }}>{children}</div>
    </div>
  );
}

/**
 * Change a saved value without losing it. Keeps the original, the new value,
 * who, when, why and (for money) who approved it.
 */
export function CorrectionControl({
  recordId, field, label, current, kind, people, me, onSave, buttonText = 'Correct', buttonStyle = ui.ghostBtn,
}: {
  recordId: string;
  field: string;
  label: string;
  current: string | number;
  kind: 'money' | 'text';
  people: string[];
  me: string;
  onSave: (c: Correction) => void;
  /** Visible button text when a row has more than one thing to correct. */
  buttonText?: string;
  buttonStyle?: CSSProperties;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(String(current));
  const [reason, setReason] = useState('');
  const [approver, setApprover] = useState('');
  const needsApproval = kind === 'money';
  const approvers = people.filter(p => p !== me);
  const changed = value.trim() !== '' && value.trim() !== String(current);
  const ok = changed && reason.trim().length > 3 && (!needsApproval || !!approver);

  if (!open) {
    return (
      <button type="button" style={buttonStyle} onClick={() => setOpen(true)} aria-label={`Correct ${label.toLowerCase()}`}>
        {buttonText}
      </button>
    );
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 10, border: '1px solid var(--color-border)', borderRadius: 10, background: 'var(--color-bg-surface)', minWidth: 260 }}>
      <span style={ui.fieldLabel}>Correct {label.toLowerCase()}. The original is kept.</span>
      <label style={ui.field}>
        <span style={ui.fieldLabel}>New value</span>
        <input
          style={ui.input}
          inputMode={kind === 'money' ? 'decimal' : 'text'}
          value={value}
          onChange={e => setValue(e.target.value)}
        />
      </label>
      <label style={ui.field}>
        <span style={ui.fieldLabel}>Reason</span>
        <input style={ui.input} value={reason} onChange={e => setReason(e.target.value)} placeholder="What went wrong" />
      </label>
      {needsApproval && (
        <PersonSelect id={`approve-${recordId}-${field}`} label="Approved by" value={approver} onChange={setApprover} people={approvers} allowNone />
      )}
      <div style={{ display: 'flex', gap: 8 }}>
        <button
          type="button"
          style={{ ...ui.primaryBtn, opacity: ok ? 1 : 0.5, cursor: ok ? 'pointer' : 'not-allowed' }}
          disabled={!ok}
          onClick={() => {
            onSave({
              id: newId('corr'), recordId, field, label,
              from: current, to: kind === 'money' ? Number(value) : value.trim(),
              reason: reason.trim(), by: me, when: cashNow().toISOString(),
              approvedBy: needsApproval ? approver : undefined,
            });
            setOpen(false);
            setReason('');
            setApprover('');
          }}
        >
          Save correction
        </button>
        <button type="button" style={ui.ghostBtn} onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </div>
  );
}

export function CorrectionTrail({ recordId, corrections }: { recordId: string; corrections: Correction[] }) {
  const mine = corrections.filter(c => c.recordId === recordId);
  if (!mine.length) return null;
  const show = (c: Correction, v: string | number) => (typeof v === 'number' ? money(v) : v || 'blank');
  return (
    <ul style={{ ...ui.list, gap: 4 }} aria-label="Corrections">
      {mine.map(c => (
        <li key={c.id} style={{ fontSize: 12, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
          {c.kind === 'replaced-bag' ? (
            <>
              <strong style={{ color: 'var(--color-text-primary)' }}>Bag <s>{show(c, c.from)}</s> replaced with {show(c, c.to)}</strong>{' '}
              by {c.by}, {whenLabel(c.when)}{c.passwordSigned ? ', signed with password' : ''}. Reason: {c.reason} Sent to Audit.
            </>
          ) : (
            <>
              <strong style={{ color: 'var(--color-text-primary)' }}>{c.label} corrected</strong>{' '}
              from <s>{show(c, c.from)}</s> to {show(c, c.to)} by {c.by}, {whenLabel(c.when)}.
              {c.approvedBy ? ` Approved by ${c.approvedBy}.` : ''} Reason: {c.reason}
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

export function Corrected({ show, isCorrected }: { show: ReactNode; isCorrected: boolean }) {
  return (
    <span>
      {show}
      {isCorrected && <span style={{ ...ui.pill('neutral'), marginLeft: 6, fontSize: 11 }}>Corrected</span>}
    </span>
  );
}

export function downloadCsv(filename: string, rows: (string | number)[][]) {
  const esc = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const blob = new Blob([rows.map(r => r.map(esc).join(',')).join('\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export { timeOf };
