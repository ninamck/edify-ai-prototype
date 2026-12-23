import { RECIPES, bflProducts, recallShopOptions } from './recallStore';
import type { RecallDraft } from './RecallDesk';

/**
 * "Start a recall of Coronation Mayo batch L2304, ref RC-26-118, every site,
 * because it may contain mustard" in Command Centre: what Leah typed, read
 * into the recall form. Anything not said stays empty for her to fill in.
 */

const START = /^\s*(?:\/recall\b|(?:please\s+)?(?:start|raise|send|issue|create|make)\s+(?:a\s+|the\s+|an?\s+urgent\s+)?recall\b|recall\b)\s*(?:of|for|on)?\s*/i;

export const isRecall = (text: string) => START.test(text);

const localIso = (d: Date) => d.toLocaleDateString('en-CA');
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9& ]/g, ' ').split(/\s+/).filter((w) => w.length >= 3);

function dateOfUseBy(text: string, now: Date): string | undefined {
  const said = /\buse[- ]?by(?:\s+date)?\s+(?:of\s+)?([^,.]+?)(?=\s*(?:[,.]|\b(?:because|to|for|from|ref|reference|batch|and)\b|$))/i.exec(text)?.[1]?.trim();
  if (!said) return undefined;
  if (/^today$/i.test(said)) return localIso(now);
  if (/^tomorrow$/i.test(said)) return localIso(new Date(now.getTime() + 86_400_000));
  if (/^\d{4}-\d{2}-\d{2}$/.test(said)) return said;
  const d = new Date(/\d{4}/.test(said) ? said : `${said} ${now.getFullYear()}`);
  return Number.isNaN(d.getTime()) ? undefined : localIso(d);
}

/** The BFL product named, by the share of its name's words Leah used. */
function productOf(text: string, now: Date): string | undefined {
  const said = new Set(words(text));
  const scored = bflProducts(now)
    .map((p) => {
      const name = words(p.name.replace(/\s*\(.*\)$/, ''));
      const hit = name.filter((w) => said.has(w)).length;
      return { id: p.productId, hit, share: name.length ? hit / name.length : 0 };
    })
    .filter((s) => s.hit > 0)
    .sort((a, b) => b.share - a.share || b.hit - a.hit);
  const best = scored[0];
  if (!best) return undefined;
  const tied = scored.filter((s) => s.share === best.share && s.hit === best.hit).length > 1;
  return !tied && (best.share >= 0.5 || scored.length === 1) ? best.id : undefined;
}

export function parseRecall(text: string, now: Date): RecallDraft {
  const t = text.replace(START, ' ');
  const lower = t.toLowerCase();
  const why = /\b(?:because|as)\s+(.+)$/i.exec(t)?.[1]?.trim();
  const named = why ? t.slice(0, t.toLowerCase().lastIndexOf(why.toLowerCase())) : t;
  const sites = recallShopOptions(now).filter((o) => o.group === 'Sites');
  const everySite = /\b(?:every|all)\s+(?:the\s+)?(?:sites?|shops?)\b|\bestate\b/i.test(named);
  const siteKeys = everySite ? ['all'] : sites.filter((o) => o.key !== 'all' && lower.includes(o.label.replace(/^Pret\s+/i, '').toLowerCase())).map((o) => o.key);
  const recipes = RECIPES.filter((r) => lower.includes(r.name.toLowerCase())).map((r) => r.name);
  const unnamed = recipes.reduce((s, r) => s.replace(new RegExp(r.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), ' '), named);
  return {
    productId: productOf(unnamed.replace(/\b(?:batch|ref|reference|use[- ]?by)\b\s*\S+/gi, ' '), now),
    batch: /\bbatch(?:\s+code)?\s+([A-Z0-9][A-Z0-9-]*)/i.exec(t)?.[1]?.toUpperCase(),
    useBy: dateOfUseBy(t, now),
    ref: (/\b(RC-\d{2}-\d{3,})\b/i.exec(t) ?? /\bref(?:erence)?\s+([A-Z0-9][A-Z0-9-]*)/i.exec(t))?.[1]?.toUpperCase(),
    why: why ? `${why[0].toUpperCase()}${why.slice(1).replace(/[.\s]*$/, '.')}` : undefined,
    recipes: recipes.length ? recipes : undefined,
    siteKeys: siteKeys.length ? siteKeys : undefined,
    foodAction: /\b(?:repack|relabel)/i.test(named) ? 'repack' : undefined,
    packagingAction: /\bcollect/i.test(named) ? 'collect' : undefined,
  };
}

/** What Edify says above the form: what it read, then what's still needed. */
export function introForRecall(d: RecallDraft, productName?: string): string {
  const what = [productName, ...(d.recipes ?? [])].filter(Boolean).join(' and ');
  const lot = [d.batch && `batch ${d.batch}`, d.useBy && `use-by ${new Date(`${d.useBy}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`].filter(Boolean).join(', ');
  const missing = [
    !what && 'what’s recalled',
    !lot && 'the batch code or use-by date',
    !d.ref && 'the recall reference',
    !d.siteKeys && 'the sites',
  ].filter(Boolean) as string[];
  const read = what ? `Here’s the recall as I’ve read it: ${what}${lot ? `, ${lot}` : ''}.` : 'Here’s a recall to fill in.';
  const list = missing.length > 1 ? `${missing.slice(0, -1).join(', ')} and ${missing.at(-1)}` : missing[0];
  return missing.length ? `${read} Add ${list}, check the steps, then send it.` : `${read} Check the steps, then send it.`;
}
