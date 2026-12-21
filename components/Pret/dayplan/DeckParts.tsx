'use client';

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { AlertTriangle, ArrowLeft, ArrowRight, Check, ChevronDown, ChevronRight, ChevronUp, X } from 'lucide-react';
import { hm, type PlanItem } from './planner';
import { C, T } from './refinedTokens';

/**
 * The cards layout of the day plan: the jobs that matter now as a deck you
 * swipe through, the rest of the day one tap away. Swiping right does the job:
 * a plain tick is ticked off, anything with a count, a reading or a screen
 * behind it opens, so food safety can't be swiped away by accident.
 */

const SWIPE = 90;
const hidden: CSSProperties = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' };
/** Whether the GM is behind, which is what they need to know mid-shift. A count of everything left would make an on-time morning look unfinished. */
export function OnTrack({ late }: { late: number }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 32, padding: '0 12px', borderRadius: 100, fontSize: T.sm, fontWeight: 700, whiteSpace: 'nowrap', background: late ? '#fff' : C.edifyTint, border: `1.5px solid ${late ? C.pink : C.edifyTint}`, color: C.ink }}>
      {late ? <AlertTriangle size={14} color={C.pink} aria-hidden /> : <Check size={14} strokeWidth={2.5} aria-hidden />}
      {late ? `${late} late` : 'On track'}
    </span>
  );
}

/** The moment worth celebrating: nothing needs you. Reachable several times a day, and true when it shows. */
export function CaughtUp({ nextLater, onLookAhead }: { nextLater?: PlanItem; onLookAhead?: () => void }) {
  return (
    <div style={{ background: C.ink, color: '#fff', borderRadius: 20, padding: '26px 20px 22px', textAlign: 'center' }}>
      <span aria-hidden className="dk-pop" style={{ width: 60, height: 60, borderRadius: '50%', background: '#fff', color: C.ink, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Check size={32} strokeWidth={2.75} /></span>
      <h3 style={{ margin: '14px 0 4px', fontSize: 22, fontWeight: 800 }}>{"You're all caught up"}</h3>
      <p style={{ margin: 0, fontSize: T.md, lineHeight: 1.5 }}>
        {nextLater ? `Nothing needs you right now. Next is ${nextLater.title.charAt(0).toLowerCase()}${nextLater.title.slice(1)} at ${hm(nextLater.at)}.` : 'Nothing else on your plan today.'}
      </p>
      {nextLater && onLookAhead && (
        <button type="button" onClick={onLookAhead} style={{ marginTop: 16, minHeight: 44, padding: '0 18px', borderRadius: 100, border: '1.5px solid #fff', background: 'transparent', color: '#fff', fontSize: T.sm, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
          Look ahead
        </button>
      )}
      <style>{DECK_CSS}</style>
    </div>
  );
}

type Leaving = { id: string; to: 'left' | 'right' } | null;
/** What a right swipe does to a card: ticks it off, or opens it the same way its button does. */
export type SwipeRight = { label: string; finishes: boolean } | null;

export function SwipeDeck({ items, title, late, done, renderCard, right, onRight, onUndoRight, nextLater, onLookAhead, empty }: {
  /** Only what needs the GM now, so the deck can run out and they can be caught up. */
  items: PlanItem[];
  title: string;
  /** Leave out where the page already says whether you're on track. */
  late?: number;
  /** Jobs done so far, only to notice when another one gets done. */
  done: number;
  renderCard: (item: PlanItem) => ReactNode;
  right: (item: PlanItem) => SwipeRight;
  onRight: (item: PlanItem) => void;
  /** Puts back a job a right swipe ticked off. */
  onUndoRight: (item: PlanItem) => void;
  /** The first job coming up, for when the deck is empty. */
  nextLater?: PlanItem;
  onLookAhead?: () => void;
  /** What shows when the deck runs out, in place of the big caught-up card. */
  empty?: ReactNode;
}) {
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState<Leaving>(null);
  const [hint, setHint] = useState<{ text: string; at: number } | null>(null);
  const [ticked, setTicked] = useState(false);
  const [swiped, setSwiped] = useState<PlanItem | null>(null);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const lastDone = useRef(done);

  const idx = Math.max(0, items.findIndex(i => i.id === currentId));
  const item = items[idx];
  const next = items.length > 1 ? items[(idx + 1) % items.length] : undefined;

  // Saved progress loads just after the page does, which isn't the GM ticking anything off.
  const settled = useRef(false);
  useEffect(() => {
    const t = setTimeout(() => { settled.current = true; }, 1500);
    return () => clearTimeout(t);
  }, []);

  // A quiet acknowledgement whenever a job gets done, on the card or by voice. Being caught up is the real moment.
  useEffect(() => {
    if (done > lastDone.current && settled.current) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTicked(true);
      const t = setTimeout(() => { setTicked(false); setSwiped(null); }, 4000);
      lastDone.current = done;
      return () => clearTimeout(t);
    }
    lastDone.current = done;
  }, [done]);

  useEffect(() => {
    if (!hint) return;
    const t = setTimeout(() => setHint(null), 3000);
    return () => clearTimeout(t);
  }, [hint]);

  const go = (step: 1 | -1) => {
    if (items.length < 2) return;
    setCurrentId(items[(idx + step + items.length) % items.length].id);
  };
  const later = () => {
    if (!item || items.length < 2) { setDx(0); return; }
    setLeaving({ id: item.id, to: 'left' });
    setTimeout(() => { setLeaving(null); setDx(0); go(1); }, 200);
  };
  const finish = () => {
    const does = item && right(item);
    if (!item || !does) {
      setDx(0);
      setHint({ text: 'This one opens from the card.', at: Date.now() });
      return;
    }
    if (!does.finishes) { setDx(0); onRight(item); return; }
    setLeaving({ id: item.id, to: 'right' });
    setTimeout(() => { setLeaving(null); setDx(0); setCurrentId(next?.id ?? null); setSwiped(item); onRight(item); }, 200);
  };

  const interactive = (el: EventTarget | null) => el instanceof Element && !!el.closest('button, a, input, select, textarea, label');
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (interactive(e.target) || leaving) return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const s = start.current;
    if (!s || s.id !== e.pointerId) return;
    const x = e.clientX - s.x;
    if (Math.abs(x) < 8 && Math.abs(e.clientY - s.y) > 8) { start.current = null; return; }
    if (Math.abs(x) > 8) e.currentTarget.setPointerCapture(e.pointerId);
    setDx(x);
  };
  const onUp = () => {
    if (!start.current) return;
    start.current = null;
    if (dx <= -SWIPE) later();
    else if (dx >= SWIPE) finish();
    else setDx(0);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  };

  const header = (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 36, margin: '0 2px 10px' }}>
      <h2 style={ticked || hint ? hidden : { margin: 0, fontSize: 15, fontWeight: 700 }}>{title}</h2>
      <span role="status" style={{ minWidth: 0, fontSize: T.sm, fontWeight: 700 }}>
        {ticked ? (
          <span key={done} className="dk-cheer" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Check size={16} strokeWidth={2.5} aria-hidden />Ticked off.
            {swiped && (
              <button type="button" onClick={() => { onUndoRight(swiped); setSwiped(null); setTicked(false); setCurrentId(swiped.id); }} style={{ minHeight: 36, padding: '0 8px', border: 'none', background: 'transparent', color: C.ink, fontSize: T.sm, fontWeight: 700, fontFamily: 'inherit', textDecoration: 'underline', cursor: 'pointer' }}>
                Undo
              </button>
            )}
          </span>
        ) : hint && <span key={hint.at} className="dk-cheer">{hint.text}</span>}
      </span>
      {late !== undefined && <OnTrack late={late} />}
    </div>
  );

  if (!item) {
    return (
      <section aria-label={title}>
        {header}
        {empty ?? <CaughtUp nextLater={nextLater} onLookAhead={onLookAhead} />}
      </section>
    );
  }

  const out = leaving?.id === item.id ? (leaving.to === 'left' ? -460 : 460) : dx;
  const pull = Math.min(1, Math.abs(dx) / SWIPE);
  return (
    <section aria-label={title}>
      {header}
      <div
        role="group"
        aria-roledescription="carousel"
        aria-label={`Card ${idx + 1} of ${items.length}. Swipe right to do it, left for later. Arrow keys move between cards.`}
        tabIndex={0}
        onKeyDown={onKey}
        className="dk-deck"
        style={{ position: 'relative', paddingBottom: items.length > 1 ? 14 : 0, outlineOffset: 4, touchAction: 'pan-y' }}
      >
        {items.length > 2 && <span aria-hidden style={{ position: 'absolute', left: 20, right: 20, bottom: 0, top: 20, borderRadius: 20, background: C.edifyTint }} />}
        {items.length > 1 && <span aria-hidden style={{ position: 'absolute', left: 10, right: 10, bottom: 7, top: 10, borderRadius: 20, background: C.bars }} />}
        <div
          key={item.id}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          className={dx === 0 || leaving ? 'dk-card dk-settle' : 'dk-card'}
          style={{ position: 'relative', transform: `translateX(${out}px) rotate(${out / 22}deg)`, opacity: leaving ? 0 : 1, cursor: 'grab', userSelect: 'none' }}
        >
          {renderCard(item)}
          {dx !== 0 && !leaving && (
            <span aria-hidden style={{
              position: 'absolute', top: 16, [dx > 0 ? 'left' : 'right']: 16, padding: '6px 12px', borderRadius: 100, fontSize: T.sm, fontWeight: 800,
              background: '#fff', color: C.ink, border: `2px solid ${dx > 0 ? C.edify : C.done}`, opacity: pull, transform: `rotate(${dx > 0 ? -8 : 8}deg)`,
            }}>
              {dx > 0 ? right(item)?.label ?? 'Open it from the card' : 'Later'}
            </span>
          )}
        </div>
      </div>

      {items.length > 1 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}>
          <button type="button" onClick={() => go(-1)} aria-label="Previous card" style={roundBtn(false)}><ArrowLeft size={18} aria-hidden /></button>
          <span aria-live="polite" style={{ flex: 1, minWidth: 0, fontSize: T.sm, color: C.ink, textAlign: 'center' }}>
            <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{`${idx + 1} of ${items.length}`}</strong>
            {next && <span style={{ color: C.muted }}>{` · then ${hm(next.at)} ${next.title}`}</span>}
          </span>
          <button type="button" onClick={later} style={{ ...roundBtn(false), width: 'auto', padding: '0 14px', gap: 6, fontSize: T.sm, fontWeight: 700 }}>
            Later <ArrowRight size={18} aria-hidden />
          </button>
        </div>
      )}
      <style>{DECK_CSS}</style>
    </section>
  );
}

const roundBtn = (off: boolean) => ({
  width: 44, height: 44, flex: 'none' as const, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 100,
  border: `1.5px solid ${off ? C.done : C.ink}`, background: '#fff', color: off ? C.muted : C.ink, cursor: off ? 'default' : 'pointer', fontFamily: 'var(--font-primary)',
});

/** A row that opens something: the whole day, or the ideas. */
/** A row that opens something. Give it `expanded` when it shows and hides content underneath instead. */
export function OpenRow({ title, detail, onClick, expanded, controls }: { title: string; detail?: string; onClick: () => void; expanded?: boolean; controls?: string }) {
  return (
    <button type="button" onClick={onClick} aria-expanded={expanded} aria-controls={controls} style={{ width: '100%', minHeight: 56, display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px 10px 16px', borderRadius: 16, border: `1px solid ${C.divider}`, background: '#fff', color: C.ink, cursor: 'pointer', textAlign: 'left', fontFamily: 'var(--font-primary)' }}>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: T.md, fontWeight: 700 }}>{title}</span>
        {detail && <span style={{ display: 'block', fontSize: T.sm, color: C.muted }}>{detail}</span>}
      </span>
      {expanded === undefined ? <ChevronRight size={20} aria-hidden /> : expanded ? <ChevronUp size={20} aria-hidden /> : <ChevronDown size={20} aria-hidden />}
    </button>
  );
}

/** Slides up inside the day plan, over it. Escape and the close button put focus back where it was. */
export function InnerSheet({ title, subtitle, tall, onClose, children }: { title: string; subtitle?: string; tall?: boolean; onClose: () => void; children: ReactNode }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  useEffect(() => {
    back.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const key = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onCloseRef.current(); } };
    window.addEventListener('keydown', key, true);
    return () => { window.removeEventListener('keydown', key, true); back.current?.focus(); };
  }, []);
  const id = `sheet-${title.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 25, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
      <div aria-hidden onClick={onClose} className="dk-fade" style={{ position: 'absolute', inset: 0, background: 'rgba(8,32,94,0.4)' }} />
      <section role="dialog" aria-modal="true" aria-labelledby={id} className="dk-rise" style={{ position: 'relative', maxHeight: tall ? 'calc(100% - 24px)' : '80%', height: tall ? 'calc(100% - 24px)' : undefined, display: 'flex', flexDirection: 'column', background: '#FCF6E8', borderRadius: '24px 24px 0 0', color: C.ink, fontFamily: 'var(--font-primary)' }}>
        <header style={{ flex: 'none', display: 'flex', alignItems: 'flex-start', gap: 8, padding: '16px 10px 10px 18px' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2 id={id} style={{ margin: 0, fontSize: T.lg, fontWeight: 800 }}>{title}</h2>
            {subtitle && <p style={{ margin: '2px 0 0', fontSize: T.sm, color: C.muted, lineHeight: 1.45 }}>{subtitle}</p>}
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label={`Close ${title.toLowerCase()}`} style={{ width: 44, height: 44, flex: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', border: 'none', borderRadius: '50%', background: 'transparent', color: C.ink, cursor: 'pointer' }}>
            <X size={22} aria-hidden />
          </button>
        </header>
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '0 14px 18px' }}>{children}</div>
      </section>
      <style>{DECK_CSS}</style>
    </div>
  );
}

export type Idea = { ask: string; what: string; now?: boolean };

/** Things a GM can ask, with what each one does, so someone new learns what Edify can do. */
export function IdeasList({ ideas, onPick }: { ideas: Idea[]; onPick: (ask: string) => void }) {
  return (
    <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
      {ideas.map(i => (
        <li key={i.ask}>
          <button type="button" onClick={() => onPick(i.ask)} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '12px 12px 12px 16px', minHeight: 64, borderRadius: 16, border: `1px solid ${C.divider}`, background: '#fff', color: C.ink, cursor: 'pointer', textAlign: 'left', fontFamily: 'var(--font-primary)' }}>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: T.md, fontWeight: 700 }}>
                {`“${i.ask}”`}
                {i.now && <span style={{ padding: '2px 8px', borderRadius: 100, background: C.edifyTint, fontSize: T.xs, fontWeight: 700 }}>Useful now</span>}
              </span>
              <span style={{ display: 'block', marginTop: 2, fontSize: T.sm, color: C.muted, lineHeight: 1.45 }}>{i.what}</span>
            </span>
            <ChevronRight size={20} aria-hidden style={{ flex: 'none' }} />
          </button>
        </li>
      ))}
    </ul>
  );
}

const DECK_CSS = `
.dk-settle{transition:transform .2s ease-out,opacity .2s ease-out}
.dk-deck:focus-visible{outline:2px solid #4374EF}
.dk-pop{animation:dkPop .45s ease-out}
.dk-cheer{animation:dkRise .25s ease-out}
.dk-rise{animation:dkRise .22s ease-out}
.dk-fade{animation:dkFade .22s ease-out}
@keyframes dkPop{0%{transform:scale(1)}40%{transform:scale(1.18)}100%{transform:scale(1)}}
@keyframes dkRise{from{transform:translateY(12px);opacity:0}to{transform:none;opacity:1}}
@keyframes dkFade{from{opacity:0}to{opacity:1}}
@media (prefers-reduced-motion:reduce){.dk-settle{transition:none}.dk-pop,.dk-cheer,.dk-rise,.dk-fade{animation:none}}
`;
