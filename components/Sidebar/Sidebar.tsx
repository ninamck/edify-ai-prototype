'use client';

import { useMemo, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import {
  Home,
  CalendarClock,
  ChefHat,
  ClipboardList,
  Send,
  ShoppingCart,
  FileCheck,
  List,
  Box,
  Star,
  MapPin,
  Settings,
  PanelLeftOpen,
  PanelLeftClose,
  Activity as ActivityIcon,
  BarChart3,
  Boxes,
  Sparkles,
  Building2,
  Banknote,
  Newspaper,
  Compass,
} from 'lucide-react';
import { isPretPreview } from '@/lib/demoConfig';

import NavGroup from './NavGroup';
import NavItem from './NavItem';
import { useApprovals } from '@/components/Approvals/approvalsStore';
import { needsReviewCount } from '@/components/Invoicing/mockData';
import { useDemoVersion } from '@/components/DemoControls/demoStore';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import { useFranchise } from '@/components/Franchise/FranchiseContext';
import { ESTATE_SITES } from '@/components/Stock/fixtures';
import { getStockStatus } from '@/components/Stock/status';

export default function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const approvals = useApprovals();
  const pendingApprovals = approvals.filter(a => a.status === 'pending').length;
  const invoiceReviewCount = needsReviewCount();
  const demoVersion = useDemoVersion();
  const homeHref =
    demoVersion === 'mvp1' ? '/mvp-1' : demoVersion === 'prod2' ? '/prod-2' : '/';
  // When the user has flipped the demo to Prod 2.0, the production +
  // dispatch nav items route into the /prod-2/* duplicate of those
  // routes. Original / MVP 1 keep the live `/production/*` + `/dispatch`
  // routes. Fixtures are shared across both versions; only the UI is
  // duplicated.
  const versionPrefix = demoVersion === 'prod2' ? '/prod-2' : '';
  /**
   * Sidebar starts collapsed (icon-only rail, 68px). The toggle pinned
   * to the bottom of the rail expands it to the labelled view (240px).
   * Each refresh starts collapsed again so the demo always opens with
   * the trim shell.
   */
  const [compact, setCompact] = useState(true);
  const is = (href: string) => pathname === href || pathname.startsWith(href + '/');

  // The hub Production area splits into two sidebar items so the mental
  // model matches what a manager is actually doing:
  //   • Run production  → "what's happening on the floor right now"
  //                       (Today, Run sheet, Sales live, PCR)
  //   • Plan production → "what I'm setting up for tomorrow / future"
  //                       (Plan, Benches, Carry-over, Productivity, Sales
  //                        vs forecast, Settings, Settings health, Setup)
  // Both items share /production routes; we tell them apart by which
  // sub-page is open. A page that doesn't fall in either bucket (just
  // bare /production) defaults to Run since that's the active-day view.
  // Run/Plan path detection covers both the Original tree (/production/*)
  // and the Prod 2.0 duplicate (/prod-2/production/*) so the active-state
  // pill highlights correctly regardless of which demo version is on.
  // Benches (/board) moved into Plan production for Pret personas, so it's
  // dropped from the Run suffixes. Burger King's crew line shares the
  // /board path but is a live run-floor surface, so it's re-added as a
  // persona exception in `isRunProductionPath` below.
  const RUN_PRODUCTION_SUFFIXES = ['/amounts', '/run-sheet', '/sales', '/pcr'];
  const RUN_PRODUCTION_PREFIXES = [
    ...RUN_PRODUCTION_SUFFIXES.map(s => `/production${s}`),
    ...RUN_PRODUCTION_SUFFIXES.map(s => `/prod-2/production${s}`),
  ];
  const isRunProductionPath = (p: string) => {
    if (
      isBurgerKing &&
      (p === '/production/board' || p.startsWith('/production/board/'))
    ) {
      return true;
    }
    return RUN_PRODUCTION_PREFIXES.some(prefix => p === prefix || p.startsWith(prefix + '/'));
  };
  const isProductionPath = (p: string) =>
    p === '/production' ||
    p.startsWith('/production/') ||
    p === '/prod-2/production' ||
    p.startsWith('/prod-2/production/');
  const isPlanProductionPath = (p: string) => isProductionPath(p) && !isRunProductionPath(p);
  const isDispatchPath = (p: string) =>
    p === '/dispatch' ||
    p.startsWith('/dispatch/') ||
    p === '/prod-2/dispatch' ||
    p.startsWith('/prod-2/dispatch/');

  // Persona-aware nav. The HUB sees the full operator set; the SPOKE sees
  // a curated subset that matches what a satellite site actually does:
  // they place orders (Plan production → spokes order page), count stock,
  // review suggested orders, see approvals + history + dashboard. They
  // don't dispatch (the hub does), don't match invoices or own credit
  // notes (estate-level), and don't see analytics / compare-sites
  // (estate-level performance views).
  const { isSpoke, isHub, isProducingHybrid, isAllSites, isBurgerKing, activeSiteId } = useActiveSite();
  // In the franchise-admin "group view" the operator sits above the whole
  // group, so the sidebar surfaces a dedicated entry back to the group
  // overview alongside the normal store nav.
  const { isGroupView } = useFranchise();
  // The producing hybrid (HYBRID_HUB) dispatches to its own spokes, so it
  // gets the hub's "Dispatch to stores" entry and the fuller group title —
  // while keeping the Run + Plan entries every self-producing site has.
  const dispatchesToStores = isHub || isProducingHybrid;

  // Badge on "Manage stock" — mirrors the AttentionTrigger pill on
  // /stock so the operator sees the same "this many items need a
  // decision" number from any page in the app. Site persona uses the
  // matching ESTATE_SITES snapshot; All-sites aggregates across the
  // estate. Computed from the seed fixture only (no live overrides),
  // which is fine for the prototype — operators rarely edit values
  // hard enough to flip an item across the healthy threshold mid-
  // session, and any drift resolves on next mount.
  //
  // Capped at 3 to match the /stock surface, which only ever alerts
  // on the three most urgent items (top-bar pill, attention drawer,
  // Quick count all read the same capped list).
  const stockAttentionCount = useMemo(() => {
    const tally = (items: { id: string }[]) =>
      items.reduce((n, item) => n + (getStockStatus(item as Parameters<typeof getStockStatus>[0]) !== 'healthy' ? 1 : 0), 0);
    const raw = isAllSites
      ? ESTATE_SITES.reduce((n, site) => n + tally(site.items), 0)
      : tally(ESTATE_SITES.find(s => s.siteId === activeSiteId)?.items ?? []);
    return Math.min(raw, 3);
  }, [isAllSites, activeSiteId]);

  return (
    <aside
      style={{
        width: compact ? '68px' : '240px',
        minWidth: compact ? '68px' : '240px',
        height: '100%',
        background: 'var(--color-bg-nav)',
        display: 'flex',
        flexDirection: 'column',
        padding: compact ? '8px 8px' : '10px',
        gap: compact ? '2px' : '4px',
        overflowY: 'auto',
        overflowX: 'hidden',
        flexShrink: 0,
        position: 'relative',
        zIndex: 10,
      }}
    >
      {/* Zone 1 — Home (site switcher lives in ShellTopBar) */}
      <div style={{ marginTop: compact ? 0 : '2px' }}>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {isPretPreview && (
            <NavItem
              label="Start here"
              icon={Compass}
              active={is('/start')}
              compact={compact}
              onClick={() => router.push('/start')}
            />
          )}
          {isGroupView && (
            <NavItem
              label="Franchise group"
              icon={Boxes}
              active={is('/franchise')}
              compact={compact}
              onClick={() => router.push('/franchise')}
            />
          )}
          <NavItem
            label="Home"
            icon={Home}
            active={pathname === homeHref}
            compact={compact}
            onClick={() => {
              router.push(homeHref);
              // Already home with a chat open (incl. the split
              // workspace view)? Tapping Home should land the user
              // back on the calm command centre — the Feed listens
              // for this and minimises the active chat.
              window.dispatchEvent(new Event('edify:minimise-chat'));
            }}
          />
        </ul>
      </div>

      {/* Zone 2 — Nav groups (on-the-floor actions live in the feed header row) */}
      <div style={{ flex: 1 }}>

        {/* A shop's day plan, on its own under Home. All sites gets the Support Centre's morning briefing instead. */}
        <NavGroup compact={compact}>
          <NavItem
            label={isAllSites ? 'Briefing' : 'Day plan'}
            icon={Newspaper}
            compact={compact}
            active={is('/briefing') || is('/support-centre/briefing')}
            onClick={() => router.push(isAllSites ? '/support-centre/briefing' : '/briefing')}
          />
        </NavGroup>

        {/* Group 1 — Make, plan & dispatch (Manager+)
            Spoke sees only "Plan production" (their own order form on
            /production/spokes). Dispatch is hub-only — spokes receive,
            they don't send. */}
        <NavGroup
          title={
            isSpoke
              ? 'Plan & order'
              : dispatchesToStores
                ? 'Make, plan & dispatch'
                : 'Make & plan'
          }
          showDivider={true}
          compact={compact}
        >
          {isSpoke ? (
            // Spoke keeps a single Plan production entry — they don't
            // run production (they receive + sell), so the floor/plan
            // split a hub gets doesn't apply here.
            <NavItem
              label="Plan production"
              icon={CalendarClock}
              compact={compact}
              active={isProductionPath(pathname)}
              onClick={() => router.push(`${versionPrefix}/production/amounts`)}
            />
          ) : (
            <>
              {/* Run production — today, on the floor. Carries the
                  attention badge because most "needs you now" items
                  (urgent remakes, rejects, ad-hoc requests, shortfalls)
                  surface on the Today / Sales / PCR pages inside this
                  bucket. */}
              <NavItem
                label="Run production"
                icon={ChefHat}
                compact={compact}
                badge={4}
                active={isRunProductionPath(pathname)}
                onClick={() => router.push(`${versionPrefix}/production/amounts`)}
              />
              {/* Plan production — tomorrow + future. Every baking
                  persona gets this: a hub plans its spokes (and the same
                  make as the day) here; standalone / hybrid plan their
                  own floor (steppers + forecast + carry-over). */}
              <NavItem
                label="Plan production"
                icon={CalendarClock}
                compact={compact}
                active={isPlanProductionPath(pathname)}
                onClick={() => router.push(`${versionPrefix}/production/plan`)}
              />
              {/* Dispatch to stores — HUB only. Standalone / Hybrid /
                  Spoke don't dispatch (Standalone is single-shop and
                  bakes for itself; Hybrid bakes some + receives the
                  rest from its hub; Spoke is purely a receiver). The
                  group title also collapses to "Make & plan" for those
                  personas since "dispatch" is no longer in scope. */}
              {dispatchesToStores && (
                <NavItem
                  label="Dispatch to stores"
                  icon={Send}
                  compact={compact}
                  active={isDispatchPath(pathname)}
                  onClick={() => router.push(`${versionPrefix}/dispatch`)}
                />
              )}
            </>
          )}
        </NavGroup>

        {/* Group 2 — Operations (Manager+)
            Spoke sees: suggested orders, stock count, approvals, order
            history. They don't match invoices or own credit notes — those
            sit at the estate level. */}
        <NavGroup title="Operations" compact={compact}>
          {/* "Orders" fronts the Predictive ordering area — suggested
              orders, the Review approvals tab, and Placed (order history).
              Badge sums the two queues (3 suggested orders + pending
              approvals) so neither signal is lost by the merge. */}
          <NavItem
            label="Orders"
            icon={ShoppingCart}
            compact={compact}
            badge={3 + pendingApprovals || undefined}
            active={is('/assisted-ordering') || is('/approvals') || is('/order-history')}
            onClick={() => router.push('/assisted-ordering')}
          />
          {/* Deliveries is now just receiving — placed orders moved into
              the Orders area as its "Placed" tab. */}
          <NavItem label="Deliveries" icon={List} compact={compact} active={is('/receive') || is('/credit-notes')} onClick={() => router.push('/receive')} />
          {/* Cash is counted per shop; the Support Centre persona goes straight to the estate view. */}
          <NavItem
            label="Cash"
            icon={Banknote}
            compact={compact}
            active={is('/cash')}
            onClick={() => router.push(isAllSites ? '/support-centre/cash' : '/cash/today')}
          />
          {/* "Manage stock" covers the four sub-views of /stock:
              Needs attention, All items, Stocktake (the count flow), and
              Stocktake history. Previously split across two sidebar items
              ("Monitor stock" + "Count stock") — folded into one so the
              operator doesn't route-hop between monitoring and counting. */}
          <NavItem label="Manage stock" icon={Box} compact={compact} badge={stockAttentionCount || undefined} active={is('/stock')} onClick={() => router.push('/stock')} />
          <NavItem label="Day setup" icon={ClipboardList} compact={compact} active={is('/checklists')} onClick={() => router.push('/checklists')} />
        </NavGroup>

        {/* Group 3 — Performance (Manager+)
            Three surfaces, all retrospective / oversight:
              • Forecast demand — Edify's predictions, with backtest
                accuracy and a downstream-impact previewer. Sits here
                rather than next to Plan production because it answers
                "how is the model doing?" first and "let me retune it"
                second — both performance questions.
              • Notebook        — the long-running record the operator
                builds with Edify (notes, themes, data signals). Lives
                here because it's reflection-on-business: what the
                numbers don't show. The "Note for Edify" card on the
                briefing panel is the daily entry point; this is the
                full log.
              • Compare sites   — cross-estate comparison.
            Dashboard, Analytics, and the table builder remain wired up
            in the app but are hidden from the sidebar to keep the demo
            focused on these three views. */}
        <NavGroup title="Performance" compact={compact}>
          {/* COGS — theoretical vs actual cost of goods, with line-level
              variance and Edify discrepancy insights. Sits in Performance
              alongside the other retrospective / oversight surfaces. */}
          <NavItem
            label="COGS"
            icon={BarChart3}
            compact={compact}
            active={is('/cogs')}
            onClick={() => router.push('/cogs')}
          />
          {/* Invoices — matching. Credit notes sit under Deliveries.
              Estate-level surface, so spokes don't see it. */}
          {!isSpoke && (
            <NavItem
              label="Invoices"
              icon={FileCheck}
              compact={compact}
              badge={invoiceReviewCount || undefined}
              active={is('/invoices')}
              onClick={() => router.push('/invoices')}
            />
          )}
          {/* AI forecast demo (/forecast/ai-demo) is hidden for now — the
              head-to-head isn't nailed yet, so we keep it out of the nav. The
              page still exists; re-add this NavItem to bring it back. */}
          {/* <NavItem
            label="AI forecast"
            icon={Sparkles}
            compact={compact}
            active={is('/forecast/ai-demo')}
            onClick={() => router.push('/forecast/ai-demo')}
          /> */}
          {/* Forecast demand, Labour, Guest feedback and Notebook are hidden for now.
              The pages still exist; uncomment and import their icons to bring them back. */}
          {/* <NavItem
            label="Forecast demand"
            icon={LineChart}
            compact={compact}
            active={pathname === '/forecast'}
            onClick={() => router.push('/forecast')}
          />
          <NavItem
            label="Labour"
            icon={Users}
            compact={compact}
            active={is('/labour')}
            onClick={() => router.push('/labour')}
          />
          <NavItem
            label="Guest feedback"
            icon={MessageSquare}
            compact={compact}
            active={is('/feedback')}
            onClick={() => router.push('/feedback')}
          />
          <NavItem
            label="Notebook"
            icon={NotebookPen}
            compact={compact}
            active={is('/notebook')}
            onClick={() => router.push('/notebook')}
          /> */}
          {/* Activity sits in Performance so the audit log is grouped
              with the other "look back at what happened" surfaces
              (forecast accuracy, notebook reflections). */}
          {!isPretPreview && (
            <NavItem
              label="Activity"
              icon={ActivityIcon}
              compact={compact}
              active={is('/activity')}
              onClick={() => router.push('/activity')}
            />
          )}
        </NavGroup>

        {!isSpoke && !isPretPreview && (
          <NavGroup title="Support Centre" compact={compact}>
            <NavItem
              label="Support Centre"
              icon={Building2}
              compact={compact}
              active={is('/support-centre') && !is('/support-centre/briefing')}
              onClick={() => router.push('/support-centre/tasks')}
            />
          </NavGroup>
        )}

        {/* SETUP — full set for both personas (per the demo brief). */}
        <NavGroup title="SETUP" compact={compact}>
          <NavItem
            label="Manage menu"
            icon={Star}
            compact={compact}
            active={is('/recipes') || is('/modifier-groups') || is('/pos-connection') || is('/item-matching') || is('/email-orders')}
            onClick={() => router.push('/recipes')}
          />
          <NavItem label="Manage suppliers" icon={MapPin} compact={compact} active={is('/suppliers')} onClick={() => router.push('/suppliers')} />
          {/* "Manage users" lives under Settings now — there's no
              point hosting two paths into the same screen. */}
          <NavItem label="Configure settings" icon={Settings} compact={compact} active={is('/settings')} onClick={() => router.push('/settings')} />
        </NavGroup>

      </div>

      {/* Expand / collapse toggle — pinned just above the brand mark.
          The icon flips to communicate the action's direction
          (PanelLeftOpen when collapsed, PanelLeftClose when expanded). */}
      <div
        style={{
          flexShrink: 0,
          display: 'flex',
          justifyContent: compact ? 'center' : 'flex-end',
          padding: compact ? '6px 0 4px' : '6px 4px 4px',
        }}
      >
        <button
          type="button"
          onClick={() => setCompact(c => !c)}
          aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
          title={compact ? 'Expand sidebar' : 'Collapse sidebar'}
          style={{
            width: 36,
            height: 36,
            borderRadius: 8,
            border: '1px solid var(--color-border-subtle)',
            background: '#ffffff',
            color: 'var(--color-text-secondary)',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: 'var(--font-primary)',
          }}
        >
          {compact ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
        </button>
      </div>

      {/* Brand mark — pinned to the bottom of the rail. Centred when
          the rail is collapsed; left-aligned when expanded so it sits
          flush with the nav labels. */}
      <div
        style={{
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: compact ? 'center' : 'flex-start',
          padding: compact ? '8px 0 8px' : '8px 12px 8px',
        }}
      >
        <span
          role="img"
          aria-label="Edify"
          style={{
            display: 'block',
            width: compact ? 28 : 32,
            height: compact ? 48 : 56,
            backgroundColor: 'var(--color-brand-mark, #ffffff)',
            WebkitMaskImage: 'url(/edify-logo.svg)',
            maskImage: 'url(/edify-logo.svg)',
            WebkitMaskRepeat: 'no-repeat',
            maskRepeat: 'no-repeat',
            WebkitMaskPosition: 'center',
            maskPosition: 'center',
            WebkitMaskSize: 'contain',
            maskSize: 'contain',
          }}
        />
      </div>
    </aside>
  );
}
