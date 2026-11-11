'use client';

import { useMemo } from 'react';
import { DEMO_TODAY, PRET_RECIPES, dayOffset } from '@/components/Production/fixtures';
import { PRET_CATALOGUE } from './pretCatalogue';
import { usePretState } from './pretStore';

/**
 * How a product reaches a shop's counter. Only "Hub makes" and "Spoke
 * makes" put it on a production plan; "Spoke orders direct" puts it on
 * the BFL order instead; "Reporting only" keeps it in sales and nothing
 * else.
 */
export type Route = 'hub-makes' | 'spoke-makes' | 'direct' | 'reporting';

export const ROUTE_LABEL: Record<Route, string> = {
  'hub-makes': 'Hub makes it',
  'spoke-makes': 'Spoke makes it',
  direct: 'Spoke orders direct',
  reporting: 'Reporting only',
};

export type RouteProduct = {
  id: string;
  name: string;
  group: 'Made' | 'Bought in';
  defaultRoute: Route;
};

/** Prep lines and sub-recipes aren't sold, so they don't get a route. */
const NOT_SOLD = /^(Tomorrow:|Hot croissant refresh)|filling|\(tray\)|\(2L|urn|^Classic hummus$|^Grilled chicken strips$|^Chargrilled|^Crispy bacon$|^Ciabatta loaf$|^Sourdough loaf$|^Granary loaf$/i;

export const ROUTE_PRODUCTS: RouteProduct[] = [
  ...PRET_RECIPES.filter(r => !NOT_SOLD.test(r.name)).map(r => ({
    id: r.id, name: r.name, group: 'Made' as const, defaultRoute: 'hub-makes' as Route,
  })),
  ...PRET_CATALOGUE.filter(p => p.kind === 'drink' || p.kind === 'bought-to-sell').map(p => ({
    id: p.id, name: p.name, group: 'Bought in' as const, defaultRoute: 'direct' as Route,
  })),
];

export type RouteRule = {
  productId: string;
  /** Production site id, or 'all' for every shop. */
  siteId: string;
  route: Route;
  from: string;
  setBy: string;
};

const SEED_RULES: RouteRule[] = [
  { productId: 'prec-mango-smoothie', siteId: 'all', route: 'direct', from: dayOffset(-30, DEMO_TODAY), setBy: 'Leah Morgan' },
  { productId: 'prec-green-smoothie', siteId: 'all', route: 'direct', from: dayOffset(-30, DEMO_TODAY), setBy: 'Leah Morgan' },
  { productId: 'prec-sausage-roll', siteId: 'all', route: 'direct', from: dayOffset(-14, DEMO_TODAY), setBy: 'Leah Morgan' },
  { productId: 'prec-pain-aux-raisins', siteId: 'all', route: 'direct', from: dayOffset(-14, DEMO_TODAY), setBy: 'Leah Morgan' },
  { productId: 'prec-ham-cheese-toastie', siteId: 'site-spoke-south', route: 'spoke-makes', from: dayOffset(4, DEMO_TODAY), setBy: 'Leah Morgan' },
];

export type HubLinkChange = {
  spokeId: string;
  fromHubId: string;
  toHubId: string;
  from: string;
  setBy: string;
};

const SEED_LINKS: HubLinkChange[] = [
  { spokeId: 'site-spoke-east', fromHubId: 'hub-central', toHubId: 'site-standalone-north', from: dayOffset(11, DEMO_TODAY), setBy: 'Leah Morgan' },
];

/** The rule that applies on `date`: shop-specific beats estate-wide, latest start wins. */
export function routeOn(rules: RouteRule[], product: RouteProduct, siteId: string, date: string): { route: Route; rule?: RouteRule } {
  const live = rules
    .filter(r => r.productId === product.id && r.from <= date && (r.siteId === siteId || r.siteId === 'all'))
    .sort((a, b) => (a.siteId === 'all' ? 0 : 1) - (b.siteId === 'all' ? 0 : 1) || a.from.localeCompare(b.from));
  const rule = live[live.length - 1];
  return { route: rule?.route ?? product.defaultRoute, rule };
}

export function useProductRoutes() {
  const [rules, setRules] = usePretState<RouteRule[]>('product-routes', SEED_RULES);
  const [links, setLinks] = usePretState<HubLinkChange[]>('hub-links', SEED_LINKS);
  return useMemo(() => ({
    rules,
    links,
    setRule: (rule: RouteRule) =>
      setRules(prev => [
        ...prev.filter(r => !(r.productId === rule.productId && r.siteId === rule.siteId && r.from === rule.from)),
        rule,
      ]),
    removeRule: (rule: RouteRule) =>
      setRules(prev => prev.filter(r => !(r.productId === rule.productId && r.siteId === rule.siteId && r.from === rule.from))),
    addLink: (link: HubLinkChange) => setLinks(prev => [...prev, link]),
    removeLink: (link: HubLinkChange) =>
      setLinks(prev => prev.filter(l => !(l.spokeId === link.spokeId && l.from === link.from))),
    /** Made products that a shop orders direct on `date`, so the Hub doesn't plan them. */
    madeButDirect: (siteId: string, date: string) =>
      ROUTE_PRODUCTS.filter(p => p.group === 'Made' && routeOn(rules, p, siteId, date).route === 'direct'),
  }), [rules, links, setRules, setLinks]);
}
