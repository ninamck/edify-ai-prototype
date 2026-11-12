'use client';

import { useMemo, useState } from 'react';
import { DEMO_TODAY, PRET_SITES, dayOffset } from '@/components/Production/fixtures';
import {
  ROUTE_LABEL,
  ROUTE_PRODUCTS,
  routeOn,
  useProductRoutes,
  type Route,
  type RouteProduct,
  type RouteRule,
} from '@/components/Pret/productRoutes';
import { SUPPORT_CENTRE } from '@/components/Pret/people';
import { fullDayName, shortDate } from '@/components/Pret/forecastFacts';
import { shopName } from '@/components/Pret/HubPlanSources';
import * as ui from '@/components/Pret/supportCentreUi';

const ROUTES: Route[] = ['hub-makes', 'spoke-makes', 'direct', 'reporting'];
const SHOPS = PRET_SITES.filter(s => s.type !== 'SPOKE' || s.hubId === 'hub-central');
const PRODUCING = PRET_SITES.filter(s => s.type === 'HUB' || s.type === 'HYBRID_HUB' || s.type === 'STANDALONE');
const RECEIVING = PRET_SITES.filter(s => !!s.hubId);
const PAGE = 40;

function dayLabel(iso: string) {
  return `${fullDayName(iso)} ${shortDate(iso)}`;
}

export default function ProductRoutesPage() {
  const routes = useProductRoutes();
  const [shop, setShop] = useState<string>('site-spoke-south');
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<'all' | RouteProduct['group']>('all');
  const [limit, setLimit] = useState(PAGE);
  const [editing, setEditing] = useState<string | null>(null);

  const scheduled = routes.rules.filter(r => r.from > DEMO_TODAY).sort((a, b) => a.from.localeCompare(b.from));
  const linkChanges = [...routes.links].sort((a, b) => a.from.localeCompare(b.from));

  const products = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ROUTE_PRODUCTS.filter(p => (group === 'all' || p.group === group) && (!q || p.name.toLowerCase().includes(q)));
  }, [query, group]);

  const counts = useMemo(() => {
    const out: Record<Route, number> = { 'hub-makes': 0, 'spoke-makes': 0, direct: 0, reporting: 0 };
    for (const p of ROUTE_PRODUCTS) out[routeOn(routes.rules, p, shop, DEMO_TODAY).route] += 1;
    return out;
  }, [routes.rules, shop]);

  return (
    <div style={ui.page}>
      <header>
        <h1 style={ui.h1}>Product routes</h1>
        <p style={ui.lede}>
          How each product reaches each shop. Only &quot;Hub makes it&quot; and &quot;Spoke makes it&quot; go on a production plan.
          &quot;Spoke orders direct&quot; goes on the BFL order instead, and &quot;Reporting only&quot; stays in sales. Changes start
          from a date you choose, so nothing moves mid-week by accident.
        </p>
      </header>

      {(scheduled.length > 0 || linkChanges.length > 0) && (
        <section style={ui.card} aria-labelledby="coming-up">
          <h2 id="coming-up" style={ui.h2}>
            Coming up
          </h2>
          <ul className="row-list" style={ui.rowList}>
            {scheduled.map(r => (
              <li key={`${r.productId}|${r.siteId}|${r.from}`} style={ui.listRow}>
                <span>
                  <strong>{ROUTE_PRODUCTS.find(p => p.id === r.productId)?.name ?? r.productId}</strong>:{' '}
                  {ROUTE_LABEL[r.route].toLowerCase()} at {r.siteId === 'all' ? 'every shop' : shopName(r.siteId)} from{' '}
                  {dayLabel(r.from)}. Set by {r.setBy}.
                </span>
                <button type="button" style={ui.ghostBtn} onClick={() => routes.removeRule(r)}>
                  Cancel
                </button>
              </li>
            ))}
            {linkChanges.map(l => (
              <li key={`${l.spokeId}|${l.from}`} style={ui.listRow}>
                <span>
                  <strong>{shopName(l.spokeId)}</strong> moves from {shopName(l.fromHubId)} to {shopName(l.toHubId)} from{' '}
                  {dayLabel(l.from)}. Set by {l.setBy}.
                </span>
                <button type="button" style={ui.ghostBtn} onClick={() => routes.removeLink(l)}>
                  Cancel
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section style={ui.card} aria-labelledby="routes-table">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <h2 id="routes-table" style={{ ...ui.h2, marginRight: 'auto' }}>
            Today at {shopName(shop)}
          </h2>
          <label style={ui.field}>
            <span style={ui.fieldLabel}>Shop</span>
            <select value={shop} onChange={e => setShop(e.target.value)} style={ui.input}>
              {SHOPS.map(s => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label style={ui.field}>
            <span style={ui.fieldLabel}>Show</span>
            <select value={group} onChange={e => setGroup(e.target.value as typeof group)} style={ui.input}>
              <option value="all">All products</option>
              <option value="Made">Made in a kitchen</option>
              <option value="Bought in">Bought in</option>
            </select>
          </label>
          <label style={ui.field}>
            <span style={ui.fieldLabel}>Search</span>
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Product name" style={ui.input} />
          </label>
        </div>
        <p style={ui.muted}>
          {ROUTES.map(r => `${counts[r]} ${ROUTE_LABEL[r].toLowerCase()}`).join(' · ')}
        </p>

        <table style={ui.table}>
          <thead>
            <tr>
              <th style={ui.th}>Product</th>
              <th style={ui.th}>Route today</th>
              <th style={ui.th}>Next change</th>
              <th style={ui.th}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {products.slice(0, limit).map(p => {
              const now = routeOn(routes.rules, p, shop, DEMO_TODAY);
              const next = routes.rules
                .filter(r => r.productId === p.id && r.from > DEMO_TODAY && (r.siteId === shop || r.siteId === 'all'))
                .sort((a, b) => a.from.localeCompare(b.from))[0];
              return (
                <RouteRow
                  key={p.id}
                  product={p}
                  route={now.route}
                  ruleFrom={now.rule ? `${now.rule.siteId === 'all' ? 'Every shop' : 'This shop'} since ${dayLabel(now.rule.from)}` : 'Default'}
                  next={next}
                  shop={shop}
                  open={editing === p.id}
                  onToggle={() => setEditing(e => (e === p.id ? null : p.id))}
                  onSave={rule => {
                    routes.setRule(rule);
                    setEditing(null);
                  }}
                />
              );
            })}
          </tbody>
        </table>
        {products.length > limit && (
          <button type="button" style={ui.ghostBtn} onClick={() => setLimit(l => l + PAGE)}>
            Show more ({products.length - limit} left)
          </button>
        )}
      </section>

      <HubLinks />
    </div>
  );
}

function RouteRow({
  product,
  route,
  ruleFrom,
  next,
  shop,
  open,
  onToggle,
  onSave,
}: {
  product: RouteProduct;
  route: Route;
  ruleFrom: string;
  next?: RouteRule;
  shop: string;
  open: boolean;
  onToggle: () => void;
  onSave: (rule: RouteRule) => void;
}) {
  const [newRoute, setNewRoute] = useState<Route>(route);
  const [scope, setScope] = useState<'shop' | 'all'>('shop');
  const [from, setFrom] = useState(dayOffset(1, DEMO_TODAY));
  return (
    <>
      <tr>
        <td style={ui.td}>
          {product.name}
          <div style={ui.muted}>{product.group}</div>
        </td>
        <td style={ui.td}>
          <span style={ui.pill(route)}>{ROUTE_LABEL[route]}</span>
          <div style={ui.muted}>{ruleFrom}</div>
        </td>
        <td style={ui.td}>{next ? `${ROUTE_LABEL[next.route]} from ${dayLabel(next.from)}` : '–'}</td>
        <td style={{ ...ui.td, textAlign: 'right' }}>
          <button type="button" style={ui.ghostBtn} onClick={onToggle} aria-expanded={open}>
            {open ? 'Close' : 'Change route'}
          </button>
        </td>
      </tr>
      {open && (
        <tr>
          <td colSpan={4} style={{ ...ui.td, background: 'var(--color-bg-surface)' }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <label style={ui.field}>
                <span style={ui.fieldLabel}>New route</span>
                <select value={newRoute} onChange={e => setNewRoute(e.target.value as Route)} style={ui.input}>
                  {ROUTES.map(r => (
                    <option key={r} value={r}>
                      {ROUTE_LABEL[r]}
                    </option>
                  ))}
                </select>
              </label>
              <label style={ui.field}>
                <span style={ui.fieldLabel}>Where</span>
                <select value={scope} onChange={e => setScope(e.target.value as 'shop' | 'all')} style={ui.input}>
                  <option value="shop">{shopName(shop)} only</option>
                  <option value="all">Every shop</option>
                </select>
              </label>
              <label style={ui.field}>
                <span style={ui.fieldLabel}>From</span>
                <input type="date" value={from} min={dayOffset(1, DEMO_TODAY)} onChange={e => setFrom(e.target.value)} style={ui.input} />
              </label>
              <button
                type="button"
                style={ui.primaryBtn}
                onClick={() =>
                  onSave({ productId: product.id, siteId: scope === 'all' ? 'all' : shop, route: newRoute, from, setBy: SUPPORT_CENTRE.name })
                }
              >
                Schedule change
              </button>
            </div>
            <p style={{ ...ui.muted, marginTop: 8 }}>
              From {dayLabel(from)}, {newRoute === 'direct' || newRoute === 'reporting' ? 'the Hub stops planning it and ' : ''}
              forecasts, plans and orders follow the new route. Plans already confirmed before then don&apos;t change.
            </p>
          </td>
        </tr>
      )}
    </>
  );
}

function HubLinks() {
  const routes = useProductRoutes();
  const [spokeId, setSpokeId] = useState(RECEIVING[0]?.id ?? '');
  const [toHubId, setToHubId] = useState('site-standalone-north');
  const [from, setFrom] = useState(dayOffset(7, DEMO_TODAY));
  const current = PRET_SITES.find(s => s.id === spokeId)?.hubId ?? '';
  return (
    <section style={ui.card} aria-labelledby="hub-links">
      <h2 id="hub-links" style={ui.h2}>
        Which Hub supplies each shop
      </h2>
      <table style={ui.table}>
        <thead>
          <tr>
            <th style={ui.th}>Shop</th>
            <th style={ui.th}>Supplied by today</th>
            <th style={ui.th}>Change</th>
          </tr>
        </thead>
        <tbody>
          {RECEIVING.map(s => {
            const change = routes.links.find(l => l.spokeId === s.id);
            return (
              <tr key={s.id}>
                <td style={ui.td}>{s.name}</td>
                <td style={ui.td}>{shopName(s.hubId ?? '')}</td>
                <td style={ui.td}>{change ? `Moves to ${shopName(change.toHubId)} from ${dayLabel(change.from)}` : '–'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <label style={ui.field}>
          <span style={ui.fieldLabel}>Shop</span>
          <select value={spokeId} onChange={e => setSpokeId(e.target.value)} style={ui.input}>
            {RECEIVING.map(s => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label style={ui.field}>
          <span style={ui.fieldLabel}>Supplied by</span>
          <select value={toHubId} onChange={e => setToHubId(e.target.value)} style={ui.input}>
            {PRODUCING.filter(h => h.id !== current).map(h => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </label>
        <label style={ui.field}>
          <span style={ui.fieldLabel}>From</span>
          <input type="date" value={from} min={dayOffset(1, DEMO_TODAY)} onChange={e => setFrom(e.target.value)} style={ui.input} />
        </label>
        <button
          type="button"
          style={ui.primaryBtn}
          onClick={() => routes.addLink({ spokeId, fromHubId: current, toHubId, from, setBy: SUPPORT_CENTRE.name })}
        >
          Schedule move
        </button>
      </div>
    </section>
  );
}
