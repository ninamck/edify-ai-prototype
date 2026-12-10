'use client';

import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import StyledSelect from '@/components/ui/StyledSelect';
import DrawerShell from '@/components/ScheduledReports/DrawerShell';
import {
  DEPARTMENTS, DEPT_BY_NUMBER, JOURNAL_TYPES, LINE_DEFS, PLACEHOLDERS, POSTS_AS_LABEL, SHOPS, STOCK_CATEGORIES,
  SUBSIDIARIES, SUBSIDIARY_BY_ID, WASTE_REASONS, WASTE_TARGET_LABEL, WAVE_BY_ID, accountLabel, longDate, type LineDef, type PostsAs,
  type Slot, type WasteTarget,
} from '@/components/Pret/netsuite/nsFixtures';
import type { ShopMatch } from '@/components/Pret/netsuite/nsEngine';
import {
  addCountry, addOverride, announce, problemLabel, removeOverride, setCategory, setDefaultAccount, setHeadOfficeDept, setReasonTarget,
  setShopDepartment, setShopNumber, syncNow, useNetSuite, type NsModel,
} from '@/components/Pret/netsuite/nsStore';
import {
  AccountSelect, Card, PAGE_SIZE, Pager, PretToConfirm, SearchBox, StatGrid, Td, Th, disabledStyle, inputStyle, labelText, linkBtn, muted,
  pageStack, primaryBtn, secondaryBtn, srOnly, subHeading, table, tableWrap,
  Badge, HoverHint,
} from '@/components/Pret/netsuite/NetSuiteUi';

// Every mapping control starts at the same x and has the same width, whichever table it sits in.
const NAME_COL = 220;
const MID_COL = 160;
const CELL_PAD = 16;
const LEAD_COLS = NAME_COL + MID_COL;
const CONTROL_W = 280;
const gridTable: CSSProperties = { ...table, tableLayout: 'fixed' };

export default function NetSuiteMappingsPage() {
  const ns = useNetSuite();
  const [onlyFixing, setOnlyFixing] = useState(false);
  const n = ns.mappingAttention;

  return (
    <div style={pageStack}>
      <div
        role="region"
        aria-label="Mappings summary"
        style={{
          display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', padding: '16px 20px', borderRadius: 'var(--radius-card)',
          background: n ? 'var(--color-warning-light)' : 'var(--color-success-light)', border: `1px solid ${n ? 'var(--color-warning-border)' : 'var(--color-success-border)'}`,
        }}
      >
        <div style={{ flex: 1, minWidth: 240, fontSize: 13, lineHeight: 1.5, color: 'var(--color-text-primary)' }}>
          {n ? (
            <><strong>{n} {n === 1 ? 'mapping needs' : 'mappings need'} attention.</strong> Edify holds any journal that needs one of them until it&apos;s set.</>
          ) : <strong>Every mapping is set.</strong>}
        </div>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
          <input type="checkbox" checked={onlyFixing} onChange={e => setOnlyFixing(e.target.checked)} style={{ width: 16, height: 16, margin: 0, accentColor: 'var(--color-accent-active)' }} />
          Show only what needs fixing
        </label>
      </div>

      <ShopsCard ns={ns} onMessage={announce} />
      {!onlyFixing && <SubsidiariesCard ns={ns} onMessage={announce} />}
      <AccountsCard ns={ns} onlyFixing={onlyFixing} onMessage={announce} />
      <WasteReasonsCard ns={ns} onlyFixing={onlyFixing} onMessage={announce} />
      <CategoriesCard ns={ns} onlyFixing={onlyFixing} onMessage={announce} />
    </div>
  );
}

type CardProps = { ns: NsModel; onlyFixing: boolean; onMessage: (m: string) => void };

// ── Shops, subsidiaries and head office ────────────────────────────

function ShopsCard({ ns, onMessage }: { ns: NsModel; onMessage: (m: string) => void }) {
  const [allOpen, setAllOpen] = useState(false);
  const attention = ns.shopsNeedingAttention;
  const total = ns.shopMatches.length;
  const matched = total - attention.length;

  return (
    <Card
      id="shops"
      title="Shops to departments"
      rightSlot={<button type="button" style={secondaryBtn} onClick={() => setAllOpen(true)}>View all {total} shops</button>}
    >
      <p style={{ margin: 0, fontSize: 14, color: 'var(--color-text-primary)' }}>
        <strong>{matched} of {total} shops are matched.</strong>{' '}
        {attention.length
          ? `${attention.length} ${attention.length === 1 ? 'needs' : 'need'} you.`
          : 'Nothing needs you.'}
      </p>

      {attention.length > 0 && (
        <div style={tableWrap}>
          <table style={gridTable}>
            <caption style={srOnly}>Shops Edify couldn&apos;t match</caption>
            <thead><tr><Th width={LEAD_COLS}>Shop</Th><Th>Fix</Th></tr></thead>
            <tbody>
              {attention.map(m => (
                <tr key={m.shop.id}>
                  <Td>
                    <strong>{m.shop.name}</strong>
                    <div style={{ marginTop: 4 }}>{problemLabel(m)}</div>
                    <div style={{ ...muted, marginTop: 4 }}>
                      {m.shop.waveId ? `${WAVE_BY_ID.get(m.shop.waveId)?.name}, cut-over ${longDate(WAVE_BY_ID.get(m.shop.waveId)!.cutover)}` : 'Rollout not scheduled'}
                    </div>
                  </Td>
                  <Td><ShopFix match={m} ns={ns} onMessage={onMessage} /></Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AllShopsDrawer open={allOpen} onClose={() => setAllOpen(false)} ns={ns} />
    </Card>
  );
}

function SubsidiariesCard({ ns, onMessage }: { ns: NsModel; onMessage: (m: string) => void }) {
  return (
    <Card
      id="subsidiaries"
      title="Subsidiaries and head office"
    >
      <SubsidiariesTable ns={ns} onMessage={onMessage} />
      <HeadOfficeLine ns={ns} onMessage={onMessage} />
    </Card>
  );
}

function ShopFix({ match, ns, onMessage }: { match: ShopMatch; ns: NsModel; onMessage: (m: string) => void }) {
  const [dept, setDept] = useState('');
  const [number, setNumber] = useState('');
  const [error, setError] = useState<string | null>(null);
  const usedBy = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of ns.shopMatches) if (m.department) map.set(m.department, m.shop.name);
    return map;
  }, [ns.shopMatches]);

  if (match.problem === 'no-department') {
    const id = `dept-${match.shop.id}`;
    return (
      <form style={{ display: 'flex', flexDirection: 'column', gap: 8 }} onSubmit={e => {
        e.preventDefault();
        if (!dept) return;
        setShopDepartment(match.shop.id, dept);
        onMessage(`${match.shop.name} now posts to department ${dept}.`);
      }}>
        <label htmlFor={id} style={labelText}>Choose a department by hand</label>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <StyledSelect id={id} width={CONTROL_W} height={36} value={dept} onChange={e => setDept(e.target.value)}>
            <option value="">Choose a department</option>
            {DEPARTMENTS.filter(d => ns.view.deptActive(d.number)).map(d => (
              <option key={d.number} value={d.number}>{d.number} · {d.name}{usedBy.has(d.number) ? ` (used by ${usedBy.get(d.number)})` : ''}</option>
            ))}
          </StyledSelect>
          <button type="submit" style={{ ...primaryBtn, ...disabledStyle(!dept) }} disabled={!dept}>Save</button>
        </div>
        <span style={muted}>Or ask Finance to create department {match.number} in NetSuite, then sync again.</span>
      </form>
    );
  }

  if (match.problem === 'inactive') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start' }}>
        <span>Ask Finance to reactivate department {match.department ?? match.number} in NetSuite, then sync again.</span>
        <button type="button" style={secondaryBtn} onClick={() => {
          syncNow();
          onMessage(`Departments synced. Department ${match.department ?? match.number} is still inactive in NetSuite.`);
        }}>
          Sync departments
        </button>
      </div>
    );
  }

  const id = `num-${match.shop.id}`;
  return (
    <form style={{ display: 'flex', flexDirection: 'column', gap: 8 }} onSubmit={e => {
      e.preventDefault();
      const next = number.trim();
      if (!/^\d{4}$/.test(next)) return setError('Enter a 4-digit shop number.');
      const clash = ns.shopMatches.find(m => m.number === next && m.shop.id !== match.shop.id);
      if (clash) return setError(`${clash.shop.name} already uses ${next}.`);
      setError(null);
      setShopNumber(match.shop.id, next);
      const found = DEPT_BY_NUMBER.has(next);
      onMessage(`${match.shop.name} now has shop number ${next}.${found ? ` Edify matched it to department ${next}.` : ` NetSuite has no department ${next} yet.`}`);
    }}>
      <label htmlFor={id} style={labelText}>Correct the shop number</label>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <input
          id={id} inputMode="numeric" maxLength={4} value={number} placeholder={match.number}
          aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined}
          onChange={e => setNumber(e.target.value)} style={{ ...inputStyle, width: 110 }}
        />
        <button type="submit" style={primaryBtn}>Save</button>
      </div>
      {error && <span id={`${id}-err`} role="alert" style={{ fontSize: 12, color: 'var(--color-error)', fontWeight: 600 }}>{error}</span>}
    </form>
  );
}

const MATCH_FILTERS = [
  { id: 'all', label: 'All statuses' },
  { id: 'automatic', label: 'Matched automatically' },
  { id: 'manual', label: 'Mapped by hand' },
  { id: 'attention', label: 'Needs attention' },
];

function AllShopsDrawer({ open, onClose, ns }: { open: boolean; onClose: () => void; ns: NsModel }) {
  const auto = ns.shopMatches.filter(m => m.problem === 'none' && m.matchType === 'automatic').length;
  const manual = ns.shopMatches.filter(m => m.problem === 'none' && m.matchType === 'manual').length;
  return (
    <DrawerShell open={open} onClose={onClose} title="All shops" subtitle="Each shop's NetSuite department and subsidiary, and how Edify matched it" width={920}>
      <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
        <StatGrid
          label="Shop matching"
          items={[
            { label: 'Matched automatically', value: auto },
            { label: 'Mapped by hand', value: manual },
            { label: 'Need attention', value: ns.shopsNeedingAttention.length },
          ]}
        />
        <ShopList ns={ns} />
      </div>
    </DrawerShell>
  );
}

function ShopList({ ns }: { ns: NsModel }) {
  const [query, setQuery] = useState('');
  const [country, setCountry] = useState('all');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(0);
  const countries = [...new Set(SHOPS.map(s => s.country))].sort();

  const rows = ns.shopMatches.filter(m => {
    const q = query.trim().toLowerCase();
    if (q && !m.shop.name.toLowerCase().includes(q) && !m.number.includes(q)) return false;
    if (country !== 'all' && m.shop.country !== country) return false;
    if (status === 'attention') return m.problem !== 'none';
    if (status === 'automatic') return m.problem === 'none' && m.matchType === 'automatic';
    if (status === 'manual') return m.problem === 'none' && m.matchType === 'manual';
    return true;
  });
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pageCount - 1);
  const shown = rows.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);
  const reset = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(0); };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div role="group" aria-label="Filter shops" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <SearchBox id="ns-shop-search" label="Search shops" value={query} onChange={reset(setQuery)} placeholder="Search by shop or number" />
        <StyledSelect aria-label="Country" width={170} height={38} value={country} onChange={e => reset(setCountry)(e.target.value)}>
          <option value="all">All countries</option>
          {countries.map(c => <option key={c} value={c}>{c}</option>)}
        </StyledSelect>
        <StyledSelect aria-label="Status" width={220} height={38} value={status} onChange={e => reset(setStatus)(e.target.value)}>
          {MATCH_FILTERS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
        </StyledSelect>
      </div>
      <div style={tableWrap}>
        <table style={table}>
          <caption style={srOnly}>Shops and their NetSuite departments</caption>
          <thead><tr><Th>Shop</Th><Th>Shop number</Th><Th>Department</Th><Th>Country</Th><Th>Subsidiary</Th><Th>How it was matched</Th></tr></thead>
          <tbody>
            {shown.map(m => (
              <tr key={m.shop.id}>
                <Td><strong>{m.shop.name}</strong></Td>
                <Td>{m.number}</Td>
                <Td>{m.department ? `${m.department} · ${DEPT_BY_NUMBER.get(m.department)?.name ?? ''}` : <span style={muted}>None</span>}</Td>
                <Td>{m.shop.country}</Td>
                <Td muted>{m.subsidiaryId ? SUBSIDIARY_BY_ID.get(m.subsidiaryId)?.name : 'None'}</Td>
                <Td>
                  {m.problem !== 'none'
                    ? <Badge tone="warning">Needs attention</Badge>
                    : <Badge tone={m.matchType === 'manual' ? 'info' : 'success'}>{m.matchType === 'manual' ? 'By hand' : 'Automatic'}</Badge>}
                </Td>
              </tr>
            ))}
            {shown.length === 0 && <tr><Td colSpan={6} muted>No shops match these filters.</Td></tr>}
          </tbody>
        </table>
      </div>
      <Pager page={current} total={rows.length} onPage={setPage} label="Shops" />
    </div>
  );
}

function SubsidiariesTable({ ns, onMessage }: { ns: NsModel; onMessage: (m: string) => void }) {
  const [adding, setAdding] = useState(false);
  const [country, setCountry] = useState('');
  const [sub, setSub] = useState(SUBSIDIARIES[0].id);
  const countries = ns.state.mappings.countries;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <h3 style={subHeading}>Subsidiaries</h3>
        {!adding && <button type="button" style={secondaryBtn} onClick={() => setAdding(true)}>Add a country or entity</button>}
      </div>
      <div style={tableWrap}>
        <table style={table}>
          <thead><tr><Th>Country</Th><Th>Subsidiary</Th><Th align="right">Shops</Th><Th>Note</Th></tr></thead>
          <tbody>
            {countries.map(c => (
              <tr key={c.country}>
                <Td><strong>{c.country}</strong></Td>
                <Td>{SUBSIDIARY_BY_ID.get(c.subsidiaryId)?.name ?? c.subsidiaryId}</Td>
                <Td align="right">{ns.shopMatches.filter(m => m.shop.country === c.country).length}</Td>
                <Td>{c.note ? <PretToConfirm>{c.note}</PretToConfirm> : <span style={muted}>None</span>}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {adding && (
        <form
          style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}
          onSubmit={e => {
            e.preventDefault();
            const code = country.trim().toUpperCase();
            if (!/^[A-Z]{2}$/.test(code)) return;
            addCountry(code, sub);
            onMessage(`${code} shops now post to ${SUBSIDIARY_BY_ID.get(sub)?.name}.`);
            setAdding(false);
            setCountry('');
          }}
        >
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={labelText}>Country code</span>
            <input value={country} onChange={e => setCountry(e.target.value)} maxLength={2} required pattern="[A-Za-z]{2}" placeholder="FR" style={{ ...inputStyle, width: 90 }} />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={labelText}>NetSuite subsidiary</span>
            <StyledSelect width={220} height={38} value={sub} onChange={e => setSub(e.target.value)}>
              {SUBSIDIARIES.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </StyledSelect>
          </label>
          <button type="submit" style={primaryBtn}>Add</button>
          <button type="button" style={secondaryBtn} onClick={() => setAdding(false)}>Cancel</button>
        </form>
      )}
    </div>
  );
}

function HeadOfficeLine({ ns, onMessage }: { ns: NsModel; onMessage: (m: string) => void }) {
  const current = ns.state.mappings.headOfficeDept;
  return (
    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', paddingTop: 4 }}>
      <label htmlFor="ns-ho-dept" style={{ fontSize: 12.5, fontWeight: 700, width: 1 + LEAD_COLS + CELL_PAD, flexShrink: 0 }}>Head office waste posts to department</label>
      <StyledSelect id="ns-ho-dept" width={CONTROL_W} height={36} value={current} onChange={e => {
        setHeadOfficeDept(e.target.value);
        onMessage(`Head office waste now posts to department ${e.target.value}.`);
      }}>
        {DEPARTMENTS.filter(d => d.number === current || ns.view.deptActive(d.number))
          .sort((a, b) => (a.number === '9000' ? -1 : b.number === '9000' ? 1 : a.number.localeCompare(b.number)))
          .map(d => <option key={d.number} value={d.number}>{d.number} · {d.name}</option>)}
      </StyledSelect>
    </div>
  );
}

// ── Journal lines to accounts ──────────────────────────────────────

function AccountsCard({ ns, onlyFixing, onMessage }: CardProps) {
  const [adding, setAdding] = useState(false);
  const issues = new Map(ns.lineIssues.map(i => [i.line.id, i]));
  const defined = JOURNAL_TYPES.filter(t => t.defined);
  const types = ns.state.settings.journalTypes;
  const shopsFor = (slot: Slot) => {
    const overridden = new Set(ns.state.mappings.accounts[slot].overrides.map(o => o.subsidiaryId));
    return ns.shopMatches.filter(m => !overridden.has(m.subsidiaryId ?? '')).length;
  };

  return (
    <Card
      id="accounts"
      title="Journal lines to accounts"
      rightSlot={!adding && <button type="button" style={secondaryBtn} onClick={() => setAdding(true)}>Add an override</button>}
    >
      {adding && <OverrideForm ns={ns} onDone={msg => { setAdding(false); if (msg) onMessage(msg); }} />}

      {defined.map(t => {
        const lines = LINE_DEFS.filter(l => l.journal === t.key).filter(l => !onlyFixing || issues.has(l.id));
        if (!lines.length) return null;
        return (
          <div key={t.key} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <h3 style={{ ...subHeading, display: 'flex', alignItems: 'center', gap: 8 }}>
              {t.name}
              <Badge tone={types[t.key].on ? 'success' : 'neutral'}>{types[t.key].on ? 'Posting' : 'Not posting'}</Badge>
            </h3>
            <div style={tableWrap}>
              <table style={gridTable}>
                <thead><tr><Th width={NAME_COL}>Line</Th><Th width={MID_COL}>Debit or credit</Th><Th>Account</Th></tr></thead>
                <tbody>
                  {lines.map(line => <AccountRow key={line.id} line={line} ns={ns} issue={issues.get(line.id)} shops={shopsFor(line.slot)} totalShops={ns.shopMatches.length} onMessage={onMessage} />)}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
      {onlyFixing && ns.lineIssues.length === 0 && <p style={muted}>Every line has an active account.</p>}
    </Card>
  );
}

function AccountRow({ line, ns, issue, shops, totalShops, onMessage }: {
  line: LineDef; ns: NsModel; issue?: { problem: 'no-account' | 'inactive' }; shops: number; totalShops: number; onMessage: (m: string) => void;
}) {
  const mapping = ns.state.mappings.accounts[line.slot];
  const shared = LINE_DEFS.filter(l => l.slot === line.slot && l.id !== line.id);
  return (
    <tr>
      <Td>
        <strong>{line.name}</strong>
        {line.slot === 'other' && <div style={{ marginTop: 8 }}><PretToConfirm>Pret to define</PretToConfirm></div>}
      </Td>
      <Td muted>{line.side === 'debit' ? 'Debit' : 'Credit'}</Td>
      <Td>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
          <AccountSelect
            label={`${line.name} default account`}
            value={mapping.code}
            accountActive={ns.accountActive}
            onChange={code => {
              setDefaultAccount(line.slot, code);
              const lines = shared.length ? listOf([line, ...shared].map(l => lineName(l, line))) : line.name;
              const verb = shared.length ? 'now post' : 'now posts';
              onMessage(`${lines} ${verb} to ${code ? accountLabel(code) : 'no account'}.`);
            }}
          />
          {issue?.problem === 'inactive' && <Badge tone="error">Inactive in NetSuite</Badge>}
          {shared.length > 0 && <SharedPill id={`shared-${line.id}`} lines={shared.map(l => lineName(l, line))} />}
          {mapping.overrides.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 4, fontSize: 12.5 }}>
              <span style={muted}>Applies to {shops} of {totalShops} shops. Overrides:</span>
              {mapping.overrides.map(o => (
                <div key={o.subsidiaryId} style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  {SUBSIDIARY_BY_ID.get(o.subsidiaryId)?.name}: {accountLabel(o.code)}
                  <button type="button" style={linkBtn} onClick={() => { removeOverride(line.slot, o.subsidiaryId); onMessage(`Override removed from ${line.name}.`); }}>
                    Remove<span style={srOnly}> override for {line.name}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </Td>
    </tr>
  );
}

const lineName = (l: LineDef, from: LineDef) =>
  l.journal === from.journal ? l.name : `${l.name} (${JOURNAL_TYPES.find(t => t.key === l.journal)?.name})`;

const listOf = (items: string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

/** "Shared with N lines" with the list on hover or keyboard focus. */
function SharedPill({ id, lines }: { id: string; lines: string[] }) {
  return (
    <HoverHint id={id} hint={`Changing this account also changes ${listOf(lines)}.`}>
      <span tabIndex={0} aria-describedby={id} style={{ borderRadius: 999, cursor: 'default' }}>
        <Badge tone="neutral">Shared with {lines.length} {lines.length === 1 ? 'line' : 'lines'}</Badge>
      </span>
    </HoverHint>
  );
}

function OverrideForm({ ns, onDone }: { ns: NsModel; onDone: (message?: string) => void }) {
  const [sub, setSub] = useState(SUBSIDIARIES[0].id);
  const [lineId, setLineId] = useState('');
  const [code, setCode] = useState<string | null>(null);
  const line = LINE_DEFS.find(l => l.id === lineId);
  return (
    <form
      aria-label="Add an override"
      style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 14, borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border-subtle)', background: 'var(--color-bg-hover)' }}
      onSubmit={e => {
        e.preventDefault();
        if (!line || !code) return;
        addOverride(line.slot, sub, code);
        onDone(`${SUBSIDIARY_BY_ID.get(sub)?.name} now posts ${line.name} to ${accountLabel(code)}.`);
      }}
    >
      <PretToConfirm>{PLACEHOLDERS.overrideNote}</PretToConfirm>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <Field label="Subsidiary" htmlFor="ov-sub">
          <StyledSelect id="ov-sub" width={200} height={36} value={sub} onChange={e => setSub(e.target.value)}>
            {SUBSIDIARIES.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </StyledSelect>
        </Field>
        <Field label="Line" htmlFor="ov-line">
          <StyledSelect id="ov-line" width={260} height={36} value={lineId} onChange={e => setLineId(e.target.value)}>
            <option value="">Choose a line</option>
            {JOURNAL_TYPES.filter(t => t.defined).map(t => (
              <optgroup key={t.key} label={t.name}>
                {LINE_DEFS.filter(l => l.journal === t.key).map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
              </optgroup>
            ))}
          </StyledSelect>
        </Field>
        <Field label="Account" htmlFor="ov-acct">
          <AccountSelect id="ov-acct" label="Account" value={code} onChange={setCode} accountActive={ns.accountActive} allowNone />
        </Field>
        <button type="submit" style={{ ...primaryBtn, ...disabledStyle(!line || !code) }} disabled={!line || !code}>Add override</button>
        <button type="button" style={secondaryBtn} onClick={() => onDone()}>Cancel</button>
      </div>
      {line && LINE_DEFS.some(l => l.slot === line.slot && l.id !== line.id) && (
        <span style={muted}>The override applies to every line that uses {line.name}&apos;s account slot.</span>
      )}
    </form>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <label htmlFor={htmlFor} style={labelText}>{label}</label>
      {children}
    </div>
  );
}

// ── Edify data to journal lines ────────────────────────────────────

const TARGETS = Object.keys(WASTE_TARGET_LABEL) as WasteTarget[];

function WasteReasonsCard({ ns, onlyFixing, onMessage }: CardProps) {
  const reasons = WASTE_REASONS.filter(r => !onlyFixing || !ns.state.mappings.reasons[r.id]);
  return (
    <Card id="waste-reasons" title="Waste reasons to journal lines">
      {reasons.length === 0 ? <p style={muted}>Every waste reason is mapped.</p> : (
        <div style={tableWrap}>
          <table style={gridTable}>
            <thead><tr><Th width={LEAD_COLS}>Waste reason</Th><Th>Posts to</Th></tr></thead>
            <tbody>
              {reasons.map(r => {
                const target = ns.state.mappings.reasons[r.id];
                return (
                  <tr key={r.id}>
                    <Td>
                      <strong>{r.name}</strong>
                      {r.note && <div style={{ marginTop: 8 }}><PretToConfirm>{r.note}</PretToConfirm></div>}
                    </Td>
                    <Td>
                      <StyledSelect aria-label={`${r.name} posts to`} width={CONTROL_W} height={36} value={target ?? ''} onChange={e => {
                        const next = (e.target.value || null) as WasteTarget | null;
                        setReasonTarget(r.id, next);
                        onMessage(`${r.name} now posts to ${next ? WASTE_TARGET_LABEL[next] : 'no line'}.`);
                      }}>
                        <option value="">Not mapped</option>
                        {TARGETS.map(t => <option key={t} value={t}>{WASTE_TARGET_LABEL[t]}{t === 'other' ? ' [PRET TO DEFINE]' : ''}</option>)}
                      </StyledSelect>
                    </Td>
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

const POSTS_AS = Object.keys(POSTS_AS_LABEL) as PostsAs[];

function CategoriesCard({ ns, onlyFixing, onMessage }: CardProps) {
  const cats = STOCK_CATEGORIES.filter(c => !onlyFixing || ns.state.mappings.categories[c.id] === 'not-set');
  return (
    <Card id="stock-categories" title="Stock categories: food or packaging">
      {cats.length === 0 ? <p style={muted}>Every stock category is set.</p> : (
        <div style={tableWrap}>
          <table style={gridTable}>
            <thead><tr><Th width={NAME_COL}>Stock category</Th><Th width={MID_COL} align="right">Items</Th><Th>Posts as</Th></tr></thead>
            <tbody>
              {cats.map(c => {
                const value = ns.state.mappings.categories[c.id];
                return (
                  <tr key={c.id}>
                    <Td>
                      <strong>{c.name}</strong>
                      {c.note && <div style={{ marginTop: 8 }}><PretToConfirm>{c.note}</PretToConfirm></div>}
                    </Td>
                    <Td align="right">{c.items}</Td>
                    <Td>
                      <StyledSelect aria-label={`${c.name} posts as`} width={CONTROL_W} height={36} value={value} onChange={e => {
                        const next = e.target.value as PostsAs;
                        setCategory(c.id, next);
                        onMessage(`${c.name} now posts as ${POSTS_AS_LABEL[next].toLowerCase()}.`);
                      }}>
                        {POSTS_AS.map(p => <option key={p} value={p}>{POSTS_AS_LABEL[p]}</option>)}
                      </StyledSelect>
                    </Td>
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
