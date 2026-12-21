'use client';

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowLeft, ChevronDown } from 'lucide-react';
import SiteSwitcher from '@/components/Sidebar/SiteSwitcher';
import EdifyBuddy from '@/components/Pret/dayplan/EdifyBuddy';

/**
 * AreaTopBar — the redesigned single-bar chrome shared by every managed
 * area of the app. Ported from web-v2's TopBar + HeaderTabs
 * (`components/shell/top-bar.tsx`, `components/ui/tab-bar.tsx`) so the
 * prototype reads as the same system:
 *
 *   [site switcher chip] | [bold area title]  [compact tabs…]   [actions] [← Back]
 *
 * It replaces the old two-strip pattern (SiteSwitcher header with a
 * centred title, plus a separate TOP_NAV_* pill nav below it) with one
 * sticky bar. Tabs come in two flavours:
 *
 *   • `tabs`      — route-based; each tab navigates to its href and the
 *                   active state follows the current pathname.
 *   • `stateTabs` — controlled; the owning page supplies value/onChange
 *                   (e.g. Stock's Count/Live levels, COGS' report tabs).
 *
 * `rightSlot` pins area-level actions (DemoControls, Quinn, attention
 * pill, portal targets…) to the right edge, before the optional Back
 * button (`backTo` path or custom `onBack`).
 */

// ── Tab chrome ───────────────────────────────────────────────────────
// Compact 32px rounded-md chips: active is a solid navy fill, idle is
// plain muted text with a soft hover.

export const AREA_TAB_BASE: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  height: 32,
  padding: '0 12px',
  borderRadius: 6,
  fontSize: 14,
  fontFamily: 'var(--font-primary)',
  border: 'none',
  cursor: 'pointer',
  whiteSpace: 'nowrap',
  flexShrink: 0,
  transition: 'background-color 0.12s ease, color 0.12s ease',
};

export const AREA_TAB_ACTIVE: CSSProperties = {
  background: 'var(--color-accent-active)',
  color: 'var(--color-text-on-active)',
  fontWeight: 600,
};

export const AREA_TAB_IDLE: CSSProperties = {
  background: 'transparent',
  color: 'var(--color-text-secondary)',
  fontWeight: 500,
};

/** Single compact tab chip. Exported for pages that render their own
 *  secondary tab strips outside the top bar (e.g. Suppliers). */
export function AreaTabButton({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      style={{ ...AREA_TAB_BASE, ...(active ? AREA_TAB_ACTIVE : AREA_TAB_IDLE) }}
      onMouseEnter={e => {
        if (!active) {
          e.currentTarget.style.background = 'var(--color-bg-hover)';
          e.currentTarget.style.color = 'var(--color-text-primary)';
        }
      }}
      onMouseLeave={e => {
        if (!active) {
          e.currentTarget.style.background = 'transparent';
          e.currentTarget.style.color = 'var(--color-text-secondary)';
        }
      }}
    >
      {label}
    </button>
  );
}

/** Bordered Back button used on the right of the bar. */
export const AREA_BACK_BUTTON: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  padding: '7px 12px',
  borderRadius: 6,
  background: '#ffffff',
  border: '1px solid var(--color-border)',
  fontSize: 12,
  fontWeight: 600,
  fontFamily: 'var(--font-primary)',
  color: 'var(--color-text-secondary)',
  cursor: 'pointer',
  whiteSpace: 'nowrap',
  flexShrink: 0,
};

// ── Bar ──────────────────────────────────────────────────────────────

/** `exact` stops a parent route's tab lighting up on its child routes.
 *  Tabs sharing a `group` collapse into one dropdown, named after the group, after the plain tabs. */
export type AreaRouteTab = { id: string; label: string; href: string; exact?: boolean; group?: string };

const isActiveTab = (tab: AreaRouteTab, pathname: string) =>
  pathname === tab.href || (!tab.exact && pathname.startsWith(tab.href + '/'));

function AreaTabGroup({ label, tabs, pathname, onPick }: { label: string; tabs: AreaRouteTab[]; pathname: string; onPick: (href: string) => void }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const active = tabs.some(t => isActiveTab(t, pathname));

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={wrap} style={{ position: 'relative', flexShrink: 0 }}>
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen(o => !o)}
        style={{ ...AREA_TAB_BASE, ...(active ? AREA_TAB_ACTIVE : AREA_TAB_IDLE), ...(open && !active ? { background: 'var(--color-bg-hover)', color: 'var(--color-text-primary)' } : null) }}
      >
        {label}
        <ChevronDown size={14} aria-hidden style={{ transform: open ? 'rotate(180deg)' : undefined, transition: 'transform 0.12s ease' }} />
      </button>
      {open && (
        <ul
          id={menuId}
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: 0,
            zIndex: 210,
            minWidth: 200,
            margin: 0,
            padding: 6,
            listStyle: 'none',
            background: '#ffffff',
            border: '1px solid var(--color-border-subtle)',
            borderRadius: 10,
            boxShadow: '0 6px 20px rgba(58,48,40,0.12)',
          }}
        >
          {tabs.map(tab => {
            const current = isActiveTab(tab, pathname);
            return (
              <li key={tab.id}>
                <button
                  type="button"
                  aria-current={current ? 'page' : undefined}
                  onClick={() => { setOpen(false); onPick(tab.href); }}
                  style={{
                    display: 'block',
                    width: '100%',
                    minHeight: 40,
                    padding: '0 12px',
                    border: 'none',
                    borderRadius: 6,
                    textAlign: 'left',
                    fontSize: 14,
                    fontFamily: 'var(--font-primary)',
                    fontWeight: current ? 600 : 500,
                    cursor: 'pointer',
                    background: current ? 'var(--color-bg-hover)' : 'transparent',
                    color: 'var(--color-text-primary)',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.background = 'var(--color-bg-hover)'; }}
                  onMouseLeave={e => { if (!current) e.currentTarget.style.background = 'transparent'; }}
                >
                  {tab.label}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export type AreaStateTabs = {
  items: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
};

interface AreaTopBarProps {
  title: string;
  /** Route-based tabs — navigate on click, active follows pathname. */
  tabs?: AreaRouteTab[];
  /** Controlled tabs — the owning page drives value/onChange. */
  stateTabs?: AreaStateTabs;
  ariaLabel?: string;
  /** Override the left chip (defaults to the SiteSwitcher). */
  switcher?: ReactNode;
  /** Forwarded to the default SiteSwitcher (persona label override). */
  siteName?: string;
  /** Pinned right, before the Back button. */
  rightSlot?: ReactNode;
  /** Renders a Back button that pushes this path. */
  backTo?: string;
  /** Custom back handler — wins over `backTo`. */
  onBack?: () => void;
  backLabel?: string;
}

export default function AreaTopBar({
  title,
  tabs,
  stateTabs,
  ariaLabel,
  switcher,
  siteName,
  rightSlot,
  backTo,
  onBack,
  backLabel = 'Back',
}: AreaTopBarProps) {
  const router = useRouter();
  const pathname = usePathname() ?? '';

  const handleBack = onBack ?? (backTo ? () => router.push(backTo) : undefined);
  const plainTabs = tabs?.filter(t => !t.group);
  const groups = [...new Set(tabs?.flatMap(t => (t.group ? [t.group] : [])))];

  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 200,
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        minHeight: 52,
        padding: '10px 16px 10px 12px',
        borderBottom: '1px solid var(--color-border-subtle)',
        background: '#ffffff',
      }}
    >
      <div style={{ minWidth: 0, maxWidth: 240, flexShrink: 0 }}>
        {switcher ?? <SiteSwitcher siteName={siteName} compact={false} />}
      </div>

      {/* Divider between the site switcher and the area title. */}
      <div
        aria-hidden
        style={{ width: 1, height: 24, background: 'var(--color-border)', flexShrink: 0 }}
      />

      <span
        style={{
          fontSize: 20,
          fontWeight: 700,
          letterSpacing: '0.01em',
          color: 'var(--color-text-primary)',
          whiteSpace: 'nowrap',
          flexShrink: 0,
        }}
      >
        {title}
      </span>

      <nav
        role="tablist"
        aria-label={ariaLabel ?? `${title} sections`}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          minWidth: 0,
          flex: groups.length ? '0 1 auto' : 1,
          overflowX: 'auto',
        }}
      >
        {plainTabs?.map(tab => (
          <AreaTabButton
            key={tab.id}
            label={tab.label}
            active={isActiveTab(tab, pathname)}
            onClick={() => router.push(tab.href)}
          />
        ))}
        {stateTabs?.items.map(tab => (
          <AreaTabButton
            key={tab.id}
            label={tab.label}
            active={stateTabs.value === tab.id}
            onClick={() => stateTabs.onChange(tab.id)}
          />
        ))}
      </nav>

      {groups.map(g => (
        <AreaTabGroup key={g} label={g} tabs={tabs!.filter(t => t.group === g)} pathname={pathname} onPick={href => router.push(href)} />
      ))}

      <div
        style={{
          marginLeft: 'auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: 8,
          flexShrink: 0,
        }}
      >
        {rightSlot}
        <EdifyBuddy />
        {handleBack && (
          <button type="button" onClick={handleBack} style={AREA_BACK_BUTTON}>
            <ArrowLeft size={14} /> {backLabel}
          </button>
        )}
      </div>
    </header>
  );
}
