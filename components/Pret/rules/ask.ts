import {
  AREAS, EFFECTS, SHOPS, TRIGGERS, appliesTo, overlaps, todayIso, whereLabel,
  type Area, type CatalogueEntry, type Effect, type EdifyLevel, type ShopType, type Trigger, type Where,
} from './catalogue';

/**
 * Turns "Station shops need a second person on every delivery" into a draft rule built from
 * the shared triggers and effects, or answers "what are my rules?". Demo-grade keyword matching:
 * in the product a language model fills the same structure, and Edify only ever runs the structure.
 */

export type Draft = Omit<CatalogueEntry, 'id' | 'setBy' | 'reqs' | 'firedLastWeek'>;

export type AskResult =
  | { kind: 'draft'; draft: Draft }
  | { kind: 'answer'; title: string; summary: string; entries: CatalogueEntry[] }
  | { kind: 'unclear'; reply: string };

export const RULE_EXAMPLES = [
  'Ask for a reason when an order changes by more than 50%',
  'Damaged milk worth over £5 needs a photo',
  'Station shops need a second person on every delivery',
  'What applies at King’s Cross when closing the day?',
];

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function fromDate(t: string, now: Date): string {
  const day = WEEKDAYS.findIndex(d => new RegExp(`from (next )?${d}`).test(t));
  const d = new Date(now);
  if (day >= 0) {
    do d.setDate(d.getDate() + 1); while (d.getDay() !== day);
    return todayIso(d);
  }
  const m = /from (\d{1,2})(?:st|nd|rd|th)? ([a-z]{3})/.exec(t);
  if (m && MONTHS.includes(m[2])) {
    const on = new Date(now.getFullYear(), MONTHS.indexOf(m[2]), Number(m[1]));
    if (on <= now) on.setFullYear(on.getFullYear() + 1);
    return todayIso(on);
  }
  d.setDate(d.getDate() + 1);
  return todayIso(d);
}

function whereOf(t: string): Where {
  const ids = SHOPS.filter(s => {
    const n = s.name.toLowerCase().replace(/^pret /, '');
    return t.includes(n) || t.includes(n.replace(/[’']/g, '')) || t.includes(n.split(' ')[0]);
  }).map(s => s.id);
  if (ids.length) return { kind: 'shops', ids };
  const types: ShopType[] = [];
  if (/airport/.test(t)) types.push('airport');
  if (/station/.test(t)) types.push('station');
  if (/high street/.test(t)) types.push('high-street');
  if (/\bhubs?\b/.test(t)) types.push('hub');
  return types.length ? { kind: 'types', types } : { kind: 'all' };
}

function areaOf(t: string): Area | undefined {
  if (/\bcash|\btills?\b|\bsafes?\b|float|spot check|banking|clos(e|ing) the day/.test(t)) return 'cash';
  if (/transfer/.test(t)) return 'transfers';
  if (/deliver|receiv|claim|credit|damaged|short.life|photo/.test(t)) return 'deliveries';
  if (/forecast/.test(t)) return 'forecast';
  if (/\border|suggest|cut.?off/.test(t)) return 'ordering';
  if (/count|stock|variance|recall|month end/.test(t)) return 'counting';
  return undefined;
}

function triggerOf(area: Area, t: string): Trigger {
  switch (area) {
    case 'cash':
      if (/safe/.test(t) && /limit|over|holds/.test(t)) return 'safe-over-limit';
      if (/clos/.test(t)) return 'cash-close-started';
      if (/no.sale|drawer|refund|void/.test(t)) return 'till-pattern';
      return 'cash-count-saved';
    case 'deliveries':
      if (/days? (old|open)|open for|ageing|aging/.test(t)) return 'claim-ageing';
      if (/send|submit/.test(t) && /claim/.test(t)) return 'claim-submitted';
      if (/every delivery|check (it|the delivery)|second person|someone else/.test(t)) return 'delivery-confirmed';
      return 'delivery-line-different';
    case 'ordering':
      if (/cut.?off/.test(t) && /submit|send/.test(t)) return 'order-cutoff';
      if (/fail/.test(t)) return 'order-send-failed';
      if (/before cut.?off|remind/.test(t)) return 'order-due';
      return 'order-line-changed';
    case 'counting':
      if (/recall/.test(t)) return 'recall-issued';
      if (/overdue|late count/.test(t)) return 'count-overdue';
      if (/month end|period/.test(t)) return 'period-closed';
      if (/correct/.test(t)) return 'correction-made';
      if (/looks wrong|negative|sold after/.test(t)) return 'stock-looks-wrong';
      return 'count-saved';
    case 'transfers':
      return 'transfer-sent';
    default:
      return 'forecast-changed';
  }
}

function effectOf(t: string): { effect: Effect; detail?: string; level?: EdifyLevel } | undefined {
  if (/photo/.test(t)) return { effect: 'ask-reason', detail: 'A photo' };
  if (/temperature|reading/.test(t)) return { effect: 'ask-reason', detail: 'A reading' };
  if (/second person|someone else|another person|two people/.test(t)) return { effect: 'second-person' };
  if (/approv/.test(t)) return { effect: 'approval', detail: /area manager|\bops\b/.test(t) ? 'Ops' : 'Shop manager' };
  if (/block|stop|can.?t|cannot|not allowed/.test(t)) return { effect: 'block' };
  if (/reason|explain/.test(t)) return { effect: 'ask-reason', detail: 'A reason' };
  if (/notify|tell|alert|let .* know|email|message/.test(t)) {
    const who = /ruth|cash office/.test(t) ? 'Cash office' : /leah|supply chain/.test(t) ? 'Supply chain team' : 'Support Centre';
    return { effect: 'notify', detail: who };
  }
  if (/task|remind|ask the shop to/.test(t)) return { effect: 'task' };
  if (/edify (submits?|sends?|does|orders?)|automatically/.test(t)) return { effect: 'edify', detail: 'Do it automatically', level: 'acts-unless-stopped' };
  if (/warn|flag/.test(t)) return { effect: 'warn' };
  return undefined;
}

function conditionOf(area: Area, t: string): string | undefined {
  const parts: string[] = [];
  const reasons = ['damaged', 'quality', 'short life'].filter(r => t.includes(r) || t.includes(r.replace(' ', '-')));
  if (reasons.length) parts.push(`The reason is ${reasons.join(' or ')}`);
  const groups = [['milk', 'the item is dairy'], ['dairy', 'the item is dairy'], ['chilled', 'the item is chilled'], ['frozen', 'the item is frozen'], ['fresh', 'the item is fresh'], ['bread', 'the item is bread']]
    .filter(([w]) => new RegExp(`\\b${w}\\b`).test(t)).map(([, p]) => p);
  if (groups.length) parts.push([...new Set(groups)].join(' or '));
  const pct = /(\d+)\s*%/.exec(t);
  const amt = /£\s?(\d[\d,]*)/.exec(t);
  if (pct) parts.push(area === 'ordering' ? `the new quantity differs from Edify’s suggestion by more than ${pct[1]}%` : `it is more than ${pct[1]}% out`);
  if (amt) {
    const v = `£${amt[1]}`;
    parts.push(area === 'deliveries' ? `the line is worth over ${v}` : area === 'cash' && /safe/.test(t) ? `the safe holds over ${v}` : `it is more than ${v} out`);
  }
  const days = /(\d+)\s*days?/.exec(t);
  if (days && area === 'deliveries') parts.push(`the claim is open for ${days[1]} days`);
  if (!parts.length) return undefined;
  const s = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0];
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function effectPhrase(e: { effect: Effect; detail?: string }): string {
  switch (e.effect) {
    case 'ask-reason': return e.detail === 'A photo' ? 'ask for a photo' : e.detail === 'A reading' ? 'ask for a reading' : 'ask for a reason';
    case 'second-person': return 'ask a second person to check it';
    case 'approval': return `it needs approval from ${e.detail === 'Ops' ? 'Ops' : 'the shop manager'}`;
    case 'block': return 'block it';
    case 'task': return 'create a task for the shop';
    case 'notify': return `notify the ${e.detail?.toLowerCase() ?? 'Support Centre'}`;
    case 'edify': return 'Edify does it automatically';
    default: return 'warn';
  }
}

export function sentenceFor(d: Pick<Draft, 'when' | 'if' | 'then' | 'where'>): string {
  const when = d.when ? TRIGGERS[d.when].label.toLowerCase() : '';
  const cond = d.if ? ` and ${d.if.charAt(0).toLowerCase()}${d.if.slice(1)}` : '';
  const then = (d.then ?? []).map(effectPhrase).join(' and ');
  return `When ${when}${cond}, ${then}.`;
}

export function askRules(text: string, catalogue: CatalogueEntry[], now = new Date()): AskResult {
  const t = text.toLowerCase().replace(/[’]/g, "'").trim();
  if (!t) return { kind: 'unclear', reply: 'Tell me the rule you want, or ask what rules apply somewhere.' };

  if (/^(what|which|show|list|how many)\b|\?$/.test(t)) {
    const where = whereOf(t);
    const shop = where.kind === 'shops' ? where.ids[0] : undefined;
    const area = areaOf(t);
    const entries = catalogue.filter(e => (!area || e.area === area) && (!shop || appliesTo(e.where, shop)) && (where.kind !== 'types' || overlaps(e.where, where)));
    const rules = entries.filter(e => e.kind === 'rule');
    const fired = rules.reduce((n, e) => n + (e.firedLastWeek ?? 0), 0);
    const busiest = [...rules].sort((a, b) => (b.firedLastWeek ?? 0) - (a.firedLastWeek ?? 0))[0];
    const place = shop ? ` at ${SHOPS.find(s => s.id === shop)?.name}` : where.kind === 'types' ? ` for ${whereLabel(where).toLowerCase()}` : '';
    const topic = area ? ` in ${AREAS.find(a => a.id === area)?.label.toLowerCase()}` : '';
    return {
      kind: 'answer',
      title: `What applies${place}${topic}`,
      summary: `${rules.length} ${rules.length === 1 ? 'rule' : 'rules'}, ${entries.length - rules.length} values and schedules. Last week the rules fired ${fired} times${busiest && (busiest.firedLastWeek ?? 0) > 0 ? `, most often "${busiest.sentence}" (${busiest.firedLastWeek})` : ''}.`,
      entries,
    };
  }

  const area = areaOf(t);
  const effect = effectOf(t);
  if (!area) return { kind: 'unclear', reply: 'Which part of the day is this about: forecast, ordering, counting, deliveries, transfers or cash?' };
  if (!effect) {
    return { kind: 'unclear', reply: `What should happen? I can ${Object.values(EFFECTS).map(e => e.toLowerCase()).join(', ')}.` };
  }
  const draft: Draft = {
    area,
    kind: 'rule',
    when: triggerOf(area, t),
    if: conditionOf(area, t),
    then: [effect],
    where: whereOf(t),
    from: fromDate(t, now),
    sentence: '',
  };
  draft.sentence = sentenceFor(draft);
  return { kind: 'draft', draft };
}

/** Existing rules on the same trigger for any of the same shops. */
export function similarTo(draft: Draft, catalogue: CatalogueEntry[]): CatalogueEntry[] {
  return catalogue.filter(e => e.kind === 'rule' && e.when === draft.when && overlaps(e.where, draft.where));
}

/** An existing rule that already does this, unconditionally, at every shop the draft covers. */
export function coveredBy(draft: Draft, catalogue: CatalogueEntry[]): CatalogueEntry | undefined {
  const effect = draft.then?.[0]?.effect;
  return similarTo(draft, catalogue).find(
    e => !e.if && !draft.if && e.then?.some(x => x.effect === effect) && SHOPS.every(s => !appliesTo(draft.where, s.id) || appliesTo(e.where, s.id)),
  );
}

/** Demo figure standing in for replaying the rule over the last four weeks of the Edify record. */
export function impactFor(draft: Draft): { fired: number; perShopWeek: number; busiest: string } {
  let h = 0;
  for (const c of draft.sentence) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const shops = SHOPS.filter(s => appliesTo(draft.where, s.id));
  const fired = Math.max(3, Math.round(((12 + (h % 280)) * shops.length) / SHOPS.length));
  return {
    fired,
    perShopWeek: Math.max(1, Math.round(fired / Math.max(1, shops.length) / 4)),
    busiest: shops[h % Math.max(1, shops.length)]?.name ?? 'every shop',
  };
}
