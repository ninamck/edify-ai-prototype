'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { Check, Undo2 } from 'lucide-react';
import {
  getToast, pauseToast, resumeToast, sendIfNoWindow, settlePending, subscribeToast, undoChange,
} from './nsStore';
import { srOnly } from './NetSuiteUi';

/**
 * Confirmation for every NetSuite change, pinned to the bottom of the screen so it's in view wherever
 * the change was made. Styled like the Recipes undo toast.
 */
export default function SendToast() {
  const toast = useSyncExternalStore(subscribeToast, getToast, () => null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    sendIfNoWindow();
    window.addEventListener('pagehide', settlePending);
    return () => {
      window.removeEventListener('pagehide', settlePending);
      settlePending();
    };
  }, []);

  const counting = !!toast?.sending && !toast.paused;
  useEffect(() => {
    if (!counting) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [counting]);

  const seconds = toast ? Math.max(1, Math.ceil((toast.paused ? toast.left : toast.deadline - now) / 1000)) : 0;
  const sendingText = toast?.sending ? `${toast.sending} held ${toast.sending === 1 ? 'journal sends' : 'journals send'} to NetSuite` : '';

  return (
    <div role="status" aria-live="polite" style={toast ? undefined : srOnly}>
      {toast && (
        <div
          key={toast.id}
          onMouseEnter={pauseToast}
          onMouseLeave={resumeToast}
          onFocus={pauseToast}
          onBlur={resumeToast}
          style={{
            position: 'fixed', bottom: 32, left: '50%', transform: 'translateX(-50%)', zIndex: 800,
            maxWidth: 'min(760px, calc(100vw - 48px))', padding: '10px 10px 10px 16px', borderRadius: 24,
            background: 'var(--color-accent-deep)', color: '#fff', display: 'flex', alignItems: 'center', gap: 12,
            boxShadow: '0 10px 30px rgba(3,15,58,0.25)', fontFamily: 'var(--font-primary)',
          }}
        >
          <Check size={14} strokeWidth={2.6} aria-hidden style={{ flexShrink: 0 }} />
          <span style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.4 }}>
            {toast.message}
            {sendingText && (
              <>
                <span aria-hidden> {sendingText} in {seconds}s.</span>
                <span style={srOnly}> {sendingText} in {Math.round(toast.left / 1000)} seconds unless you undo.</span>
              </>
            )}
          </span>
          {toast.undoable && (
            <button
              type="button"
              onClick={undoChange}
              style={{
                flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 5, minHeight: 32, padding: '4px 12px',
                borderRadius: 100, border: '1px solid rgba(255,255,255,0.45)', background: 'transparent', color: '#fff',
                fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-primary)',
              }}
            >
              <Undo2 size={12} strokeWidth={2.4} aria-hidden /> Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
