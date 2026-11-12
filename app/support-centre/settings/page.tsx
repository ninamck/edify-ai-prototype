'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { DEMO_TODAY, PRET_SITES } from '@/components/Production/fixtures';
import { ESTATE_SITES } from '@/components/Stock/fixtures';
import { ROUTE_PRODUCTS, routeOn, useProductRoutes, type Route } from '@/components/Pret/productRoutes';
import { fullCountDate, useCountPlan, whenDate } from '@/components/Pret/countStore';
import { PROFILE_LABEL, RULE_LABEL, cashShop, ruleValueLabel, type CashRules } from '@/components/Pret/cashFixtures';
import { isProfileScope, rulesFor, useRuleChanges } from '@/components/Pret/cashStore';
import { fullDayName, shortDate } from '@/components/Pret/forecastFacts';
import { shopName } from '@/components/Pret/HubPlanSources';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import * as ui from '@/components/Pret/supportCentreUi';

/** Shops carry one id in stock, counts and cash, and another in production and routes. */
const PRODUCTION_ID: Record<string, string> = {
  'fitzroy-espresso': 'hub-central',
  'fitzroy-kings-cross': 'site-spoke-south',
  'fitzroy-heathrow': 'site-hybrid-airport',
  'fitzroy-islington': 'site-standalone-north',
};

const ROUTES: Route[] = ['hub-makes', 'spoke-makes', 'direct', 'reporting'];
const ROUTE_PHRASE: Record<Route, string> = {
  'hub-makes': 'made at the Hub',
  'spoke-makes': 'made in the shop',
  direct: 'ordered direct from BFL',
  reporting: 'reporting only',
};
const CASH_HEADLINE: (keyof CashRules)[] = ['spotChecksPerDay', 'safeLimit', 'collectionDays'];

const SECTION = {
  routes: { href: '/support-centre/settings/routes', label: 'Product routes' },
  counts: { href: '/support-centre/settings/count-plan', label: 'Count plan' },
  cash: { href: '/support-centre/settings/cash-rules', label: 'Cash rules' },
};

function dayLabel(iso: string) {
  return `${fullDayName(iso).slice(0, 3)} ${shortDate(iso)}`;
}

function localDay(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function kitchenLine(prodId: string): string {
  const site = PRET_SITES.find(s => s.id === prodId);
  if (!site) return 'Not set up';
  const spokes = PRET_SITES.filter(s => s.hubId === prodId).map(s => s.name);
  if (site.type === 'HUB') return `Hub. Makes for itself and ${spokes.length} Spokes: ${spokes.join(', ')}.`;
  if (site.type === 'STANDALONE') return 'Makes its own. No Hub supplies it.';
  if (site.type === 'HYBRID') return `Makes some lines and gets the rest from ${shopName(site.hubId ?? '')}.`;
  return `Spoke, supplied by ${shopName(site.hubId ?? '')}.`;
}

type Upcoming = { key: string; text: string; from: string; by: string };

export default function SettingsOverviewPage() {
  const routes = useProductRoutes();
  const [plan] = useCountPlan();
  const [changes] = useRuleChanges();
  const { activeSiteId } = useActiveSite();
  const [shopId, setShopId] = useState(PRODUCTION_ID[activeSiteId] ? activeSiteId : 'fitzroy-kings-cross');
  const now = new Date();

  const prodId = PRODUCTION_ID[shopId];
  const routeCounts = useMemo(() => {
    const out: Record<Route, number> = { 'hub-makes': 0, 'spoke-makes': 0, direct: 0, reporting: 0 };
    for (const p of ROUTE_PRODUCTS) out[routeOn(routes.rules, p, prodId, DEMO_TODAY).route] += 1;
    return out;
  }, [routes.rules, prodId]);
  const shopOnlyRoutes = routes.rules.filter(r => r.siteId === prodId && r.from <= DEMO_TODAY).length;
  const hubMove = routes.links.find(l => l.spokeId === prodId);

  const onPlan = plan.shopIds.includes(shopId);
  const daily = plan.keyLines.filter(l => l.every === 'daily').length;
  const fullCount = fullCountDate(plan);

  const cash = cashShop(shopId);
  const cashRules = rulesFor(shopId, changes, now);
  const cashOwn = [...new Set(changes.filter(c => c.scope === shopId && whenDate(c.effectiveFrom) <= now).map(c => c.field))];

  const coming: { title: string; href: string; items: Upcoming[] }[] = [
    {
      title: SECTION.routes.label,
      href: SECTION.routes.href,
      items: [
        ...routes.rules
          .filter(r => r.from > DEMO_TODAY)
          .map(r => ({
            key: `r|${r.productId}|${r.siteId}|${r.from}`,
            text: `${ROUTE_PRODUCTS.find(p => p.id === r.productId)?.name ?? r.productId}: ${ROUTE_PHRASE[r.route]} at ${r.siteId === 'all' ? 'every shop' : shopName(r.siteId)}`,
            from: r.from,
            by: r.setBy,
          })),
        ...routes.links.map(l => ({
          key: `l|${l.spokeId}|${l.from}`,
          text: `${shopName(l.spokeId)} moves from ${shopName(l.fromHubId)} to ${shopName(l.toHubId)}`,
          from: l.from,
          by: l.setBy,
        })),
      ].sort((a, b) => a.from.localeCompare(b.from)),
    },
    {
      title: SECTION.cash.label,
      href: SECTION.cash.href,
      items: changes
        .filter(c => whenDate(c.effectiveFrom) > now)
        .map(c => ({
          key: c.id,
          text: `${isProfileScope(c.scope) ? `${PROFILE_LABEL[c.scope]} shops` : cashShop(c.scope)?.name ?? c.scope}: ${RULE_LABEL[c.field]} ${ruleValueLabel(c.field, c.value)}`,
          from: localDay(whenDate(c.effectiveFrom)),
          by: c.by,
        }))
        .sort((a, b) => a.from.localeCompare(b.from)),
    },
  ];
  const comingCount = coming.reduce((n, g) => n + g.items.length, 0);

  const rows: { label: string; value: string; note?: string; link: { href: string; label: string } }[] = [
    {
      label: 'Kitchen',
      value: kitchenLine(prodId),
      note: hubMove ? `Moves to ${shopName(hubMove.toHubId)} from ${dayLabel(hubMove.from)}.` : undefined,
      link: { href: `${SECTION.routes.href}#hub-links`, label: 'Hub supply' },
    },
    {
      label: 'Product routes',
      value: `${ROUTES.filter(r => routeCounts[r] > 0).map(r => `${routeCounts[r]} ${ROUTE_PHRASE[r]}`).join(', ')}.`,
      note: shopOnlyRoutes ? `${shopOnlyRoutes} set for this shop only.` : 'All follow the estate default.',
      link: SECTION.routes,
    },
    {
      label: 'Counting',
      value: onPlan
        ? `Full count ${fullCount.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}, plus ${plan.keyLines.length} key lines (${daily} every day, ${plan.keyLines.length - daily} weekly).`
        : 'Not on the count plan, so it gets no key line counts.',
      note: plan.updatedBy ? `Plan last changed by ${plan.updatedBy}.` : undefined,
      link: SECTION.counts,
    },
    {
      label: 'Cash',
      value: cash
        ? `${PROFILE_LABEL[cash.profile]} shop rules. ${CASH_HEADLINE.map(f => `${RULE_LABEL[f]}: ${ruleValueLabel(f, cashRules[f])}`).join('. ')}.`
        : 'No cash rules yet.',
      note: cashOwn.length ? `Set for this shop only: ${cashOwn.map(f => RULE_LABEL[f]).join(', ')}.` : 'No shop-only changes.',
      link: SECTION.cash,
    },
  ];

  return (
    <div style={ui.page}>
      <header>
        <h1 style={ui.h1}>Settings</h1>
        <p style={ui.lede}>
          The rules every shop works to. Each one is set for the estate or a type of shop, changed for one shop when it needs
          something different, and starts from a date you choose.
        </p>
      </header>

      <section style={ui.card} aria-labelledby="shop-h">
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ marginRight: 'auto' }}>
            <h2 id="shop-h" style={ui.h2}>What {ESTATE_SITES.find(s => s.siteId === shopId)?.siteName} works to today</h2>
            <p style={ui.muted}>Every rule that applies to one shop, in one place.</p>
          </div>
          <label style={ui.field}>
            <span style={ui.fieldLabel}>Shop</span>
            <select style={ui.input} value={shopId} onChange={e => setShopId(e.target.value)}>
              {ESTATE_SITES.filter(s => PRODUCTION_ID[s.siteId]).map(s => (
                <option key={s.siteId} value={s.siteId}>{s.siteName}</option>
              ))}
            </select>
          </label>
        </div>
        <ul className="row-list" style={ui.rowList}>
          {rows.map(r => (
            <li key={r.label} style={{ ...ui.listRow, alignItems: 'flex-start', padding: '12px 0' }}>
              <span style={{ width: 130, flexShrink: 0, fontWeight: 700 }}>{r.label}</span>
              <span style={{ flex: 1, minWidth: 0, lineHeight: 1.5 }}>
                {r.value}
                {r.note && <span style={{ display: 'block', ...ui.muted }}>{r.note}</span>}
              </span>
              <Link href={r.link.href} style={{ ...ui.ghostBtn, textDecoration: 'none', flexShrink: 0 }}>
                {r.link.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section style={ui.card} aria-labelledby="coming-h">
        <div>
          <h2 id="coming-h" style={ui.h2}>Coming up</h2>
          <p style={ui.muted}>
            {comingCount === 0
              ? 'Nothing is scheduled to change.'
              : `${comingCount} ${comingCount === 1 ? 'change is' : 'changes are'} scheduled. Each takes effect at the start of its day.`}
          </p>
        </div>
        {coming.filter(g => g.items.length > 0).map(g => (
          <div key={g.title}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
              <h3 style={{ margin: '4px 0 0', fontSize: 13, fontWeight: 700, color: 'var(--color-text-primary)' }}>{g.title}</h3>
              <Link href={g.href} style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--color-accent-active)' }}>
                Open {g.title.toLowerCase()}
              </Link>
            </div>
            <ul className="row-list" style={ui.rowList}>
              {g.items.map(i => (
                <li key={i.key} style={ui.listRow}>
                  <span>{i.text}</span>
                  <span style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
                    <span style={ui.muted}>Set by {i.by}</span>
                    <span style={ui.pill('neutral')}>From {dayLabel(i.from)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
}
