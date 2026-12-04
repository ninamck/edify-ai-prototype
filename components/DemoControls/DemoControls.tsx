'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { FlaskConical, ChevronDown } from 'lucide-react';
import { USERS, getRoleRules } from '@/components/Approvals/approvalsStore';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import {
  isDemoBuild,
  isBrandSwitchable,
  DEMO_CUSTOMERS,
  DEMO_CUSTOMER_ID,
  setDemoBrand,
} from '@/lib/demoConfig';
import { useFranchise, type FranchiseViewMode } from '@/components/Franchise/FranchiseContext';
import { BRIEFING_ROLES } from '@/components/briefing';
import type { BriefingRole } from '@/components/briefing';
import {
  useActingUser,
  useDemoBriefingRole,
  useDemoVersion,
  setActingUser,
  setDemoBriefingRole,
  setDemoVersion,
  type ActingUserId,
  type DemoVersion,
} from './demoStore';
import { resetPretWalkthrough, useWalkthroughMode } from '@/components/Pret/pretStore';
import { CASH_AUDIENCE_LABEL, useCashAudience, type CashAudience } from '@/components/Pret/cashOperators';
import { CASH_CLOCKS, useCashClock } from '@/components/Pret/cashClock';
import { useSetupValue } from '@/components/Pret/cashSetup';

const USER_ORDER: ActingUserId[] = ['u-manager', 'u-sam', 'u-jordan', 'u-reese'];

const VERSION_OPTIONS: { id: DemoVersion; label: string; route: string }[] = [
  { id: 'original', label: 'Original', route: '/' },
  { id: 'mvp1', label: 'MVP 1', route: '/mvp-1' },
  { id: 'prod2', label: 'Prod 2.0', route: '/prod-2' },
];

type Variant = 'floating' | 'inline';

type Props = {
  variant?: Variant;
  /**
   * Optional content rendered at the bottom of the panel, above the
   * "demo-only" footer note. Used by routes that want to slot in their
   * own demo affordances (e.g. the production / dispatch RoleSwitcher)
   * without cluttering the page header. Wrap content in
   * `DemoControlsSection` to inherit the section heading style.
   */
  extraSection?: ReactNode;
};

// Demo controls only appear on the home screens. Each demo version has
// its own home, and the panel's Version switcher is the only way to move
// between them — so all three roots count as "home".
const HOME_PATHS = new Set(['/', '', '/mvp-1', '/prod-2']);

export default function DemoControls({ variant = 'floating', extraSection }: Props) {
  const pathname = usePathname() ?? '';

  // Customer-facing demo builds never expose the internal demo controls
  // (brand/version/acting-as switches). The internal build keeps them even
  // while wearing another brand via the runtime Demo brand switch — that's
  // the only way back.
  if (isDemoBuild && !isBrandSwitchable) return null;

  // Hidden everywhere except the home screens — inner pages keep their
  // mounts (layouts pass this into their top bars) but render nothing.
  if (!HOME_PATHS.has(pathname)) return null;

  return variant === 'inline' ? (
    <InlineDemoControls extraSection={extraSection} />
  ) : (
    <FloatingDemoControls extraSection={extraSection} />
  );
}

function FloatingDemoControls({ extraSection }: { extraSection?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const actingUserId = useActingUser();
  const actingUser = USERS.find((u) => u.id === actingUserId);

  return (
    <div
      style={{
        position: 'fixed',
        top: 16,
        left: 72,
        zIndex: 900,
        fontFamily: 'var(--font-primary)',
      }}
    >
      {open ? (
        <div style={panelContainerStyle}>
          <PanelHeader onClose={() => setOpen(false)} />
          <PanelBody extraSection={extraSection} />
        </div>
      ) : (
        <TriggerButton
          actingUserName={actingUser?.name}
          variant="floating"
          onClick={() => setOpen(true)}
        />
      )}
    </div>
  );
}

function InlineDemoControls({ extraSection }: { extraSection?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const actingUserId = useActingUser();
  const actingUser = USERS.find((u) => u.id === actingUserId);

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (wrapperRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div
      ref={wrapperRef}
      style={{
        position: 'relative',
        display: 'inline-flex',
        fontFamily: 'var(--font-primary)',
      }}
    >
      <TriggerButton
        actingUserName={actingUser?.name}
        variant="inline"
        active={open}
        onClick={() => setOpen((v) => !v)}
      />
      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            right: 0,
            zIndex: 900,
            ...panelContainerStyle,
          }}
        >
          <PanelHeader onClose={() => setOpen(false)} />
          <PanelBody extraSection={extraSection} />
        </div>
      )}
    </div>
  );
}

const panelContainerStyle: CSSProperties = {
  width: 320,
  maxHeight: 'min(620px, calc(100vh - 90px))',
  display: 'flex',
  flexDirection: 'column',
  background: '#fff',
  border: '1px solid var(--color-border-subtle)',
  borderRadius: 14,
  boxShadow: '0 12px 32px rgba(10,20,25,0.18)',
  overflow: 'hidden',
};

function PanelHeader({ onClose }: { onClose: () => void }) {
  return (
    <button
      type="button"
      onClick={onClose}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        width: '100%',
        flexShrink: 0,
        padding: '10px 12px',
        border: 'none',
        borderBottom: '1px solid var(--color-border-subtle)',
        background: 'var(--color-bg-surface)',
        cursor: 'pointer',
        textAlign: 'left',
        fontFamily: 'var(--font-primary)',
      }}
    >
      <FlaskConical size={13} color="var(--color-accent-active)" strokeWidth={2.2} />
      <span
        style={{
          flex: 1,
          fontSize: 11,
          fontWeight: 700,
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
          color: 'var(--color-text-secondary)',
        }}
      >
        Demo controls
      </span>
      <ChevronDown
        size={13}
        color="var(--color-text-muted)"
        strokeWidth={2.2}
        style={{ transform: 'rotate(180deg)' }}
      />
    </button>
  );
}

const VIEW_OPTIONS: { id: FranchiseViewMode; label: string }[] = [
  { id: 'store', label: 'Store' },
  { id: 'group', label: 'Franchise admin' },
];

const BRAND_OPTIONS: { id: 'pret' | 'bk'; label: string; activeSiteId: string }[] = [
  { id: 'pret', label: 'Pret', activeSiteId: 'fitzroy-espresso' },
];

function PanelBody({ extraSection }: { extraSection?: ReactNode }) {
  const router = useRouter();
  const actingUserId = useActingUser();
  const briefingRole = useDemoBriefingRole();
  const demoVersion = useDemoVersion();
  const { viewMode, setViewMode } = useFranchise();
  const { brand, setActiveSiteId } = useActiveSite();
  const actingUser = USERS.find((u) => u.id === actingUserId);
  const rules = actingUser ? getRoleRules(actingUser.role) : null;
  const [tab, setTab] = useState<PanelTab>('pret');

  return (
    <>
      <PanelTabs tab={tab} onChange={setTab} />
      <div
        id={`demo-panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`demo-tab-${tab}`}
        style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 14, overflowY: 'auto', minHeight: 0 }}
      >
      {tab === 'pret' && (
        <>
          <PretWalkthroughSection />
          <CashAudienceSection />
          <CashTodayViewSection />
          <CashClockSection />
          <div>
            <div style={sectionLabelStyle}>Guest feedback</div>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              <button type="button" onClick={() => router.push('/feedback')} style={pillOptionStyle(false)}>Angela, district</button>
              <button type="button" onClick={() => router.push('/feedback/today')} style={pillOptionStyle(false)}>Marcus&apos;s phone</button>
            </div>
            <div style={hintStyle}>Always the Dunkin Bronx story. Phone screens open full width on a phone.</div>
          </div>
        </>
      )}

      {tab === 'app' && isBrandSwitchable && (
        <div>
          <div style={sectionLabelStyle}>Demo brand</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {DEMO_CUSTOMERS.map((c) => {
              const active = DEMO_CUSTOMER_ID === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    if (!active) setDemoBrand(c.id);
                  }}
                  style={{ ...pillOptionStyle(active), flex: '1 1 auto' }}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
          <div style={hintStyle}>
            Customer demo branding and gated features (e.g. Second Cup&apos;s multi-currency
            purchasing). Switching reloads the app.
          </div>
        </div>
      )}

      {tab === 'app' && (
      <>
      <div>
        <div style={sectionLabelStyle}>Brand</div>
        <div style={{ display: 'flex', gap: 4 }}>
          {BRAND_OPTIONS.map((b) => {
            const active = brand === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  setActiveSiteId(b.activeSiteId);
                  router.push('/production');
                }}
                style={pillOptionStyle(active)}
              >
                {b.label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div style={sectionLabelStyle}>View</div>
        <div style={{ display: 'flex', gap: 4 }}>
          {VIEW_OPTIONS.map((v) => {
            const active = viewMode === v.id;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  setViewMode(v.id);
                  // Group view lands on the franchise overview; switching
                  // back to Store drops into the normal single-site app.
                  router.push(v.id === 'group' ? '/franchise' : '/');
                }}
                style={pillOptionStyle(active)}
              >
                {v.label}
              </button>
            );
          })}
        </div>
        <div style={hintStyle}>
          Franchise admin sees every brand in the group and picks which stores to view.
        </div>
      </div>

      <div>
        <div style={sectionLabelStyle}>Version</div>
        <div style={{ display: 'flex', gap: 4 }}>
          {VERSION_OPTIONS.map((v) => {
            const active = demoVersion === v.id;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  setDemoVersion(v.id);
                  router.push(v.route);
                }}
                style={pillOptionStyle(active)}
              >
                {v.label}
              </button>
            );
          })}
        </div>
      </div>

      </>
      )}

      {tab === 'people' && (
      <>
      <div>
        <label htmlFor="demo-acting-as" style={{ ...sectionLabelStyle, display: 'block' }}>Acting as</label>
        <select
          id="demo-acting-as"
          value={actingUserId}
          onChange={(e) => setActingUser(e.target.value as ActingUserId)}
          style={{
            width: '100%',
            padding: '7px 10px',
            borderRadius: 8,
            border: '1px solid var(--color-border-subtle)',
            background: '#fff',
            fontFamily: 'var(--font-primary)',
            fontSize: 12,
            fontWeight: 600,
            color: 'var(--color-text-primary)',
          }}
        >
          {USER_ORDER.map((id) => {
            const u = USERS.find((x) => x.id === id);
            return u ? <option key={id} value={id}>{u.name}, {u.role.replace('_', ' ')}</option> : null;
          })}
        </select>
        {rules && <div style={hintStyle}>{rules.description}</div>}
      </div>

      <div>
        <div style={sectionLabelStyle}>Briefing persona</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {BRIEFING_ROLES.map((r) => {
            const active = briefingRole === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setDemoBriefingRole(r.id as BriefingRole)}
                style={{ ...pillOptionStyle(active), flex: '0 1 auto' }}
              >
                {r.short}
              </button>
            );
          })}
        </div>
      </div>

      {extraSection}
      </>
      )}

      <div style={{ ...hintStyle, fontStyle: 'italic' }}>
        Demo-only controls, not part of the product.
      </div>
      </div>
    </>
  );
}

type PanelTab = 'pret' | 'people' | 'app';

const PANEL_TABS: { id: PanelTab; label: string }[] = [
  { id: 'pret', label: 'Pret' },
  { id: 'people', label: 'People' },
  { id: 'app', label: 'App' },
];

function PanelTabs({ tab, onChange }: { tab: PanelTab; onChange: (t: PanelTab) => void }) {
  const move = (step: number) => {
    const i = PANEL_TABS.findIndex((t) => t.id === tab);
    const next = PANEL_TABS[(i + step + PANEL_TABS.length) % PANEL_TABS.length].id;
    onChange(next);
    document.getElementById(`demo-tab-${next}`)?.focus();
  };
  return (
    <div
      role="tablist"
      aria-label="Demo control groups"
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') move(1);
        if (e.key === 'ArrowLeft') move(-1);
      }}
      style={{ display: 'flex', gap: 4, padding: '8px 12px 0', borderBottom: '1px solid var(--color-border-subtle)', flexShrink: 0 }}
    >
      {PANEL_TABS.map((t) => {
        const active = t.id === tab;
        return (
          <button
            key={t.id}
            id={`demo-tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={`demo-panel-${t.id}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.id)}
            style={{
              flex: 1,
              padding: '7px 8px 9px',
              border: 'none',
              borderBottom: active ? '2px solid var(--color-accent-active)' : '2px solid transparent',
              marginBottom: -1,
              background: 'none',
              cursor: 'pointer',
              fontFamily: 'var(--font-primary)',
              fontSize: 12,
              fontWeight: active ? 700 : 600,
              color: active ? 'var(--color-accent-active)' : 'var(--color-text-secondary)',
            }}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

const hintStyle: CSSProperties = {
  fontSize: 11,
  lineHeight: 1.4,
  color: 'var(--color-text-secondary)',
  marginTop: 6,
};

function PretWalkthroughSection() {
  const [walkthrough, setWalkthrough] = useWalkthroughMode();
  const [cleared, setCleared] = useState(false);
  return (
    <div>
      <div style={sectionLabelStyle}>Pret walkthrough</div>
      <div style={{ display: 'flex', gap: 4 }}>
        <button type="button" aria-pressed={walkthrough} onClick={() => setWalkthrough(true)} style={pillOptionStyle(walkthrough)}>
          Walkthrough
        </button>
        <button type="button" aria-pressed={!walkthrough} onClick={() => setWalkthrough(false)} style={pillOptionStyle(!walkthrough)}>
          Demo shortcuts
        </button>
      </div>
      <button
        type="button"
        onClick={() => {
          resetPretWalkthrough();
          setCleared(true);
        }}
        style={{ ...pillOptionStyle(false), width: '100%', marginTop: 6 }}
      >
        {cleared ? 'Walkthrough reset' : 'Reset walkthrough'}
      </button>
      <div style={hintStyle}>
        Walkthrough hides demo-only buttons such as &quot;skip to cutoff&quot;. Reset clears everything entered during the session.
      </div>
    </div>
  );
}

function CashAudienceSection() {
  const [audience, setAudience] = useCashAudience();
  return (
    <div>
      <div style={sectionLabelStyle}>Cash features</div>
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        {(Object.keys(CASH_AUDIENCE_LABEL) as CashAudience[]).map(a => (
          <button key={a} type="button" aria-pressed={audience === a} onClick={() => setAudience(a)} style={pillOptionStyle(audience === a)}>
            {CASH_AUDIENCE_LABEL[a]}
          </button>
        ))}
      </div>
      <div style={hintStyle}>
        Pub adds the Anglian Country Inns features, such as cash in and out, bank runs and the statement of trade. Dunkin is
        Kyle&apos;s set-up: one end of day screen and bank deposits with a slip photo. Reset keeps this setting.
      </div>
    </div>
  );
}

function CashTodayViewSection() {
  const [view, setView] = useSetupValue('today-view');
  return (
    <div>
      <div style={sectionLabelStyle}>Cash today</div>
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        {['Tasks', 'Actions'].map(v => (
          <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} style={pillOptionStyle(view === v)}>
            {v}
          </button>
        ))}
      </div>
      <div style={hintStyle}>
        Tasks lists what is due and when. Actions lists everything a manager can do, with no times. Saved per Cash feature
        set, and also on the Cash set-up page. Dunkin has its own Today. Reset keeps this setting.
      </div>
    </div>
  );
}

function CashClockSection() {
  const [clock, setClock] = useCashClock();
  return (
    <div>
      <div style={sectionLabelStyle}>Cash clock</div>
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        {CASH_CLOCKS.map(c => (
          <button key={c.id} type="button" aria-pressed={clock === c.id} onClick={() => setClock(c.id)} style={pillOptionStyle(clock === c.id)}>
            {c.label}
          </button>
        ))}
      </div>
      <div style={hintStyle}>
        Where the cash day starts: Opening and After close follow the shop&apos;s hours. Time keeps running from there. On any cash
        screen, press D to change it.
      </div>
    </div>
  );
}

/**
 * Wrapper for content slotted into `DemoControls`'s `extraSection` prop.
 * Renders a section heading in the same style as the built-in
 * Version / Acting as / Briefing persona sections so route-owned
 * affordances (like the production RoleSwitcher) sit visually inside
 * the panel rather than floating in the page header.
 */
export function DemoControlsSection({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div>
      <div style={sectionLabelStyle}>{label}</div>
      {children}
    </div>
  );
}

const sectionLabelStyle: CSSProperties = {
  fontSize: 10,
  fontWeight: 700,
  letterSpacing: '0.04em',
  textTransform: 'uppercase',
  color: 'var(--color-text-muted)',
  marginBottom: 6,
};

function pillOptionStyle(active: boolean): CSSProperties {
  return {
    flex: 1,
    padding: '6px 8px',
    borderRadius: 100,
    fontSize: 11,
    fontWeight: 600,
    fontFamily: 'var(--font-primary)',
    cursor: 'pointer',
    border: active
      ? '1.5px solid var(--color-accent-active)'
      : '1.5px solid var(--color-border-subtle)',
    background: active ? 'rgba(34,68,68,0.08)' : '#fff',
    color: active ? 'var(--color-accent-active)' : 'var(--color-text-muted)',
  };
}

function TriggerButton({
  actingUserName,
  variant,
  active,
  onClick,
}: {
  actingUserName: string | undefined;
  variant: Variant;
  active?: boolean;
  onClick: () => void;
}) {
  const isInline = variant === 'inline';
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Open demo controls"
      aria-expanded={active}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 7,
        padding: isInline ? '6px 10px' : '8px 12px',
        borderRadius: 100,
        background: active ? 'rgba(34,68,68,0.06)' : '#fff',
        border: active
          ? '1px solid var(--color-accent-active)'
          : '1px solid var(--color-border-subtle)',
        boxShadow: isInline ? 'none' : '0 6px 20px rgba(10,20,25,0.14)',
        cursor: 'pointer',
        fontFamily: 'var(--font-primary)',
        fontSize: isInline ? 11 : 12,
        fontWeight: 600,
        color: 'var(--color-text-primary)',
        whiteSpace: 'nowrap',
      }}
    >
      <FlaskConical
        size={isInline ? 12 : 13}
        color="var(--color-accent-active)"
        strokeWidth={2.2}
      />
      <span
        style={{
          color: 'var(--color-text-muted)',
          fontSize: 10,
          fontWeight: 700,
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
        }}
      >
        Demo
      </span>
      <span style={{ color: 'var(--color-text-primary)' }}>{actingUserName ?? '—'}</span>
    </button>
  );
}
