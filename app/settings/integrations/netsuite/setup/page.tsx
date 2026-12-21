'use client';

import { useEffect, useRef, useState } from 'react';
import StyledSelect from '@/components/ui/StyledSelect';
import { Notice } from '@/components/Pret/cash/CashUi';
import {
  BUSINESS_DATE, FREQUENCY_OPTIONS, JOURNAL_TYPES, PLACEHOLDERS, SHOPS, TRIGGER_OPTIONS, WAVES, WAVE_BY_ID, addDays, dayMonth,
  longDate, stampLabel, timeOf, type JournalTypeKey, type Shop,
} from '@/components/Pret/netsuite/nsFixtures';
import { isCutOver } from '@/components/Pret/netsuite/nsEngine';
import { announce, problemLabel, setPostingFrom, syncNow, updateSettings, useNetSuite } from '@/components/Pret/netsuite/nsStore';

const TOMORROW = addDays(BUSINESS_DATE, 1);
import {
  Card, Choice, Placeholder, PretToConfirm, Row, SearchBox, StatGrid, Td, Th, disabledStyle, inputStyle, labelText, linkBtn,
  muted, pageStack, primaryBtn, subHeading, secondaryBtn, srOnly, table, tableWrap,
  Badge,
} from '@/components/Pret/netsuite/NetSuiteUi';

const MAPPINGS = '/settings/integrations/netsuite/mappings';

const RULES = [
  'One journal per shop per business day. Opening and closing stock post once per shop per week, as two separate totals.',
  'A journal is created when the shop closes the day, or completes its stock count for opening and closing stock.',
  'Every journal has a unique external ID, so sending or replaying it never creates a duplicate.',
  'A journal must balance. An unbalanced journal is held and never sent.',
  'NetSuite receives values only: one line per account, with the shop as the department. Quantities and items stay in Edify.',
  'Values use the cost at the time of the transaction. A later price change never alters a sent journal.',
  'A sent journal is never edited or deleted. A correction posts as a new adjusting journal that references the original.',
  "Both sides of a transfer post in the same period, valued at the sending shop's cost.",
  'A transfer posts only what the receiving shop accepted. Damaged or rejected items stay out of NetSuite.',
  'Every journal belongs to one NetSuite subsidiary, taken from the shop.',
  'A transfer between shops in different subsidiaries is held, because it cannot go on a normal journal.',
  'Every account and department must exist and be active in NetSuite. Departments change often, so Edify checks them with NetSuite just before every send. Accounts are checked against the morning sync.',
  'A journal that needs a missing mapping is held until the mapping is set. Setting it releases every journal held for that reason.',
  'A shop’s journals come from StarKIS or Edify, never both.',
  'Edify keeps what it sent and what NetSuite replied, for audit.',
];

export default function NetSuiteSetupPage() {
  const ns = useNetSuite();
  const { settings, edits } = ns.state;
  const r = ns.readiness;

  return (
    <div style={pageStack}>
      <StatGrid
        label="Readiness"
        items={[
          { label: 'Shops matched to departments', value: `${r.shops.done} of ${r.shops.total}`, note: r.shops.done < r.shops.total ? `${r.shops.total - r.shops.done} need attention` : 'All matched', href: `${MAPPINGS}#shops` },
          { label: 'Journal lines mapped to accounts', value: `${r.lines.done} of ${r.lines.total}`, note: r.lines.done < r.lines.total ? `${r.lines.total - r.lines.done} need an account` : 'All mapped', href: `${MAPPINGS}#accounts` },
          { label: 'Waste reasons mapped', value: `${r.reasons.done} of ${r.reasons.total}`, note: r.reasons.done < r.reasons.total ? `${r.reasons.total - r.reasons.done} not mapped` : 'All mapped', href: `${MAPPINGS}#waste-reasons` },
          { label: 'Stock categories set', value: `${r.categories.done} of ${r.categories.total}`, note: r.categories.done < r.categories.total ? `${r.categories.total - r.categories.done} not set` : 'All set', href: `${MAPPINGS}#stock-categories` },
        ]}
      />

      <ConnectionCard route={settings.route} environment={settings.environment} lastAccepted={ns.lastAccepted} />

      <Card
        id="reference"
        title="Reference data from NetSuite"
        rightSlot={<SyncButton />}
      >
        <div style={tableWrap}>
          <table style={table}>
            <thead><tr><Th>List</Th><Th>Last synced</Th><Th>Status</Th></tr></thead>
            <tbody>
              {ns.referenceLists.map(l => (
                <tr key={l.id}>
                  <Td><strong>{l.name}</strong></Td>
                  <Td muted>{l.lastSynced}</Td>
                  <Td>
                    <Badge tone={l.ok ? 'success' : 'warning'}>{l.ok ? 'OK' : 'Needs attention'}</Badge>{' '}
                    <span style={{ fontSize: 12.5 }}>{l.status}</span>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <JournalsCard />

      <Card id="rules" title="How Edify builds journals">
        <details>
          <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 600, color: 'var(--color-link)', width: 'fit-content' }}>
            Show the {RULES.length} rules Edify always applies
          </summary>
          <ul style={{ margin: '16px 0 0', paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {RULES.map(rule => <li key={rule} style={{ fontSize: 12.5, lineHeight: 1.5, color: 'var(--color-text-primary)' }}>{rule}</li>)}
          </ul>
        </details>
      </Card>

      <Card id="defaults" title="Posting defaults and alerts">
        <Row label="Tax code on every line">
          <label htmlFor="ns-tax" style={srOnly}>Tax code on every line</label>
          <input id="ns-tax" style={{ ...inputStyle, width: 160 }} value={settings.taxCode} onChange={e => updateSettings({ taxCode: e.target.value.toUpperCase() })} />
          <PretToConfirm>Pret to confirm whether the chosen route can set tax codes</PretToConfirm>
        </Row>
        <Row label="Country code">
          <label htmlFor="ns-country" style={srOnly}>Country code</label>
          <input id="ns-country" style={{ ...inputStyle, width: 100 }} maxLength={2} value={settings.countryCode} onChange={e => updateSettings({ countryCode: e.target.value.toUpperCase() })} />
        </Row>
        <Row label="How journals arrive in NetSuite">
          <Choice
            label="How journals arrive in NetSuite"
            value={settings.arrival}
            onChange={arrival => updateSettings({ arrival })}
            options={[{ id: 'pending', label: 'Pending approval' }, { id: 'approved', label: 'Approved' }]}
          />
          <PretToConfirm>Pret to confirm whether NetSuite approval is required</PretToConfirm>
        </Row>
        <Row label="Alert email">
          <Placeholder>{PLACEHOLDERS.alertEmail}</Placeholder>
        </Row>
        <Row label="Keep sent payloads and replies for">
          <Placeholder>{PLACEHOLDERS.retention}</Placeholder>
        </Row>
      </Card>

      <CutoverCard cutover={settings.cutover} exceptions={edits.postingFrom} />
    </div>
  );
}

// ── Connection ─────────────────────────────────────────────────────

function ConnectionCard({ route, environment, lastAccepted }: { route: 'direct' | 'snowflake'; environment: 'sandbox' | 'production'; lastAccepted: string | null }) {
  const [test, setTest] = useState<'idle' | 'testing' | 'ok'>('idle');
  const timer = useRef<number | null>(null);
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);
  const runTest = () => {
    setTest('testing');
    timer.current = window.setTimeout(() => setTest('ok'), 1200);
  };
  const target = route === 'direct' ? `the NetSuite ${environment} account ${PLACEHOLDERS.accountId}` : "Pret's Snowflake";

  return (
    <Card id="connection" title="Connection">
      <Row label="Route">
        <Choice
          label="Route"
          value={route}
          onChange={next => { updateSettings({ route: next }); setTest('idle'); }}
          options={[{ id: 'direct', label: 'Direct to NetSuite' }, { id: 'snowflake', label: "Journal data to Pret's Snowflake" }]}
        />
        <PretToConfirm />
      </Row>
      <Row label="NetSuite account id"><Placeholder>{PLACEHOLDERS.accountId}</Placeholder></Row>
      <Row label="Environment">
        <Choice
          label="Environment"
          value={environment}
          onChange={next => { updateSettings({ environment: next }); setTest('idle'); }}
          options={[{ id: 'sandbox', label: 'Sandbox' }, { id: 'production', label: 'Production' }]}
        />
      </Row>
      <Row label="Test connection">
        <button type="button" style={{ ...secondaryBtn, ...disabledStyle(test === 'testing') }} disabled={test === 'testing'} onClick={runTest}>
          {test === 'testing' ? 'Testing…' : 'Test connection'}
        </button>
        <div aria-live="polite">
          {test === 'ok' && <Notice tone="good">Connected to {target}. Simulated: nothing called NetSuite.</Notice>}
        </div>
      </Row>
      <Row label="Last journal accepted">
        <span style={{ fontSize: 13, paddingTop: 7 }}>{lastAccepted ? stampLabel(lastAccepted) : 'None yet'}</span>
      </Row>
    </Card>
  );
}

function SyncButton() {
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span aria-live="polite" style={muted}>{syncedAt ? `Synced at ${timeOf(syncedAt)}` : ''}</span>
      <button type="button" style={secondaryBtn} onClick={() => setSyncedAt(syncNow())}>Sync now</button>
    </div>
  );
}

// ── Journals ───────────────────────────────────────────────────────

function JournalsCard() {
  const ns = useNetSuite();
  const types = ns.state.settings.journalTypes;
  const setType = (key: JournalTypeKey, patch: Partial<(typeof types)[JournalTypeKey]>) =>
    updateSettings({ journalTypes: { ...types, [key]: { ...types[key], ...patch } } });

  return (
    <Card id="journals" title="Journals">
      <div style={tableWrap}>
        <table style={table}>
          <thead>
            <tr><Th>Journal</Th><Th>NetSuite type</Th><Th>Frequency</Th><Th>Trigger</Th><Th>What blocks it</Th><Th>Posting</Th></tr>
          </thead>
          <tbody>
            {JOURNAL_TYPES.map(t => {
              const s = types[t.key];
              return (
                <tr key={t.key}>
                  <Td style={{ minWidth: 210 }}>
                    <strong>{t.name}</strong>
                    {t.note && <div style={{ ...muted, marginTop: 4 }}>{t.note}</div>}
                  </Td>
                  <Td muted>{t.nsType}</Td>
                  <Td>
                    {t.defined ? (
                      <StyledSelect aria-label={`${t.name} frequency`} width={130} height={36} value={s.frequency} onChange={e => setType(t.key, { frequency: e.target.value })}>
                        {FREQUENCY_OPTIONS.map(f => <option key={f} value={f}>{f}</option>)}
                      </StyledSelect>
                    ) : <span style={muted}>{t.frequency}</span>}
                  </Td>
                  <Td>
                    {t.defined ? (
                      <StyledSelect aria-label={`${t.name} trigger`} width={220} height={36} value={s.trigger} onChange={e => setType(t.key, { trigger: e.target.value })}>
                        {TRIGGER_OPTIONS.map(f => <option key={f} value={f}>{f}</option>)}
                      </StyledSelect>
                    ) : <span style={muted}>{t.trigger}</span>}
                  </Td>
                  <Td muted>{t.blockedBy ?? 'Nothing'}</Td>
                  <Td>
                    {t.defined ? (
                      <button
                        type="button"
                        aria-pressed={s.on}
                        aria-label={`Posting for ${t.name}`}
                        onClick={() => setType(t.key, { on: !s.on })}
                        style={{ ...secondaryBtn, minWidth: 64, justifyContent: 'center', ...(s.on ? { background: 'var(--color-accent-active)', color: 'var(--color-text-on-active)', borderColor: 'var(--color-accent-active)' } : {}) }}
                      >
                        {s.on ? 'On' : 'Off'}
                      </button>
                    ) : (
                      <Badge tone="neutral">Off: not documented</Badge>
                    )}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

// ── Cut-over ───────────────────────────────────────────────────────

type CutoverRow = { id: string; label: string; shops: Shop[]; source: string; from: string; blocked: Shop[]; status: string };

function CutoverCard({ cutover, exceptions }: { cutover: 'go-live' | 'wave'; exceptions: Record<string, string> }) {
  const ns = useNetSuite();
  const postingOf = (s: Shop) => ns.posting.get(s.id) ?? null;
  const blockedOf = (shops: Shop[]) => shops.filter(s => ns.matches.get(s.id)?.problem !== 'none');
  const range = (dates: string[]) => {
    const sorted = [...dates].sort();
    if (!sorted.length) return 'Not set';
    return sorted[0] === sorted.at(-1) ? longDate(sorted[0]) : `${dayMonth(sorted[0])} to ${longDate(sorted.at(-1)!)}`;
  };

  const rows = ((): CutoverRow[] => {
    const live = SHOPS.filter(s => { const p = postingOf(s); return !!p && p <= BUSINESS_DATE; });
    const rest = SHOPS.filter(s => !live.includes(s));
    const out: CutoverRow[] = [];
    const liveBlocked = blockedOf(live);
    out.push({
      id: 'live', label: 'Live on Edify', shops: live, source: 'Edify', from: range(live.map(s => postingOf(s)!)), blocked: liveBlocked,
      status: liveBlocked.length ? 'Blocked' : 'Posting',
    });
    const waves = WAVES.filter(w => rest.some(s => s.waveId === w.id)).sort((a, b) => a.cutover.localeCompare(b.cutover));
    for (const w of waves) {
      const shops = rest.filter(s => s.waveId === w.id);
      const dates = shops.map(postingOf).filter((d): d is string => !!d);
      const first = [...dates].sort()[0];
      const blocked = blockedOf(shops);
      out.push({
        id: w.id, label: w.name, shops, source: first ? `StarKIS until ${dayMonth(addDays(first, -1))}, then Edify` : 'StarKIS',
        from: range(dates), blocked, status: blocked.length ? 'Blocked' : 'Ready',
      });
    }
    const unscheduled = rest.filter(s => !s.waveId);
    out.push({ id: 'unscheduled', label: 'Not yet scheduled', shops: unscheduled, source: 'StarKIS', from: 'Not set', blocked: blockedOf(unscheduled), status: 'Not scheduled' });
    return out;
  })();

  return (
    <Card id="cutover" title="Cut-over from StarKIS">
      <Row label="Edify starts posting for a shop on">
        <Choice
          label="Edify starts posting for a shop on"
          value={cutover}
          onChange={next => updateSettings({ cutover: next })}
          options={[{ id: 'go-live', label: "The shop's Edify go-live date" }, { id: 'wave', label: 'A date Finance sets per rollout wave' }]}
        />
      </Row>

      <div style={tableWrap}>
        <table style={table}>
          <thead>
            <tr><Th>Group</Th><Th align="right">Shops</Th><Th>Journals come from</Th><Th>Edify posts from</Th><Th>Status</Th></tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.id}>
                <Td><strong>{row.label}</strong></Td>
                <Td align="right">{row.shops.length}</Td>
                <Td muted>{row.source}</Td>
                <Td muted>{row.from}</Td>
                <Td>
                  <Badge
                    tone={row.status === 'Blocked' ? 'warning' : row.status === 'Posting' ? 'success' : row.status === 'Ready' ? 'info' : 'neutral'}
                  >
                    {row.status}
                  </Badge>
                  {row.blocked.map(s => (
                    <div key={s.id} style={{ fontSize: 12, marginTop: 4, lineHeight: 1.4 }}>
                      {s.name}: {problemLabel(ns.matches.get(s.id)!)}
                    </div>
                  ))}
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ShopDateChanger exceptions={exceptions} />
    </Card>
  );
}

function ShopDateChanger({ exceptions }: { exceptions: Record<string, string> }) {
  const ns = useNetSuite();
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const q = query.trim().toLowerCase();
  const results = q ? SHOPS.filter(s => s.name.toLowerCase().includes(q) || s.number.includes(q)).slice(0, 8) : [];
  const exceptionShops = Object.keys(exceptions).map(id => SHOPS.find(s => s.id === id)).filter((s): s is Shop => !!s);
  const list = q ? results : exceptionShops;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <h3 style={subHeading}>Change one shop&apos;s date</h3>
      <SearchBox id="ns-cutover-search" label="Search shops" value={query} onChange={setQuery} placeholder="Search by shop or number" />
      {q && results.length === 0 && <p style={muted}>No shops match &quot;{query}&quot;.</p>}
      {!q && exceptionShops.length === 0 && <p style={muted}>No exceptions. Every shop follows the rule above.</p>}
      {list.length > 0 && (
        <div style={tableWrap}>
          <table style={table}>
            <caption style={srOnly}>{q ? 'Matching shops' : 'Shops with their own date'}</caption>
            <thead><tr><Th>Shop</Th><Th>Rollout wave</Th><Th>Go-live</Th><Th>Edify posts from</Th><Th>Action</Th></tr></thead>
            <tbody>
              {list.map(s => {
                const from = ns.posting.get(s.id) ?? null;
                const isException = !!exceptions[s.id];
                const isEditing = editing === s.id;
                return (
                  <tr key={s.id}>
                    <Td><strong>{s.name}</strong></Td>
                    <Td muted>{s.waveId ? WAVE_BY_ID.get(s.waveId)?.name : 'Not scheduled'}</Td>
                    <Td muted>{s.goLive ? longDate(s.goLive) : 'Not set'}</Td>
                    <Td>
                      {from ? longDate(from) : <span style={muted}>Not set</span>}
                      {isException && <> <Badge tone="info">Exception</Badge></>}
                    </Td>
                    <Td>
                      {isCutOver(s) ? (
                        <span style={muted}>Already posting from Edify</span>
                      ) : !s.goLive ? (
                        <span style={muted}>Schedule the shop in a wave first</span>
                      ) : isEditing ? (
                        <form
                          style={{ display: 'flex', gap: 6, alignItems: 'flex-end', flexWrap: 'wrap' }}
                          onSubmit={e => {
                            e.preventDefault();
                            if (!draft) return;
                            setPostingFrom(s.id, draft);
                            announce(`Edify posts ${s.name}'s journals from ${longDate(draft)}.`);
                            setEditing(null);
                          }}
                        >
                          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <span style={labelText}>Edify posts from</span>
                            <input type="date" required min={s.goLive > TOMORROW ? s.goLive : TOMORROW} value={draft} onChange={e => setDraft(e.target.value)} style={inputStyle} />
                          </label>
                          <button type="submit" style={primaryBtn}>Save</button>
                          <button type="button" style={secondaryBtn} onClick={() => setEditing(null)}>Cancel</button>
                        </form>
                      ) : (
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          <button type="button" style={linkBtn} onClick={() => { setEditing(s.id); setDraft(from ?? s.goLive!); }}>Change date<span style={srOnly}> for {s.name}</span></button>
                          {isException && <button type="button" style={linkBtn} onClick={() => { setPostingFrom(s.id, null); announce(`${s.name} follows the cut-over rule again.`); }}>Use the rule&apos;s date<span style={srOnly}> for {s.name}</span></button>}
                        </div>
                      )}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
