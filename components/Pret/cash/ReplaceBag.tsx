'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { cashNow } from '@/components/Pret/cashClock';
import * as ui from '../supportCentreUi';
import { money } from '../cashFixtures';
import { newId, type BagTarget, type Correction } from '../cashStore';
import { MOCK_PASSWORD_MIN } from './CashUi';

type Why = 'typo' | 'new-bag';

const WHY: { id: Why; label: string; help: string; record: string }[] = [
  { id: 'typo', label: 'I typed the number wrong', help: 'The bag is fine. Only the number in Edify is wrong.', record: 'Typed the number wrong.' },
  { id: 'new-bag', label: 'The cash is in a new bag', help: 'The bag was opened or torn, so the cash was moved to a new one.', record: 'Cash moved to a new bag.' },
];

type Options = {
  me: string;
  /** Pret signs with the manager's password; other set-ups sign as the person logged in. */
  password: boolean;
  /** Bag numbers already used in the shop, so a new bag can't reuse one. */
  taken?: string[];
  onSave: (corrections: Correction[]) => void;
};

/**
 * Replace a bag's number without deleting it: the old number stays on the
 * record, marked as replaced, and Audit is told.
 */
export function useReplaceBag(opts: Options) {
  const [target, setTarget] = useState<BagTarget | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const open = (t: BagTarget) => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setTarget(t);
  };
  const close = () => {
    setTarget(null);
    const back = opener.current;
    requestAnimationFrame(() => { if (back?.isConnected) back.focus(); });
  };
  const dialog = target ? <ReplaceBagDialog target={target} opts={opts} onClose={close} /> : null;
  return { open, dialog };
}

function ReplaceBagDialog({ target, opts, onClose }: { target: BagTarget; opts: Options; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [why, setWhy] = useState<Why | ''>('');
  const [bagNo, setBagNo] = useState('');
  const [slip, setSlip] = useState(target.slipNo ?? '');
  const [details, setDetails] = useState('');
  const [password, setPassword] = useState('');
  const [tried, setTried] = useState(false);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const showSlip = target.slipNo !== undefined;
  const newNo = bagNo.trim();
  const problems: string[] = [];
  if (!why) problems.push('Choose what happened.');
  if (!newNo) problems.push('Enter the new inner bag number.');
  else if (newNo === target.bagNo) problems.push('The new bag number is the same as the old one.');
  else if (opts.taken?.includes(newNo)) problems.push(`Bag ${newNo} is already in Edify. Check the number on the seal.`);
  if (showSlip && !slip.trim()) problems.push('Enter the paying-in slip number.');
  if (why === 'new-bag' && details.trim().length < 4) problems.push('Say why the bag was opened and who opened it.');
  if (opts.password && password.length < MOCK_PASSWORD_MIN) problems.push('Enter your password.');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (problems.length || !why) return;
    const when = cashNow().toISOString();
    const reason = `${WHY.find(w => w.id === why)!.record}${details.trim() ? ` ${details.trim()}` : ''}`;
    const out: Correction[] = [{
      id: newId('corr'), recordId: target.recordId, field: target.bagField, label: 'Inner bag number',
      from: target.bagNo, to: newNo, reason, by: opts.me, when, kind: 'replaced-bag', passwordSigned: opts.password,
    }];
    if (showSlip && slip.trim() !== target.slipNo) {
      out.push({
        id: newId('corr'), recordId: target.recordId, field: target.slipField, label: 'Paying-in slip',
        from: target.slipNo ?? '', to: slip.trim(), reason, by: opts.me, when,
      });
    }
    onClose();
    opts.onSave(out);
  };

  const radio = (w: (typeof WHY)[number]) => (
    <label key={w.id} style={{
      display: 'flex', gap: 10, alignItems: 'flex-start', minHeight: 44, padding: '10px 12px', borderRadius: 10, cursor: 'pointer',
      border: `1px solid ${why === w.id ? 'var(--color-accent-active)' : 'var(--color-border)'}`,
    }}>
      <input type="radio" name="replace-why" value={w.id} checked={why === w.id} onChange={() => setWhy(w.id)}
        style={{ width: 18, height: 18, margin: '1px 0 0', accentColor: 'var(--color-accent-active)' }} />
      <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={{ fontSize: 14, fontWeight: 600 }}>{w.label}</span>
        <span style={{ fontSize: 12.5, color: 'var(--color-text-secondary)' }}>{w.help}</span>
      </span>
    </label>
  );

  return (
    <dialog
      ref={ref}
      aria-labelledby="replace-title"
      aria-describedby="replace-lead"
      onCancel={e => { e.preventDefault(); onClose(); }}
      style={{ border: 'none', borderRadius: 14, padding: 0, margin: 'auto', width: 'min(460px, calc(100vw - 32px))', boxShadow: '0 12px 40px rgba(0,0,0,0.18)' }}
    >
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: 20 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <h2 id="replace-title" style={{ ...ui.h2, fontSize: 17 }}>Replace bag {target.bagNo}</h2>
          <p id="replace-lead" style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>
            {target.what}, {money(target.value)}. The old number stays on the record and Audit is told.
          </p>
        </div>
        <fieldset style={{ border: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <legend style={{ ...ui.fieldLabel, marginBottom: 6 }}>What happened</legend>
          {WHY.map(radio)}
        </fieldset>
        <label style={ui.field}>
          <span style={ui.fieldLabel}>New inner bag number</span>
          <input style={ui.input} inputMode="numeric" autoComplete="off" value={bagNo} aria-invalid={tried && !newNo} onChange={e => setBagNo(e.target.value)} />
        </label>
        {showSlip && (
          <label style={ui.field}>
            <span style={ui.fieldLabel}>Paying-in slip number</span>
            <input style={ui.input} autoComplete="off" value={slip} onChange={e => setSlip(e.target.value)} />
            <span style={ui.muted}>Change it only if you wrote a new slip for the new bag.</span>
          </label>
        )}
        <label style={ui.field}>
          <span style={ui.fieldLabel}>{why === 'new-bag' ? 'Why was it opened, and who opened it?' : 'Anything to add (optional)'}</span>
          <input style={ui.input} value={details} onChange={e => setDetails(e.target.value)} />
        </label>
        {opts.password && (
          <label style={ui.field}>
            <span style={ui.fieldLabel}>{opts.me}, your Edify password</span>
            <input type="password" autoComplete="current-password" style={ui.input} value={password}
              aria-invalid={tried && password.length < MOCK_PASSWORD_MIN} onChange={e => setPassword(e.target.value)} />
            <span style={ui.muted}>Demo: any password of {MOCK_PASSWORD_MIN} or more characters works.</span>
          </label>
        )}
        {tried && problems.length > 0 && (
          <div role="alert" style={{ color: 'var(--color-error)', fontSize: 13, lineHeight: 1.5 }}>
            {problems.map(p => <div key={p}>{p}</div>)}
          </div>
        )}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <button type="button" style={ui.ghostBtn} onClick={onClose}>Cancel</button>
          <button type="submit" style={ui.primaryBtn}>Replace bag</button>
        </div>
      </form>
    </dialog>
  );
}
