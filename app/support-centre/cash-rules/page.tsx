'use client';

import { useState } from 'react';
import * as ui from '@/components/Pret/supportCentreUi';
import { CASH_OFFICE } from '@/components/Pret/people';
import { Notice } from '@/components/Pret/cash/CashUi';
import {
  CASH_SHOPS, PROFILE_LABEL, PROFILE_RULES, RULE_LABEL, TENDER_LABEL, WEEKDAY, cashShop, ruleValueLabel,
  type CashRules, type ShopProfile, type Tender,
} from '@/components/Pret/cashFixtures';
import { isProfileScope, newId, rulesFor, useRuleChanges, type RuleChange } from '@/components/Pret/cashStore';
import { whenDate, whenLabel } from '@/components/Pret/countStore';

const PROFILES = Object.keys(PROFILE_LABEL) as ShopProfile[];
const FIELDS = Object.keys(RULE_LABEL) as (keyof CashRules)[];
const MONEY_FIELDS: (keyof CashRules)[] = ['tillFloat', 'safeFloat', 'safeLimit', 'flagAt', 'reasonAt', 'maxOuterBag'];
const ALL_TENDERS: Tender[] = ['GBP', 'EUR', 'USD', 'VOUCHER'];

function scopeLabel(scope: string): string {
  return isProfileScope(scope) ? `${PROFILE_LABEL[scope]} shops` : cashShop(scope)?.name ?? scope;
}

function profileRules(profile: ShopProfile, changes: RuleChange[], now: Date): CashRules {
  const base: CashRules = { ...PROFILE_RULES[profile] };
  changes
    .filter(c => c.scope === profile && whenDate(c.effectiveFrom) <= now)
    .sort((a, b) => whenDate(a.effectiveFrom).getTime() - whenDate(b.effectiveFrom).getTime())
    .forEach(c => { (base as Record<string, unknown>)[c.field] = c.value; });
  return base;
}

function tomorrowInput(now: Date) {
  const d = new Date(now);
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function CashRulesPage() {
  const [changes, setChanges] = useRuleChanges();
  const [scope, setScope] = useState<string>('station');
  const [field, setField] = useState<keyof CashRules>('spotChecksPerDay');
  const [draft, setDraft] = useState<CashRules[keyof CashRules] | null>(null);
  const now = new Date();
  const [from, setFrom] = useState(tomorrowInput(now));
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState<string | null>(null);

  const current = isProfileScope(scope) ? profileRules(scope, changes, now) : rulesFor(scope, changes, now);
  const parent = isProfileScope(scope) ? null : profileRules(cashShop(scope)!.profile, changes, now);
  const shopsIn = isProfileScope(scope) ? CASH_SHOPS.filter(s => s.profile === scope) : CASH_SHOPS.filter(s => s.siteId === scope);
  const value = draft ?? current[field];
  const scheduled = changes.filter(c => whenDate(c.effectiveFrom) > now);
  const log = changes.slice().sort((a, b) => whenDate(b.when).getTime() - whenDate(a.when).getTime());

  const pickField = (f: keyof CashRules) => { setField(f); setDraft(null); };
  const pickScope = (s: string) => { setScope(s); setDraft(null); };

  const save = () => {
    const change: RuleChange = {
      id: newId('rule'), scope, field, value, effectiveFrom: new Date(`${from}T00:00:00`).toISOString(),
      by: CASH_OFFICE.name, when: now.toISOString(), note: note.trim() || undefined,
    };
    setChanges(prev => [...prev, change]);
    setSaved(`${RULE_LABEL[field]} for ${scopeLabel(scope)} set to ${ruleValueLabel(field, value)} from ${whenLabel(change.effectiveFrom).replace(' 00:00', '')}.`);
    setDraft(null);
    setNote('');
  };

  const changed = JSON.stringify(value) !== JSON.stringify(current[field]);

  return (
    <div style={ui.page}>
      <div>
        <h1 style={ui.h1}>Cash rules</h1>
        <p style={ui.lede}>
          Floats, checks, tolerances and collections, set once by shop type and changed for one shop when it needs something different.
          Every change takes effect from a date you choose and stays in the log.
        </p>
      </div>

      {saved && <Notice tone="good">{saved}</Notice>}

      <div role="tablist" aria-label="Who the rules apply to" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {[...PROFILES, ...CASH_SHOPS.map(s => s.siteId)].map(s => (
          <button key={s} type="button" role="tab" aria-selected={scope === s} onClick={() => pickScope(s)}
            style={{ ...ui.ghostBtn, ...(scope === s ? { background: 'var(--color-accent-active)', color: 'var(--color-text-on-active)', border: '1px solid var(--color-accent-active)' } : {}) }}>
            {scopeLabel(s)}
          </button>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16, alignItems: 'start' }}>
        <section style={ui.card} aria-labelledby="now-h">
          <h2 id="now-h" style={ui.h2}>Rules today: {scopeLabel(scope)}</h2>
          <p style={ui.muted}>Applies to {shopsIn.map(s => s.name).join(', ')}.</p>
          <table style={ui.table}>
            <tbody>
              {FIELDS.map(f => {
                const own = !isProfileScope(scope) && parent && JSON.stringify(parent[f]) !== JSON.stringify(current[f]);
                return (
                  <tr key={f} style={field === f ? { background: 'var(--color-bg-hover)' } : undefined}>
                    <td style={ui.td}>
                      <button type="button" onClick={() => pickField(f)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', font: 'inherit', color: 'var(--color-text-primary)', textAlign: 'left', textDecoration: 'underline' }}>
                        {RULE_LABEL[f]}
                      </button>
                    </td>
                    <td style={{ ...ui.td, fontWeight: 600 }}>
                      {ruleValueLabel(f, current[f])}
                      {own && <span style={{ ...ui.pill('warn'), marginLeft: 6 }}>This shop only</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        <section style={ui.card} aria-labelledby="edit-h">
          <h2 id="edit-h" style={ui.h2}>Change a rule</h2>
          <label style={ui.field}>
            <span style={ui.fieldLabel}>Rule</span>
            <select style={ui.input} value={field} onChange={e => pickField(e.target.value as keyof CashRules)}>
              {FIELDS.map(f => <option key={f} value={f}>{RULE_LABEL[f]}</option>)}
            </select>
          </label>
          <ValueInput field={field} value={value} onChange={setDraft} />
          <label style={ui.field}>
            <span style={ui.fieldLabel}>From</span>
            <input type="date" style={ui.input} value={from} min={tomorrowInput(new Date(now.getTime() - 86400000))} onChange={e => setFrom(e.target.value)} />
          </label>
          <label style={ui.field}>
            <span style={ui.fieldLabel}>Why (shows in the log)</span>
            <input style={ui.input} value={note} onChange={e => setNote(e.target.value)} />
          </label>
          <button type="button" style={{ ...ui.primaryBtn, alignSelf: 'flex-start', opacity: changed ? 1 : 0.5, cursor: changed ? 'pointer' : 'not-allowed' }} disabled={!changed} onClick={save}>
            Save for {scopeLabel(scope)}
          </button>
          {scheduled.length > 0 && (
            <div>
              <span style={ui.fieldLabel}>Coming up</span>
              <ul className="row-list" style={{ ...ui.rowList, marginTop: 6 }}>
                {scheduled.map(c => (
                  <li key={c.id} style={ui.listRow}>
                    <span>{scopeLabel(c.scope)}: {RULE_LABEL[c.field]} to {ruleValueLabel(c.field, c.value)}</span>
                    <span style={ui.pill('neutral')}>From {whenLabel(c.effectiveFrom).replace(' 00:00', '')}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      <section style={ui.card} aria-labelledby="log-h">
        <h2 id="log-h" style={ui.h2}>Change log</h2>
        <div style={{ overflowX: 'auto' }}>
          <table style={ui.table}>
            <thead>
              <tr>
                <th style={ui.th}>Changed</th>
                <th style={ui.th}>By</th>
                <th style={ui.th}>Applies to</th>
                <th style={ui.th}>Rule</th>
                <th style={ui.th}>New value</th>
                <th style={ui.th}>From</th>
                <th style={ui.th}>Why</th>
              </tr>
            </thead>
            <tbody>
              {log.map(c => {
                const live = whenDate(c.effectiveFrom) <= now;
                return (
                  <tr key={c.id}>
                    <td style={ui.td}>{whenLabel(c.when)}</td>
                    <td style={ui.td}>{c.by}</td>
                    <td style={ui.td}>{scopeLabel(c.scope)}</td>
                    <td style={ui.td}>{RULE_LABEL[c.field]}</td>
                    <td style={ui.td}>{ruleValueLabel(c.field, c.value)}</td>
                    <td style={ui.td}>
                      {whenLabel(c.effectiveFrom).replace(' 00:00', '')}{' '}
                      <span style={ui.pill(live ? 'good' : 'neutral')}>{live ? 'Live' : 'Scheduled'}</span>
                    </td>
                    <td style={ui.td}>{c.note ?? ''}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function ValueInput({ field, value, onChange }: { field: keyof CashRules; value: CashRules[keyof CashRules]; onChange: (v: CashRules[keyof CashRules]) => void }) {
  if (MONEY_FIELDS.includes(field) || field === 'spotChecksPerDay') {
    return (
      <label style={ui.field}>
        <span style={ui.fieldLabel}>{field === 'spotChecksPerDay' ? 'Spot checks a day' : 'Amount in pounds'}</span>
        <input style={ui.input} inputMode="decimal" value={String(value)} onChange={e => onChange(Number(e.target.value.replace(/[^\d.]/g, '')) || 0)} />
      </label>
    );
  }
  if (field === 'dualConfirm') {
    return (
      <label style={ui.field}>
        <span style={ui.fieldLabel}>Second person checks every count</span>
        <select style={ui.input} value={value ? 'on' : 'off'} onChange={e => onChange(e.target.value === 'on')}>
          <option value="on">On</option>
          <option value="off">Off</option>
        </select>
      </label>
    );
  }
  if (field === 'incompleteClose') {
    return (
      <label style={ui.field}>
        <span style={ui.fieldLabel}>Closing with tasks missing</span>
        <select style={ui.input} value={String(value)} onChange={e => onChange(e.target.value as 'block' | 'flag')}>
          <option value="block">Blocked until done</option>
          <option value="flag">Allowed with a reason</option>
        </select>
      </label>
    );
  }
  const isDays = field === 'collectionDays';
  const options = isDays ? [1, 2, 3, 4, 5, 6, 0] : ALL_TENDERS;
  const list = value as (number | Tender)[];
  return (
    <fieldset style={{ border: 'none', padding: 0, margin: 0, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
      <legend style={{ ...ui.fieldLabel, marginBottom: 6 }}>{isDays ? 'Collection days' : 'Tenders taken'}</legend>
      {options.map(o => (
        <label key={String(o)} style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
          <input
            type="checkbox"
            checked={list.includes(o)}
            disabled={o === 'GBP'}
            onChange={e => onChange((e.target.checked ? [...list, o] : list.filter(x => x !== o)) as CashRules[keyof CashRules])}
          />
          {isDays ? WEEKDAY[o as number] : TENDER_LABEL[o as Tender]}
        </label>
      ))}
    </fieldset>
  );
}
