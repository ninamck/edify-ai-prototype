'use client';

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { ArrowUp, ChevronLeft, ChevronUp, Lock, Trash2 } from 'lucide-react';

/**
 * Hold the mic to talk to Edify, like a voice note in WhatsApp or LinkedIn:
 * release to send, slide left to cancel, slide up to lock it on and talk
 * hands-free. A quick tap also locks it on, so it works without holding,
 * with a keyboard or a screen reader. What you say is sent as text.
 */

export type HoldPhase = 'idle' | 'holding' | 'locked';

type SpeechResult = { isFinal: boolean; 0: { transcript: string } };
type SpeechRec = {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<SpeechResult> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void; stop: () => void; abort: () => void;
};
type SpeechCtor = new () => SpeechRec;

const LOCK_DY = -70;
const CANCEL_DX = -110;
const TAP_MS = 250;
const RED = '#FF315D';

/** `demoLine` is typed out instead when the browser can't listen, so the demo still works. */
export function useHoldToTalk(onSend: (text: string) => void, demoLine: string) {
  const [phase, setPhase] = useState<HoldPhase>('idle');
  const [text, setText] = useState('');
  const [secs, setSecs] = useState(0);
  const [drag, setDrag] = useState({ dx: 0, dy: 0 });
  const [hint, setHint] = useState('');
  const phaseRef = useRef<HoldPhase>('idle');
  const textRef = useRef('');
  const finalRef = useRef('');
  const simRef = useRef(false);
  const recRef = useRef<SpeechRec | null>(null);
  const demoRef = useRef<ReturnType<typeof setInterval>>(undefined);
  const hintRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const endWait = useRef<(() => void) | null>(null);
  const t0 = useRef(0);
  const origin = useRef({ x: 0, y: 0 });
  const dxRef = useRef(0);
  const onSendRef = useRef(onSend);
  useEffect(() => { onSendRef.current = onSend; }, [onSend]);

  const go = (p: HoldPhase) => { phaseRef.current = p; setPhase(p); };
  const put = (t: string) => { textRef.current = t; setText(t); };
  const flash = (t: string) => {
    setHint(t);
    clearTimeout(hintRef.current);
    hintRef.current = setTimeout(() => setHint(''), 2500);
  };

  const simulate = () => {
    simRef.current = true;
    const words = demoLine.split(' ');
    let n = 0;
    clearInterval(demoRef.current);
    demoRef.current = setInterval(() => {
      n += 1;
      put(words.slice(0, n).join(' '));
      if (n >= words.length) clearInterval(demoRef.current);
    }, 240);
  };

  const begin = () => {
    put('');
    finalRef.current = '';
    simRef.current = false;
    setHint('');
    setSecs(0);
    t0.current = Date.now();
    const w = window as unknown as { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) { simulate(); return; }
    const rec = new Ctor();
    rec.lang = 'en-GB';
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = e => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalRef.current += `${r[0].transcript} `;
        else interim += r[0].transcript;
      }
      put(`${finalRef.current}${interim}`.trim());
    };
    rec.onerror = e => {
      if (e.error === 'no-speech' || e.error === 'aborted' || recRef.current !== rec) return;
      recRef.current = null;
      if (phaseRef.current !== 'idle' && !textRef.current) simulate();
    };
    rec.onend = () => {
      if (recRef.current === rec) recRef.current = null;
      endWait.current?.();
    };
    recRef.current = rec;
    try { rec.start(); } catch { recRef.current = null; simulate(); }
  };

  const finish = (send: boolean) => {
    clearInterval(demoRef.current);
    go('idle');
    setDrag({ dx: 0, dy: 0 });
    const deliver = () => {
      endWait.current = null;
      const said = simRef.current ? demoLine : textRef.current.trim();
      put('');
      if (!send) return;
      if (said) onSendRef.current(said);
      else flash('Didn\'t catch that. Hold the mic and speak.');
    };
    const rec = recRef.current;
    if (!rec || !send) {
      rec?.abort();
      recRef.current = null;
      deliver();
      return;
    }
    endWait.current = deliver;
    rec.stop();
    setTimeout(() => { if (endWait.current === deliver) deliver(); }, 900);
  };
  const cancel = () => { finish(false); flash('Cancelled'); };
  const cancelRef = useRef(cancel);
  useEffect(() => { cancelRef.current = cancel; });

  useEffect(() => {
    if (phase === 'idle') return;
    const t = setInterval(() => setSecs(Math.floor((Date.now() - t0.current) / 1000)), 250);
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); cancelRef.current(); } };
    window.addEventListener('keydown', esc, true);
    return () => { clearInterval(t); window.removeEventListener('keydown', esc, true); };
  }, [phase]);

  useEffect(() => () => {
    recRef.current?.abort();
    clearInterval(demoRef.current);
    clearTimeout(hintRef.current);
  }, []);

  const start = (x: number, y: number) => {
    origin.current = { x, y };
    dxRef.current = 0;
    go('holding');
    begin();
  };
  const release = () => {
    if (phaseRef.current !== 'holding') return;
    if (Date.now() - t0.current < TAP_MS) { go('locked'); setDrag({ dx: 0, dy: 0 }); return; }
    if (dxRef.current < CANCEL_DX / 2) { cancel(); return; }
    finish(true);
  };

  const mic = {
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0 || phaseRef.current !== 'idle') return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      start(e.clientX, e.clientY);
    },
    onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
      if (phaseRef.current !== 'holding') return;
      const dx = Math.min(0, e.clientX - origin.current.x);
      const dy = Math.min(0, e.clientY - origin.current.y);
      if (dx < CANCEL_DX) { cancel(); return; }
      if (dy < LOCK_DY) { go('locked'); setDrag({ dx: 0, dy: 0 }); return; }
      dxRef.current = dx;
      setDrag({ dx, dy });
    },
    onPointerUp: release,
    onPointerCancel: () => { if (phaseRef.current === 'holding') finish(false); },
    onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => {
      if ((e.key !== ' ' && e.key !== 'Enter') || e.repeat) return;
      e.preventDefault();
      if (phaseRef.current === 'idle') start(0, 0);
    },
    onKeyUp: (e: KeyboardEvent<HTMLButtonElement>) => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      release();
    },
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
  };

  return { phase, text, secs, drag, hint, mic, send: () => finish(true), cancel };
}

export type HoldTalk = ReturnType<typeof useHoldToTalk>;

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** What replaces the text box while you talk. */
export function RecordingRow({ talk, fg, bg }: { talk: HoldTalk; fg: string; bg: string }) {
  const locked = talk.phase === 'locked';
  const armed = talk.drag.dx < CANCEL_DX / 2;
  return (
    <>
      {locked && (
        <button type="button" aria-label="Cancel" onClick={talk.cancel} style={{ ...round, width: 46, height: 46, background: 'transparent', color: fg }}>
          <Trash2 size={20} aria-hidden />
        </button>
      )}
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, paddingLeft: locked ? 0 : 12, fontSize: 15, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: fg, flex: 'none' }}>
        <span aria-hidden className="htt-dot" style={{ width: 9, height: 9, borderRadius: '50%', background: RED }} />
        {clock(talk.secs)}
      </span>
      {locked ? (
        <>
          <span aria-hidden style={{ flex: 1, minWidth: 0, height: 24, display: 'flex', alignItems: 'center', gap: 3, overflow: 'hidden' }}>
            {BARS.map((h, k) => <span key={k} className="htt-bar" style={{ width: 3, height: 24 * h, borderRadius: 2, background: fg, flex: 'none', animationDelay: `${(k % 7) * 0.11}s` }} />)}
          </span>
          <button type="button" aria-label="Send to Edify" onClick={talk.send} style={{ ...round, width: 46, height: 46, background: fg, color: bg }}>
            <ArrowUp size={22} aria-hidden />
          </button>
        </>
      ) : (
        <span style={{ flex: 1, minWidth: 0, display: 'inline-flex', justifyContent: 'center', alignItems: 'center', gap: 2, fontSize: 14, fontWeight: 600, color: armed ? RED : fg, transform: `translateX(${Math.max(talk.drag.dx * 0.4, -20)}px)`, whiteSpace: 'nowrap' }}>
          {armed ? <><Trash2 size={16} aria-hidden /> Release to cancel</> : <><ChevronLeft size={16} aria-hidden /> Slide to cancel</>}
        </span>
      )}
    </>
  );
}

/** Sits above the box: what Edify heard so far, and the lock to slide up to. */
export function HoldOverlay({ talk, fg }: { talk: HoldTalk; fg: string }) {
  const locked = talk.phase === 'locked';
  if (talk.phase === 'idle') {
    return talk.hint ? <div role="status" style={{ ...bubble, right: 12, padding: '8px 14px', fontSize: 14, fontWeight: 600 }}>{talk.hint}</div> : null;
  }
  const lockPull = Math.min(1, talk.drag.dy / LOCK_DY);
  return (
    <>
      <div style={{ ...bubble, right: locked ? 12 : 76 }}>
        <p role="status" style={{ margin: 0, fontSize: 13, fontWeight: 600, color: '#47507A' }}>
          {locked ? 'Hands-free. Tap send when you\'re done' : 'Release to send'}
        </p>
        <p style={{ margin: '4px 0 0', fontSize: 16, lineHeight: 1.4, fontWeight: 600, color: talk.text ? fg : '#47507A' }}>
          {talk.text || 'Listening…'}
        </p>
      </div>
      {!locked && (
        <div aria-hidden style={{ position: 'absolute', right: 15.5, bottom: 'calc(100% + 6px)', width: 46, padding: '10px 0 8px', borderRadius: 23, background: lockPull > 0.6 ? fg : '#fff', color: lockPull > 0.6 ? '#fff' : fg, border: `1.5px solid ${fg}`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, transform: `translateY(${talk.drag.dy * 0.5}px)`, boxShadow: '0 6px 20px rgba(0,28,53,0.12)' }}>
          <Lock size={18} />
          <ChevronUp size={16} className="htt-up" />
        </div>
      )}
    </>
  );
}

export const HOLD_CSS = `
.htt-dot{animation:httDot 1s infinite}
.htt-bar{animation:httBar .8s infinite ease-in-out;transform-origin:center}
.htt-up{animation:httUp 1.2s infinite ease-in-out}
@keyframes httDot{50%{opacity:.25}}
@keyframes httBar{0%,100%{transform:scaleY(.3)}50%{transform:scaleY(1)}}
@keyframes httUp{0%,100%{transform:translateY(2px)}50%{transform:translateY(-2px)}}
@media (prefers-reduced-motion:reduce){.htt-dot,.htt-bar,.htt-up{animation:none}}
`;

const BARS = [0.4, 0.7, 0.5, 0.9, 0.6, 1, 0.45, 0.8, 0.55, 0.35, 0.75, 0.95, 0.5, 0.65, 0.4, 0.85, 0.6, 0.3, 0.7, 0.5, 0.9, 0.45, 0.6, 0.8, 0.35, 0.55, 0.75, 0.4, 0.65, 0.5];

const round: CSSProperties = { borderRadius: '50%', border: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flex: 'none', padding: 0 };

const bubble: CSSProperties = {
  position: 'absolute', left: 12, bottom: 'calc(100% + 6px)', background: '#fff', color: '#08205E', border: '1.5px solid #08205E', borderRadius: 18,
  padding: '10px 14px', boxShadow: '0 6px 20px rgba(0,28,53,0.12)', zIndex: 2,
};
