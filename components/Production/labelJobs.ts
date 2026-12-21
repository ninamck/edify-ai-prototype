'use client';

import { readPretState, usePretState, writePretState } from '@/components/Pret/pretStore';
import {
  PRET_INGREDIENT_USAGE,
  PRET_INGREDIENTS,
  getRecipe,
  type RecipeId,
} from './fixtures';

/**
 * Food and allergy labels. Passing the quality check in PCR queues a job;
 * whoever labels prints it from the bench stepper and confirms the labels
 * are on; only then can the checker tick the label check. The checker and
 * the labeller are different people, so the job is the handover.
 */

export type LabelPrint = {
  qty: number;
  at: string;
  /** Required for a reprint, so spare allergen labels can be accounted for. */
  reason?: string;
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
  return job.prints.reduce((sum, p) => sum + (p.reason ? 0 : p.qty), 0);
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

export function recordLabelPrint(id: string, qty: number, reason?: string) {
  const at = new Date().toISOString();
  update(jobs =>
    jobs.map(j =>
      j.id === id ? { ...j, parked: false, prints: [...j.prints, { qty, at, ...(reason ? { reason } : {}) }] } : j,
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

// ─── Label content ──────────────────────────────────────────────────────────
// Sample data: production recipes in the prototype carry no allergens or
// nutrition, so allergens are matched from ingredient names and calories
// are made up per recipe.

const ALLERGEN_WORDS: Array<[RegExp, string]> = [
  [/flour|bread|baguette|croissant|wrap|tortilla|brioche|pastry|bun|bagel|roll|focaccia|sourdough|crouton|pasta/i, 'Wheat (gluten)'],
  [/butter|milk|cheese|cheddar|mozzarella|halloumi|feta|cream|yoghurt|yogurt|parmesan|brie/i, 'Milk'],
  [/egg|mayo|mayonnaise|aioli/i, 'Egg'],
  [/mustard/i, 'Mustard'],
  [/sesame|tahini|hummus|houmous/i, 'Sesame'],
  [/salmon|tuna|anchovy|fish/i, 'Fish'],
  [/prawn|crab|lobster/i, 'Crustaceans'],
  [/almond|walnut|cashew|hazelnut|pecan|pistachio|pesto/i, 'Nuts'],
  [/peanut/i, 'Peanuts'],
  [/soy|soya|tofu|edamame/i, 'Soya'],
  [/celery/i, 'Celery'],
];

export type LabelIngredient = { name: string; allergen: string | null };

export function labelIngredients(recipeId: RecipeId): LabelIngredient[] {
  const recipe = getRecipe(recipeId);
  const ids = new Set<RecipeId>([recipeId, ...(recipe?.subRecipes ?? []).map(s => s.recipeId)]);
  const seen = new Set<string>();
  const out: LabelIngredient[] = [];
  for (const usage of PRET_INGREDIENT_USAGE) {
    if (!ids.has(usage.recipeId) || seen.has(usage.ingredientId)) continue;
    const ingredient = PRET_INGREDIENTS.find(i => i.id === usage.ingredientId);
    if (!ingredient) continue;
    seen.add(usage.ingredientId);
    const hit = ALLERGEN_WORDS.find(([re]) => re.test(ingredient.name));
    out.push({ name: ingredient.name, allergen: hit ? hit[1] : null });
  }
  if (out.length === 0 && recipe) {
    const hit = ALLERGEN_WORDS.find(([re]) => re.test(recipe.name));
    out.push({ name: recipe.name, allergen: hit ? hit[1] : null });
  }
  return out;
}

export function labelKcal(recipeId: RecipeId): number {
  const category = getRecipe(recipeId)?.category;
  const base = category === 'Bakery' ? 280 : category === 'Salad' ? 320 : category === 'Snack' ? 190 : category === 'Beverage' ? 140 : 430;
  let hash = 0;
  for (const ch of recipeId) hash = (hash * 31 + ch.charCodeAt(0)) % 997;
  return base + (hash % 12) * 10;
}

/** Use-by from the time the labels print, using the recipe's shelf life. */
export function labelUseBy(recipeId: RecipeId, printedAt: Date): string {
  const minutes = getRecipe(recipeId)?.shelfLifeMinutes;
  if (minutes == null) return 'End of day';
  const d = new Date(printedAt.getTime() + minutes * 60_000);
  const sameDay = d.toDateString() === printedAt.toDateString();
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return sameDay ? `Today ${time}` : `${d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} ${time}`;
}
