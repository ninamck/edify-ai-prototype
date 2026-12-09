'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Sparkles } from 'lucide-react';
import { BENCH_CLEAN_EVERY, BENCH_CLEAN_MINUTES } from '@/components/Pret/kitchenTv/kitchenTvData';
import { hm } from '@/components/Pret/dayplan/planner';

/**
 * The 30-minute bench clean, as the person on the bench sees it in the
 * stepper. Same rule as the kitchen TV: everyone stops on the hour and
 * half hour and cleans for three minutes. The bench confirms here, which
 * is what the TV's per-bench "Done" chips stand in for.
 */

/** Start of the clean slot `min` falls in, or null outside the clean minutes. */
export function benchCleanSlotAt(min: number): number | null {
  const slot = Math.floor(min / BENCH_CLEAN_EVERY) * BENCH_CLEAN_EVERY;
  return min < slot + BENCH_CLEAN_MINUTES ? slot : null;
}

export function nowInMinutes(): number {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default function BenchCleanTakeover({
  benchName,
  initialSeconds = BENCH_CLEAN_MINUTES * 60,
  nextAt,
  then,
  onDone,
}: {
  benchName: string;
  /** Seconds left when the takeover opens. Less than three minutes if the clean is already under way. */
  initialSeconds?: number;
  /** Start of the next clean in minutes, or null when this is the last one. */
  nextAt: number | null;
  /** What the bench goes back to afterwards. */
  then: string;
  onDone: () => void;
}) {
  const total = BENCH_CLEAN_MINUTES * 60;
  const [secondsLeft, setSecondsLeft] = useState(Math.max(0, Math.min(total, Math.round(initialSeconds))));
  const doneRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    doneRef.current?.focus();
  }, []);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const id = window.setTimeout(() => setSecondsLeft(s => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(id);
  }, [secondsLeft]);

  const timeUp = secondsLeft === 0;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="bench-clean-title"
      aria-describedby="bench-clean-desc"
      onClick={e => e.stopPropagation()}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 60,
        background: 'var(--color-bg-nav)',
        color: '#ffffff',
        fontFamily: 'var(--font-primary)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '32px 48px',
        overflow: 'auto',
      }}
    >
      <div style={{ width: '100%', maxWidth: 760, margin: '0 auto', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}>
            <span
              style={{
                width: 44,
                height: 44,
                borderRadius: 999,
                background: '#6990F2',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Sparkles size={22} color="#020817" strokeWidth={2.2} aria-hidden />
            </span>
            <span style={{ fontSize: 14, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
              {benchName}
            </span>
          </span>
          <span
            style={{
              fontSize: 13,
              fontWeight: 700,
              padding: '6px 14px',
              borderRadius: 999,
              border: '1.5px solid rgba(255,255,255,0.7)',
              whiteSpace: 'nowrap',
            }}
          >
            Every {BENCH_CLEAN_EVERY} minutes
          </span>
        </div>

        <h2
          id="bench-clean-title"
          style={{ margin: '28px 0 0', fontSize: 56, fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1 }}
        >
          Stop. Clean your bench.
        </h2>
        <p id="bench-clean-desc" style={{ margin: '12px 0 0', fontSize: 17, fontWeight: 600, color: '#C7D5FA' }}>
          {timeUp
            ? "Time's up. Tap below once your bench is clean."
            : 'Put down what you are making, wipe down and sanitise your bench, then tap below.'}
        </p>

        <div style={{ display: 'flex', alignItems: 'baseline', gap: 16, marginTop: 24 }}>
          <span style={{ fontSize: 96, fontWeight: 800, lineHeight: 0.9, letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums' }}>
            {clock(secondsLeft)}
          </span>
          <span style={{ fontSize: 18, fontWeight: 600, color: '#C7D5FA' }}>left of {BENCH_CLEAN_MINUTES} minutes</span>
        </div>
        <div
          role="progressbar"
          aria-label="Time left to clean"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={secondsLeft}
          style={{ marginTop: 16, height: 12, borderRadius: 999, background: '#0C318D', overflow: 'hidden' }}
        >
          <div
            style={{
              width: `${(secondsLeft / total) * 100}%`,
              height: '100%',
              background: '#6990F2',
              transition: 'width 1s linear',
            }}
          />
        </div>

        <button
          ref={doneRef}
          type="button"
          onClick={onDone}
          style={{
            marginTop: 28,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            minHeight: 60,
            padding: '16px 24px',
            borderRadius: 14,
            border: 'none',
            background: '#ffffff',
            color: 'var(--color-bg-nav)',
            fontSize: 18,
            fontWeight: 800,
            fontFamily: 'var(--font-primary)',
            cursor: 'pointer',
          }}
        >
          <CheckCircle2 size={20} aria-hidden /> My bench is clean
        </button>

        <div
          style={{
            marginTop: 16,
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            background: '#0C318D',
            borderRadius: 14,
            padding: '14px 20px',
            minWidth: 0,
          }}
        >
          <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#C7D5FA', flexShrink: 0 }}>
            Then
          </span>
          <span style={{ fontSize: 16, fontWeight: 600, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {then} · {nextAt != null ? `next bench clean ${hm(nextAt)}` : 'last bench clean today'}
          </span>
        </div>
      </div>
    </div>
  );
}
