'use client';

import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { FlaskConical, RotateCcw, X } from 'lucide-react';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import { isPretPreview } from '@/lib/demoConfig';
import { DEMO_CLOCKS, DEMO_SEED, stampNow, useOrderingDemo, type DemoLastOrder, type OrderingDemo } from '@/components/Pret/orderingDemo';
import { personFor, TEAM_MEMBER } from '@/components/Pret/people';
import { clearPretState, readPretState, usePretState, writePretState } from '@/components/Pret/pretStore';
import type { BasketDraft } from '@/components/Pret/basketStore';
import { LiveStockControls } from '@/components/Stock/live/LiveStockDemo';
import { orderFigure } from './logic';
import type { BasketState } from './useBasket';

/** Demo controls for the ordering screen. Not part of the product. Press D, or use the Demo button. */

const SHOPS = [
  { id: 'fitzroy-espresso', label: 'Victoria Hub' },
  { id: 'fitzroy-kings-cross', label: "King's Cross" },
  { id: 'fitzroy-heathrow', label: 'Heathrow T5' },
  { id: 'fitzroy-islington', label: 'Islington' },
];

const LAST_ORDER: { id: DemoLastOrder | 'data'; label: string }[] = [
  { id: 'data', label: "Shop's sample data" },
  { id: 'acknowledged', label: 'Acknowledged' },
  { id: 'waiting', label: 'Waiting for BFL' },
  { id: 'failed', label: 'Failed to send' },
  { id: 'reverted', label: "A line went at Edify's figure" },
];

const ORDERING_KEYS = /^(ordering-demo$|basket-|placed-orders$|order-desk\.)/;

/** Most choices rebuild the basket, and the panel with it, so its scroll position lives outside. */
let panelScroll = 0;

export default function OrderingDemoPanel({ basket }: { basket: BasketState }) {
  const [open, setOpen] = usePretState<boolean>('ordering-demo-open', false);
  const [demo, setDemo] = useOrderingDemo();
  const { activeSiteId, setActiveSiteId } = useActiveSite();
  const router = useRouter();
  const panelRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    if (open && panelRef.current) panelRef.current.scrollTop = panelScroll;
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (e.key === 'd' || e.key === 'D') setOpen((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setOpen]);

  const set = <K extends keyof OrderingDemo>(key: K, value: OrderingDemo[K]) => setDemo((d) => ({ ...d, [key]: value }));
  const manager = personFor(activeSiteId);
  const lastChoice = demo.lastOrder[activeSiteId] ?? 'data';

  const savedEarlier = () => {
    const suggestions: Record<string, number> = {};
    let moved = 0;
    for (const order of basket.fixtures.orders) {
      for (const line of order.lines) {
        const move = moved < 2 && line.suggested > 0 && !line.startsRemoved;
        suggestions[line.id] = move ? line.suggested + 1 : line.suggested;
        if (move) moved += 1;
      }
    }
    const draft: BasketDraft = {
      savedAt: new Date(stampNow().getTime() - 40 * 60_000).toISOString(),
      savedBy: basket.personName,
      overrides: {},
      removed: basket.fixtures.orders.flatMap((o) => o.lines.filter((l) => l.startsRemoved).map((l) => l.id)),
      stopped: [],
      reasons: {},
      suggestions,
    };
    writePretState(`basket-draft.${activeSiteId}`, draft);
    setDemo((d) => ({ ...d, rebuild: d.rebuild + 1 }));
  };

  /** Ade puts two drinks lines in at 4 times Edify's figure, so the manager has an order to review. */
  const orderToReview = () => {
    const lines = basket.fixtures.orders.flatMap((o) => o.lines).filter((l) => !l.addedByYou && l.suggested > 0 && !basket.removed.has(l.id));
    const named = ['Coca-Cola', 'Still Water'].map((n) => lines.find((l) => l.name.includes(n))).filter((l) => !!l);
    const picked = named.length === 2 ? named : lines.slice(0, 2);
    const at = stampNow().toISOString();
    const saved = readPretState<BasketDraft | null>(`basket-draft.${activeSiteId}`, null);
    const suggestions: Record<string, number> = {};
    for (const order of basket.fixtures.orders) for (const line of order.lines) suggestions[line.id] = line.suggested;
    const held = picked.map((l) => {
      const quantity = l.suggested * 4;
      return {
        lineId: l.id, name: l.name, edify: orderFigure(l.suggested, l), asked: orderFigure(quantity, l), quantity,
        by: TEAM_MEMBER.name, times: 4, money: (quantity - l.suggested) * l.unitPrice, since: at,
      };
    });
    const draft: BasketDraft = {
      savedAt: at,
      savedBy: TEAM_MEMBER.name,
      overrides: { ...saved?.overrides, ...Object.fromEntries(held.map((h) => [h.lineId, h.quantity])) },
      removed: saved?.removed ?? [...basket.removed],
      stopped: saved?.stopped ?? [],
      reasons: { ...saved?.reasons, ...Object.fromEntries(held.map((h) => [h.lineId, { picked: ['Busy day or event'] }])) },
      suggestions,
      held: [...(saved?.held ?? []).filter((h) => !held.some((n) => n.lineId === h.lineId)), ...held],
    };
    writePretState(`basket-draft.${activeSiteId}`, draft);
    setDemo((d) => ({ ...d, rebuild: d.rebuild + 1 }));
  };

  if (!open) {
    return (
      <button type="button" style={TRIGGER} onClick={() => setOpen(true)} aria-label="Show demo controls (D)">
        <FlaskConical size={14} aria-hidden /> Demo
      </button>
    );
  }

  return (
    <section
      ref={panelRef}
      role="region"
      aria-label="Demo controls"
      style={PANEL}
      onScroll={(e) => { panelScroll = e.currentTarget.scrollTop; }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <strong style={{ fontSize: 13 }}>Demo controls</strong>
        <button type="button" onClick={() => setOpen(false)} style={{ ...BTN, padding: '4px 6px' }} aria-label="Hide demo controls (D)">
          <X size={14} aria-hidden />
        </button>
      </div>

      <Group label="Shop">
        {SHOPS.map((shop) => (
          <Pill key={shop.id} active={activeSiteId === shop.id} onClick={() => setActiveSiteId(shop.id)}>
            {shop.label} <span style={{ opacity: 0.75 }}>· {personFor(shop.id).name.split(' ')[0]}</span>
          </Pill>
        ))}
      </Group>

      <Group label="Time" hint="Morning: order due today. 14:45: about to close. 15:30: shops have closed at 15:00, the Support Centre checks before Edify sends to BFL at 16:00. 18:00: it went to BFL, frozen lines can still go, the next order is open.">
        {DEMO_CLOCKS.map((c) => (
          <Pill key={c.id} active={demo.clock === c.id} onClick={() => set('clock', c.id)}>{c.label}</Pill>
        ))}
      </Group>

      <Group label="Placing the order" hint="A team member's line over 3 times Edify's figure waits for the manager's approval as soon as it's entered. Nobody presses send.">
        <Pill active={demo.orderAs === 'manager'} onClick={() => set('orderAs', 'manager')}>{manager.name}, {manager.role.toLowerCase()}</Pill>
        <Pill active={demo.orderAs === 'team'} onClick={() => set('orderAs', 'team')}>{TEAM_MEMBER.name}, team member</Pill>
        <button type="button" style={BTN} onClick={orderToReview}>
          {`${TEAM_MEMBER.name.split(' ')[0]} adds an order to review`}
        </button>
      </Group>

      <Group label="Someone else in the order">
        <Pill active={demo.coEditor === 'auto'} onClick={() => set('coEditor', 'auto')}>Shop&apos;s sample data</Pill>
        <Pill active={demo.coEditor === 'on'} onClick={() => set('coEditor', 'on')}>Yes</Pill>
        <Pill active={demo.coEditor === 'off'} onClick={() => set('coEditor', 'off')}>No</Pill>
        <button type="button" style={{ ...BTN, opacity: basket.coEditors.length ? 1 : 0.45 }} disabled={!basket.coEditors.length} onClick={basket.clashNow}>
          {basket.coEditors.length ? `${basket.coEditors[0].name.split(' ')[0]} changes a line now` : 'Nobody else is in it'}
        </button>
      </Group>

      <Group label="Last order">
        {LAST_ORDER.map((o) => (
          <Pill
            key={o.id}
            active={lastChoice === o.id}
            onClick={() => setDemo((d) => {
              const lastOrder = { ...d.lastOrder };
              if (o.id === 'data') delete lastOrder[activeSiteId];
              else lastOrder[activeSiteId] = o.id;
              return { ...d, lastOrder };
            })}
          >
            {o.label}
          </Pill>
        ))}
      </Group>

      <Group label="Coming back to an order">
        <button type="button" style={BTN} onClick={savedEarlier}>Saved 40 minutes ago, 2 lines moved since</button>
      </Group>

      <Group label="Live stock">
        <LiveStockControls />
      </Group>

      <Group label="Go to">
        <button type="button" style={BTN} onClick={() => router.push('/approvals')}>Review approvals</button>
        {!isPretPreview && (
          <button type="button" style={BTN} onClick={() => { setActiveSiteId('all-sites'); router.push('/support-centre/orders'); }}>Support Centre Orders, as Leah</button>
        )}
        <button type="button" style={BTN} onClick={() => router.push('/order-history')}>Placed</button>
      </Group>

      <div style={{ borderTop: '1px dashed var(--color-border)', paddingTop: 10 }}>
        <button
          type="button"
          style={BTN}
          onClick={() => {
            const rebuild = demo.rebuild + 1;
            clearPretState((key) => ORDERING_KEYS.test(key));
            setDemo({ ...DEMO_SEED, rebuild });
          }}
        >
          <RotateCcw size={13} aria-hidden /> Reset ordering
        </button>
        <span style={{ ...HINT, marginLeft: 8 }}>Clears saved orders, sends, approvals and these settings</span>
      </div>
    </section>
  );
}

function Group({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <span style={LABEL}>{label}</span>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{children}</div>
      {hint && <span style={HINT}>{hint}</span>}
    </div>
  );
}

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      style={{
        ...BTN,
        background: active ? 'var(--color-accent-active)' : '#ffffff',
        color: active ? '#ffffff' : 'var(--color-text-primary)',
        borderColor: active ? 'var(--color-accent-active)' : 'var(--color-border)',
      }}
    >
      {children}
    </button>
  );
}

const PANEL: CSSProperties = {
  position: 'fixed',
  right: 16,
  bottom: 76,
  zIndex: 60,
  width: 'min(420px, calc(100vw - 32px))',
  maxHeight: 'calc(100vh - 170px)',
  overflowY: 'auto',
  display: 'flex',
  flexDirection: 'column',
  gap: 14,
  padding: 14,
  background: '#ffffff',
  border: '1.5px dashed var(--color-border)',
  borderRadius: 14,
  boxShadow: '0 12px 40px rgba(0,0,0,0.18)',
  fontFamily: 'var(--font-primary)',
  fontSize: 12,
  color: 'var(--color-text-primary)',
};

const TRIGGER: CSSProperties = {
  position: 'fixed',
  right: 16,
  bottom: 76,
  zIndex: 60,
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  padding: '6px 12px',
  borderRadius: 999,
  border: '1.5px dashed var(--color-border)',
  background: '#ffffff',
  color: 'var(--color-text-primary)',
  fontFamily: 'var(--font-primary)',
  fontSize: 12,
  fontWeight: 600,
  cursor: 'pointer',
  boxShadow: '0 4px 12px rgba(0,0,0,0.12)',
};

const LABEL: CSSProperties = {
  fontSize: 10,
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
  color: 'var(--color-text-secondary)',
};

const HINT: CSSProperties = { fontSize: 11, color: 'var(--color-text-secondary)' };

const BTN: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  padding: '6px 10px',
  borderRadius: 8,
  border: '1px solid var(--color-border)',
  background: '#ffffff',
  color: 'var(--color-text-primary)',
  fontSize: 12,
  fontWeight: 600,
  fontFamily: 'var(--font-primary)',
  cursor: 'pointer',
};
