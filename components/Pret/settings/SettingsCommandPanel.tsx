'use client';

import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { DEMO_TODAY, PRET_SITES } from '@/components/Production/fixtures';
import { pretProduct } from '@/components/Pret/pretUnits';
import { ROUTE_LABEL, ROUTE_PRODUCTS, routeOn, useProductRoutes, type Route } from '@/components/Pret/productRoutes';
import { fullCountDate, useCountPlan, whenDate, type CountPlan } from '@/components/Pret/countStore';
import { CASH_SHOPS, PROFILE_LABEL, PROFILE_RULES, RULE_LABEL, ruleValueLabel, type CashRules, type ShopProfile } from '@/components/Pret/cashFixtures';
import { isProfileScope, newId, rulesFor, useRuleChanges, type RuleChange } from '@/components/Pret/cashStore';
import { SUPPORT_CENTRE } from '@/components/Pret/people';
import { shopName } from '@/components/Pret/HubPlanSources';
import { ASK_EXAMPLES, parseAsk, type Ask } from './ruleAsk';
import * as ui from '@/components/Pret/supportCentreUi';

const PROFILES: ShopProfile[] = ['airport', 'station', 'high-street'];

export const FULL_COUNT_LABEL: Record<CountPlan['fullCountDay'], string> = {
  'last-sunday': 'Last Sunday of the month',
  'last-day': 'Last day of the month',
  'first-monday': 'First Monday of the month',
};

export function dayLabel(isoDay: string): string {
  return new Date(`${isoDay}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function profileRulesOn(profile: ShopProfile, changes: RuleChange[], on: Date): CashRules {
  const base: CashRules = { ...PROFILE_RULES[profile] };
  changes
    .filter(c => c.scope === profile && whenDate(c.effectiveFrom) <= on)
    .sort((a, b) => whenDate(a.effectiveFrom).getTime() - whenDate(b.effectiveFrom).getTime())
    .forEach(c => { (base as Record<string, unknown>)[c.field] = c.value; });
  return base;
}

function scopeLabel(scope: string): string {
  if (scope === 'all') return 'every shop';
  return isProfileScope(scope) ? `${PROFILE_LABEL[scope]} shops` : CASH_SHOPS.find(s => s.siteId === scope)?.name ?? scope;
}

type ShopLine = { id: string; name: string; before: string; after: string; ownValue?: boolean };
type Preview =
  | { reply: string }
  | { title: string; summary: string; shops: ShopLine[]; effect: string; apply: (why: string, alsoOwn: string[]) => string };

function usePreview(ask: Ask): Preview {
  const [changes, setChanges] = useRuleChanges();
  const [plan, setPlan] = useCountPlan();
  const routes = useProductRoutes();
  const by = SUPPORT_CENTRE.name;

  if (ask.kind === 'unclear') return { reply: ask.reply };

  if (ask.kind === 'cash') {
    const on = new Date(`${ask.from}T00:00:00`);
    const targets = ask.scope === 'all' ? PROFILES : [ask.scope];
    const shops = CASH_SHOPS.filter(s => (ask.scope === 'all' ? true : isProfileScope(ask.scope) ? s.profile === ask.scope : s.siteId === ask.scope));
    const newLabel = ruleValueLabel(ask.field, ask.value);
    const lines: ShopLine[] = shops.map(s => {
      const own = isProfileScope(ask.scope) || ask.scope === 'all'
        ? changes.some(c => c.scope === s.siteId && c.field === ask.field && whenDate(c.effectiveFrom) <= on)
        : false;
      return { id: s.siteId, name: s.name, before: ruleValueLabel(ask.field, rulesFor(s.siteId, changes, on)[ask.field]), after: newLabel, ownValue: own };
    });
    const label = RULE_LABEL[ask.field];
    if (lines.every(l => l.before === l.after)) return { reply: `${label} is already ${newLabel} for ${scopeLabel(ask.scope)}.` };
    const effect =
      ask.field === 'spotChecksPerDay' ? `Each shop's cash day shows ${ask.value} spot checks from ${dayLabel(ask.from)}.`
        : ask.field === 'safeLimit' ? `Edify flags a safe holding more than ${newLabel} and suggests an extra collection.`
          : ask.field === 'collectionDays' ? `The collector comes on ${newLabel}. Bags waiting in the safe follow the new days.`
            : ask.field === 'flagAt' || ask.field === 'reasonAt' ? 'Counts already saved keep the rule they were made under.'
              : `Shops see the new value at the start of ${dayLabel(ask.from)}.`;
    return {
      title: 'Change a cash rule',
      summary: `${label} for ${scopeLabel(ask.scope)}: ${newLabel}, from ${dayLabel(ask.from)}.`,
      shops: lines,
      effect,
      apply: (why, alsoOwn) => {
        const when = new Date().toISOString();
        const effectiveFrom = on.toISOString();
        const base = { field: ask.field as keyof CashRules, value: ask.value as CashRules[keyof CashRules], effectiveFrom, by, when, note: why || undefined };
        setChanges(prev => [
          ...prev,
          ...targets.map(scope => ({ ...base, id: newId('rule'), scope })),
          ...alsoOwn.map(scope => ({ ...base, id: newId('rule'), scope })),
        ]);
        return `${label} for ${scopeLabel(ask.scope)} changes to ${newLabel} from ${dayLabel(ask.from)}.`;
      },
    };
  }

  if (ask.kind === 'key-line-add' || ask.kind === 'key-line-remove') {
    const p = pretProduct(ask.productId);
    const name = p?.name ?? ask.productId;
    const existing = plan.keyLines.find(l => l.productId === ask.productId);
    const shops = plan.shopIds.map(id => ({ id, name: CASH_SHOPS.find(s => s.siteId === id)?.name ?? id }));
    const how = (every: 'daily' | 'weekly', day?: string) => (every === 'daily' ? 'every day' : `every ${day ?? 'Mon'}`);
    const save = (keyLines: CountPlan['keyLines']) => setPlan(prev => ({ ...prev, keyLines, updatedBy: by, updatedAt: new Date().toISOString() }));
    if (ask.kind === 'key-line-add') {
      if (existing) return { reply: `${name} is already a key line, counted ${how(existing.every, existing.day)}.` };
      const now = how(ask.every, ask.day);
      return {
        title: 'Add a key line',
        summary: `${name} becomes a key line, counted ${now} in ${p?.countUnitPlural ?? 'its count unit'}.`,
        shops: shops.map(s => ({ ...s, before: 'Not counted', after: `Counted ${now}` })),
        effect: "It goes on each shop's To do from tomorrow.",
        apply: () => {
          save([...plan.keyLines, { productId: ask.productId, every: ask.every, day: ask.day }]);
          return `${name} is now a key line, counted ${now}.`;
        },
      };
    }
    if (!existing) return { reply: `${name} isn't a key line, so there's nothing to stop.` };
    return {
      title: 'Remove a key line',
      summary: `Stop counting ${name} as a key line.`,
      shops: shops.map(s => ({ ...s, before: `Counted ${how(existing.every, existing.day)}`, after: 'Monthly full count only' })),
      effect: 'Counts already on a To do stay there. No new ones are made.',
      apply: () => {
        save(plan.keyLines.filter(l => l.productId !== ask.productId));
        return `${name} is no longer a key line.`;
      },
    };
  }

  if (ask.kind === 'full-count-day') {
    if (plan.fullCountDay === ask.day) return { reply: `The full count is already on the ${FULL_COUNT_LABEL[ask.day].toLowerCase()}.` };
    const before = fullCountDate(plan);
    const after = fullCountDate({ ...plan, fullCountDay: ask.day });
    const fmt = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    return {
      title: 'Move the full count',
      summary: `${FULL_COUNT_LABEL[plan.fullCountDay]} becomes ${FULL_COUNT_LABEL[ask.day].toLowerCase()}.`,
      shops: plan.shopIds.map(id => ({ id, name: CASH_SHOPS.find(s => s.siteId === id)?.name ?? id, before: fmt(before), after: fmt(after) })),
      effect: `This month's full count moves from ${fmt(before)} to ${fmt(after)}. Shops still get ${plan.windowHours} hours to finish.`,
      apply: () => {
        setPlan(prev => ({ ...prev, fullCountDay: ask.day, updatedBy: by, updatedAt: new Date().toISOString() }));
        return `The full count is now on the ${FULL_COUNT_LABEL[ask.day].toLowerCase()}.`;
      },
    };
  }

  const product = ROUTE_PRODUCTS.find(p => p.id === ask.productId)!;
  const sites = ask.siteId === 'all' ? PRET_SITES : PRET_SITES.filter(s => s.id === ask.siteId);
  const lines = sites
    .map(s => ({ id: s.id, name: s.name, before: routeOn(routes.rules, product, s.id, ask.from).route }))
    .filter(l => l.before !== ask.route);
  if (lines.length === 0) {
    return { reply: `${product.name} is already "${ROUTE_LABEL[ask.route].toLowerCase()}" at ${ask.siteId === 'all' ? 'every shop' : shopName(ask.siteId)}.` };
  }
  const where = ask.siteId === 'all' ? 'every shop' : shopName(ask.siteId);
  const hub = ask.siteId === 'all' ? 'the Hubs' : shopName(PRET_SITES.find(s => s.id === ask.siteId)?.hubId ?? '') || 'the Hub';
  const effectFor: Record<Route, string> = {
    direct: `${hub} stops planning it for ${where}, and it goes on the BFL order instead.`,
    'spoke-makes': `It goes on ${where}'s own production plan and comes off ${hub}'s.`,
    'hub-makes': `${hub} plans and sends it to ${where}.`,
    reporting: 'It stays in sales reports only. Nobody plans or orders it.',
  };
  return {
    title: 'Change a product route',
    summary: `${product.name}: ${ROUTE_LABEL[ask.route].toLowerCase()} at ${where}, from ${dayLabel(ask.from)}.`,
    shops: lines.map(l => ({ id: l.id, name: l.name, before: ROUTE_LABEL[l.before as Route], after: ROUTE_LABEL[ask.route] })),
    effect: `${effectFor[ask.route]} Plans confirmed before ${dayLabel(ask.from)} don't change.`,
    apply: () => {
      routes.setRule({ productId: ask.productId, siteId: ask.siteId, route: ask.route, from: ask.from, setBy: by });
      return `${product.name} is "${ROUTE_LABEL[ask.route].toLowerCase()}" at ${where} from ${dayLabel(ask.from)}.`;
    },
  };
}

type Msg = { id: string; role: 'you' | 'edify'; text?: string; ask?: Ask; status?: 'open' | 'done' | 'cancelled'; receipt?: string };

function PreviewCard({ msg, onDone, onCancel }: { msg: Msg & { ask: Ask }; onDone: (receipt: string) => void; onCancel: () => void }) {
  const preview = usePreview(msg.ask);
  const [why, setWhy] = useState('');
  const [alsoOwn, setAlsoOwn] = useState<string[]>([]);

  if (msg.status === 'done') return <p style={bubble('edify')}>Done. {msg.receipt} It&apos;s on the settings page and in the change log.</p>;
  if (msg.status === 'cancelled') return <p style={{ ...bubble('edify'), color: 'var(--color-text-secondary)' }}>Cancelled. Nothing changed.</p>;
  if ('reply' in preview) return <p style={bubble('edify')}>{preview.reply}</p>;

  const own = preview.shops.filter(s => s.ownValue);
  return (
    <section aria-label={preview.title} style={{ ...ui.card, gap: 12 }}>
      <div>
        <span style={ui.fieldLabel}>{preview.title}</span>
        <p style={{ margin: '4px 0 0', fontSize: 14, fontWeight: 600, lineHeight: 1.45, color: 'var(--color-text-primary)' }}>{preview.summary}</p>
      </div>
      <div>
        <span style={ui.fieldLabel}>{preview.shops.length === 1 ? '1 shop changes' : `${preview.shops.length} shops change`}</span>
        <ul className="row-list" style={{ ...ui.rowList, marginTop: 4 }}>
          {preview.shops.map(s => (
            <li key={s.id} style={{ ...ui.listRow, padding: '7px 0' }}>
              <span>{s.name}</span>
              <span style={{ fontSize: 12.5, textAlign: 'right' }}>
                {s.ownValue && !alsoOwn.includes(s.id) ? (
                  <span style={{ color: 'var(--color-text-secondary)' }}>Keeps its own: {s.before}</span>
                ) : (
                  <>
                    <span style={{ color: 'var(--color-text-secondary)' }}>{s.before}</span> → <strong>{s.after}</strong>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      </div>
      {own.map(s => (
        <label key={s.id} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13, lineHeight: 1.4 }}>
          <input
            type="checkbox"
            checked={alsoOwn.includes(s.id)}
            onChange={e => setAlsoOwn(prev => (e.target.checked ? [...prev, s.id] : prev.filter(id => id !== s.id)))}
            style={{ marginTop: 2 }}
          />
          <span>{s.name} has its own value for this rule. Change it too.</span>
        </label>
      ))}
      <p style={{ ...ui.muted, margin: 0 }}>{preview.effect}</p>
      <label style={ui.field}>
        <span style={ui.fieldLabel}>Why (goes in the log)</span>
        <input style={ui.input} value={why} onChange={e => setWhy(e.target.value)} placeholder="Optional" />
      </label>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" style={ui.primaryBtn} onClick={() => onDone(preview.apply(why.trim(), alsoOwn))}>Confirm</button>
        <button type="button" style={ui.ghostBtn} onClick={onCancel}>Cancel</button>
      </div>
    </section>
  );
}

function bubble(role: 'you' | 'edify'): React.CSSProperties {
  return {
    margin: 0,
    alignSelf: role === 'you' ? 'flex-end' : 'flex-start',
    maxWidth: '88%',
    padding: '9px 12px',
    borderRadius: 12,
    fontSize: 13.5,
    lineHeight: 1.45,
    background: role === 'you' ? 'var(--color-accent-active)' : 'var(--color-bg-surface)',
    color: role === 'you' ? 'var(--color-text-on-active)' : 'var(--color-text-primary)',
    border: role === 'you' ? 'none' : '1px solid var(--color-border-subtle)',
  };
}

/** The Command Centre, opened from Settings: say what to change, see who it affects, confirm. */
export default function SettingsCommandPanel({ request, onClose }: { request: { text: string; n: number } | null; onClose: () => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const open = request !== null;

  const send = (text: string) => {
    const t = text.trim();
    if (!t) return;
    const ask = parseAsk(t, new Date(), new Date(`${DEMO_TODAY}T00:00:00`));
    setMsgs(prev => [...prev, { id: newId('you'), role: 'you', text: t }, { id: newId('edify'), role: 'edify', ask, status: 'open' }]);
    setDraft('');
  };

  useEffect(() => {
    if (request?.text) send(request.text);
    if (request) setTimeout(() => inputRef.current?.focus(), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.n]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [msgs]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const settle = (id: string, patch: Partial<Msg>) => setMsgs(prev => prev.map(m => (m.id === id ? { ...m, ...patch } : m)));

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 400, display: 'flex', justifyContent: 'flex-end' }}>
      <div aria-hidden onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0, 28, 53, 0.18)' }} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command Centre"
        style={{
          position: 'relative',
          width: 'min(460px, 100vw)',
          height: '100%',
          background: 'var(--color-bg-surface)',
          borderLeft: '1px solid var(--color-border-subtle)',
          display: 'flex',
          flexDirection: 'column',
          fontFamily: 'var(--font-primary)',
          boxShadow: '-12px 0 32px rgba(0, 28, 53, 0.12)',
        }}
      >
        <header style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '18px 20px 14px', borderBottom: '1px solid var(--color-border-subtle)' }}>
          <div style={{ flex: 1 }}>
            <h2 style={{ ...ui.h2, fontSize: 16 }}>Command Centre</h2>
            <p style={{ ...ui.muted, margin: '2px 0 0' }}>Edify shows what will change and who it affects. Nothing changes until you confirm.</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} style={{ ...ui.ghostBtn, padding: 6, lineHeight: 0 }}>
            <X size={16} />
          </button>
        </header>

        <div style={{ flex: 1, overflowY: 'auto', padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {msgs.length === 0 && (
            <>
              <p style={bubble('edify')}>What would you like to change? I can change cash rules, the count plan and product routes.</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start' }}>
                {ASK_EXAMPLES.map(e => (
                  <button key={e} type="button" style={{ ...ui.ghostBtn, textAlign: 'left' }} onClick={() => send(e)}>{e}</button>
                ))}
              </div>
            </>
          )}
          {msgs.map(m =>
            m.role === 'you' ? (
              <p key={m.id} style={bubble('you')}>{m.text}</p>
            ) : (
              <PreviewCard
                key={m.id}
                msg={m as Msg & { ask: Ask }}
                onDone={receipt => settle(m.id, { status: 'done', receipt })}
                onCancel={() => settle(m.id, { status: 'cancelled' })}
              />
            ),
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={e => { e.preventDefault(); send(draft); }}
          style={{ display: 'flex', gap: 8, padding: '12px 20px 18px', borderTop: '1px solid var(--color-border-subtle)' }}
        >
          <label htmlFor="cc-input" className="sr-only">Tell Edify what to change</label>
          <input id="cc-input" ref={inputRef} style={{ ...ui.input, flex: 1 }} value={draft} onChange={e => setDraft(e.target.value)} placeholder="e.g. Station shops collect on Mon, Wed and Fri" />
          <button type="submit" style={ui.primaryBtn}>Send</button>
        </form>
      </div>
    </div>
  );
}
