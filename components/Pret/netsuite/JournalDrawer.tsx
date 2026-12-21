'use client';

import { Fragment, useState, type ReactNode } from 'react';
import DrawerShell from '@/components/ScheduledReports/DrawerShell';
import StyledSelect from '@/components/ui/StyledSelect';
import { Notice } from '@/components/Pret/cash/CashUi';
import {
  DEPT_BY_NUMBER, LINE_BY_ID, PLACEHOLDERS, REASON_BY_ID, SHOP_BY_ID, SUBSIDIARY_BY_ID, accountLabel, longDate, money, stampLabel, timeOf,
} from './nsFixtures';
import {
  ADJUSTABLE_LINES, STATUS_LABEL, entryById, receivedFood, receivedPackaging, seedAdjustment, transferById, type Journal, type JournalLine,
} from './nsEngine';
import { acceptTransfer, journalTypeName, postAdjustingJournal, retryJournals, useNetSuite } from './nsStore';
import {
  JournalStatusPill, Td, Th, disabledStyle, inputStyle, labelText, linkBtn, muted, primaryBtn, secondaryBtn, srOnly, subHeading, table, tableWrap,
  Badge,
} from './NetSuiteUi';

const shopName = (id: string) => SHOP_BY_ID.get(id)?.name ?? id;
const deptLabel = (n: string | null) => (n ? `${n}${DEPT_BY_NUMBER.get(n) ? ` · ${DEPT_BY_NUMBER.get(n)!.name}` : ''}` : 'None');

function payloadOf(j: Journal) {
  return {
    externalId: j.reference,
    tranDate: j.date,
    subsidiary: j.subsidiaryId ? SUBSIDIARY_BY_ID.get(j.subsidiaryId)?.name : null,
    memo: `${journalTypeName(j.type)}, ${shopName(j.shopId)}`,
    ...(j.adjusts ? { reversalOf: j.adjusts } : {}),
    lines: j.lines.map(l => ({
      account: l.account,
      department: l.department,
      memo: l.memo,
      ...(l.debit ? { debit: (l.debit / 100).toFixed(2) } : { credit: (l.credit / 100).toFixed(2) }),
      taxCode: j.taxCode,
    })),
  };
}

function Facts({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 170px) minmax(0, 1fr)', gap: '8px 14px', fontSize: 12.5 }}>
      {items.map(i => (
        <Fragment key={i.label}>
          <dt style={{ color: 'var(--color-text-secondary)', fontWeight: 600 }}>{i.label}</dt>
          <dd style={{ margin: 0, color: 'var(--color-text-primary)' }}>{i.value}</dd>
        </Fragment>
      ))}
    </dl>
  );
}

function SourceRows({ line }: { line: JournalLine }) {
  if (line.sourceKind === 'transfer') {
    const transfers = line.sources.map(transferById).filter(t => !!t);
    const pack = line.slot === 'packaging';
    return (
      <table style={table}>
        <caption style={srOnly}>Transfers behind {line.memo}</caption>
        <thead><tr><Th>From</Th><Th>To</Th><Th align="right">Sent</Th><Th>Turned away</Th><Th align="right">Posted</Th><Th>Accepted by receiver</Th></tr></thead>
        <tbody>
          {transfers.map(t => {
            const turnedAway = (pack ? t!.rejected?.packaging : t!.rejected?.food) ?? 0;
            return (
              <tr key={t!.id}>
                <Td>{shopName(t!.fromId)}</Td><Td>{shopName(t!.toId)}</Td>
                <Td align="right">{money(pack ? t!.packaging : t!.food)}</Td>
                <Td muted>{turnedAway ? `${money(turnedAway)}, ${t!.rejected!.why.toLowerCase()}` : 'None'}</Td>
                <Td align="right">{money(pack ? receivedPackaging(t!) : receivedFood(t!))}</Td>
                <Td>{t!.accepted ? (turnedAway ? 'In part' : 'Yes') : 'No'}</Td>
              </tr>
            );
          })}
        </tbody>
      </table>
    );
  }
  const entries = line.sources.map(entryById).filter(e => !!e);
  return (
    <table style={table}>
      <caption style={srOnly}>Waste entries behind {line.memo}</caption>
      <thead><tr><Th>Item</Th><Th>Reason</Th><Th align="right">Quantity</Th><Th align="right">Value</Th><Th>Recorded</Th></tr></thead>
      <tbody>
        {entries.map(e => (
          <tr key={e!.id}>
            <Td>{e!.item}</Td><Td muted>{REASON_BY_ID.get(e!.reasonId)?.name}</Td>
            <Td align="right">{e!.quantity}</Td><Td align="right">{money(e!.value)}</Td><Td muted>{timeOf(e!.at)}</Td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const sourceLabel = (l: JournalLine) => {
  const n = l.sources.length;
  if (!n) return null;
  if (l.sourceKind === 'transfer') return `${n} ${n === 1 ? 'transfer' : 'transfers'}`;
  return l.sourceKind === 'balancing' ? `Balances ${n} waste ${n === 1 ? 'entry' : 'entries'}` : `${n} waste ${n === 1 ? 'entry' : 'entries'}`;
};

export default function JournalDrawer({ reference, onClose, onOpen }: { reference: string | null; onClose: () => void; onOpen: (ref: string) => void }) {
  const ns = useNetSuite();
  const j = reference ? ns.findJournal(reference) : undefined;
  const [openLine, setOpenLine] = useState<number | null>(null);
  const [showPayload, setShowPayload] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const close = () => { setOpenLine(null); setShowPayload(false); setAdjusting(false); setMessage(null); onClose(); };
  if (!j) return <DrawerShell open={false} onClose={close} title="Journal">{null}</DrawerShell>;

  const shop = SHOP_BY_ID.get(j.shopId)!;
  const balanced = j.debits === j.credits;
  const outBy = Math.abs(j.debits - j.credits);
  const outEntries = j.unbalancedBy.map(entryById).filter(e => !!e);
  const last = j.attempts.at(-1);
  const seedEdit = j.reference === seedAdjustment().journal.reference ? seedAdjustment().edit : null;
  const editedEntry = seedEdit ? entryById(seedEdit.entryId) : null;
  const canAdjust = !j.adjusts && (j.status === 'posted' || j.status === 'awaiting');

  return (
    <DrawerShell open onClose={close} width={860} title={`${shop.name}: ${journalTypeName(j.type)}`} subtitle={j.reference}>
      <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div aria-live="polite">{message && <Notice tone="good">{message}</Notice>}</div>

        <Facts items={[
          { label: 'Status', value: <JournalStatusPill status={j.status} /> },
          { label: 'Shop', value: shop.name },
          { label: 'Journal', value: j.adjusts ? `${journalTypeName(j.type)}, adjusting` : journalTypeName(j.type) },
          { label: 'Subsidiary', value: j.subsidiaryId ? SUBSIDIARY_BY_ID.get(j.subsidiaryId)?.name : 'None' },
          { label: 'Business date', value: longDate(j.date) },
          { label: 'Week and period', value: `Week ${PLACEHOLDERS.week}, period ${PLACEHOLDERS.period}` },
          { label: 'External ID', value: <code style={{ fontSize: 12 }}>{j.reference}</code> },
        ]} />

        {j.adjusts && (
          <Notice>
            Corrects <button type="button" style={linkBtn} onClick={() => onOpen(j.adjusts!)}>{j.adjusts}</button>. Reason: {j.adjustReason}.
            {seedEdit && editedEntry && (
              <> {editedEntry.item} ({REASON_BY_ID.get(editedEntry.reasonId)?.name}) was edited at {stampLabel(seedEdit.editedAt)}: {money(seedEdit.before)} to {money(seedEdit.after)}.</>
            )}
          </Notice>
        )}

        {j.status === 'to-close' ? (
          <Notice tone="warn">{shop.name} hasn&apos;t closed {longDate(j.date)} yet. Edify creates the journal when the shop closes the day.</Notice>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <h3 style={subHeading}>Lines</h3>
            <div style={tableWrap}>
              <table style={table}>
                <thead><tr><Th>Memo</Th><Th>Department</Th><Th>Account</Th><Th align="right">Debit</Th><Th align="right">Credit</Th><Th>Behind the value</Th></tr></thead>
                <tbody>
                  {j.lines.map((l, i) => {
                    const label = sourceLabel(l);
                    const open = openLine === i;
                    const inactive = l.account && !ns.accountActive(l.account);
                    return (
                      <Fragment key={`${l.lineId}-${i}`}>
                        <tr>
                          <Td><strong>{l.memo}</strong></Td>
                          <Td muted>{deptLabel(l.department)}</Td>
                          <Td>
                            {l.account ? accountLabel(l.account) : <Badge tone="warning">No account</Badge>}
                            {inactive && <div style={{ marginTop: 4 }}><Badge tone="error">Inactive in NetSuite</Badge></div>}
                          </Td>
                          <Td align="right">{l.debit ? money(l.debit) : ''}</Td>
                          <Td align="right">{l.credit ? money(l.credit) : ''}</Td>
                          <Td>
                            {label ? (
                              <button type="button" style={linkBtn} aria-expanded={open} onClick={() => setOpenLine(open ? null : i)}>
                                {open ? 'Hide' : label}<span style={srOnly}> for {l.memo}</span>
                              </button>
                            ) : <span style={muted}>Entered by Finance</span>}
                          </Td>
                        </tr>
                        {open && (
                          <tr><td colSpan={6} style={{ padding: '4px 14px 12px', background: 'var(--color-bg-surface)' }}><SourceRows line={l} /></td></tr>
                        )}
                      </Fragment>
                    );
                  })}
                  <tr>
                    <Td style={{ fontWeight: 700 }}>Total</Td><Td /><Td />
                    <Td align="right" style={{ fontWeight: 700 }}>{money(j.debits)}</Td>
                    <Td align="right" style={{ fontWeight: 700 }}>{money(j.credits)}</Td>
                    <Td>
                      {balanced
                        ? <Badge tone="success">Balanced</Badge>
                        : <Badge tone="error">Out of balance by {money(outBy)}</Badge>}
                    </Td>
                  </tr>
                </tbody>
              </table>
            </div>
            {!balanced && outEntries.length > 0 && (
              <Notice tone="warn">
                Out by {money(outBy)}. {outEntries.length === 1 ? 'This entry has' : 'These entries have'} no journal line, so Total waste credits {money(outBy)} more than the other lines debit:
                <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                  {outEntries.map(e => <li key={e!.id}>{e!.item}, {REASON_BY_ID.get(e!.reasonId)?.name}: {money(e!.value)}</li>)}
                </ul>
              </Notice>
            )}
          </div>
        )}

        {j.status !== 'to-close' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <h3 style={subHeading}>What happened</h3>
            <Facts items={[
              {
                label: 'Sent',
                value: j.attempts.length === 0
                  ? `Not sent. Edify holds it until the cause is fixed.`
                  : j.adjusts && !seedEdit
                    ? `${stampLabel(j.attempts[0].at)}, posted by Finance as a correction`
                    : `${stampLabel(j.attempts[0].at)}, when ${j.adjusts ? 'the edited entry was saved' : `${shop.name} closed the day`}`,
              },
              {
                label: 'NetSuite response',
                value: j.attempts.length === 0 ? 'None' : (
                  <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {j.attempts.map((a, i) => <li key={i}>{timeOf(a.at)} {a.at.slice(0, 10) !== j.attempts[0].at.slice(0, 10) ? `on ${longDate(a.at)} ` : ''}· {a.message}</li>)}
                  </ol>
                ),
              },
              { label: 'NetSuite journal id', value: j.nsId ?? 'None yet' },
              { label: 'Approved', value: j.approvedAt ? stampLabel(j.approvedAt) : j.status === 'awaiting' ? 'Waiting for approval in NetSuite' : 'Not yet' },
              { label: 'Costs used', value: 'The cost at the time of each entry. A later price change never alters this journal.' },
              { label: 'Tax code', value: j.taxCode },
            ]} />
          </div>
        )}

        {j.status !== 'to-close' && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {j.status === 'failed' && (
              <button type="button" style={primaryBtn} onClick={() => {
                const [r] = retryJournals([j.reference]);
                setMessage(r ? `Retried. ${STATUS_LABEL[r.status]}${r.status === 'failed' ? `: ${r.attempts.at(-1)?.message}` : '.'}` : null);
              }}>
                Retry
              </button>
            )}
            <button type="button" style={secondaryBtn} aria-expanded={showPayload} onClick={() => setShowPayload(s => !s)}>
              {showPayload ? 'Hide what was sent' : j.attempts.length ? 'View what was sent' : 'View what Edify will send'}
            </button>
            {canAdjust && (
              <button type="button" style={secondaryBtn} aria-expanded={adjusting} onClick={() => setAdjusting(a => !a)}>Post adjusting journal</button>
            )}
          </div>
        )}

        {showPayload && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <h3 style={subHeading}>{j.attempts.length ? 'Sent to NetSuite' : 'Edify will send'}</h3>
            <pre style={{ margin: 0, padding: 12, borderRadius: 8, background: 'var(--color-bg-hover)', fontSize: 11.5, lineHeight: 1.5, overflowX: 'auto' }}>
              {JSON.stringify(payloadOf(j), null, 2)}
            </pre>
            {last && (
              <>
                <h3 style={subHeading}>NetSuite replied</h3>
                <pre style={{ margin: 0, padding: 12, borderRadius: 8, background: 'var(--color-bg-hover)', fontSize: 11.5, lineHeight: 1.5, overflowX: 'auto' }}>
                  {JSON.stringify(
                    last.outcome === 'accepted' ? { status: 'accepted', id: j.nsId, externalId: j.reference, approvalStatus: j.approvedAt ? 'approved' : 'pendingApproval' }
                      : last.outcome === 'no-response' ? { status: 'timeout', tries: last.tries ?? 1 }
                        : last.outcome === 'not-sent' ? { status: 'notSent', reason: last.message }
                          : { status: 'error', code: 'INVALID_KEY_OR_REF', message: last.message },
                    null, 2,
                  )}
                </pre>
              </>
            )}
          </div>
        )}

        {adjusting && (
          <AdjustForm journal={j} onDone={sent => {
            setAdjusting(false);
            if (sent) setMessage(`Posted ${sent.reference}. ${STATUS_LABEL[sent.status]}.`);
          }} onOpen={onOpen} />
        )}
      </div>
    </DrawerShell>
  );
}

function AdjustForm({ journal, onDone, onOpen }: { journal: Journal; onDone: (sent: Journal | null) => void; onOpen: (ref: string) => void }) {
  const [lineId, setLineId] = useState(ADJUSTABLE_LINES[0]);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const pence = Math.round(Number(amount) * 100);
  const valid = Number.isFinite(pence) && pence !== 0 && reason.trim().length > 0;
  return (
    <form
      aria-label="Post adjusting journal"
      style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 14, borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border-subtle)', background: 'var(--color-bg-hover)' }}
      onSubmit={e => {
        e.preventDefault();
        if (!valid) return;
        const sent = postAdjustingJournal(journal.reference, lineId, pence, reason.trim());
        onDone(sent);
        if (sent) onOpen(sent.reference);
      }}
    >
      <h3 style={subHeading}>Post adjusting journal</h3>
      <p style={muted}>The original journal stays as it was sent. Edify posts a new journal that references it, balanced against Total waste.</p>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <label htmlFor="adj-line" style={labelText}>Line</label>
          <StyledSelect id="adj-line" width={200} height={38} value={lineId} onChange={e => setLineId(e.target.value)}>
            {ADJUSTABLE_LINES.map(id => <option key={id} value={id}>{LINE_BY_ID.get(id)?.name}</option>)}
          </StyledSelect>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <label htmlFor="adj-amount" style={labelText}>Amount in £</label>
          <input id="adj-amount" type="number" step="0.01" required value={amount} onChange={e => setAmount(e.target.value)} aria-describedby="adj-amount-hint" style={{ ...inputStyle, width: 130 }} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 220 }}>
          <label htmlFor="adj-reason" style={labelText}>Reason</label>
          <input id="adj-reason" required value={reason} onChange={e => setReason(e.target.value)} style={inputStyle} />
        </div>
      </div>
      <span id="adj-amount-hint" style={muted}>A positive amount adds cost to the line. A negative amount takes it off.</span>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="submit" style={{ ...primaryBtn, ...disabledStyle(!valid) }} disabled={!valid}>Post adjusting journal</button>
        <button type="button" style={secondaryBtn} onClick={() => onDone(null)}>Cancel</button>
      </div>
    </form>
  );
}

export function TransferDrawer({ transferIds, onClose }: { transferIds: string[] | null; onClose: () => void }) {
  const ns = useNetSuite();
  const [message, setMessage] = useState<string | null>(null);
  const transfers = (transferIds ?? []).map(transferById).filter(t => !!t);
  const close = () => { setMessage(null); onClose(); };
  if (!transferIds) return null;
  const first = transfers[0];
  return (
    <DrawerShell open onClose={close} width={620} title={first ? `Transfer: ${shopName(first.fromId)} to ${shopName(first.toId)}` : 'Transfer'} subtitle={first ? longDate(first.date) : undefined}>
      <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div aria-live="polite">{message && <Notice tone="good">{message}</Notice>}</div>
        {transfers.map(t => {
          const accepted = t!.accepted || !!ns.state.accepts[t!.id];
          const rejected = t!.rejected;
          return (
            <div key={t!.id} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <Facts items={[
                { label: 'Sending shop', value: shopName(t!.fromId) },
                { label: 'Receiving shop', value: shopName(t!.toId) },
                { label: 'Food sent', value: money(t!.food) },
                { label: 'Packaging sent', value: money(t!.packaging) },
                ...(rejected ? [
                  { label: 'Turned away', value: `${money(rejected.food + rejected.packaging)}, ${rejected.why.toLowerCase()}. This part never posts.` },
                  { label: 'Posts to NetSuite', value: money(receivedFood(t!) + receivedPackaging(t!)) },
                ] : []),
                { label: 'Valued at', value: "The sending shop's cost on the day" },
                { label: 'Accepted by receiver', value: accepted ? <Badge tone="success">{rejected ? 'Accepted in part' : 'Accepted'}</Badge> : <Badge tone="warning">Not accepted yet</Badge> },
              ]} />
              {!accepted && (
                <>
                  <p style={{ ...muted, fontSize: 12.5 }}>
                    {shopName(t!.toId)} needs to accept the delivery in Edify. Both sides post in the same period, so {shopName(t!.fromId)}&apos;s journal is held until then.
                  </p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', padding: 12, borderRadius: 8, border: '1px dashed var(--color-border)' }}>
                    <Badge tone="neutral">Demo only</Badge>
                    <button type="button" style={secondaryBtn} onClick={() => {
                      const changed = acceptTransfer(t!.id);
                      const sent = changed.find(j => j.shopId === t!.fromId);
                      setMessage(`${shopName(t!.toId)} accepted the transfer.${sent ? ` ${shopName(t!.fromId)}'s journal is now ${STATUS_LABEL[sent.status].toLowerCase()}.` : ''}`);
                    }}>
                      {shopName(t!.toId)} accepts
                    </button>
                    <span style={muted}>Stands in for the receiving shop accepting on its own device.</span>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </DrawerShell>
  );
}
