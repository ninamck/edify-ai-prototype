'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Tag,
  Trash2,
  Check,
} from 'lucide-react';
import Link from 'next/link';
import StatusPill from './StatusPill';
import QtyStepper from './QtyStepper';
import StyledSelect from '@/components/ui/StyledSelect';
import { useRole } from './RoleContext';
import { wasteLogUrlForBatch } from './wasteRouting';
import { defaultOperatorForSite, operatorsForSite } from './pcrFixtures';
import {
  formatHHMM,
  labelJobForBatch,
  labelsReady,
  lastPrint,
  passLabelQuality,
  stockPrinted,
  useLabelJobs,
  withdrawLabelQuality,
  type LabelJob,
} from './labelJobs';
import {
  getBench,
  getProductionItem,
  getRecipe,
  type ProductionBatch,
  type ProductionMode,
} from './fixtures';

export type PCRDraft = {
  batchId: string;
  made: number;
  rejected: number;
  madeBy: string;
  qualityCheck: 'pass' | 'fail';
  labelCheck: 'pass' | 'fail' | null;
  signedBy: string;
  /** ISO datetime stamped when the card was completed. */
  signedAt: string;
};

type Props = {
  batch: ProductionBatch;
  /** Existing signed draft for this batch (if any). When present, the card renders in collapsed signed-state. */
  signed?: PCRDraft;
  /** Existing failed-state draft (quality or label fail). */
  failed?: PCRDraft;
  canSign: boolean;
  /** Fired when the manager finishes filling the card (all required checks pass). */
  onComplete?: (draft: PCRDraft) => void;
  /** Fired when a failure is recorded. */
  onFail?: (draft: PCRDraft) => void;
  /** Force expanded state (e.g. inside the timeline popover). */
  forceExpanded?: boolean;
  /** Compact horizontal padding when used inside a popover. */
  dense?: boolean;
};

/**
 * Inline PCR card — one per batch. Replaces the modal PCRGate flow on the
 * PCR queue page. Modelled on the Edify staging "production-control" card:
 *
 *   ┌─────────────────────────────────────────────────────────────────┐
 *   │ Bag Egg & Avo · Planned 6 · RUN R1   Bakery oven · 07:00–07:25 ▼│
 *   │ Made by [Priya ▾]  Made [- 32 +]  Rejected [- 0 +]              │
 *   │ Quality ☐ Pass    Label ☐ Pass                                  │
 *   └─────────────────────────────────────────────────────────────────┘
 *
 * Each check is a single Pass tick box (28px square + 18px tick) so it
 * sits comfortably under a tablet finger. To fail a batch the manager
 * bumps Rejected to equal Made — the card then auto-routes through the
 * waste flow (no separate Fail control needed).
 *
 * Auto-submits the moment all required fields are answered.
 */
export default function PCRBatchCard({
  batch,
  signed,
  failed,
  canSign,
  onComplete,
  onFail,
  forceExpanded,
  dense = false,
}: Props) {
  const { user } = useRole();
  const item = getProductionItem(batch.productionItemId);
  const recipe = item ? getRecipe(item.recipeId) : null;
  const bench = getBench(batch.benchId);

  const isOnDemand = !batch.plannedInstanceId;
  const requiresLabel = !bench?.capabilities.includes('prep') || isOnDemand;

  const initialSigner = `${user.name.split('—')[0].trim()} (${user.role})`;
  const initialMadeBy = signed?.madeBy ?? failed?.madeBy ?? defaultOperatorForSite(item?.siteId ?? '', user.name);

  const [expanded, setExpanded] = useState<boolean>(forceExpanded ?? !signed);
  const [made, setMade] = useState<number>(signed?.made ?? failed?.made ?? batch.actualQty);
  const [rejected, setRejected] = useState<number>(signed?.rejected ?? failed?.rejected ?? 0);
  const [madeBy, setMadeBy] = useState<string>(initialMadeBy);
  const [qualityCheck, setQualityCheck] = useState<'pass' | 'fail' | null>(
    signed ? signed.qualityCheck : failed ? failed.qualityCheck : null,
  );
  const [labelCheck, setLabelCheck] = useState<'pass' | 'fail' | null>(
    signed ? signed.labelCheck : failed ? failed.labelCheck : null,
  );

  // Keep expanded in sync with parent override (e.g. popover always-expanded).
  useEffect(() => {
    if (forceExpanded != null) setExpanded(forceExpanded);
  }, [forceExpanded]);

  const operators = useMemo(() => operatorsForSite(item?.siteId ?? ''), [item?.siteId]);
  const isDone = !!signed || !!failed;
  const lockedReadOnly = !canSign || isDone;

  const [labelJobs] = useLabelJobs();
  const batchRef =
    item && recipe ? { batchId: batch.id, siteId: item.siteId, benchId: batch.benchId, recipeId: recipe.id } : null;
  // The bench may have printed before this check; that job is picked up here.
  const labelJob = batchRef ? labelJobForBatch(labelJobs, batchRef) : null;
  const checkedJob = labelJob?.quality?.batchId === batch.id ? labelJob : null;
  const passedQty = Math.max(0, made - rejected);
  const labelsOn = labelsReady(checkedJob);

  // The checker can leave this screen while the bench labels; coming back
  // picks the review up from the label job.
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current || lockedReadOnly || !checkedJob) return;
    restored.current = true;
    if (qualityCheck == null) {
      setQualityCheck('pass');
      setRejected(Math.max(0, made - checkedJob.qty));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkedJob, lockedReadOnly]);

  // Passing quality sets the label count to the good units. The checker
  // ticks the label check only after the bench has printed them.
  const prevQuality = useRef(qualityCheck);
  useEffect(() => {
    const wasPassed = prevQuality.current === 'pass';
    prevQuality.current = qualityCheck;
    if (lockedReadOnly || !requiresLabel || !batchRef || !recipe || !bench) return;
    if (qualityCheck === 'pass' && passedQty > 0) {
      passLabelQuality({ ...batchRef, benchName: bench.name, recipeName: recipe.name }, passedQty, initialSigner);
    } else if (checkedJob && wasPassed) {
      withdrawLabelQuality(batch.id);
      setLabelCheck(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qualityCheck, passedQty, lockedReadOnly]);

  // A recount after printing means the labels need checking again.
  useEffect(() => {
    if (lockedReadOnly || !checkedJob) return;
    if (labelCheck === 'pass' && !labelsOn) setLabelCheck(null);
  }, [checkedJob, labelCheck, labelsOn, lockedReadOnly]);

  // Auto-complete: when all required answers are provided AND the manager
  // is signing fresh (not already-done), fire the appropriate callback.
  // With the single Pass-only check box, failure is signalled by the
  // Rejected stepper: if every unit made was rejected, the whole batch
  // failed and we route the draft through onFail (waste flow).
  useEffect(() => {
    if (lockedReadOnly) return;
    if (made <= 0) return;
    if (!madeBy) return;
    if (qualityCheck == null) return;
    const isFailure = rejected >= made;
    // A batch rejected in full has nothing to label.
    if (requiresLabel && labelCheck == null && !isFailure) return;

    const draft: PCRDraft = {
      batchId: batch.id,
      made,
      rejected,
      madeBy,
      qualityCheck: isFailure ? 'fail' : 'pass',
      labelCheck: requiresLabel ? (isFailure ? 'fail' : 'pass') : null,
      signedBy: initialSigner,
      signedAt: new Date().toISOString(),
    };
    if (isFailure) {
      onFail?.(draft);
    } else {
      onComplete?.(draft);
    }
    // We deliberately depend only on the answers — once fired, parent flips
    // signed/failed state which short-circuits the guard above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [made, rejected, madeBy, qualityCheck, labelCheck]);

  if (!recipe || !bench) return null;

  const mode: ProductionMode = item?.mode ?? 'variable';
  const runLabel = bench.runs?.find(r => r.startTime === batch.startTime)?.label;

  // ── Collapsed state (signed today / failed today) ─────────────────────────
  if (isDone && !expanded) {
    const draft = signed ?? failed!;
    const time = formatTime(draft.signedAt);
    const signerShort = draft.signedBy.split(' ')[0];
    return (
      <div
        style={{
          ...cardShell(dense),
          // Signed cards stay neutral (no green wash) so the queue doesn't
          // turn into a wall of green; the small tick icon and the "Signed
          // by" line carry the meaning. Failed stays red because it's a
          // meaningful alert.
          background: failed ? 'var(--color-error-light)' : '#ffffff',
          borderColor: failed ? 'var(--color-error-border)' : 'var(--color-border-subtle)',
          padding: '10px 30px',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
        }}
      >
        {signed ? (
          <CheckCircle2 size={16} color="var(--color-text-muted)" />
        ) : (
          <Trash2 size={16} color="var(--color-error)" />
        )}
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text-primary)' }}>
              {recipe.name}
            </span>
            <ModeChip mode={mode} runLabel={runLabel} startTime={batch.startTime} />
            <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
              {bench.name} · {batch.startTime}
            </span>
          </div>
          <div style={{ fontSize: 11, color: 'var(--color-text-secondary)', marginTop: 2 }}>
            {signed ? 'Signed' : 'Failed'} by <strong>{signerShort}</strong> at {time} · made{' '}
            <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{draft.made}</strong>
            {draft.rejected > 0 && (
              <>
                {' '}
                · rej{' '}
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{draft.rejected}</strong>
              </>
            )}
            {checkedJob && labelsReady(checkedJob) && <> · labels printed {formatHHMM(lastPrint(checkedJob)!.at)}</>}
          </div>
        </div>
        {failed && (
          <Link
            href={wasteLogUrlForBatch(batch)}
            style={btn('error')}
          >
            <Trash2 size={12} /> Log to waste
          </Link>
        )}
        <button
          type="button"
          onClick={() => setExpanded(true)}
          aria-label="Expand"
          style={chevronBtn()}
        >
          <ChevronDown size={16} />
        </button>
      </div>
    );
  }

  // ── Expanded card (awaiting review or expanded signed/failed) ─────────────
  return (
    <div style={{ ...cardShell(dense), padding: '14px 30px' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 10,
          flexWrap: 'wrap',
          marginBottom: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
          <h3
            style={{
              margin: 0,
              fontSize: 15,
              fontWeight: 700,
              color: 'var(--color-text-primary)',
              fontFamily: 'var(--font-primary)',
            }}
          >
            {recipe.name}
          </h3>
          <Chip>Planned {batch.actualQty}</Chip>
          <ModeChip mode={mode} runLabel={runLabel} startTime={batch.startTime} />
          {isOnDemand && (
            <StatusPill tone="info" label="On-demand" size="xs" />
          )}
          {signed && <StatusPill tone="success" label="Signed" size="xs" />}
          {failed && <StatusPill tone="error" label="Failed" size="xs" />}
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 11,
            color: 'var(--color-text-muted)',
            fontWeight: 600,
            fontFamily: 'var(--font-primary)',
          }}
        >
          <span>
            {bench.name} · {batch.startTime}–{batch.endTime}
          </span>
          {forceExpanded == null && isDone && (
            <button
              type="button"
              onClick={() => setExpanded(false)}
              aria-label="Collapse"
              style={chevronBtn()}
            >
              <ChevronUp size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Body — inline form */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: requiresLabel
            ? '240px 130px 130px minmax(150px, 1fr) minmax(150px, 1fr)'
            : '240px 130px 130px minmax(180px, 1fr)',
          gap: 14,
          alignItems: 'flex-end',
        }}
      >
        <FormField label="Made by">
          <StyledSelect
            value={madeBy}
            onChange={e => setMadeBy(e.target.value)}
            disabled={lockedReadOnly}
          >
            {operators.map(name => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
            {!operators.includes(madeBy) && <option value={madeBy}>{madeBy}</option>}
          </StyledSelect>
        </FormField>

        <FormField label="Made">
          <Stepper value={made} onChange={setMade} disabled={lockedReadOnly} min={0} />
        </FormField>

        <FormField label="Rejected">
          <Stepper value={rejected} onChange={setRejected} disabled={lockedReadOnly} min={0} />
        </FormField>

        <FormField label="Quality check">
          <CheckPill
            value={qualityCheck}
            onChange={setQualityCheck}
            disabled={lockedReadOnly}
          />
        </FormField>

        {requiresLabel && (
          <FormField label="Label check" icon={<Tag size={12} />}>
            <CheckPill
              value={labelCheck}
              onChange={setLabelCheck}
              disabled={lockedReadOnly || (labelCheck !== 'pass' && (!labelsOn || qualityCheck !== 'pass'))}
            />
            {!isDone && (
              <LabelStatus
                job={qualityCheck === 'pass' ? checkedJob : labelJob}
                benchName={bench.name}
                qualityPassed={qualityCheck === 'pass' && passedQty > 0}
              />
            )}
          </FormField>
        )}
      </div>

      {!canSign && (
        <div
          style={{
            marginTop: 10,
            fontSize: 11,
            color: 'var(--color-warning)',
            fontWeight: 600,
          }}
        >
          Manager sign-off required to complete this PCR.
        </div>
      )}
    </div>
  );
}

// ─── Sub-bits ────────────────────────────────────────────────────────────────

/** Where the labels are, so the checker knows when the label check opens. */
function LabelStatus({
  job,
  benchName,
  qualityPassed,
}: {
  job: LabelJob | null;
  benchName: string;
  qualityPassed: boolean;
}) {
  let text: string;
  let tone: 'muted' | 'waiting' | 'done' = 'waiting';
  if (!qualityPassed) {
    const early = job ? stockPrinted(job) : 0;
    text = early > 0 ? `${early} already printed at ${benchName}` : `Labels print at ${benchName}`;
    tone = 'muted';
  } else if (!job) {
    text = `Sending to ${benchName}`;
  } else {
    const printed = stockPrinted(job);
    if (printed === 0) {
      text = `Waiting for ${benchName} to print ${job.qty}`;
    } else if (printed < job.qty) {
      text = `Recounted: ${job.qty - printed} more to print at ${benchName}`;
    } else {
      tone = 'done';
      text = `${job.qty} printed ${formatHHMM(lastPrint(job)!.at)}${printed > job.qty ? `, ${printed - job.qty} spare to bin` : ''}. Check them.`;
    }
  }
  const color =
    tone === 'done' ? 'var(--color-success)' : tone === 'waiting' ? 'var(--color-warning)' : 'var(--color-text-muted)';
  return (
    <span
      role="status"
      style={{
        fontSize: 11,
        fontWeight: 600,
        lineHeight: 1.35,
        color,
        display: 'inline-flex',
        alignItems: 'flex-start',
        gap: 6,
      }}
    >
      {tone !== 'muted' && (
        <span
          aria-hidden
          style={{
            width: 7,
            height: 7,
            borderRadius: 4,
            background: tone === 'waiting' ? '#B45309' : color,
            flexShrink: 0,
            marginTop: 4,
          }}
        />
      )}
      {text}
    </span>
  );
}

function FormField({
  label,
  icon,
  children,
}: {
  label: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      <span
        style={{
          fontSize: 9,
          fontWeight: 700,
          color: 'var(--color-text-muted)',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
        }}
      >
        {icon}
        {label}
      </span>
      {children}
    </label>
  );
}

function Stepper({
  value,
  onChange,
  disabled,
  min = 0,
}: {
  value: number;
  onChange: (v: number) => void;
  disabled?: boolean;
  min?: number;
}) {
  return (
    <QtyStepper
      size="default"
      disabled={disabled}
      canDecrement={value > min}
      onDecrement={() => onChange(Math.max(min, value - 1))}
      onIncrement={() => onChange(value + 1)}
      style={{ display: 'flex', width: '100%', height: 38 }}
    >
      <input
        type="number"
        value={value}
        disabled={disabled}
        onChange={e => onChange(Math.max(min, Number(e.target.value) || 0))}
        style={{
          flex: 1,
          minWidth: 0,
          width: '100%',
          textAlign: 'center',
          fontSize: 16,
          fontWeight: 700,
          fontVariantNumeric: 'tabular-nums',
          fontFamily: 'var(--font-primary)',
          border: 'none',
          background: 'transparent',
          outline: 'none',
          color: 'var(--color-text-primary)',
          padding: 0,
          margin: 0,
          appearance: 'textfield',
          MozAppearance: 'textfield',
        }}
      />
    </QtyStepper>
  );
}

/**
 * Single Pass check box — tablet-sized (28px box + 18px tick). Tick to
 * record a pass. To fail a batch, the manager bumps the Rejected
 * stepper up: when rejected ≥ made (all units lost) the parent treats
 * the card as a failure and routes it through the waste flow.
 */
function CheckPill({
  value,
  onChange,
  disabled,
}: {
  value: 'pass' | 'fail' | null;
  onChange: (v: 'pass' | null) => void;
  disabled?: boolean;
}) {
  return (
    <CheckBox
      checked={value === 'pass'}
      tone="success"
      label="Pass"
      onClick={() => !disabled && onChange(value === 'pass' ? null : 'pass')}
      disabled={disabled}
    />
  );
}

function CheckBox({
  checked,
  tone,
  label,
  onClick,
  disabled,
}: {
  checked: boolean;
  tone: 'success' | 'error';
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  const color = tone === 'success' ? 'var(--color-success)' : 'var(--color-error)';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      title={label}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        padding: '4px 8px 4px 4px',
        background: 'transparent',
        border: 'none',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.55 : 1,
        fontFamily: 'var(--font-primary)',
      }}
    >
      <span
        style={{
          width: 28,
          height: 28,
          borderRadius: 6,
          background: checked ? color : '#ffffff',
          border: `2px solid ${checked ? color : 'var(--color-border)'}`,
          color: '#ffffff',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          transition: 'background 0.12s, border-color 0.12s',
        }}
      >
        {checked && <Check size={18} strokeWidth={3.5} />}
      </span>
      <span
        style={{
          fontSize: 13,
          fontWeight: 700,
          color: checked ? color : 'var(--color-text-secondary)',
        }}
      >
        {label}
      </span>
    </button>
  );
}

function ModeChip({
  mode,
  runLabel,
  startTime,
}: {
  mode: ProductionMode;
  runLabel?: string;
  startTime: string;
}) {
  let label: string;
  switch (mode) {
    case 'run':
      label = runLabel ? `RUN · ${runLabel}` : 'RUN';
      break;
    case 'variable':
      label = 'VAR';
      break;
    case 'increment':
      label = `SEG · ${startTime}`;
      break;
  }
  return (
    <span
      title={`${mode} mode${runLabel ? ` · ${runLabel}` : ''}`}
      style={{
        padding: '3px 8px',
        borderRadius: 5,
        background: 'var(--color-bg-hover)',
        color: 'var(--color-text-secondary)',
        fontSize: 9,
        fontWeight: 700,
        letterSpacing: '0.04em',
        textTransform: 'uppercase',
        fontFamily: 'var(--font-primary)',
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </span>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span
      style={{
        padding: '3px 8px',
        borderRadius: 5,
        background: 'var(--color-badge-active-bg)',
        color: 'var(--color-text-secondary)',
        fontSize: 10,
        fontWeight: 700,
        fontFamily: 'var(--font-primary)',
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </span>
  );
}

// ─── Style helpers ──────────────────────────────────────────────────────────

function cardShell(dense: boolean): React.CSSProperties {
  return {
    borderRadius: 'var(--radius-card)',
    border: '1px solid var(--color-border-subtle)',
    background: '#ffffff',
    fontFamily: 'var(--font-primary)',
    boxShadow: dense ? 'none' : '0 1px 2px rgba(12,20,44,0.04)',
  };
}

function chevronBtn(): React.CSSProperties {
  return {
    width: 28,
    height: 28,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    border: '1px solid var(--color-border-subtle)',
    background: '#ffffff',
    cursor: 'pointer',
    color: 'var(--color-text-muted)',
  };
}

function btn(tone: 'error'): React.CSSProperties {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '8px 12px',
    borderRadius: 8,
    fontSize: 11,
    fontWeight: 700,
    fontFamily: 'var(--font-primary)',
    background: tone === 'error' ? 'var(--color-error)' : 'var(--color-accent-active)',
    color: '#ffffff',
    border: `1px solid ${tone === 'error' ? 'var(--color-error)' : 'var(--color-accent-active)'}`,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    textDecoration: 'none',
  };
}

function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return iso;
  }
}

// Re-export of motion helpers for the page wrapper to wrap cards in
// AnimatePresence transitions when they move between sections.
export { motion as PCRMotion, AnimatePresence as PCRAnimatePresence };
