'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ImageIcon, X } from 'lucide-react';
import { TEAM_MEMBER, personFor } from '@/components/Pret/people';
import { PhotoPicker } from '../ClaimSheet';
import { reasonById, type ClaimPhoto } from '../claims';
import {
  approveClaim,
  arrangeCctv,
  askLookAgain,
  chaseBfl,
  declineClaim,
  flagClaim,
  overrideClaim,
  resubmitClaim,
  shopNameOf,
  uploadCctv,
  useAllClaims,
} from './bflClaims';
import { countedText, creditValue, describeCredit, statusOf, useDeliveryDemo, useDeliveryNow, type ClaimRoute, type DeliveryCredit } from './bflDeliveries';
import { codeToConfirm, photosNeeded, rejectionOf, shopType, shortDay, STATUS, workingDaysBetween, type Tone } from './bflRules';

/** Screen 5: one claim, wherever it started. The shop and the Support Centre see the same record with different actions. */

export type DrawerView = 'shop' | 'pret';

const ROUTE: Record<ClaimRoute, string> = {
  door: 'Claimed at the door',
  special: 'Special credit',
  recall: 'Recall credit',
  settled: 'Noted by the driver',
  refused: 'Refused at the door',
  bfl: 'Raised by BFL',
};

const first = (name: string) => name.split(' ')[0];
const gbp = (n: number) => `${n < 0 ? '−' : ''}£${Math.abs(n).toFixed(2)}`;
const at = (iso: string) => {
  const d = new Date(iso);
  return `${shortDay(d)}, ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
};

/** How a claim's status reads on a chip. */
export function statusLabelOf(c: DeliveryCredit): string {
  if (c.override) return `Support Centre: ${c.override.outcome}`;
  if (c.status === 'rejected') return `Rejected: ${rejectionOf(c.rejection)?.label ?? 'no reason given'}`;
  if (c.status === 'more-evidence' && c.dueAt) return `Evidence due ${new Date(c.dueAt).toLocaleDateString('en-GB', { weekday: 'short' })}`;
  if (c.status === 'investigating' && c.cctv === 'shop-needed') return 'CCTV needed';
  return STATUS[c.status].label;
}

export const toneOf = (c: DeliveryCredit): Tone => STATUS[statusOf(c)].tone;

export const TONE: Record<Tone, CSSProperties> = {
  wait: { background: 'var(--color-warning-light)', borderColor: 'var(--color-warning-border)', color: 'var(--color-warning)' },
  good: { background: 'var(--color-success-light)', borderColor: 'var(--color-success-border)', color: 'var(--color-success)' },
  bad: { background: 'var(--color-error-light)', borderColor: 'var(--color-error-border)', color: 'var(--color-error)' },
  info: { background: 'var(--color-bg-hover)', borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' },
  muted: { background: 'var(--color-bg-hover)', borderColor: 'var(--color-border-subtle)', color: 'var(--color-text-secondary)' },
};

/** A claim's status as a chip. With onOpen it's a button that opens the drawer. */
export function StatusChip({ c, onOpen, prefix }: { c: DeliveryCredit; onOpen?: () => void; prefix?: string }) {
  const label = `${prefix ? `${prefix} · ` : ''}${statusLabelOf(c)}`;
  const style = { ...CHIP, ...TONE[toneOf(c)] };
  if (!onOpen) return <span style={style}>{label}</span>;
  return (
    <button type="button" onClick={onOpen} aria-label={`${label}. Open the claim on ${c.lineName}`} style={{ ...style, cursor: 'pointer', minHeight: 32 }}>
      {label}
    </button>
  );
}

export default function ClaimDrawer({ id, view, onClose }: { id: string; view: DrawerView; onClose: () => void }) {
  const all = useAllClaims();
  const [, setDemo] = useDeliveryDemo();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setDemo((d) => (d.focus === id ? d : { ...d, focus: id }));
    return () => setDemo((d) => (d.focus === id ? { ...d, focus: undefined } : d));
  }, [id, setDemo]);

  useEffect(() => {
    closeRef.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onClose]);

  const c = all?.find((x) => x.id === id);
  if (!all) return null;

  return createPortal(
    <div role="presentation" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} style={OVERLAY}>
      <aside role="dialog" aria-modal aria-labelledby="claim-drawer-title" style={PANEL}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2 id="claim-drawer-title" style={{ margin: 0, fontSize: 19, fontWeight: 700, lineHeight: 1.3 }}>{c ? c.lineName : 'Claim not found'}</h2>
            {c && (
              <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--color-text-secondary)' }}>
                {view === 'pret' ? `${shopNameOf(c.siteId)} · ` : ''}{ROUTE[c.route ?? 'special']} · {c.route === 'recall' ? c.recallRef ? `reference ${c.recallRef}` : 'no reference' : c.grnNumber}
              </p>
            )}
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" style={ICON_BTN}><X size={18} aria-hidden /></button>
        </div>
        {c ? <Body c={c} view={view} /> : <p style={P}>This claim isn&apos;t in the record any more. Clearing claims in the demo panel removes it.</p>}
      </aside>
    </div>,
    document.body,
  );
}

function Body({ c, view }: { c: DeliveryCredit; view: DrawerView }) {
  const now = useDeliveryNow() ?? new Date();
  const [demo] = useDeliveryDemo();
  const value = creditValue(c);
  const reason = c.route === 'refused' ? 'Refused at the door' : reasonById(c.reason).label;
  const code = c.code ? `${c.code}${codeToConfirm(c.code, c.reason) ? ', to confirm' : ''}` : 'Set by BFL when it decides';
  const photos = Object.entries(c.photos ?? {}).concat(c.photo ? [['photo', c.photo]] : []) as [string, ClaimPhoto][];
  const details = c.bflNote ?? describeCredit(c);

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <StatusChip c={c} />
        {c.cnRef && <span style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{c.cnRef}</span>}
      </div>

      <dl style={FACTS}>
        <Fact k="Reason" v={reason} />
        <Fact k="BFL code" v={code} />
        <Fact k="Quantity" v={countedText(c)} />
        <Fact k={value < 0 ? 'Recharge' : 'Value'} v={gbp(value)} />
        <Fact k="Raised by" v={`${c.by}${c.byRole && c.by !== 'BFL' ? `, ${c.byRole}` : ''}`} />
        {c.decidedBy && <Fact k={c.status === 'declined' ? 'Declined by' : 'Approved by'} v={c.decidedBy} />}
      </dl>
      <p style={{ ...P, color: 'var(--color-text-secondary)' }}>{details}</p>

      {photos.length > 0 && (
        <Section title="Evidence">
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {photos.map(([key, p]) => (
              <li key={key} style={{ display: 'flex', flexDirection: 'column', gap: 4, width: 92 }}>
                {p.src === 'demo' ? (
                  <span aria-hidden style={THUMB}><ImageIcon size={22} /></span>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.src} alt={`Evidence: ${key}`} style={{ ...THUMB, objectFit: 'cover' }} />
                )}
                <span style={{ fontSize: 12, color: 'var(--color-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {c.override && (
        <p style={{ ...NOTE, ...TONE.info }}>
          <strong>BFL:</strong> {STATUS[c.override.was].label}{c.override.wasRejection ? `, ${rejectionOf(c.override.wasRejection)?.label}` : ''}.{' '}
          <strong>{c.override.by}:</strong> {c.override.outcome}, {c.override.reason}.
        </p>
      )}
      {c.flag && <p style={{ ...NOTE, ...TONE.wait }}><strong>Exceptional circumstances:</strong> {c.flag}</p>}

      <Actions c={c} view={view} now={now} asManager={demo.raiseAs === 'manager'} />

      <Section title="Timeline">
        <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {(c.events ?? [{ at: c.at, by: c.by, text: `Raised by ${first(c.by)}.` }]).map((e, i) => (
            <li key={i} style={{ display: 'grid', gridTemplateColumns: '14px 1fr', gap: 8 }}>
              <span aria-hidden style={{ width: 10, height: 10, marginTop: 5, borderRadius: 10, background: e.status ? (TONE[STATUS[e.status].tone].color as string) : 'var(--color-border)' }} />
              <div>
                <div style={{ fontSize: 13.5, lineHeight: 1.45 }}>{e.text}</div>
                <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{at(e.at)} · {e.by}</div>
              </div>
            </li>
          ))}
        </ol>
      </Section>
    </>
  );
}

function Actions({ c, view, now, asManager }: { c: DeliveryCredit; view: DrawerView; now: Date; asManager: boolean }) {
  const status = statusOf(c);
  const shop = view === 'shop';
  const byBfl = c.route === 'settled' || c.route === 'refused' || c.route === 'bfl';
  const manager = personFor(c.siteId);
  const me = shop ? (asManager ? manager : TEAM_MEMBER) : null;

  return (
    <>
      {status === 'waiting' && shop && (
        asManager ? (
          <Section title={`${first(c.by)} asked for this credit`}>
            <p style={P}>It goes to BFL once you approve it.</p>
            <Row>
              <button type="button" onClick={() => declineClaim(c, manager.name)} style={BTN}>Decline</button>
              <button type="button" onClick={() => approveClaim(c, manager.name)} style={BTN_PRIMARY}>Approve and send</button>
            </Row>
          </Section>
        ) : <p style={{ ...NOTE, ...TONE.wait }}>Waiting for {first(manager.name)} to approve it before it goes to BFL.</p>
      )}

      {status === 'more-evidence' && !c.override && <MoreEvidence c={c} now={now} canAct={shop} by={me?.name ?? c.by} />}

      {status === 'investigating' && !c.override && (
        <Section title="BFL is investigating">
          {c.investigate && <p style={P}>Because {c.investigate}.</p>}
          {c.cctv === 'shop-needed' && (
            <>
              <p style={{ ...NOTE, ...TONE.wait }}>
                {shop ? 'BFL needs your CCTV' : 'BFL needs the shop’s CCTV'}{c.ask ? ` ${c.ask.replace(/^BFL needs CCTV /, '').replace(/\.$/, '')}` : ''}.{c.dueAt ? ` Upload it by ${shortDay(new Date(c.dueAt))} or the claim is rejected.` : ''}
              </p>
              {shop && <Row><button type="button" onClick={() => uploadCctv(c, me?.name ?? c.by)} style={BTN_PRIMARY}>Upload CCTV</button></Row>}
            </>
          )}
          {c.cctv === 'pret-logistics' && <p style={P}>Pret Logistics is getting the CCTV for BFL{c.dueAt ? `, due ${shortDay(new Date(c.dueAt))}` : ''}.</p>}
          {c.cctv === 'shop-uploaded' && <p style={P}>{shop ? 'You uploaded' : 'The shop uploaded'} the CCTV. BFL is reviewing it.</p>}
          {!c.cctv && <p style={P}>BFL checks its warehouse stock and the other shops on the route before it decides.</p>}
        </Section>
      )}

      {status === 'rejected' && !c.override && <Rejected c={c} shop={shop} by={me?.name ?? c.by} />}

      {view === 'pret' && !byBfl && <PretActions c={c} />}
    </>
  );
}

function MoreEvidence({ c, now, canAct, by }: { c: DeliveryCredit; now: Date; canAct: boolean; by: string }) {
  const [photos, setPhotos] = useState<Record<string, ClaimPhoto>>({});
  const [comment, setComment] = useState('');
  const [tried, setTried] = useState(false);
  const due = c.dueAt ? new Date(c.dueAt) : null;
  const left = due ? workingDaysBetween(now, due) : null;
  const past = !!due && now >= due;
  const slots = photosNeeded(c, c.lineName);
  const ready = Object.keys(photos).length > 0 || !!comment.trim();
  const shown = slots.length ? slots : [{ key: 'more', label: 'Another photo', of: 'the product' }];
  const missing = ready ? null : `Add a photo of ${shown.map((s) => s.of).join(' or ')}, or a comment for BFL.`;
  const hintId = `resubmit-${c.id}`;
  return (
    <Section title="More evidence needed">
      {c.ask && <p style={P}>{c.ask}</p>}
      {due && (
        <p style={{ ...NOTE, ...(past ? TONE.bad : TONE.wait) }}>
          {past
            ? "Rejected, the evidence wasn't resubmitted in time. No appeal."
            : `Due ${shortDay(due)}: ${left === 0 ? 'today' : `${left} working ${left === 1 ? 'day' : 'days'} left`}. If it isn't resubmitted by then, BFL rejects it with no appeal.`}
        </p>
      )}
      {canAct && !past && (
        <>
          {shown.map((s) => (
            <div key={s.key} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={LABEL}>{s.label}</span>
              <PhotoPicker photo={photos[s.key]} of={s.of} onChange={(p) => setPhotos((prev) => { const next = { ...prev }; if (p) next[s.key] = p; else delete next[s.key]; return next; })} />
            </div>
          ))}
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={LABEL}>Comment for BFL</span>
            <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={2} style={TEXTAREA} />
          </label>
          {missing && <p id={hintId} role={tried ? 'alert' : undefined} style={{ margin: 0, fontSize: 14, fontWeight: 600, color: tried ? 'var(--color-error)' : 'var(--color-text-secondary)' }}>{missing}</p>}
          <Row><button type="button" aria-describedby={missing ? hintId : undefined} onClick={() => (ready ? resubmitClaim(c, { photos, comment, by }) : setTried(true))} style={BTN_PRIMARY}>Resubmit</button></Row>
        </>
      )}
    </Section>
  );
}

function Rejected({ c, shop, by }: { c: DeliveryCredit; shop: boolean; by: string }) {
  const [note, setNote] = useState('');
  const r = rejectionOf(c.rejection);
  return (
    <Section title={`Rejected: ${r?.label ?? 'no reason given'}`}>
      {r && <p style={P}>{r.meaning}.</p>}
      {c.noAppeal && <p style={{ ...NOTE, ...TONE.bad }}>{c.rejection === 'insufficient' && c.cctv ? 'No CCTV reached BFL by the deadline.' : "The evidence wasn't resubmitted in time."} No appeal.</p>}
      {c.lookAgain ? (
        <p style={{ ...NOTE, ...TONE.info }}>
          {shop && c.lookAgain.by === by ? 'You' : first(c.lookAgain.by)} asked the Support Centre to look again on {shortDay(new Date(c.lookAgain.at))}{c.lookAgain.note ? `: "${c.lookAgain.note}"` : '.'}
        </p>
      ) : shop && !c.noAppeal && (
        <>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={LABEL}>Why should the Support Centre look again?</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="e.g. The van came at 10:50, after the cut-off" style={TEXTAREA} />
          </label>
          <Row><button type="button" onClick={() => askLookAgain(c, note, by)} style={BTN}>Ask the Support Centre to look again</button></Row>
        </>
      )}
    </Section>
  );
}

function PretActions({ c }: { c: DeliveryCredit }) {
  const [outcome, setOutcome] = useState<'accepted' | 'rejected' | null>(null);
  const [reason, setReason] = useState('');
  const [flag, setFlag] = useState('');
  const [flagging, setFlagging] = useState(false);
  const open = STATUS[c.status].open && !c.override;
  const equity = shopType(c.siteId) === 'equity';
  return (
    <Section title="Support Centre">
      {!c.override && (
        <>
          <span style={LABEL} id={`outcome-${c.id}`}>Change the outcome</span>
          <div role="group" aria-labelledby={`outcome-${c.id}`} style={{ display: 'flex', gap: 8 }}>
            {(['accepted', 'rejected'] as const).map((o) => (
              <button key={o} type="button" aria-pressed={outcome === o} onClick={() => setOutcome(o)} style={{ ...SEG, ...(outcome === o ? SEG_ON : null) }}>{o === 'accepted' ? 'Accept' : 'Reject'}</button>
            ))}
          </div>
          {outcome && (
            <>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={LABEL}>Reason, kept beside BFL&apos;s response</span>
                <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} placeholder="e.g. the delivery arrived after 10:30" style={TEXTAREA} />
              </label>
              <Row>
                <button type="button" disabled={!reason.trim()} onClick={() => { overrideClaim(c, outcome, reason); setOutcome(null); setReason(''); }} style={{ ...BTN_PRIMARY, opacity: reason.trim() ? 1 : 0.45 }}>
                  Change to {outcome}
                </button>
              </Row>
            </>
          )}
        </>
      )}
      <Row>
        {open && equity && c.status === 'investigating' && c.cctv !== 'pret-logistics' && (
          <button type="button" onClick={() => arrangeCctv(c)} style={BTN}>Arrange CCTV</button>
        )}
        {open && <button type="button" onClick={() => chaseBfl(c)} style={BTN}>Chase BFL</button>}
        {!c.flag && <button type="button" aria-expanded={flagging} onClick={() => setFlagging((f) => !f)} style={BTN}>Flag exceptional circumstances</button>}
      </Row>
      {flagging && !c.flag && (
        <>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={LABEL}>What happened</span>
            <textarea value={flag} onChange={(e) => setFlag(e.target.value)} rows={2} placeholder="e.g. road closure, van four hours late" style={TEXTAREA} />
          </label>
          <Row><button type="button" disabled={!flag.trim()} onClick={() => { flagClaim(c, flag); setFlagging(false); }} style={{ ...BTN_PRIMARY, opacity: flag.trim() ? 1 : 0.45 }}>Flag it</button></Row>
        </>
      )}
    </Section>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 14, borderTop: '1px solid var(--color-border-subtle)' }}>
      <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{title}</h3>
      {children}
    </section>
  );
}

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt style={LABEL}>{k}</dt>
      <dd style={{ margin: '2px 0 0', fontSize: 14, fontWeight: 600 }}>{v}</dd>
    </div>
  );
}

const Row = ({ children }: { children: ReactNode }) => <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{children}</div>;

const OVERLAY: CSSProperties = { position: 'fixed', inset: 0, zIndex: 9998, display: 'flex', justifyContent: 'flex-end', background: 'rgba(0,0,0,0.32)' };
const PANEL: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16, width: '100%', maxWidth: 480, height: '100%', overflowY: 'auto', boxSizing: 'border-box', padding: '20px 22px 40px', background: '#fff', boxShadow: '-12px 0 40px rgba(0,0,0,0.12)', fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)' };
const ICON_BTN: CSSProperties = { display: 'grid', placeItems: 'center', width: 40, height: 40, flexShrink: 0, padding: 0, border: 'none', borderRadius: 100, background: 'none', color: 'var(--color-text-secondary)', cursor: 'pointer' };
const CHIP: CSSProperties = { display: 'inline-flex', alignItems: 'center', padding: '3px 10px', borderRadius: 999, borderWidth: 1, borderStyle: 'solid', fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap', fontFamily: 'var(--font-primary)' };
const FACTS: CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 16px', margin: 0 };
const LABEL: CSSProperties = { fontSize: 12, fontWeight: 700, letterSpacing: '0.03em', textTransform: 'uppercase', color: 'var(--color-text-secondary)' };
const P: CSSProperties = { margin: 0, fontSize: 14, lineHeight: 1.5 };
const NOTE: CSSProperties = { margin: 0, padding: '10px 14px', borderRadius: 10, borderWidth: 1, borderStyle: 'solid', fontSize: 13.5, lineHeight: 1.45, color: 'var(--color-text-primary)' };
const THUMB: CSSProperties = { display: 'grid', placeItems: 'center', width: 92, height: 72, borderRadius: 8, background: 'var(--color-bg-hover)', color: 'var(--color-text-secondary)' };
const TEXTAREA: CSSProperties = { padding: '10px 12px', borderRadius: 10, border: '1.5px solid var(--color-border)', font: 'inherit', fontSize: 14, resize: 'vertical' };
const BTN: CSSProperties = { display: 'inline-flex', alignItems: 'center', minHeight: 40, padding: '0 16px', borderRadius: 100, border: '1.5px solid var(--color-border)', background: '#fff', fontSize: 14, fontWeight: 600, fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)', cursor: 'pointer' };
const BTN_PRIMARY: CSSProperties = { ...BTN, border: 'none', background: 'var(--color-accent-active)', color: '#fff', fontWeight: 700 };
const SEG: CSSProperties = { ...BTN, minHeight: 40 };
const SEG_ON: CSSProperties = { borderColor: 'var(--color-accent-active)', background: 'var(--color-accent-active)', color: '#fff' };
