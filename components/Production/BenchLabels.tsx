'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Minus, Plus, Printer, Tag, X } from 'lucide-react';
import {
  formatHHMM,
  labelsReady,
  lastPrint,
  parkLabelJob,
  recordLabelPrint,
  stockPrinted,
  useLabelJobs,
  type LabelJob,
} from './labelJobs';
import { lastWeighUpPrint, useWeighUpPrints, type WeighUpLine } from './WeighUpLabels';
/** Jobs for one bench: still to do (oldest first) and done today. */
export function useBenchLabelJobs(siteId: string, benchId: string | null) {
  const [jobs] = useLabelJobs();
  return useMemo(() => {
    const mine = jobs.filter(j => j.siteId === siteId && j.benchId === benchId);
    const todo = mine.filter(j => !labelsReady(j)).sort((a, b) => a.passedAt.localeCompare(b.passedAt));
    const done = mine
      .filter(j => labelsReady(j))
      .sort((a, b) => (lastPrint(b)?.at ?? '').localeCompare(lastPrint(a)?.at ?? ''));
    return { todo, done };
  }, [jobs, siteId, benchId]);
}

type Dialog = { jobId: string; mode: 'print' | 'reprint' } | null;
type LabelTab = 'food' | 'weighup';

/**
 * The labeller's side of label printing, inside the bench stepper. A batch
 * that passes quality slides in as a card; the drawer holds everything still
 * to label and what's done today.
 */
export default function BenchLabels({
  siteId,
  benchId,
  benchName,
  drawerOpen,
  onDrawerOpenChange,
  weighUp,
}: {
  siteId: string;
  benchId: string;
  benchName: string;
  drawerOpen: boolean;
  onDrawerOpenChange: (open: boolean) => void;
  /** Weigh-up tubs for the recipes in this run. */
  weighUp: WeighUpLine[];
}) {
  const { todo, done } = useBenchLabelJobs(siteId, benchId);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [tab, setTab] = useState<LabelTab>('food');
  const dialogJob = dialog ? [...todo, ...done].find(j => j.id === dialog.jobId) ?? null : null;
  const arriving = todo.find(j => j.prints.length === 0 && !j.parked) ?? null;
  const othersWaiting = todo.length - (arriving ? 1 : 0);

  return (
    <>
      <AnimatePresence>
        {arriving && !drawerOpen && !dialog && (
          <motion.div
            key={arriving.id}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.2 }}
            role="region"
            aria-label="Ready to label"
            style={{
              position: 'absolute',
              right: 24,
              bottom: 24,
              width: 400,
              zIndex: 40,
              background: '#ffffff',
              borderRadius: 16,
              boxShadow: '0 18px 48px rgba(0,12,30,0.45)',
              padding: 20,
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={iconDisc}>
                <Tag size={16} />
              </span>
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text-secondary)' }}>
                Ready to label
              </span>
            </div>
            <div>
              <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--color-text-primary)', lineHeight: 1.25 }}>
                {arriving.recipeName}
              </div>
              <div style={{ fontSize: 14, color: 'var(--color-text-secondary)', marginTop: 4 }}>
                {arriving.qty} passed quality at {formatHHMM(arriving.passedAt)}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                onClick={() => setDialog({ jobId: arriving.id, mode: 'print' })}
                style={{ ...primaryBtn, flex: 1 }}
              >
                <Printer size={18} /> Print {arriving.qty} labels
              </button>
              <button type="button" onClick={() => parkLabelJob(arriving.id)} style={secondaryBtn}>
                Later
              </button>
            </div>
            {othersWaiting > 0 && (
              <button type="button" onClick={() => onDrawerOpenChange(true)} style={linkBtn}>
                {othersWaiting} more to label
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {drawerOpen && (
          <LabelsDrawer
            benchName={benchName}
            todo={todo}
            done={done}
            onClose={() => onDrawerOpenChange(false)}
            onPrint={(job, mode) => setDialog({ jobId: job.id, mode })}
            suspended={!!dialog}
            tab={tab}
            onTab={setTab}
            weighUp={weighUp}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {dialog && dialogJob && (
          <PrintLabelsDialog
            key={`${dialog.jobId}-${dialog.mode}`}
            job={dialogJob}
            mode={dialog.mode}
            onClose={() => setDialog(null)}
          />
        )}
      </AnimatePresence>
    </>
  );
}

// ─── Drawer ─────────────────────────────────────────────────────────────────

function LabelsDrawer({
  benchName,
  todo,
  done,
  onClose,
  onPrint,
  suspended,
  tab,
  onTab,
  weighUp,
}: {
  benchName: string;
  todo: LabelJob[];
  done: LabelJob[];
  onClose: () => void;
  onPrint: (job: LabelJob, mode: 'print' | 'reprint') => void;
  /** The print window is open on top; it owns Escape. */
  suspended: boolean;
  tab: LabelTab;
  onTab: (tab: LabelTab) => void;
  weighUp: WeighUpLine[];
}) {
  useEscape(onClose, !suspended);
  const { printed } = useWeighUpPrints();
  const weighUpToPrint = weighUp.filter(l => !printed[l.id]?.length).length;

  return (
    <motion.div
      role="dialog"
      aria-label={`Labels for ${benchName}`}
      initial={{ x: 40, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 40, opacity: 0 }}
      transition={{ duration: 0.2 }}
      style={{
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        width: 440,
        maxWidth: '100%',
        zIndex: 45,
        background: '#ffffff',
        boxShadow: '-12px 0 40px rgba(0,12,30,0.35)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '18px 20px',
          borderBottom: '1px solid var(--color-border-subtle)',
        }}
      >
        <span style={iconDisc}>
          <Tag size={16} />
        </span>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, flex: 1, color: 'var(--color-text-primary)' }}>
          Labels · {benchName}
        </h2>
        <button type="button" onClick={onClose} aria-label="Close labels" style={iconBtn}>
          <X size={18} />
        </button>
      </div>

      <div role="tablist" aria-label="Label type" style={{ display: 'flex', gap: 6, padding: '12px 20px 0' }}>
        {(
          [
            ['food', 'Food labels', todo.length],
            ['weighup', 'Weigh-up labels', weighUpToPrint],
          ] as const
        ).map(([id, label, count]) => {
          const on = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              id={`labels-tab-${id}`}
              aria-selected={on}
              aria-controls="labels-panel"
              onClick={() => onTab(id)}
              style={{
                flex: 1,
                minHeight: 44,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                borderRadius: 10,
                border: on ? '1.5px solid var(--color-accent-active)' : '1.5px solid var(--color-border-subtle)',
                background: on ? 'var(--color-accent-active)' : '#ffffff',
                color: on ? '#ffffff' : 'var(--color-text-primary)',
                fontSize: 14,
                fontWeight: 700,
                fontFamily: 'var(--font-primary)',
                cursor: 'pointer',
              }}
            >
              {label}
              {count > 0 && (
                <span
                  aria-label={`${count} to print`}
                  style={{
                    minWidth: 22,
                    height: 22,
                    padding: '0 6px',
                    borderRadius: 11,
                    background: on ? '#FFD27A' : 'var(--color-bg-nav)',
                    color: on ? 'var(--color-bg-nav)' : '#ffffff',
                    fontSize: 12,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div
        id="labels-panel"
        role="tabpanel"
        aria-labelledby={`labels-tab-${tab}`}
        style={{ flex: 1, overflowY: 'auto', padding: 20, display: 'flex', flexDirection: 'column', gap: 22 }}
      >
        {tab === 'weighup' ? (
          <WeighUpPanel lines={weighUp} />
        ) : (
        <>
        <section>
          <h3 style={sectionTitle}>To label</h3>
          {todo.length === 0 ? (
            <p style={{ margin: 0, fontSize: 14, color: 'var(--color-text-secondary)', lineHeight: 1.45 }}>
              Nothing to label. Batches appear here when they pass the quality check.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {todo.map(job => (
                <TodoRow key={job.id} job={job} onPrint={onPrint} />
              ))}
            </div>
          )}
        </section>

        {done.length > 0 && (
          <section>
            <h3 style={sectionTitle}>Done today</h3>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {done.map(job => {
                const reprints = job.prints.filter(p => p.reprint).reduce((s, p) => s + p.qty, 0);
                const spare = stockPrinted(job) - job.qty;
                return (
                  <div
                    key={job.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 0',
                      borderBottom: '1px solid var(--color-border-subtle)',
                    }}
                  >
                    <CheckCircle2 size={18} color="var(--color-success)" style={{ flexShrink: 0 }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)' }}>
                        {job.recipeName}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                        {job.qty} printed at {formatHHMM(lastPrint(job)!.at)}
                        {reprints > 0 && ` · ${reprints} reprinted`}
                        {spare > 0 && ` · recounted, bin ${spare} spare`}
                      </div>
                    </div>
                    <button type="button" onClick={() => onPrint(job, 'reprint')} style={smallBtn}>
                      Reprint
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}
        </>
        )}
      </div>
    </motion.div>
  );
}

/** Tub labels for this run's weigh-up ingredients. One label per tub. */
function WeighUpPanel({ lines }: { lines: WeighUpLine[] }) {
  const { printed, print } = useWeighUpPrints();
  const toPrint = lines.filter(l => !printed[l.id]?.length);

  if (lines.length === 0) {
    return (
      <p style={{ margin: 0, fontSize: 14, color: 'var(--color-text-secondary)', lineHeight: 1.45 }}>
        Nothing in this run needs weighing up.
      </p>
    );
  }

  return (
    <section>
      <h3 style={sectionTitle}>This run · one label per tub</h3>
      {toPrint.length > 0 && (
        <button
          type="button"
          onClick={() => print(Object.fromEntries(toPrint.map(l => [l.id, 1])))}
          style={{ ...primaryBtn, width: '100%', marginBottom: 6 }}
        >
          <Printer size={18} /> Print {toPrint.length} label{toPrint.length === 1 ? '' : 's'}
        </button>
      )}
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {lines.map(line => {
          const last = lastWeighUpPrint(printed, line.id);
          return (
            <div
              key={line.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 0',
                borderBottom: '1px solid var(--color-border-subtle)',
              }}
            >
              {last ? (
                <CheckCircle2 size={18} color="var(--color-success)" style={{ flexShrink: 0 }} />
              ) : (
                <span aria-hidden style={{ width: 18, height: 18, borderRadius: 9, border: '1.5px solid var(--color-border)', flexShrink: 0 }} />
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)' }}>
                  {line.ingredient} · {line.amount}
                </div>
                <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                  For {line.forName}
                  {last && ` · printed ${formatHHMM(last.at)}`}
                </div>
              </div>
              <button
                type="button"
                onClick={() => print({ [line.id]: 1 })}
                aria-label={`${last ? 'Reprint' : 'Print'} label for ${line.ingredient}, ${line.forName}`}
                style={smallBtn}
              >
                {last ? 'Reprint' : 'Print'}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function TodoRow({ job, onPrint }: { job: LabelJob; onPrint: (job: LabelJob, mode: 'print' | 'reprint') => void }) {
  const printed = stockPrinted(job);
  const toPrint = job.qty - printed;

  const status =
    printed === 0
      ? `${job.qty} passed quality at ${formatHHMM(job.passedAt)}`
      : `Recounted to ${job.qty}. ${printed} already printed.`;
  const action = (
    <button type="button" onClick={() => onPrint(job, 'print')} style={{ ...primaryBtn, width: '100%' }}>
      <Printer size={18} /> {printed === 0 ? `Print ${job.qty} labels` : `Print ${toPrint} more`}
    </button>
  );

  return (
    <div
      style={{
        border: '1px solid var(--color-border-subtle)',
        borderRadius: 12,
        padding: 14,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div>
        <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--color-text-primary)' }}>{job.recipeName}</div>
        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 3, lineHeight: 1.4 }}>{status}</div>
      </div>
      {action}
    </div>
  );
}

// ─── Print window ───────────────────────────────────────────────────────────

function PrintLabelsDialog({
  job,
  mode,
  onClose,
}: {
  job: LabelJob;
  mode: 'print' | 'reprint';
  onClose: () => void;
}) {
  const remaining = Math.max(0, job.qty - stockPrinted(job));
  const max = mode === 'print' ? remaining : job.qty;
  const [qty, setQty] = useState(mode === 'print' ? remaining : 1);
  const printRef = useRef<HTMLButtonElement>(null);

  useEscape(onClose, true);
  useEffect(() => {
    printRef.current?.focus();
  }, []);

  const canPrint = qty > 0 && qty <= max;
  const verb = mode === 'print' ? 'Print' : 'Reprint';

  function print() {
    if (!canPrint) return;
    recordLabelPrint(job.id, qty, mode === 'reprint');
    onClose();
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      onClick={onClose}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 50,
        background: 'rgba(0,12,30,0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
      }}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="print-labels-title"
        initial={{ y: 16, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 8, opacity: 0 }}
        transition={{ duration: 0.18 }}
        onClick={e => e.stopPropagation()}
        style={{
          width: 440,
          maxWidth: '100%',
          maxHeight: '100%',
          overflowY: 'auto',
          background: '#ffffff',
          borderRadius: 18,
          boxShadow: '0 24px 64px rgba(0,0,0,0.4)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '22px 24px 0' }}>
          <div style={{ flex: 1 }}>
            <h2 id="print-labels-title" style={{ margin: 0, fontSize: 22, fontWeight: 700, color: 'var(--color-text-primary)' }}>
              {mode === 'print' ? 'Print labels' : 'Reprint'}
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 14, color: 'var(--color-text-secondary)' }}>
              {job.recipeName} · {job.qty} passed quality
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" style={iconBtn}>
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: 24 }}>
          <div id="label-qty" style={fieldLabel}>How many</div>
          <div role="group" aria-labelledby="label-qty" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              type="button"
              aria-label="One fewer"
              onClick={() => setQty(q => Math.max(1, q - 1))}
              disabled={qty <= 1}
              style={stepBtn(qty <= 1)}
            >
              <Minus size={22} />
            </button>
            <span
              aria-live="polite"
              style={{
                minWidth: 80,
                textAlign: 'center',
                fontSize: 40,
                fontWeight: 700,
                fontVariantNumeric: 'tabular-nums',
                color: 'var(--color-text-primary)',
              }}
            >
              {qty}
            </span>
            <button
              type="button"
              aria-label="One more"
              onClick={() => setQty(q => Math.min(max, q + 1))}
              disabled={qty >= max}
              style={stepBtn(qty >= max)}
            >
              <Plus size={22} />
            </button>
          </div>
          {mode === 'print' && (
            <p style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.45 }}>
              One for each that passed quality.
            </p>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 10,
            padding: '16px 24px 22px',
            borderTop: '1px solid var(--color-border-subtle)',
          }}
        >
          <button type="button" onClick={onClose} style={secondaryBtn}>
            Cancel
          </button>
          <button
            ref={printRef}
            type="button"
            onClick={print}
            disabled={!canPrint}
            style={{ ...primaryBtn, minWidth: 200, opacity: canPrint ? 1 : 0.5, cursor: canPrint ? 'pointer' : 'not-allowed' }}
          >
            <Printer size={18} /> {verb} {qty} label{qty === 1 ? '' : 's'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ─── Bits ───────────────────────────────────────────────────────────────────

/** Escape closes the top layer only; the stepper's own Escape closes the whole stepper. */
function useEscape(onEscape: () => void, active: boolean) {
  const ref = useRef(onEscape);
  useEffect(() => {
    ref.current = onEscape;
  });
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      ref.current();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [active]);
}

const iconDisc: React.CSSProperties = {
  width: 32,
  height: 32,
  borderRadius: 16,
  background: 'var(--color-bg-nav)',
  color: '#ffffff',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};

const primaryBtn: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
  minHeight: 52,
  padding: '0 18px',
  borderRadius: 12,
  border: 'none',
  background: 'var(--color-accent-active)',
  color: '#ffffff',
  fontSize: 16,
  fontWeight: 700,
  fontFamily: 'var(--font-primary)',
  cursor: 'pointer',
};

const secondaryBtn: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: 52,
  padding: '0 18px',
  borderRadius: 12,
  border: '1.5px solid var(--color-border)',
  background: '#ffffff',
  color: 'var(--color-text-primary)',
  fontSize: 16,
  fontWeight: 700,
  fontFamily: 'var(--font-primary)',
  cursor: 'pointer',
};

const smallBtn: React.CSSProperties = {
  ...secondaryBtn,
  minHeight: 40,
  fontSize: 13,
  padding: '0 12px',
  borderRadius: 10,
};

const linkBtn: React.CSSProperties = {
  alignSelf: 'flex-start',
  border: 'none',
  background: 'transparent',
  padding: '4px 0',
  minHeight: 32,
  fontSize: 14,
  fontWeight: 700,
  color: 'var(--color-text-primary)',
  textDecoration: 'underline',
  cursor: 'pointer',
  fontFamily: 'var(--font-primary)',
};

const iconBtn: React.CSSProperties = {
  width: 44,
  height: 44,
  borderRadius: 10,
  border: '1px solid var(--color-border-subtle)',
  background: '#ffffff',
  color: 'var(--color-text-primary)',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  flexShrink: 0,
};

const sectionTitle: React.CSSProperties = {
  margin: '0 0 10px',
  fontSize: 12,
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
  color: 'var(--color-text-muted)',
};

const fieldLabel: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
  color: 'var(--color-text-muted)',
  marginBottom: 8,
};

function stepBtn(disabled: boolean): React.CSSProperties {
  return {
    width: 56,
    height: 56,
    borderRadius: 14,
    border: '1.5px solid var(--color-border)',
    background: '#ffffff',
    color: 'var(--color-text-primary)',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.4 : 1,
  };
}
