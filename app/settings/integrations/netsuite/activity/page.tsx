'use client';

import Link from 'next/link';
import { useState } from 'react';
import StyledSelect from '@/components/ui/StyledSelect';
import { downloadCsv } from '@/components/Pret/cash/CashUi';
import {
  ACTIVITY_DATES, BUSINESS_DATE, JOURNAL_TYPES, REASON_BY_ID, SHOP_BY_ID, SLOT_LABEL, WASTE_TARGET_LABEL, longDate, money,
  type WasteTarget,
} from '@/components/Pret/netsuite/nsFixtures';
import { STATUS_LABEL, type Journal, type JournalStatus } from '@/components/Pret/netsuite/nsEngine';
import {
  announce, journalTypeName, retryJournals, setDefaultAccount, setReasonTarget, useNetSuite, type Cause, type NsModel,
} from '@/components/Pret/netsuite/nsStore';
import JournalDrawer, { TransferDrawer } from '@/components/Pret/netsuite/JournalDrawer';
import {
  AccountSelect, Card, JournalStatusPill, PAGE_SIZE, Pager, PretToConfirm, SearchBox, StatGrid, Td, Th, disabledStyle, labelText,
  linkBtn, muted, pageStack, primaryBtn, secondaryBtn, srOnly, table, tableWrap,
  Badge, HoverHint,
} from '@/components/Pret/netsuite/NetSuiteUi';

const causeAnchor = (id: string) => `cause-${id.replace(/[^a-z0-9]+/gi, '-')}`;
const STATUSES: JournalStatus[] = ['posted', 'awaiting', 'held', 'failed', 'to-close'];
const TARGETS = Object.keys(WASTE_TARGET_LABEL) as WasteTarget[];

export default function JournalActivityPage() {
  const ns = useNetSuite();
  const [date, setDate] = useState(BUSINESS_DATE);
  const [openRef, setOpenRef] = useState<string | null>(null);
  const [transferIds, setTransferIds] = useState<string[] | null>(null);
  const [causeFilter, setCauseFilter] = useState<string | null>(null);

  const journals = ns.journalsFor(date);
  const daily = journals.filter(j => !j.adjusts);
  const count = (s: JournalStatus) => daily.filter(j => j.status === s).length;
  const causes = ns.causesFor(date);
  const problemJournals = causes.reduce((s, c) => s + c.journals.length, 0);
  const toFix = (d: string) => ns.causesFor(d).length;
  const elsewhere = ACTIVITY_DATES.filter(d => d !== date && toFix(d) > 0);

  const exportCsv = () => downloadCsv(`netsuite-journals-${date}.csv`, [
    ['External ID', 'Shop', 'Journal', 'Business date', 'Status', 'Debits', 'Credits', 'Cause', 'NetSuite journal id', 'Adjusts'],
    ...journals.map(j => [
      j.reference, SHOP_BY_ID.get(j.shopId)?.name ?? j.shopId, journalTypeName(j.type), j.date, STATUS_LABEL[j.status],
      (j.debits / 100).toFixed(2), (j.credits / 100).toFixed(2), causes.find(c => c.id === j.causeId)?.title ?? '', j.nsId ?? '', j.adjusts ?? '',
    ]),
  ]);

  const seeShops = (id: string) => {
    setCauseFilter(id);
    requestAnimationFrame(() => document.getElementById('all-journals')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  return (
    <div style={pageStack}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <label htmlFor="ns-date" style={labelText}>Business date</label>
          <StyledSelect id="ns-date" width={300} value={date} onChange={e => { setDate(e.target.value); setCauseFilter(null); }}>
            {ACTIVITY_DATES.map((d, i) => {
              const n = toFix(d);
              return <option key={d} value={d}>{longDate(d)}{i === 0 ? ' (latest closed)' : ''}{n ? ` · ${n} to fix` : ''}</option>;
            })}
          </StyledSelect>
        </div>
        <button type="button" style={secondaryBtn} onClick={exportCsv}>Export</button>
      </div>

      <StatGrid
        label={`Journals for ${longDate(date)}`}
        items={[
          { label: 'Posted', value: count('posted') },
          { label: 'Awaiting approval', value: count('awaiting'), note: 'Accepted by NetSuite, not yet approved' },
          { label: 'Held', value: count('held'), note: 'Edify has not sent these' },
          { label: 'Failed', value: count('failed'), note: 'NetSuite did not accept these' },
          { label: 'Still to close', value: count('to-close') },
        ]}
      />
      <CausesCard
        causes={causes} total={problemJournals} toClose={count('to-close')} ns={ns} onSeeShops={seeShops} onOpen={setOpenRef} onTransfer={setTransferIds} onMessage={announce}
        elsewhere={elsewhere.map(d => ({ date: d, count: toFix(d) }))} onDate={d => { setDate(d); setCauseFilter(null); }}
      />

      <AllJournals key={date} journals={journals} causes={causes} causeFilter={causeFilter} onClearCause={() => setCauseFilter(null)} onOpen={setOpenRef} />

      <JournalDrawer reference={openRef} onClose={() => setOpenRef(null)} onOpen={setOpenRef} />
      <TransferDrawer transferIds={transferIds} onClose={() => setTransferIds(null)} />
    </div>
  );
}

// ── Causes to fix ──────────────────────────────────────────────────

function CausesCard({ causes, total, toClose, ns, onSeeShops, onOpen, onTransfer, onMessage, elsewhere, onDate }: {
  causes: Cause[]; total: number; toClose: number; ns: NsModel; onSeeShops: (id: string) => void; onOpen: (ref: string) => void;
  onTransfer: (ids: string[]) => void; onMessage: (m: string) => void;
  elsewhere: { date: string; count: number }[]; onDate: (date: string) => void;
}) {
  const title = causes.length
    ? `Fix ${causes.length} ${causes.length === 1 ? 'cause' : 'causes'} to clear ${total} ${total === 1 ? 'journal' : 'journals'}`
    : 'Nothing to fix';
  const allClear = toClose
    ? `Every journal sent so far was accepted. ${toClose} ${toClose === 1 ? 'shop' : 'shops'} still to close.`
    : 'Every journal for this date was sent and accepted.';
  const description = causes.length ? undefined : (
    <>
      {allClear}
      {elsewhere.map(e => (
        <span key={e.date} style={{ display: 'block', marginTop: 8 }}>
          <button type="button" style={linkBtn} onClick={() => onDate(e.date)}>
            {e.count} {e.count === 1 ? 'cause' : 'causes'} to fix on {longDate(e.date)}
          </button>
        </span>
      ))}
    </>
  );
  return (
    <Card id="causes" title={title} description={description}>
      {causes.length > 0 && (
        <div style={tableWrap}>
          <table style={table}>
            <thead><tr><Th>Status</Th><Th>Cause</Th><Th align="right">Journals</Th><Th>Shops affected</Th><Th>Fix</Th></tr></thead>
            <tbody>
              {causes.map(c => {
                const names = c.journals.map(j => SHOP_BY_ID.get(j.shopId)?.name ?? j.shopId);
                return (
                  <tr key={c.id} id={causeAnchor(c.id)} style={{ scrollMarginTop: 72 }}>
                    <Td><Badge tone={c.kind === 'failed' ? 'error' : 'warning'}>{c.kind === 'failed' ? 'Failed' : 'Held'}</Badge></Td>
                    <Td style={{ maxWidth: 380 }}>
                      <strong>{c.title}</strong>
                      {c.explanation && <div style={{ ...muted, marginTop: 4 }}>{c.explanation}</div>}
                      {c.note && <div style={{ marginTop: 6 }}><PretToConfirm>{c.note}</PretToConfirm></div>}
                    </Td>
                    <Td align="right"><strong>{c.journals.length}</strong></Td>
                    <Td>
                      {names.length <= 3 && <div style={{ fontSize: 12.5, marginBottom: 2 }}>{names.join(', ')}</div>}
                      <button type="button" style={linkBtn} onClick={() => onSeeShops(c.id)}>
                        See {c.journals.length} {c.journals.length === 1 ? 'shop' : 'shops'}<span style={srOnly}> for {c.title}</span>
                      </button>
                    </Td>
                    <Td style={{ minWidth: 260 }}><CauseFix cause={c} ns={ns} onOpen={onOpen} onTransfer={onTransfer} onMessage={onMessage} /></Td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function outcome(results: Journal[]) {
  const by = (s: JournalStatus) => results.filter(r => r.status === s).length;
  const parts = [
    by('awaiting') && `${by('awaiting')} awaiting approval`,
    by('posted') && `${by('posted')} posted`,
    by('failed') && `${by('failed')} still failed`,
    by('held') && `${by('held')} held`,
  ].filter(Boolean);
  return parts.join(', ');
}

function CauseFix({ cause, ns, onOpen, onTransfer, onMessage }: {
  cause: Cause; ns: NsModel; onOpen: (ref: string) => void; onTransfer: (ids: string[]) => void; onMessage: (m: string) => void;
}) {
  const refs = cause.journals.map(j => j.reference);
  const n = refs.length;
  const retry = () => {
    const results = retryJournals(refs);
    onMessage(`Retried ${results.length} ${results.length === 1 ? 'journal' : 'journals'}: ${outcome(results)}.`);
  };
  const fix = cause.fix;

  if (fix.type === 'map-account') {
    const code = ns.state.mappings.accounts[fix.slot].code;
    const ready = !!code && ns.accountActive(code);
    const id = `fix-${causeAnchor(cause.id)}`;
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start' }}>
        <label htmlFor={id} style={labelText}>Post {SLOT_LABEL[fix.slot]} to</label>
        <AccountSelect
          id={id}
          label={`Post ${SLOT_LABEL[fix.slot]} to`}
          value={code}
          accountActive={ns.accountActive}
          onChange={next => {
            setDefaultAccount(fix.slot, next);
            onMessage(`${SLOT_LABEL[fix.slot]} now posts to ${next ?? 'no account'} for every shop.`);
          }}
        />
        {cause.kind === 'failed' && (ready
          ? <button type="button" style={primaryBtn} onClick={retry}>Retry {n}</button>
          : (
            <HoverHint id={`${id}-hint`} hint="Choose an active account first.">
              <button type="button" style={{ ...primaryBtn, ...disabledStyle(true) }} aria-disabled="true" aria-describedby={`${id}-hint`}>
                Retry {n}
              </button>
            </HoverHint>
          ))}
      </div>
    );
  }

  if (fix.type === 'map-reason') {
    const reason = REASON_BY_ID.get(fix.reasonId);
    const id = `fix-${causeAnchor(cause.id)}`;
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start' }}>
        <label htmlFor={id} style={labelText}>Post {reason?.name} to</label>
        <StyledSelect id={id} width={240} height={36} value={ns.state.mappings.reasons[fix.reasonId] ?? ''} onChange={e => {
          const target = (e.target.value || null) as WasteTarget | null;
          setReasonTarget(fix.reasonId, target);
          onMessage(`${reason?.name} now posts to ${target ? WASTE_TARGET_LABEL[target] : 'no line'}.`);
        }}>
          <option value="">Choose a line</option>
          {TARGETS.map(t => <option key={t} value={t}>{WASTE_TARGET_LABEL[t]}{t === 'other' ? ' [PRET TO DEFINE]' : ''}</option>)}
        </StyledSelect>
      </div>
    );
  }

  if (fix.type === 'open-transfer') {
    return <button type="button" style={secondaryBtn} onClick={() => onTransfer(fix.transferIds)}>Open transfer</button>;
  }

  if (fix.type === 'retry') {
    return <button type="button" style={primaryBtn} onClick={retry}>Retry {n}</button>;
  }

  if (fix.type === 'set-department') {
    return <Link href="/settings/integrations/netsuite/mappings#shops" style={{ ...secondaryBtn, textDecoration: 'none' }}>Fix in Mappings</Link>;
  }

  return n === 1
    ? <button type="button" style={secondaryBtn} onClick={() => onOpen(refs[0])}>Open journal</button>
    : <span style={muted}>Open each journal to see what to change.</span>;
}

// ── All journals ───────────────────────────────────────────────────

function AllJournals({ journals, causes, causeFilter, onClearCause, onOpen }: {
  journals: Journal[]; causes: Cause[]; causeFilter: string | null; onClearCause: () => void; onOpen: (ref: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [type, setType] = useState('all');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(0);
  const cause = causes.find(c => c.id === causeFilter);

  const rows = journals.filter(j => {
    if (causeFilter && j.causeId !== causeFilter) return false;
    const shop = SHOP_BY_ID.get(j.shopId);
    const q = query.trim().toLowerCase();
    if (q && !shop?.name.toLowerCase().includes(q) && !shop?.number.includes(q) && !j.reference.toLowerCase().includes(q)) return false;
    if (type !== 'all' && j.type !== type) return false;
    if (status === 'adjusting') return !!j.adjusts;
    if (status !== 'all' && j.status !== status) return false;
    return true;
  }).sort((a, b) => (SHOP_BY_ID.get(a.shopId)?.number ?? '').localeCompare(SHOP_BY_ID.get(b.shopId)?.number ?? '') || a.reference.localeCompare(b.reference));
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const shown = rows.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);
  const reset = (fn: (v: string) => void) => (v: string) => { fn(v); setPage(0); };

  return (
    <Card id="all-journals" title="All journals">
      <div role="group" aria-label="Filter journals" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <SearchBox id="ns-journal-search" label="Search by shop" value={query} onChange={reset(setQuery)} placeholder="Search by shop, number or external ID" />
        <StyledSelect aria-label="Journal type" width={240} height={38} value={type} onChange={e => reset(setType)(e.target.value)}>
          <option value="all">All journal types</option>
          {JOURNAL_TYPES.filter(t => t.defined).map(t => <option key={t.key} value={t.key}>{t.name}</option>)}
        </StyledSelect>
        <StyledSelect aria-label="Status" width={200} height={38} value={status} onChange={e => reset(setStatus)(e.target.value)}>
          <option value="all">All statuses</option>
          {STATUSES.map(s => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          <option value="adjusting">Adjusting journals</option>
        </StyledSelect>
        {cause && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, padding: '6px 10px', borderRadius: 999, border: '1px solid var(--color-border)' }}>
            Only: {cause.title}
            <button type="button" style={linkBtn} onClick={onClearCause}>Clear<span style={srOnly}> cause filter</span></button>
          </span>
        )}
      </div>

      <div style={tableWrap}>
        <table style={table}>
          <caption style={srOnly}>Journals</caption>
          <thead><tr><Th>Shop</Th><Th>Journal</Th><Th>External ID</Th><Th align="right">Debits</Th><Th align="right">Credits</Th><Th>Status</Th><Th><span style={srOnly}>Open</span></Th></tr></thead>
          <tbody>
            {shown.map(j => {
              const c = j.causeId ? causes.find(x => x.id === j.causeId) : undefined;
              return (
                <tr key={j.reference}>
                  <Td><strong>{SHOP_BY_ID.get(j.shopId)?.name}</strong></Td>
                  <Td>
                    {journalTypeName(j.type)}
                    {j.adjusts && <div style={{ ...muted, marginTop: 2 }}>Adjusting: corrects {j.adjusts}. {j.adjustReason}.</div>}
                  </Td>
                  <Td><code style={{ fontSize: 11.5 }}>{j.reference}</code></Td>
                  <Td align="right">{j.status === 'to-close' ? '' : money(j.debits)}</Td>
                  <Td align="right">{j.status === 'to-close' ? '' : money(j.credits)}</Td>
                  <Td>
                    <JournalStatusPill status={j.status} />
                    {c && c.id !== causeFilter && <div style={{ marginTop: 3 }}><a href={`#${causeAnchor(c.id)}`} style={{ fontSize: 12, color: 'var(--color-link)', fontWeight: 600 }}>{c.title}</a></div>}
                  </Td>
                  <Td>
                    <button type="button" style={linkBtn} onClick={() => onOpen(j.reference)}>Open<span style={srOnly}> {j.reference}</span></button>
                  </Td>
                </tr>
              );
            })}
            {shown.length === 0 && <tr><Td colSpan={7} muted>No journals match these filters.</Td></tr>}
          </tbody>
        </table>
      </div>
      <Pager page={current} total={rows.length} onPage={setPage} label="Journals" />
    </Card>
  );
}
