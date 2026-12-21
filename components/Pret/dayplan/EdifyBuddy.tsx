'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpRight, X } from 'lucide-react';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import { usePretState } from '@/components/Pret/pretStore';
import { shopOf } from '@/components/Pret/tasks/teams';
import { DayPlanPanel, needsYouNow, useDayPlan } from './DayPlan';

/**
 * The Edify mark in the top bar, standing in for the day plan. When
 * something needs the manager its eyes open and look around; click it and
 * the day plan opens beside whatever page you're on, with Ask Edify at the
 * bottom. An alternative to the Day plan page, which stays as it is.
 */

const PINK = '#FF0058';
const WHITE = '#FFFFE9';
const PUPIL = '#061846';

type BuddyProps = { onDark?: boolean; height?: number };

export default function EdifyBuddy(props: BuddyProps) {
  const { activeSiteId } = useActiveSite();
  const pathname = usePathname() ?? '';
  if (!shopOf(activeSiteId) || pathname === '/briefing' || pathname.startsWith('/checklists/complete')) return null;
  return <Buddy key={activeSiteId} siteId={activeSiteId} {...props} />;
}

function Buddy({ siteId, onDark, height = 42 }: { siteId: string } & BuddyProps) {
  const { plan, demo } = useDayPlan(siteId);
  const waiting = needsYouNow(plan, demo.clock);
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const awake = waiting.length > 0;
  const label = awake
    ? `Day plan. ${waiting.length === 1 ? '1 thing needs' : `${waiting.length} things need`} you`
    : 'Day plan. Nothing needs you right now';

  const close = () => { setOpen(false); btnRef.current?.focus(); };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className={onDark ? 'eb-btn eb-btn-dark' : 'eb-btn'}
        aria-label={label}
        title={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(o => !o)}
        style={{ width: 44, height: 44, flex: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', border: 'none', borderRadius: 12, background: 'transparent', cursor: 'pointer', padding: 0 }}
      >
        <MarkFace awake={awake} height={height} />
      </button>
      <style>{BUDDY_CSS}</style>
      {open && createPortal(<Sheet siteId={siteId} onClose={close} />, document.body)}
    </>
  );
}

/** The mark from the brand files. The pupils glide between the poses in those files instead of swapping images. */
export function MarkFace({ awake, height, flip }: { awake: boolean; height: number; flip?: boolean }) {
  return (
    <svg viewBox="0 0 208 328" height={height} width={(height * 208) / 328} aria-hidden style={{ display: 'block', overflow: 'visible', transform: flip ? 'scaleX(-1)' : undefined }}>
      <path d="M208 0H0V165.031H89.0525C89.0525 238.915 29.6842 255.27 0 254.212V328C156.277 328 208 208.67 208 157.732V0Z" fill={PINK} />
      <g className={awake ? 'eb-eyes eb-awake' : 'eb-eyes'}>
        <g className="eb-blink">
          <circle cx="64.5" cy="78.5" r="25.5" fill={WHITE} />
          <ellipse cx="140" cy="78.5" rx="26" ry="25.5" fill={WHITE} />
          <g className="eb-look">
            <circle cx="64" cy="78.5" r="9.5" fill={PUPIL} />
            <circle cx="140" cy="78.5" r="9.5" fill={PUPIL} />
          </g>
        </g>
      </g>
    </svg>
  );
}

function Sheet({ siteId, onClose }: { siteId: string; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  // Set from the demo controls on the full page.
  const [layout] = usePretState<PanelLayout>('day-plan-panel-layout', 'feed');

  useEffect(() => {
    closeRef.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // A chat open inside the plan closes first.
      if (ref.current?.querySelector('[role="dialog"]')) return;
      onCloseRef.current();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 400 }}>
      <div aria-hidden onClick={onClose} className="eb-fade" style={{ position: 'absolute', inset: 0, background: 'rgba(8,32,94,0.28)' }} />
      <section
        ref={ref}
        role="dialog"
        aria-labelledby="eb-title"
        aria-modal="true"
        className="eb-slide"
        style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: 'min(440px, 100vw)', background: '#fff', display: 'flex', flexDirection: 'column', boxShadow: '-12px 0 40px rgba(0,28,53,0.18)', fontFamily: 'var(--font-primary)', color: '#08205E' }}
      >
        <header style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 10, padding: '10px 10px 10px 16px', borderBottom: '1px solid #EFE5CF', background: '#FCF6E8' }}>
          <MarkFace awake flip height={28} />
          <h2 id="eb-title" style={{ margin: 0, flex: 1, fontSize: 16, fontWeight: 800 }}>Day plan</h2>
          <Link href="/briefing" onClick={onClose} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, minHeight: 40, padding: '0 10px', borderRadius: 100, fontSize: 14, fontWeight: 600, color: '#08205E', textDecoration: 'underline' }}>
            Full page <ArrowUpRight size={16} aria-hidden />
          </Link>
          <button ref={closeRef} type="button" aria-label="Close day plan" onClick={onClose} style={{ width: 44, height: 44, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', border: 'none', borderRadius: '50%', background: 'transparent', color: '#08205E', cursor: 'pointer' }}>
            <X size={22} aria-hidden />
          </button>
        </header>
        <div style={{ flex: 1, minHeight: 0 }}>
          <DayPlanPanel siteId={siteId} layout={layout} />
        </div>
      </section>
    </div>
  );
}

type PanelLayout = 'cards' | 'feed';
const BUDDY_CSS = `
.eb-btn:hover{background:#F4F6FC}
.eb-btn:focus-visible{outline:2px solid #4374EF;outline-offset:2px}
.eb-btn-dark:hover{background:rgba(255,255,255,0.1)}
.eb-btn-dark:focus-visible{outline-color:#FFFFFF}
.eb-eyes{transform-box:view-box;transform-origin:102px 78.5px;transform:scale(0);transition:transform .45s cubic-bezier(.3,1.6,.6,1)}
.eb-awake{transform:scale(1)}
.eb-blink{transform-box:view-box;transform-origin:102px 78.5px}
.eb-awake .eb-blink{animation:ebBlink 5.5s infinite}
.eb-awake .eb-look{animation:ebLook 11s infinite ease-in-out}
.eb-slide{animation:ebSlide .22s ease-out}
.eb-fade{animation:ebFade .22s ease-out}
@keyframes ebLook{
  0%,12%{transform:translate(-12px,0)}
  20%,32%{transform:translate(-11px,7px)}
  40%,52%{transform:translate(0,11px)}
  60%,72%{transform:translate(9px,0)}
  80%,90%{transform:translate(-2px,-11px)}
  100%{transform:translate(-12px,0)}
}
@keyframes ebBlink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.08)}}
@keyframes ebSlide{from{transform:translateX(24px);opacity:0}to{transform:none;opacity:1}}
@keyframes ebFade{from{opacity:0}to{opacity:1}}
@media (prefers-reduced-motion:reduce){
  .eb-awake .eb-look{animation:none;transform:translate(-11px,7px)}
  .eb-awake .eb-blink,.eb-slide,.eb-fade{animation:none}
  .eb-eyes{transition:none}
}
`;
