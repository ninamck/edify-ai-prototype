'use client';

import { readPretState, usePretState, writePretState } from '@/components/Pret/pretStore';
import type { RecipeId } from './fixtures';

/**
 * Food and allergy labels. Passing the quality check in PCR queues a job;
 * whoever labels prints it from the bench stepper and confirms the labels
 * are on; only then can the checker tick the label check. The checker and
 * the labeller are different people, so the job is the handover.
 */

export type LabelPrint = {
  qty: number;
  at: string;
  /** Replaces labels that couldn't be used, so it doesn't count towards the batch. */
  reprint?: boolean;
};

export type LabelJob = {
  /** The PCR batch id. One job per batch. */
  id: string;
  siteId: string;
  benchId: string;
  benchName: string;
  recipeId: RecipeId;
  recipeName: string;
  /** Units that passed quality: made minus rejected. */
  qty: number;
  passedAt: string;
  passedBy: string;
  prints: LabelPrint[];
  appliedAt: string | null;
  /** The bench chose "Later" on the arrival card. */
  parked: boolean;
};

const KEY = 'label-jobs';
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

/** Labels on, and at least one for every unit that passed. */
export function labelsReady(job: LabelJob | null): boolean {
  return !!job?.appliedAt && stockPrinted(job) >= job.qty;
}

export function firstPrint(job: LabelJob): LabelPrint | null {
  return job.prints[0] ?? null;
}

/** Queue or refresh a job. A job that has printed keeps its prints. */
export function queueLabelJob(
  job: Omit<LabelJob, 'prints' | 'appliedAt' | 'parked'>,
) {
  update(jobs => {
    const existing = jobs.find(j => j.id === job.id);
    if (!existing) return [...jobs, { ...job, prints: [], appliedAt: null, parked: false }];
    if (existing.qty === job.qty) return jobs;
    // A recount sends the job back to the bench to print the difference or bin the spares.
    return jobs.map(j => (j.id === job.id ? { ...j, qty: job.qty, appliedAt: null, parked: false } : j));
  });
}

/** Quality unticked: drop the job unless labels have already printed. */
export function withdrawLabelJob(id: string) {
  update(jobs => jobs.filter(j => j.id !== id || j.prints.length > 0));
}

export function recordLabelPrint(id: string, qty: number, reprint = false) {
  const at = new Date().toISOString();
  update(jobs =>
    jobs.map(j =>
      j.id === id ? { ...j, parked: false, prints: [...j.prints, { qty, at, ...(reprint ? { reprint } : {}) }] } : j,
    ),
  );
}

export function markLabelsOn(id: string) {
  const at = new Date().toISOString();
  update(jobs => jobs.map(j => (j.id === id ? { ...j, appliedAt: at, parked: false } : j)));
}

export function parkLabelJob(id: string) {
  update(jobs => jobs.map(j => (j.id === id ? { ...j, parked: true } : j)));
}

export function formatHHMM(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}
