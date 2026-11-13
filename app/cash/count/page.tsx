'use client';

import Link from 'next/link';
import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import * as ui from '@/components/Pret/supportCentreUi';
import { useCashShop } from '@/components/Pret/cash/useCashShop';
import { NoShop, Notice, PersonSelect, VarianceText } from '@/components/Pret/cash/CashUi';
import RuleNote from '@/components/Pret/rules/RuleNote';
import {
  DENOMS, TENDER_LABEL, PROFILE_LABEL, money, round2, totalOf, type Coinage, type Tender,
} from '@/components/Pret/cashFixtures';
import {
  COUNT_KIND_LABEL,
  REQUEST_LABEL,
  expectedTill,
  isSafeCount,
  newId,
  nowMinute,
  toleranceOf,
  type CashCount,
  type CashCountKind,
  type Expected,
} from '@/components/Pret/cashStore';

const KINDS: CashCountKind[] = ['safe-float', 'handover', 'spot-check', 'skim', 'cash-out'];

const HOW: Record<CashCountKind, string> = {
  'safe-float': 'Count the change float in the safe, note by note and coin by coin. Leave the sealed bags out of it.',
  handover: 'Count the safe with the manager taking over. One of you counts, the other checks.',
  'spot-check': 'Count one till without warning, float included. It shows whether the till matches the till data.',
  skim: 'Take spare notes out of a busy till and put them in the safe. Count only what you take out.',
  'cash-out': 'Count everything in the till at close. Edify works out what to bank and leaves the float in.',
};

export default function CashCountPage() {
  return (
    <Suspense>
      <CashCountScreen />
    </Suspense>
  );
}

function CashCountScreen() {
  const cash = useCashShop();
  const params = useSearchParams();
  const router = useRouter();
  const { shop, rules, me } = cash;

  const kindParam = params.get('kind') as CashCountKind | null;
  const kind: CashCountKind = kindParam && KINDS.includes(kindParam) ? kindParam : 'spot-check';
  const requestId = params.get('request') ?? undefined;
  const request = requestId ? cash.requests.find(r => r.id === requestId) : undefined;
  const team = shop?.team ?? [];

  const [tillChoice, setTill] = useState(params.get('till') ?? '');
  const [tender, setTender] = useState<Tender>('GBP');
  const [qty, setQty] = useState<Partial<Record<Coinage, Record<string, string>>>>({});
  const [vouchers, setVouchers] = useState('');
  const [countedChoice, setCountedBy] = useState('');
  const [checkedBy, setCheckedBy] = useState('');
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);

  if (!shop) return <NoShop />;
  // The persona loads after the first render, so pick defaults from the shop as it is now.
  const till = shop.tills.includes(tillChoice) ? tillChoice : shop.tills[0];
  const countedBy = team.includes(countedChoice) ? countedChoice : team.includes(me.name) ? me.name : team[0] ?? '';

  const now = new Date();
  const safe = isSafeCount(kind);
  const tenders: Tender[] = safe || kind === 'skim' ? ['GBP'] : rules.tenders;
  const parsed = (c: Coinage) => {
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(qty[c] ?? {})) {
      const n = Number(v);
      if (Number.isFinite(n) && n > 0) out[k] = Math.floor(n);
    }
    return out;
  };
  const counted: Partial<Record<Tender, number>> = {};
  for (const t of tenders) {
    if (t === 'VOUCHER') counted.VOUCHER = round2(Number(vouchers) || 0);
    else counted[t] = totalOf(parsed(t), t);
  }

  const tillNow: Expected | null = safe ? null : expectedTill(shop, till, nowMinute(now), cash.counts, rules, now);
  const expected: Expected | null = safe
    ? { amounts: { GBP: rules.safeFloat }, provisional: false, dataTo: '' }
    : kind === 'skim'
      ? null
      : tillNow;
  const gbpCounted = counted.GBP ?? 0;
  const gbpVariance = expected ? round2(gbpCounted - (expected.amounts.GBP ?? 0)) : 0;
  const tol = expected ? toleranceOf(gbpVariance, rules) : 'ok';
  const provisional = !!expected?.provisional;

  const problems: string[] = [];
  if (gbpCounted <= 0) problems.push(kind === 'skim' ? 'Enter what you are taking out.' : 'Enter the count.');
  if (rules.dualConfirm && !checkedBy) problems.push(`Choose who checked it. ${PROFILE_LABEL[shop.profile]} shops need a second person on every count.`);
  if (checkedBy && checkedBy === countedBy) problems.push('The person who checks has to be someone other than the person who counted.');
  if (tol === 'reason' && !provisional && reason.trim().length < 4) problems.push(`The variance is over ${money(rules.reasonAt)}. Say what you think happened.`);
  if (kind === 'skim' && tillNow && gbpCounted > (tillNow.amounts.GBP ?? 0) - rules.tillFloat) {
    problems.push(`That's more than the till should hold above its float (${money(Math.max(0, (tillNow.amounts.GBP ?? 0) - rules.tillFloat))}). Recount what you took.`);
  }

  const save = () => {
    setTried(true);
    if (problems.length) return;
    const record: CashCount = {
      id: newId('count'),
      siteId: shop.siteId,
      when: now.toISOString(),
      kind,
      till: safe ? undefined : till,
      qty: Object.fromEntries(tenders.filter(t => t !== 'VOUCHER').map(t => [t, parsed(t as Coinage)])) as CashCount['qty'],
      vouchers: counted.VOUCHER || undefined,
      countedBy,
      checkedBy: checkedBy || undefined,
      reason: reason.trim() || undefined,
      requestId,
    };
    cash.setCounts(prev => [...prev, record]);
    router.push(`/cash/today?saved=${record.id}`);
  };

  const setLine = (c: Coinage, id: string, v: string) =>
    setQty(prev => ({ ...prev, [c]: { ...(prev[c] ?? {}), [id]: v.replace(/[^\d]/g, '') } }));

  return (
    <div style={ui.page}>
      <div>
        <Link href="/cash/today" style={{ ...ui.muted, textDecoration: 'none' }}>← Cash today</Link>
        <h1 style={{ ...ui.h1, marginTop: 6 }}>
          {COUNT_KIND_LABEL[kind]}{safe ? '' : `, ${till}`}
        </h1>
        <p style={ui.lede}>{HOW[kind]}</p>
      </div>

      {request && (
        <Notice tone="warn">
          <strong>{REQUEST_LABEL[request.kind]}, asked by {request.by}.</strong> {request.note}
        </Notice>
      )}

      {!safe && (
        <div role="radiogroup" aria-label="Till" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {shop.tills.map(t => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={t === till}
              onClick={() => setTill(t)}
              style={{ ...ui.ghostBtn, ...(t === till ? { background: 'var(--color-accent-active)', color: 'var(--color-text-on-active)', border: '1px solid var(--color-accent-active)' } : {}) }}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16, alignItems: 'start' }}>
        <section style={ui.card} aria-label="Count by note and coin">
          {tenders.length > 1 && (
            <div role="tablist" aria-label="Tender" style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--color-border-subtle)', paddingBottom: 8 }}>
              {tenders.map(t => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={t === tender}
                  onClick={() => setTender(t)}
                  style={{
                    ...ui.ghostBtn,
                    border: undefined,
                    borderTop: 'none',
                    borderLeft: 'none',
                    borderRight: 'none',
                    borderBottom: t === tender ? '2px solid var(--color-accent-active)' : '2px solid transparent',
                    borderRadius: 0,
                    fontWeight: t === tender ? 700 : 500,
                  }}
                >
                  {TENDER_LABEL[t]} · {money(counted[t] ?? 0, t)}
                </button>
              ))}
            </div>
          )}
          {tender === 'VOUCHER' ? (
            <label style={ui.field}>
              <span style={ui.fieldLabel}>Total value of vouchers in the till</span>
              <input style={ui.input} inputMode="decimal" value={vouchers} onChange={e => setVouchers(e.target.value.replace(/[^\d.]/g, ''))} />
            </label>
          ) : (
            <table style={ui.table}>
              <thead>
                <tr>
                  <th style={ui.th}>Note or coin</th>
                  <th style={ui.th}>How many</th>
                  <th style={ui.thNum}>Value</th>
                </tr>
              </thead>
              <tbody>
                {DENOMS[tender as Coinage].map(d => {
                  const raw = qty[tender as Coinage]?.[d.id] ?? '';
                  return (
                    <tr key={d.id}>
                      <td style={{ ...ui.td, fontWeight: 600 }}>{d.label}</td>
                      <td style={ui.td}>
                        <input
                          aria-label={`How many ${d.label}`}
                          inputMode="numeric"
                          value={raw}
                          onChange={e => setLine(tender as Coinage, d.id, e.target.value)}
                          style={{ ...ui.input, width: 90 }}
                        />
                      </td>
                      <td style={ui.tdNum}>{money((Number(raw) || 0) * d.value, tender)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>

        <section style={{ ...ui.card, position: 'sticky', top: 12 }} aria-label="Result">
          <div aria-live="polite" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Row label={kind === 'skim' ? 'Taking out' : 'Counted'} value={money(gbpCounted)} strong />
            {expected && <Row label={safe ? 'Agreed safe float' : 'Expected from the till data'} value={money(expected.amounts.GBP ?? 0)} />}
            {expected && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={ui.fieldLabel}>Variance</span>
                {gbpCounted > 0 ? <VarianceText variance={gbpVariance} rules={rules} provisional={provisional} /> : <span style={ui.muted}>Shows as you count</span>}
              </div>
            )}
            {expected && gbpCounted > 0 && tenders.filter(t => t !== 'GBP').map(t => (
              <div key={t} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={ui.fieldLabel}>{TENDER_LABEL[t]}: {money(counted[t] ?? 0, t)} of {money(expected.amounts[t] ?? 0, t)}</span>
                <span style={ui.pill('neutral')}>{money(round2((counted[t] ?? 0) - (expected.amounts[t] ?? 0)), t)}</span>
              </div>
            ))}
            {kind === 'skim' && tillNow && (
              <p style={ui.muted}>
                {till} should hold {money(tillNow.amounts.GBP ?? 0)} now. After this skim: {money(round2((tillNow.amounts.GBP ?? 0) - gbpCounted))}.
              </p>
            )}
            {kind === 'cash-out' && (
              <p style={ui.muted}>To bank from this till: {money(Math.max(0, round2(gbpCounted - rules.tillFloat)))}. The {money(rules.tillFloat)} float stays in.</p>
            )}
            {provisional && expected && (
              <Notice tone="warn">
                Till data runs to {expected.dataTo}. Save the count now: the expected cash and the variance update when the data arrives.
              </Notice>
            )}
          </div>

          <PersonSelect id="counted-by" label="Counted by" value={countedBy} onChange={setCountedBy} people={team} />
          <PersonSelect
            id="checked-by"
            label={rules.dualConfirm ? 'Checked by (required)' : 'Checked by (optional)'}
            value={checkedBy}
            onChange={setCheckedBy}
            people={team.filter(p => p !== countedBy)}
            allowNone
          />
          {rules.dualConfirm && <RuleNote ruleId="cash-second-person" lead="Needs a second person" />}
          {(tol !== 'ok' || reason) && expected && !provisional && (
            <label style={ui.field}>
              <span style={ui.fieldLabel}>{tol === 'reason' ? 'Reason (required)' : 'Reason (optional)'}</span>
              <textarea style={{ ...ui.input, minHeight: 64 }} value={reason} onChange={e => setReason(e.target.value)} />
            </label>
          )}

          {tried && problems.length > 0 && (
            <div role="alert" style={{ color: 'var(--color-error)', fontSize: 13, lineHeight: 1.5 }}>
              {problems.map(p => <div key={p}>{p}</div>)}
            </div>
          )}
          <button type="button" style={ui.primaryBtn} onClick={save}>
            Save {COUNT_KIND_LABEL[kind].toLowerCase()}
          </button>
        </section>
      </div>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
      <span style={ui.fieldLabel}>{label}</span>
      <span style={{ fontSize: strong ? 22 : 15, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: 'var(--color-text-primary)' }}>{value}</span>
    </div>
  );
}
