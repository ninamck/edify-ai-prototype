'use client';

import { useEffect, useRef, useState } from 'react';
import { BrushCleaning, CheckCircle2 } from 'lucide-react';
import { BENCH_CLEAN_EVERY, BENCH_CLEAN_MINUTES } from '@/components/Pret/kitchenTv/kitchenTvData';
import { hm } from '@/components/Pret/dayplan/planner';
import { readPretState, writePretState } from '@/components/Pret/pretStore';

/**
 * The 30-minute bench clean, as the person on the bench sees it in the
 * stepper. Same rule as the kitchen TV: everyone stops on the hour and
 * half hour and cleans for three minutes. The bench confirms here, which
 * is what the TV's per-bench "Done" chips stand in for. A minute after
 * time's up with no tap, the screen closes and logs the bench as not cleaned.
 */

/** Seconds after time's up before the screen closes and logs "not cleaned". */
export const BENCH_CLEAN_GRACE_SECONDS = 60;

export type BenchCleanStatus = 'cleaned' | 'not-cleaned';

export type BenchCleanRecord = {
  siteId: string;
  bench: string;
  date: string;
  /** Minutes since midnight the clean was due. */
  dueAt: number;
  status: BenchCleanStatus;
  loggedAt: string;
};

const LOG_KEY = 'bench-cleans';

export function logBenchClean(record: Omit<BenchCleanRecord, 'loggedAt'>) {
  const log = readPretState<BenchCleanRecord[]>(LOG_KEY, []);
  writePretState(LOG_KEY, [...log, { ...record, loggedAt: new Date().toISOString() }]);
}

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
  onMissed,
}: {
  benchName: string;
  /** Seconds left when the takeover opens. Less than three minutes if the clean is already under way. */
  initialSeconds?: number;
  /** Start of the next clean in minutes, or null when this is the last one. */
  nextAt: number | null;
  /** What the bench goes back to afterwards. Leave out to show only the next clean. */
  then?: string;
  onDone: () => void;
  /** Nobody tapped within the grace minute after time's up. */
  onMissed: () => void;
}) {
  const total = BENCH_CLEAN_MINUTES * 60;
  // Counts on past zero through the grace minute; below zero is grace time.
  const [secondsLeft, setSecondsLeft] = useState(Math.max(0, Math.min(total, Math.round(initialSeconds))));
  const doneRef = useRef<HTMLButtonElement>(null);
  const missedRef = useRef(onMissed);

  useEffect(() => {
    missedRef.current = onMissed;
  }, [onMissed]);

  useEffect(() => {
    doneRef.current?.focus();
  }, []);

  useEffect(() => {
    if (secondsLeft <= -BENCH_CLEAN_GRACE_SECONDS) {
      missedRef.current();
      return;
    }
    const id = window.setTimeout(() => setSecondsLeft(s => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [secondsLeft]);

  const timeUp = secondsLeft <= 0;
  const graceLeft = Math.max(0, BENCH_CLEAN_GRACE_SECONDS + Math.min(0, secondsLeft));
  const shownLeft = Math.max(0, secondsLeft);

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
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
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
            <BrushCleaning size={22} color="#020817" strokeWidth={2.2} aria-hidden />
          </span>
          <span style={{ fontSize: 14, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
            {benchName}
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
            {clock(shownLeft)}
          </span>
          <span style={{ fontSize: 18, fontWeight: 600, color: '#C7D5FA' }}>left of {BENCH_CLEAN_MINUTES} minutes</span>
        </div>
        <div
          role="progressbar"
          aria-label="Time left to clean"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={shownLeft}
          style={{ marginTop: 16, height: 12, borderRadius: 999, background: '#0C318D', overflow: 'hidden' }}
        >
          <div
            style={{
              width: `${(shownLeft / total) * 100}%`,
              height: '100%',
              background: '#6990F2',
              transition: 'width 1s linear',
            }}
          />
        </div>

        {timeUp && (
          <div
            style={{
              marginTop: 20,
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '14px 20px',
              borderRadius: 14,
              background: '#FFD27A',
              color: '#020817',
              fontSize: 17,
              fontWeight: 700,
            }}
          >
            <span style={{ fontSize: 22, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{clock(graceLeft)}</span>
            <span>until this closes and logs {benchName} as not cleaned.</span>
          </div>
        )}

        <button
          ref={doneRef}
          type="button"
          onClick={onDone}
          style={{
            marginTop: 28,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 12,
            minHeight: 76,
            padding: '20px 28px',
            borderRadius: 16,
            border: 'none',
            background: '#ffffff',
            color: 'var(--color-bg-nav)',
            fontSize: 22,
            fontWeight: 800,
            fontFamily: 'var(--font-primary)',
            cursor: 'pointer',
          }}
        >
          <CheckCircle2 size={24} aria-hidden /> My bench is clean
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
            {then ? 'Then' : 'Next clean'}
          </span>
          <span style={{ fontSize: 16, fontWeight: 600, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {then
              ? `${then} · ${nextAt != null ? `next bench clean ${hm(nextAt)}` : 'last bench clean today'}`
              : nextAt != null
                ? hm(nextAt)
                : 'Last bench clean today'}
          </span>
        </div>
      </div>
    </div>
  );
}
