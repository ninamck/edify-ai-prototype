'use client';

import { Fragment, useState } from 'react';
import { cashNow, useCashClock } from '@/components/Pret/cashClock';
import * as ui from '@/components/Pret/supportCentreUi';
import StyledSelect from '@/components/ui/StyledSelect';
import { CASH_OFFICE } from '@/components/Pret/people';
import { Notice } from '@/components/Pret/cash/CashUi';
import { control } from '@/components/Pret/cash/DayRangePicker';
import { CASH_SHOPS, dayLabel, signedMoney } from '@/components/Pret/cashFixtures';
import {
  newId, rulesFor, timeOf, useCashCloses, useCashCollections, useCashCorrections, useCashCounts, useCashRequests, useRuleChanges,
} from '@/components/Pret/cashStore';
import {
  AUDIT_ACTION_LABEL, AUDIT_KIND_LABEL, auditItemsFor, hasPattern, useAuditActions, type AuditActionId, type AuditItem,
} from '@/components/Pret/cashAudit';
import { useShopName } from '@/components/Pret/shopNames';

/** Pret's Audit team: what the shops reported, and the action agreed for each. */
export default function CashAuditPage() {
  useCashClock();
  const [counts] = useCashCounts();
  const [closes] = useCashCloses();
  const [collections] = useCashCollections();
  const [corrections] = useCashCorrections();
  const [ruleChanges] = useRuleChanges();
  const [, setRequests] = useCashRequests();
  const [actions, setActions] = useAuditActions();
  const [showDone, setShowDone] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [choice, setChoice] = useState<AuditActionId | ''>('');
  const [note, setNote] = useState('');
  const [sent, setSent] = useState<string | null>(null);
  const nameOf = useShopName();
  const now = cashNow();

  const byShop = CASH_SHOPS.map(shop => {
    const rules = rulesFor(shop.siteId, ruleChanges, now);
    const items = auditItemsFor(shop, { counts, closes, collections, corrections, rules }, now);
    return { shop: { ...shop, name: nameOf(shop.siteId, shop.name) }, items, pattern: hasPattern(items) };
  });
  const all = byShop.flatMap(s => s.items.map(i => ({ ...i, shop: s.shop, pattern: s.pattern }))).sort((a, b) => b.day - a.day);
  const actionFor = (id: string) => actions.filter(a => a.itemId === id).at(-1);
  const openItems = all.filter(i => !actionFor(i.id));
  const shown = showDone ? all : openItems;

  const agree = (item: AuditItem & { shop: { name: string } }) => {
    if (!choice) return;
    setActions(prev => [...prev, { itemId: item.id, action: choice, note: note.trim() || undefined, by: CASH_OFFICE.name, when: now.toISOString() }]);
    if (choice === 'check-floats') {
      setRequests(prev => [...prev, {
        id: newId('req'), siteId: item.siteId, kind: 'recount-safe', by: 'Pret Audit', when: now.toISOString(),
        note: note.trim() || `Audit: please count the safe and till floats. ${item.title}.`,
      }]);
    }
    setSent(`${AUDIT_ACTION_LABEL[choice]}: ${item.shop.name}, ${item.title}.${choice === 'check-floats' ? ' The shop has it on their cash tasks.' : ''}`);
    setOpen(null);
    setChoice('');
    setNote('');
  };

  return (
    <div style={ui.page}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <h1 style={ui.h1}>Cash audit</h1>
        <label style={{ ...control, gap: 8 }}>
          <input type="checkbox" checked={showDone} onChange={e => setShowDone(e.target.checked)} style={{ width: 16, height: 16, margin: 0, accentColor: 'var(--color-accent-active)' }} />
          Show items with an action agreed
        </label>
      </div>

      {sent && <Notice tone="good">{sent}</Notice>}

      <dl style={{
        ...ui.card, padding: 0, margin: 0, overflow: 'hidden', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: 1, background: 'var(--color-border-subtle)',
      }}>
        {[
          { label: 'Waiting for an action', value: String(openItems.length), note: 'Last 7 days' },
          { label: 'Shops with a pattern', value: `${byShop.filter(s => s.pattern).length} of ${byShop.length}`, note: byShop.filter(s => s.pattern).map(s => s.shop.name).join(', ') || 'None' },
          { label: 'Bags that did not match', value: String(all.filter(i => i.kind === 'bag').length), note: 'At Loomis dispatch' },
        ].map(c => (
          <div key={c.label} style={{ background: '#ffffff', padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 4 }}>
            <dt style={{ ...ui.muted, fontSize: 13 }}>{c.label}</dt>
            <dd style={{ margin: 0, fontSize: 22, fontWeight: 700, lineHeight: 1.2 }}>{c.value}</dd>
            <dd style={{ ...ui.muted, margin: 0, fontSize: 12, lineHeight: 1.4 }}>{c.note}</dd>
          </div>
        ))}
      </dl>

      <section style={ui.card} aria-label="Reported to Audit">
        {shown.length === 0 ? <p style={ui.muted}>Nothing waiting.</p> : (
          <div style={{ overflowX: 'auto' }}>
            <table style={ui.table}>
              <thead>
                <tr>
                  <th style={ui.th}>Day</th>
                  <th style={ui.th}>Shop</th>
                  <th style={ui.th}>What happened</th>
                  <th style={ui.th}>Action</th>
                </tr>
              </thead>
              <tbody>
                {shown.map(i => {
                  const done = actionFor(i.id);
                  const isOpen = open === i.id;
                  const suggested: AuditActionId = i.kind === 'bag' || i.kind === 'change' || i.kind === 'bank' ? 'check-floats' : i.pattern ? 'investigate' : 'coach';
                  return (
                    <Fragment key={i.id}>
                      <tr>
                        <td style={ui.td}>{dayLabel(i.day, now)}</td>
                        <td style={ui.td}>
                          <strong>{i.shop.name}</strong>
                          {i.pattern && <div><span style={ui.pill('warn')}>Pattern</span></div>}
                        </td>
                        <td style={ui.td}>
                          <span style={{ fontWeight: 600 }}>{i.title}</span>
                          <div style={ui.muted}>{AUDIT_KIND_LABEL[i.kind]}{i.by ? `, ${i.by}` : ''}{i.amount !== undefined && i.kind === 'pattern' ? `, ${signedMoney(i.amount)}` : ''}</div>
                          {i.detail && <div style={{ fontSize: 13, marginTop: 2 }}>{i.detail}</div>}
                        </td>
                        <td style={ui.td}>
                          {done ? (
                            <>
                              <span style={{ fontWeight: 600 }}>{AUDIT_ACTION_LABEL[done.action]}</span>
                              <div style={ui.muted}>{done.by}, {timeOf(done.when)}{done.note ? `. ${done.note}` : ''}</div>
                            </>
                          ) : (
                            <button type="button" style={control} aria-expanded={isOpen}
                              onClick={() => { setOpen(isOpen ? null : i.id); setChoice(suggested); setNote(''); }}>
                              {isOpen ? 'Cancel' : 'Agree an action'}
                            </button>
                          )}
                        </td>
                      </tr>
                      {isOpen && (
                        <tr>
                          <td colSpan={4} style={{ ...ui.td, background: 'var(--color-bg-surface)' }}>
                            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                              <label style={{ ...ui.field, flex: '2 1 280px' }} htmlFor={`act-${i.id}`}>
                                <span style={ui.fieldLabel}>Action</span>
                                <StyledSelect id={`act-${i.id}`} height={44} value={choice} onChange={e => setChoice(e.target.value as AuditActionId)}>
                                  {(Object.keys(AUDIT_ACTION_LABEL) as AuditActionId[]).map(a => <option key={a} value={a}>{AUDIT_ACTION_LABEL[a]}</option>)}
                                </StyledSelect>
                              </label>
                              <label style={{ ...ui.field, flex: '3 1 280px' }}>
                                <span style={ui.fieldLabel}>Note (optional)</span>
                                <input style={{ ...ui.input, minHeight: 44 }} value={note} onChange={e => setNote(e.target.value)} />
                              </label>
                              <button type="button" style={{ ...ui.primaryBtn, minHeight: 44 }} onClick={() => agree(i)}>Save action</button>
                            </div>
                            <p style={{ ...ui.muted, marginTop: 6 }}>
                              {i.pattern ? `${i.shop.name} has a pattern this week, so Audit's map says investigate.` : 'No pattern at this shop this week, so coaching is usually enough.'}
                            </p>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
