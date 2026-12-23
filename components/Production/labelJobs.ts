'use client';

import { readPretState, usePretState, writePretState } from '@/components/Pret/pretStore';
import type { RecipeId } from './fixtures';

/**
 * Food and allergy labels. Completing a recipe in the bench stepper queues
 * a job for what the bench made, so it can print straight away. When PCR
 * passes quality, the job takes the passed count: made minus rejected. Labels
 * already printed for rejected units become spares to bin. A batch passed in
 * PCR that nobody completed in the stepper queues its own job. The checker
 * can't tick the label check until the bench has printed.
 */

export type LabelPrint = {
  qty: number;
  at: string;
  /** Replaces labels that couldn't be used, so it doesn't count towards the batch. */
  reprint?: boolean;
};

export type LabelQuality = {
  /** The PCR batch that passed. */
  batchId: string;
  passed: number;
  at: string;
  by: string;
};

export type LabelJob = {
  id: string;
  siteId: string;
  benchId: string;
  benchName: string;
  recipeId: RecipeId;
  recipeName: string;
  /** What the bench made. */
  made: number;
  /** Units to label: what the bench made, then what passed quality once PCR has checked. */
  qty: number;
  madeAt: string;
  quality?: LabelQuality;
  prints: LabelPrint[];
};

const KEY = 'label-jobs-v2';
const NONE: LabelJob[] = [];

export function useLabelJobs() {
  return usePretState<LabelJob[]>(KEY, NONE);
}

function update(fn: (jobs: LabelJob[]) => LabelJob[]) {
  writePretState(KEY, fn(readPretState<LabelJob[]>(KEY, NONE)));
}

export function printedQty(job: LabelJob): number {
  return job.prints.reduce((sum, p) => sum + p.qty, 0);
}

/** Labels meant for product, leaving out reprints that replace spoilt ones. */
export function stockPrinted(job: LabelJob): number {
  return job.prints.reduce((sum, p) => sum + (p.reprint ? 0 : p.qty), 0);
}

/** At least one label printed for every unit still to label. */
export function labelsReady(job: LabelJob | null): boolean {
  return !!job && job.qty > 0 && stockPrinted(job) >= job.qty;
}

/** The print that completed the job, for "printed at" times. */
export function lastPrint(job: LabelJob): LabelPrint | null {
  return [...job.prints].reverse().find(p => !p.reprint) ?? null;
}

type BatchRef = { batchId: string; siteId: string; benchId: string; recipeId: RecipeId };

/** The job PCR passed for this batch, else the bench's oldest unchecked job for the same recipe. */
export function labelJobForBatch(jobs: LabelJob[], ref: BatchRef): LabelJob | null {
  return (
    jobs.find(j => j.quality?.batchId === ref.batchId) ??
    jobs
      .filter(j => !j.quality && j.siteId === ref.siteId && j.benchId === ref.benchId && j.recipeId === ref.recipeId)
      .sort((a, b) => a.madeAt.localeCompare(b.madeAt))[0] ??
    null
  );
}

/** The bench completed a recipe in the stepper. Completing it again keeps the job. */
export function queueMadeLabelJob(job: Omit<LabelJob, 'qty' | 'madeAt' | 'quality' | 'prints'>) {
  update(jobs =>
    jobs.some(j => j.id === job.id)
      ? jobs
      : [...jobs, { ...job, qty: job.made, madeAt: new Date().toISOString(), prints: [] }],
  );
}

/** Quality passed, or the checker changed the count after passing. */
export function passLabelQuality(
  ref: BatchRef & Omit<LabelJob, 'id' | 'siteId' | 'benchId' | 'recipeId' | 'made' | 'qty' | 'madeAt' | 'quality' | 'prints'>,
  passed: number,
  by: string,
) {
  update(jobs => {
    const at = new Date().toISOString();
    const job = labelJobForBatch(jobs, ref);
    if (!job) {
      const { batchId, siteId, benchId, recipeId, benchName, recipeName } = ref;
      return [
        ...jobs,
        {
          id: batchId,
          siteId,
          benchId,
          benchName,
          recipeId,
          recipeName,
          made: passed,
          qty: passed,
          madeAt: at,
          quality: { batchId, passed, at, by },
          prints: [],
        },
      ];
    }
    if (job.quality?.passed === passed) return jobs;
    return jobs.map(j =>
      j.id === job.id
        ? { ...j, qty: passed, quality: { batchId: ref.batchId, passed, at: j.quality?.at ?? at, by: j.quality?.by ?? by } }
        : j,
    );
  });
}

/**
 * Quality unticked. A job the bench started goes back to what it made;
 * one PCR started is dropped unless labels have already printed.
 */
export function withdrawLabelQuality(batchId: string) {
  update(jobs =>
    jobs.flatMap(j => {
      if (j.quality?.batchId !== batchId) return [j];
      if (j.id === batchId && j.prints.length === 0) return [];
      return [{ ...j, quality: undefined, qty: j.made }];
    }),
  );
}

export function recordLabelPrint(id: string, qty: number, reprint = false) {
  const at = new Date().toISOString();
  update(jobs =>
    jobs.map(j =>
      j.id === id ? { ...j, prints: [...j.prints, { qty, at, ...(reprint ? { reprint } : {}) }] } : j,
    ),
  );
}

export function formatHHMM(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}
