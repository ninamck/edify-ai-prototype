'use client';

import { useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { DEMO_TODAY, PRET_SITES } from '@/components/Production/fixtures';
import { ROUTE_LABEL, ROUTE_PRODUCTS, routeOn, useProductRoutes, type Route } from '@/components/Pret/productRoutes';
import { fullCountDate, useCountPlan, whenDate } from '@/components/Pret/countStore';
import { CASH_SHOPS, PROFILE_LABEL, RULE_LABEL, ruleValueLabel, type CashRules, type ShopProfile } from '@/components/Pret/cashFixtures';
import { isProfileScope, useRuleChanges } from '@/components/Pret/cashStore';
import { pretProduct } from '@/components/Pret/pretUnits';
import { shopName } from '@/components/Pret/HubPlanSources';
import { ASK_EXAMPLES } from '@/components/Pret/settings/ruleAsk';
import SettingsCommandPanel, { FULL_COUNT_LABEL, dayLabel, profileRulesOn } from '@/components/Pret/settings/SettingsCommandPanel';
import * as ui from '@/components/Pret/supportCentreUi';

const PROFILES: ShopProfile[] = ['airport', 'station', 'high-street'];
const FIELDS = Object.keys(RULE_LABEL) as (keyof CashRules)[];
const ROUTES: Route[] = ['hub-makes', 'spoke-makes', 'direct', 'reporting'];

function localDay(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const rowLabel: React.CSSProperties = { width: 150, flexShrink: 0, fontWeight: 700 };
const rowValue: React.CSSProperties = { flex: 1, minWidth: 0, lineHeight: 1.5 };

/** The rules every shop works to, read-only. Changes go through the Command Centre, which previews them first. */
export default function SettingsPage() {
  const [plan] = useCountPlan();
  const [changes] = useRuleChanges();
  const routes = useProductRoutes();
  const [request, setRequest] = useState<{ text: string; n: number } | null>(null);
  const [ask, setAsk] = useState('');
  const [lookup, setLookup] = useState('');
  const now = new Date();

  const openPanel = (text: string) => setRequest(r => ({ text, n: (r?.n ?? 0) + 1 }));

  const daily = plan.keyLines.filter(l => l.every === 'daily');
  const weekly = plan.keyLines.filter(l => l.every === 'weekly');
  const lineName = (id: string) => pretProduct(id)?.name ?? id;

  const profileNow = Object.fromEntries(PROFILES.map(p => [p, profileRulesOn(p, changes, now)])) as Record<ShopProfile, CashRules>;
  const shopOwn = (f: keyof CashRules) =>
    CASH_SHOPS.flatMap(s => {
      const live = changes
        .filter(c => c.scope === s.siteId && c.field === f && whenDate(c.effectiveFrom) <= now)
        .sort((a, b) => whenDate(a.effectiveFrom).getTime() - whenDate(b.effectiveFrom).getTime());
      const last = live[live.length - 1];
      return last ? [`${s.name}: ${ruleValueLabel(f, last.value)}`] : [];
    });
  const cashComing = (f: keyof CashRules) =>
    changes
      .filter(c => c.field === f && whenDate(c.effectiveFrom) > now)
      .map(c => `${isProfileScope(c.scope) ? PROFILE_LABEL[c.scope] : CASH_SHOPS.find(s => s.siteId === c.scope)?.name ?? c.scope}: ${ruleValueLabel(f, c.value)} from ${dayLabel(localDay(whenDate(c.effectiveFrom)))}`);

  const producers = PRET_SITES.filter(s => s.type === 'HUB' || s.type === 'HYBRID_HUB' || s.type === 'STANDALONE');
  const liveRouteRules = routes.rules.filter(r => r.from <= DEMO_TODAY);
  const comingRouteRules = routes.rules.filter(r => r.from > DEMO_TODAY).sort((a, b) => a.from.localeCompare(b.from));
  const productName = (id: string) => ROUTE_PRODUCTS.find(p => p.id === id)?.name ?? id;
  const where = (siteId: string) => (siteId === 'all' ? 'every shop' : shopName(siteId));

  const matches = useMemo(() => {
    const q = lookup.trim().toLowerCase();
    if (q.length < 2) return [];
    return ROUTE_PRODUCTS.filter(p => p.name.toLowerCase().includes(q)).slice(0, 4);
  }, [lookup]);

  return (
    <div style={ui.page}>
      <header>
        <h1 style={ui.h1}>Settings</h1>
        <p style={ui.lede}>
          The rules every shop works to. To change one, ask Edify. It shows you what will change and which shops it affects, and
          nothing changes until you confirm.
        </p>
      </header>

      <section style={{ ...ui.card, gap: 10 }} aria-label="Ask Edify to change a setting">
        <form onSubmit={e => { e.preventDefault(); if (ask.trim()) { openPanel(ask); setAsk(''); } }} style={{ display: 'flex', gap: 8 }}>
          <label htmlFor="settings-ask" className="sr-only">Tell Edify what to change</label>
          <input
            id="settings-ask"
            style={{ ...ui.input, flex: 1, fontSize: 14 }}
            value={ask}
            onChange={e => setAsk(e.target.value)}
            placeholder="Tell Edify what to change, e.g. Station shops collect on Mon, Wed and Fri"
          />
          <button type="submit" style={{ ...ui.primaryBtn, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={14} aria-hidden /> Ask Edify
          </button>
        </form>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={ui.muted}>Try:</span>
          {ASK_EXAMPLES.map(e => (
            <button key={e} type="button" style={{ ...ui.ghostBtn, fontSize: 12.5 }} onClick={() => openPanel(e)}>{e}</button>
          ))}
        </div>
      </section>

      <section style={ui.card} aria-labelledby="counting-h">
        <div>
          <h2 id="counting-h" style={ui.h2}>Counting</h2>
          {plan.updatedBy && <p style={ui.muted}>Last changed by {plan.updatedBy}.</p>}
        </div>
        <ul className="row-list" style={ui.rowList}>
          <li style={{ ...ui.listRow, alignItems: 'flex-start' }}>
            <span style={rowLabel}>Full count</span>
            <span style={rowValue}>
              {FULL_COUNT_LABEL[plan.fullCountDay]}, {plan.windowHours} hours to finish.
              <span style={{ display: 'block', ...ui.muted }}>
                This month: {fullCountDate(plan).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}.
              </span>
            </span>
          </li>
          <li style={{ ...ui.listRow, alignItems: 'flex-start' }}>
            <span style={rowLabel}>Key lines</span>
            <span style={rowValue}>
              Every day: {daily.map(l => lineName(l.productId)).join(', ') || 'none'}.
              <span style={{ display: 'block' }}>
                Once a week: {weekly.map(l => `${lineName(l.productId)} (${l.day ?? 'Mon'})`).join(', ') || 'none'}.
              </span>
            </span>
          </li>
          <li style={{ ...ui.listRow, alignItems: 'flex-start' }}>
            <span style={rowLabel}>Shops on the plan</span>
            <span style={rowValue}>
              {plan.shopIds.length === CASH_SHOPS.length ? 'All shops: ' : ''}
              {plan.shopIds.map(id => CASH_SHOPS.find(s => s.siteId === id)?.name ?? id).join(', ')}.
            </span>
          </li>
        </ul>
      </section>

      <section style={ui.card} aria-labelledby="cash-h">
        <div>
          <h2 id="cash-h" style={ui.h2}>Cash</h2>
          <p style={ui.muted}>
            Set by type of shop. {PROFILES.map(p => `${PROFILE_LABEL[p]}: ${CASH_SHOPS.filter(s => s.profile === p).map(s => s.name).join(', ')}`).join('. ')}.
          </p>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={ui.table}>
            <thead>
              <tr>
                <th scope="col" style={ui.th}>Rule</th>
                {PROFILES.map(p => <th key={p} scope="col" style={ui.th}>{PROFILE_LABEL[p]}</th>)}
                <th scope="col" style={ui.th}>Set differently</th>
                <th scope="col" style={ui.th}>Coming up</th>
              </tr>
            </thead>
            <tbody>
              {FIELDS.map(f => {
                const own = shopOwn(f);
                const coming = cashComing(f);
                return (
                  <tr key={f}>
                    <th scope="row" style={{ ...ui.td, fontWeight: 600, textAlign: 'left' }}>{RULE_LABEL[f]}</th>
                    {PROFILES.map(p => <td key={p} style={ui.td}>{ruleValueLabel(f, profileNow[p][f])}</td>)}
                    <td style={ui.td}>{own.join('; ') || <span style={ui.muted} aria-label="None">–</span>}</td>
                    <td style={ui.td}>{coming.join('; ') || <span style={ui.muted} aria-label="Nothing scheduled">–</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section style={ui.card} aria-labelledby="supply-h">
        <h2 id="supply-h" style={ui.h2}>Products and supply</h2>
        <ul className="row-list" style={ui.rowList}>
          <li style={{ ...ui.listRow, alignItems: 'flex-start' }}>
            <span style={rowLabel}>Which Hub supplies who</span>
            <span style={rowValue}>
              {producers.map(h => {
                const spokes = PRET_SITES.filter(s => s.hubId === h.id).map(s => s.name);
                return (
                  <span key={h.id} style={{ display: 'block' }}>
                    {spokes.length ? `${h.name} supplies ${spokes.join(', ')}.` : `${h.name} makes its own.`}
                  </span>
                );
              })}
              {routes.links.map(l => (
                <span key={`${l.spokeId}|${l.from}`} style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 6, flexWrap: 'wrap' }}>
                  <span style={ui.pill('neutral')}>From {dayLabel(l.from)}</span>
                  {shopName(l.spokeId)} moves from {shopName(l.fromHubId)} to {shopName(l.toHubId)}. Set by {l.setBy}.
                </span>
              ))}
            </span>
          </li>
          <li style={{ ...ui.listRow, alignItems: 'flex-start' }}>
            <span style={rowLabel}>Product routes</span>
            <span style={rowValue}>
              Products Pret makes come from their Hub. Bought-in products are ordered direct from BFL. These are set differently:
              {liveRouteRules.map(r => (
                <span key={`${r.productId}|${r.siteId}|${r.from}`} style={{ display: 'block' }}>
                  {productName(r.productId)}: {ROUTE_LABEL[r.route].toLowerCase()} at {where(r.siteId)}, since {dayLabel(r.from)}.
                </span>
              ))}
              {comingRouteRules.map(r => (
                <span key={`${r.productId}|${r.siteId}|${r.from}`} style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 6, flexWrap: 'wrap' }}>
                  <span style={ui.pill('neutral')}>From {dayLabel(r.from)}</span>
                  {productName(r.productId)}: {ROUTE_LABEL[r.route].toLowerCase()} at {where(r.siteId)}. Set by {r.setBy}.
                </span>
              ))}
            </span>
          </li>
          <li style={{ ...ui.listRow, alignItems: 'flex-start' }}>
            <span style={rowLabel}>Look up a product</span>
            <span style={{ ...rowValue, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <label htmlFor="route-lookup" className="sr-only">Product name</label>
              <input id="route-lookup" style={{ ...ui.input, maxWidth: 360 }} value={lookup} onChange={e => setLookup(e.target.value)} placeholder="Type a product, e.g. almond croissant" />
              {matches.map(p => {
                const byRoute = ROUTES.map(r => ({
                  r,
                  shops: PRET_SITES.filter(s => routeOn(routes.rules, p, s.id, DEMO_TODAY).route === r).map(s => s.name.replace(/^Pret /, '')),
                })).filter(g => g.shops.length > 0);
                return (
                  <span key={p.id}>
                    <strong>{p.name}</strong>
                    {byRoute.map(g => (
                      <span key={g.r} style={{ display: 'block', ...ui.muted }}>
                        {ROUTE_LABEL[g.r]}: {g.shops.length === PRET_SITES.length ? 'every shop' : g.shops.join(', ')}
                      </span>
                    ))}
                  </span>
                );
              })}
              {lookup.trim().length >= 2 && matches.length === 0 && <span style={ui.muted}>No product matches that name.</span>}
            </span>
          </li>
        </ul>
      </section>

      <SettingsCommandPanel request={request} onClose={() => setRequest(null)} />
    </div>
  );
}
