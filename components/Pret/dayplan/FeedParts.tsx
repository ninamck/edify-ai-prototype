'use client';

import { useRef, useState, type HTMLAttributes, type PointerEvent, type ReactNode } from 'react';
import { AlertTriangle, Check, ChevronDown, ChevronUp } from 'lucide-react';
import { C, T } from './refinedTokens';

/**
 * The feed layout of the day plan: key numbers pinned at the top, then one
 * line per thing that needs the GM or that they should know, each saying
 * why. Type is shown by an icon and a word, never by colour alone; red is
 * kept for late and urgent.
 */

const SWIPE = 80;


/** One of the four numbers pinned at the top. */
export function KpiTile({ label, value, sub, alert, open, onClick }: { label: string; value: string; sub?: string; alert?: boolean; open?: boolean; onClick?: () => void }) {
  const body = (
    <>
      <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, fontSize: T.xs, fontWeight: 600, color: C.muted }}>
        {label}
        {onClick && (open ? <ChevronUp size={16} aria-hidden /> : <ChevronDown size={16} aria-hidden />)}
      </span>
      <span style={{ display: 'block', fontSize: 19, fontWeight: 800, lineHeight: 1.25, fontVariantNumeric: 'tabular-nums' }}>{value}</span>
      {sub && (
        <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: T.xs, fontWeight: 600 }}>
          {alert && <AlertTriangle size={13} color={C.pink} aria-hidden style={{ flex: 'none' }} />}{sub}
        </span>
      )}
    </>
  );
  const style = { display: 'block', width: '100%', minHeight: 76, padding: '10px 12px', borderRadius: 14, border: `1px solid ${alert ? C.pink : C.divider}`, background: '#fff', color: C.ink, textAlign: 'left' as const, fontFamily: 'var(--font-primary)', boxSizing: 'border-box' as const };
  return onClick
    ? <button type="button" aria-expanded={open} onClick={onClick} style={{ ...style, cursor: 'pointer' }}>{body}</button>
    : <div style={style}>{body}</div>;
}

export type FeedCardProps = {
  icon: ReactNode;
  type: string;
  tag: string;
  late?: boolean;
  title: string;
  because?: string;
  /** The main button's label; swiping right does the same. */
  primary?: string;
  onPrimary?: () => void;
  /** Set when the main button shows and hides something. */
  expanded?: boolean;
  secondary?: string;
  onSecondary?: () => void;
  extra?: ReactNode;
};

/** What one thing in the feed looks like: a type icon and word, a short title, one line of why, and its buttons. */
export function FeedCard({ icon, type, tag, late, title, because, primary, onPrimary, expanded, secondary, onSecondary, extra, box }: FeedCardProps & { box?: HTMLAttributes<HTMLDivElement> }) {
  return (
    <div {...box} style={{ position: 'relative', display: 'flex', gap: 12, padding: '12px 12px 12px 14px', background: '#fff', border: `1px solid ${late ? C.pink : C.divider}`, borderLeft: late ? `5px solid ${C.pink}` : `1px solid ${C.divider}`, borderRadius: 16, ...box?.style }}>
      <span aria-hidden style={{ width: 34, height: 34, flex: 'none', borderRadius: '50%', background: C.edifyTint, color: C.ink, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{icon}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: T.xs, fontWeight: 700 }}>
          <span>{type}</span>
          <span aria-hidden>·</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            {late && <AlertTriangle size={12} color={C.pink} aria-hidden />}{tag}
          </span>
        </div>
        <h3 style={{ margin: '2px 0 0', fontSize: T.md, fontWeight: 700, lineHeight: 1.3 }}>{title}</h3>
        {because && <p style={{ margin: '2px 0 0', fontSize: T.sm, lineHeight: 1.4, color: C.muted, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{because}</p>}
        {(primary || secondary) && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 8, flexWrap: 'wrap' }}>
            {primary && (
              <button type="button" aria-expanded={expanded} onClick={onPrimary} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 36, padding: '0 14px', borderRadius: 100, border: 'none', background: C.ink, color: '#fff', fontSize: T.sm, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
                {primary === 'Done' && <Check size={15} strokeWidth={2.5} aria-hidden />}{primary}
              </button>
            )}
            {secondary && (
              <button type="button" onClick={onSecondary} style={{ minHeight: 36, padding: '0 10px', border: 'none', background: 'transparent', color: C.ink, fontSize: T.sm, fontWeight: 700, fontFamily: 'inherit', textDecoration: 'underline', cursor: 'pointer' }}>
                {secondary}
              </button>
            )}
          </div>
        )}
        {extra}
      </div>
    </div>
  );
}

/**
 * A line in the feed. Swiping right does the main thing, left does the
 * second; both are buttons too, for anyone who can't or won't swipe.
 */
export function FeedItem({ swipeSecondary = true, ...card }: FeedCardProps & {
  /** Off when the second button undoes something or opens a chat, which shouldn't happen by accident. */
  swipeSecondary?: boolean;
}) {
  const { primary, onPrimary, secondary, onSecondary } = card;
  const left = swipeSecondary ? onSecondary : undefined;
  const [dx, setDx] = useState(0);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.target instanceof Element && e.target.closest('button, a, select, input')) return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const s = start.current;
    if (!s || s.id !== e.pointerId) return;
    const x = e.clientX - s.x;
    if (Math.abs(x) < 8 && Math.abs(e.clientY - s.y) > 8) { start.current = null; return; }
    if ((x > 0 && !onPrimary) || (x < 0 && !left)) return;
    if (Math.abs(x) > 8) e.currentTarget.setPointerCapture(e.pointerId);
    setDx(x);
  };
  const onUp = () => {
    if (!start.current) return;
    start.current = null;
    if (dx >= SWIPE) onPrimary?.();
    else if (dx <= -SWIPE) left?.();
    setDx(0);
  };
  const pull = Math.min(1, Math.abs(dx) / SWIPE);

  return (
    <li style={{ position: 'relative', listStyle: 'none', borderRadius: 16, overflow: 'hidden', background: dx > 0 ? C.ink : C.edifyTint }}>
      {dx !== 0 && (
        <span aria-hidden style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: dx > 0 ? 'flex-start' : 'flex-end', padding: '0 18px', fontSize: T.sm, fontWeight: 800, color: dx > 0 ? '#fff' : C.ink, opacity: pull }}>
          {dx > 0 ? primary : secondary}
        </span>
      )}
      <FeedCard
        {...card}
        box={{
          onPointerDown: onDown,
          onPointerMove: onMove,
          onPointerUp: onUp,
          onPointerCancel: onUp,
          className: dx === 0 ? 'fd-settle' : undefined,
          style: { transform: `translateX(${dx}px)`, touchAction: 'pan-y', userSelect: 'none' },
        }}
      />
      <style>{'.fd-settle{transition:transform .2s ease-out}@media (prefers-reduced-motion:reduce){.fd-settle{transition:none}}'}</style>
    </li>
  );
}

/** A feed section: a heading and a list. */
export function FeedSection({ id, title, aside, children }: { id: string; title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 32, margin: '0 2px 8px' }}>
        <h2 id={id} style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{title}</h2>
        {aside}
      </div>
      <ul style={{ margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>{children}</ul>
    </section>
  );
}

export const SKIP_REASONS = ['Not needed today', 'Ran out of time', 'Someone else did it'];
