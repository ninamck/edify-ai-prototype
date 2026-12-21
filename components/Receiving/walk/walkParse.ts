/**
 * What someone at the back door says, turned into what Edify does with it.
 * The same box takes typing, so "halloumi" on its own is a search.
 *
 * Rule-based on purpose: it has to work offline at a back door, and every
 * miss falls back to asking "Which one?" rather than guessing.
 */

export type WalkReason = 'missing' | 'short' | 'damaged' | 'quality' | 'short-life' | 'wrong' | 'temperature';

export type WalkLine = { id: string; name: string; label: string };

export type Parsed =
  | { kind: 'temp'; group: 'chilled' | 'frozen'; reading: number }
  | { kind: 'ok'; lineIds: string[] }
  | { kind: 'zone-ok' }
  | { kind: 'next' }
  | { kind: 'problem'; lineIds: string[]; reason: WalkReason; qty?: number; arrived?: number; comment?: string; whatCame?: string }
  | { kind: 'find'; lineIds: string[] }
  | { kind: 'unknown' };

const NUMBERS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, couple: 2,
};

const UNIT = '(?:cases?|bags?|packs?|boxes?|tubs?|trays?|bottles?|cans?|crates?|sleeves?|units?|loaves|loaf|pieces?|punnets?|tins?|jars?|kilos?|kg)';
const UNIT_RE = new RegExp(`^${UNIT}$`);

const REASONS: [WalkReason, RegExp][] = [
  ['short-life', /\b(use[- ]?by|short (date|dated|life|shelf life)|dated (today|tomorrow)|out of date|expir\w*)\b/],
  ['temperature', /\b(warm|not cold|temperature|defrosted|thawed)\b/],
  ['missing', /\b(no|missing|didn'?t come|not here|none|not arrived|isn'?t here|aren'?t here|never came|not there)\b/],
  ['short', /\b(only|short)\b/],
  ['quality', /\b(mou?ldy|mou?ld|bruised|rotten|off|slimy|brown|wilted|soggy|stale|poor|smells?|sour|gone bad|overripe|squishy)\b/],
  ['damaged', /\b(crack\w*|broken|split|crushed|leak\w*|smashed|dented|torn|damaged?|burst|squashed|ripped|open(ed)?)\b/],
];

const OK = /\b(good|fine|ok|okay|all there|all here|perfect|present|tick|looks? (good|fine|ok))\b/;
const NEXT = /^(yes|yep|yeah|yup|got it|got that|next|here|tick|check|fine|ok|okay|good)\b[\s.!]*$/;
const ZONE_OK = /^(all (here|there|good|fine|done)|everything('?s)? (here|there|fine|good)|that'?s (it|everything|all)|done|finished)\b/;

/** Words that carry no product and no description. */
const STOP = new Set([
  'the', 'a', 'an', 'of', 'is', 'are', 'was', 'were', 'it', 'its', "it's", 'and', 'we', 'they', 'got', 'have', 'has', 'had',
  'there', 'this', 'that', 'some', 'our', 'just', 'one', 'with', 'for', 'in', 'on', 'came', 'come', 'arrived', 'all', 'but',
  'case', 'cases', 'bag', 'bags', 'pack', 'packs', 'box', 'boxes', 'tray', 'trays', 'crate', 'crates', 'unit', 'units',
  'so', 'um', 'erm', 'uh', 'right', 'okay', 'ok', 'also', 'too', 'please', 'edify', 'hey', 'sent', 'send', 'us',
]);

/** Pure trigger words: they set the reason and say nothing BFL needs to read. */
const TRIGGERS = new Set(['no', 'missing', 'none', 'only', 'short', 'not', 'here', "didn't", 'didnt', 'never', "isn't", "aren't", 'instead', 'wrong']);

const stem = (w: string) => w.replace(/(oes|ses|xes|ches|shes)$/, (m) => m.slice(0, -2)).replace(/([^s])s$/, '$1').replace(/ie$/, 'y');
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9'%\s-]/g, ' ').split(/[\s-]+/).filter(Boolean);
const PACKAGING = /\b(bag|pouch|tray|cover|sleeve|lid|wrap|packaging|cup|pot|bowl|insert)s?\b/i;
/** Bag, tray, box: a unit when said about bread, a product when it's the packaging. They only break ties. */
const CONTAINER = new Set(['bag', 'tray', 'box', 'pack', 'case', 'crate', 'sleeve', 'pot', 'cup', 'lid']);

function tokenMatch(q: string, w: string) {
  if (q === w) return true;
  if (q.length >= 4 && w.startsWith(q)) return true;
  if (w.length >= 4 && q.startsWith(w)) return true;
  return false;
}

/** Lines the words could mean, best first. Ties stay ties, so the caller asks. */
export function matchLines(query: string[], lines: WalkLine[]): { ids: string[]; used: Set<string> } {
  const q = query.map(stem).filter((w) => w.length >= 3 || /^\d/.test(w));
  if (!q.length) return { ids: [], used: new Set() };
  const scored = lines.map((l) => {
    const lw = [...new Set([...words(l.name), ...words(l.label)].map(stem))];
    const hit = q.filter((t) => lw.some((w) => tokenMatch(t, w)));
    const real = hit.filter((t) => !CONTAINER.has(t)).length;
    const unmatched = words(l.label).map(stem).filter((w) => !q.some((t) => tokenMatch(t, w))).length;
    return { l, hit, score: real ? real + (hit.length - real) / 2 : 0, unmatched };
  }).filter((s) => s.score > 0);
  if (!scored.length) return { ids: [], used: new Set() };
  const best = Math.max(...scored.map((s) => s.score));
  let top = scored.filter((s) => s.score === best);
  if (top.length > 1) {
    const food = top.filter((s) => !PACKAGING.test(s.l.name));
    if (food.length) top = food;
  }
  // "Croissant plain" is the plain croissant, not "Croissant plain, BFL alternative": a name said in full wins.
  if (top.length > 1) {
    const whole = top.filter((s) => s.unmatched === 0);
    if (whole.length === 1) top = whole;
  }
  const used = new Set(top.flatMap((s) => s.hit));
  return { ids: top.map((s) => s.l.id), used };
}

const toNumber = (w: string): number | undefined => (/^\d+$/.test(w) ? Number(w) : NUMBERS[w]);

export function parseUtterance(text: string, lines: WalkLine[], opts: { current?: string } = {}): Parsed {
  const t = text.toLowerCase().trim().replace(/[“”"]/g, '').replace(/\s+/g, ' ');
  if (!t) return { kind: 'unknown' };

  const temp = t.match(/\b(chilled|fridge|frozen|freezer|probe)\b\D*?(minus\s+|-)?(\d+(?:\.\d+)?|[a-z]+)\s*(degrees|°|c\b)/)
    ?? t.match(/\b(chilled|fridge|frozen|freezer)\b\s*(?:is|at|reads|reading)?\s*(minus\s+|-)?(\d+(?:\.\d+)?)\b/);
  if (temp) {
    const n = toNumber(temp[3]) ?? Number(temp[3]);
    if (!Number.isNaN(n)) return { kind: 'temp', group: /frozen|freezer/.test(temp[1]) ? 'frozen' : 'chilled', reading: temp[2] ? -n : n };
  }

  if (NEXT.test(t)) return { kind: 'next' };
  if (ZONE_OK.test(t)) return { kind: 'zone-ok' };

  let body = t;
  let whatCame: string | undefined;
  let reason: WalkReason | undefined;
  const instead = body.match(/^(?:(?:we|they)\s+)?(?:got|sent|sent us|came with|it'?s)?\s*(.+?)\s+instead of\s+(?:the\s+)?(.+)$/);
  if (instead) {
    whatCame = instead[1].replace(/^(the|some|a|an)\s+/, '').trim();
    body = instead[2];
    reason = 'wrong';
  } else if (/\bwrong\b/.test(body)) reason = 'wrong';

  let arrived: number | undefined;
  let qty: number | undefined;
  const tokens = words(body);
  const consumed = new Set<number>();

  const only = body.match(/\bonly (?:got )?(\w+)/);
  if (only && toNumber(only[1]) !== undefined) {
    arrived = toNumber(only[1]);
    reason = reason ?? 'short';
    const i = tokens.indexOf(only[1]);
    if (i >= 0) consumed.add(i);
  }

  tokens.forEach((w, i) => {
    if (consumed.size && arrived !== undefined && consumed.has(i)) return;
    const n = toNumber(w);
    const isArticle = (w === 'a' || w === 'an') && UNIT_RE.test(tokens[i + 1] ?? '');
    if ((n !== undefined || isArticle) && qty === undefined && arrived === undefined) {
      qty = n ?? 1;
      consumed.add(i);
    }
  });

  if (!reason) reason = REASONS.find(([, re]) => re.test(body))?.[0];
  // "One missing" or "two short" is a short count; "missing" alone is the whole line.
  if (reason === 'missing' && qty !== undefined) reason = 'short';

  const reasonWords = new Set<string>();
  if (reason) {
    const re = REASONS.find(([r]) => r === reason)?.[1];
    tokens.forEach((w) => { if (re?.test(w)) reasonWords.add(w); });
  }

  const productWords = tokens.filter((w, i) => !consumed.has(i) && (!STOP.has(w) || CONTAINER.has(stem(w))) && !TRIGGERS.has(w) && !reasonWords.has(w) && !OK.test(w) && toNumber(w) === undefined);
  const { ids, used } = matchLines(productWords, lines);

  const commentWords = tokens.filter((w, i) => !consumed.has(i) && !STOP.has(w) && !TRIGGERS.has(w) && toNumber(w) === undefined && !used.has(stem(w)) && !UNIT_RE.test(w));
  const comment = (reason === 'damaged' || reason === 'quality') && commentWords.length
    ? tokens.filter((w, i) => !consumed.has(i) && !used.has(stem(w)) && !TRIGGERS.has(w) && !['the', 'a', 'an', 'of', 'and', 'one', 'case', 'cases', 'is', 'are', 'was', 'it', 'its', 'got', 'we', 'they', 'so', 'but'].includes(w) && toNumber(w) === undefined).join(' ')
    : undefined;

  if (reason) {
    const lineIds = ids.length ? ids : opts.current ? [opts.current] : [];
    return { kind: 'problem', lineIds, reason, qty, arrived, comment: comment || undefined, whatCame };
  }
  if (ids.length && OK.test(t)) return { kind: 'ok', lineIds: ids };
  if (OK.test(t)) return opts.current ? { kind: 'next' } : { kind: 'zone-ok' };
  if (ids.length) return { kind: 'find', lineIds: ids };
  return { kind: 'unknown' };
}
