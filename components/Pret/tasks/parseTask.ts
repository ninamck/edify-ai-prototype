/**
 * Reads "send a task to Priya, Jo and Marta: check the fridge seals by 3pm"
 * into who, what and when. Anything missing is asked for in the chat.
 */

import type { ChecklistQuestion, EdifyActionKind, ResponseType } from '@/app/checklists/types';
import { findTemplateById } from '@/app/checklists/templatesStore';
import { PRET_TEMPLATES } from '@/app/checklists/pretFixtures';
import type { Recipient, TaskSchedule, TaskTime } from './taskStore';
import { dueFor, dueLabelOf, everyLabel, resolveDeliveries, timeLabel } from './taskStore';
import { TASK_SHOPS, TEAM, firstName, shopName } from './teams';

export type TaskAsk = {
  recipients: Recipient[];
  /** Names we couldn't place, or people outside the sender's shop. */
  notes: string[];
  title?: string;
  steps: ChecklistQuestion[];
  templateId?: string;
  part: 'whole' | 'section' | 'step' | 'new';
  partLabel?: string;
  /** ISO. */
  dueAt?: string;
  dueText?: string;
  repeat?: { every: TaskSchedule['every']; time: TaskTime };
  needsManager: boolean;
  /** From "because …": the team sees it on the task. */
  why?: string;
};

const MANAGER_ONLY = /,?\s*\b(?:a manager (?:needs to|should|must|has to) do (?:it|this)|needs a manager|managers? only)\b/i;

const norm = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/\s+/g, ' ').trim();

export function currentSiteId(): string {
  if (typeof window === 'undefined') return 'all-sites';
  return window.localStorage.getItem('edify.activeSiteId') ?? 'all-sites';
}

const TASK_WORD = /^\/(task|checklist)\b|\b(send|give|assign|set)\b[^.]*\b(task|tasks|checklist|job|jobs|checks|to-?do)\b/i;
const ASK = /\b(?:ask|tell|get)\s+(.+?)\s+to\s+\w+/i;
const SEND_TO = /\b(send|give|assign)\b.*\bto\b.*\b(by|before|at)\b/i;

/** "Send a task…", "send the opening checks…", or "ask Priya to…" where Priya is someone we know. */
export function isSendTask(text: string): boolean {
  const t = text.trim();
  if (TASK_WORD.test(t)) return true;
  const ask = ASK.exec(t);
  if (ask && findRecipients(ask[1], currentSiteId()).recipients.length) return true;
  return SEND_TO.test(t) && findRecipients(t, currentSiteId()).recipients.length > 0;
}

// ── Who ─────────────────────────────────────────────────────────────

const SHOP_ALIASES: [RegExp, string][] = [
  [/\b(kings cross|kx)\b/, 'fitzroy-kings-cross'],
  [/\b(heathrow|t5)\b/, 'fitzroy-heathrow'],
  [/\bislington\b/, 'fitzroy-islington'],
  [/\bvictoria\b/, 'fitzroy-espresso'],
  [/\bgatwick\b/, 'fitzroy-gatwick'],
];

const ALL_IDS = TASK_SHOPS.map(s => s.siteId);

/** Find people, shops and roles mentioned in a phrase. */
export function findRecipients(phrase: string, senderSite: string): { recipients: Recipient[]; needsManager: boolean } {
  const t = norm(phrase);
  const out: Recipient[] = [];
  let needsManager = false;
  let scope: string[] | null = null;

  if (/\b(all|every|each) (shops?|stores?|sites?)\b|\bthe estate\b|\beveryone\b(?! at| on)/.test(t)) scope = ALL_IDS;
  else if (/\bairport (shops?|stores?)\b/.test(t)) scope = TASK_SHOPS.filter(s => s.type === 'airport').map(s => s.siteId);
  else if (/\bstation (shops?|stores?)\b/.test(t)) scope = TASK_SHOPS.filter(s => s.type === 'station').map(s => s.siteId);
  else if (/\bhigh street (shops?|stores?)\b/.test(t)) scope = TASK_SHOPS.filter(s => s.type === 'high-street').map(s => s.siteId);
  else if (/\bhubs?\b/.test(t) && !/hub kitchen/.test(t)) scope = TASK_SHOPS.filter(s => s.hub).map(s => s.siteId);

  const named = SHOP_ALIASES.filter(([re]) => re.test(t)).map(([, id]) => id);
  const sites = scope ?? (named.length ? named : null);

  if (/\bshift leads?\b/.test(t)) {
    out.push({ kind: 'role', role: 'Shift lead', siteIds: sites ?? (senderSite === 'all-sites' ? ALL_IDS : [senderSite]) });
  } else if (/\b(shop )?managers?\b|\bhub kitchen leaders?\b/.test(t)) {
    needsManager = true;
    (sites ?? (senderSite === 'all-sites' ? ALL_IDS : [senderSite])).forEach(siteId => out.push({ kind: 'shop', siteId }));
  } else if (sites) {
    sites.forEach(siteId => out.push({ kind: 'shop', siteId }));
  }

  const people = TEAM.map(m => {
    const first = norm(m.name.split(' ')[0]);
    const at = t.search(new RegExp(`\\b(${norm(m.name)}|${first})\\b`));
    return { m, at };
  }).filter(p => p.at >= 0).sort((a, b) => a.at - b.at);
  for (const { m } of people) out.push({ kind: 'person', name: m.name, siteId: m.siteId });
  if (!out.length && /\b(my team|the team|the shop|everyone on shift|whoever is on)\b/.test(t) && senderSite !== 'all-sites') {
    out.push({ kind: 'shop', siteId: senderSite });
  }
  return { recipients: out, needsManager };
}

/** Shop managers send to their own shop; the Support Centre sends anywhere. */
export function allowedFor(senderSite: string, recipients: Recipient[]): { recipients: Recipient[]; notes: string[] } {
  if (senderSite === 'all-sites') return { recipients, notes: [] };
  const left: string[] = [];
  let otherShops = false;
  const kept = recipients.flatMap((r): Recipient[] => {
    if (r.kind === 'role') {
      const own = r.siteIds.filter(id => id === senderSite);
      if (own.length < r.siteIds.length) otherShops = true;
      return own.length ? [{ ...r, siteIds: own }] : [];
    }
    if (r.siteId === senderSite) return [r];
    left.push(r.kind === 'person' ? firstName(r.name) : shopName(r.siteId));
    return [];
  });
  if (!left.length && !otherShops) return { recipients: kept, notes: [] };
  const lead = left.length
    ? `${list(left)} ${left.length === 1 ? 'isn’t' : 'aren’t'} at your shop, so I’ve left ${left.length === 1 ? left[0] : 'them'} off.`
    : 'You can only send to your own shop.';
  return { recipients: kept, notes: [`${lead} The Support Centre sends to other shops.`] };
}

// ── What ────────────────────────────────────────────────────────────

const TEMPLATE_WORDS: [RegExp, string][] = [
  [/\bopening (checks?|checklist)\b|\bopening\b.*\bchecks?\b/, 'pret-opening'],
  [/\bclosing (checks?|checklist)\b|\bclosing\b.*\bchecks?\b/, 'pret-closing'],
  [/\bfridge temp(erature)?s?\b(?!.*\bseal)/, 'pret-fridge-temps'],
  [/\bdeep clean\b/, 'pret-deep-clean'],
  [/\ballergen (card )?change\b/, 'pret-allergen-change'],
  [/\brecall\b/, 'pret-recall'],
  [/\barea (manager )?visit\b|\baudit\b/, 'pret-area-visit'],
];

function stepType(text: string): { responseType: ResponseType; edifyAction?: EdifyActionKind; allowPhoto?: boolean } {
  const t = norm(text);
  if (/\bcount (the )?(safe|float)\b|\bsafe count\b/.test(t)) return { responseType: 'edify_action', edifyAction: 'cash-safe-float' };
  if (/\bclose (the )?day\b|\bcash ?up\b/.test(t)) return { responseType: 'edify_action', edifyAction: 'cash-close' };
  if (/\blog (the )?waste\b/.test(t)) return { responseType: 'edify_action', edifyAction: 'log-waste' };
  if (/\b(receive|check in) (the )?deliver(y|ies)\b/.test(t)) return { responseType: 'edify_action', edifyAction: 'receive' };
  if (/\b(count|stock ?take)\b.*\b(stock|bread|milk|cucumbers?|lines?|shelf|shelves|fridge)\b/.test(t) && !/temp/.test(t)) return { responseType: 'edify_action', edifyAction: 'stock-count' };
  if (/\btemp(erature)?s?\b|\bprobe\b|°c/.test(t)) return { responseType: 'temperature' };
  if (/\bhow many\b|\bnumber of\b/.test(t)) return { responseType: 'number' };
  if (/\bread\b|\bbriefing\b|\bnew card\b/.test(t)) return { responseType: 'read_confirm' };
  if (/\bnote\b|\bwrite\b|\bdescribe\b|\bwhy\b|\btell me\b/.test(t)) return { responseType: 'text' };
  if (/\bphoto(graph)?s?\b|\bpicture\b|\bpic\b/.test(t)) return { responseType: 'checkbox', allowPhoto: true };
  return { responseType: 'checkbox' };
}

function cap(s: string): string {
  const t = s.trim().replace(/[.!]+$/, '');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

let stepSeq = 0;

export function stepFrom(text: string): ChecklistQuestion {
  const type = stepType(text);
  stepSeq += 1;
  return {
    id: `ts-${Date.now().toString(36)}-${stepSeq}`,
    name: cap(text),
    responseType: type.responseType,
    mandatory: true,
    allowPhoto: type.allowPhoto ?? false,
    followUpRules: [],
    ...(type.edifyAction ? { edifyAction: type.edifyAction } : {}),
    ...(type.responseType === 'read_confirm' ? { readBody: cap(text) } : {}),
  } as ChecklistQuestion;
}

const overlap = (a: string, b: string) => {
  const words = new Set(norm(a).split(/\W+/).filter(w => w.length > 3));
  return norm(b).split(/\W+/).filter(w => words.has(w)).length;
};

/** Steps from what was typed, or a checklist (whole, a section or one step). */
export function parseWhat(text: string): Pick<TaskAsk, 'title' | 'steps' | 'templateId' | 'part' | 'partLabel'> | null {
  const t = norm(text);
  const hit = TEMPLATE_WORDS.find(([re]) => re.test(t));
  const template = hit ? findTemplateById(hit[1]) ?? PRET_TEMPLATES.find(p => p.id === hit[1]) : undefined;
  if (template) {
    const roots = template.questions.filter(q => !q.parentQuestionId);
    if (/\b(just|only)\b|\bstep\b|\bsection\b|\bpart\b/.test(t)) {
      const section = template.sections?.map(s => ({ s, score: overlap(t, s.name) })).sort((a, b) => b.score - a.score)[0];
      if (section && section.score > 0 && /\bsection\b|\bpart\b/.test(t)) {
        const ids = new Set(roots.filter(q => q.sectionId === section.s.id).map(q => q.id));
        const steps = template.questions.filter(q => ids.has(q.id) || (q.parentQuestionId && ids.has(q.parentQuestionId)));
        return { title: `${template.name}: ${section.s.name}`, steps, templateId: template.id, part: 'section', partLabel: section.s.name };
      }
      const best = roots.map(q => ({ q, score: overlap(t.replace(norm(template.name), ''), q.name) })).sort((a, b) => b.score - a.score)[0];
      if (best && best.score > 0) {
        const steps = template.questions.filter(q => q.id === best.q.id || q.parentQuestionId === best.q.id);
        return { title: best.q.name, steps, templateId: template.id, part: 'step', partLabel: best.q.name };
      }
    }
    return { title: template.name, steps: template.questions, templateId: template.id, part: 'whole' };
  }

  const body = text
    .replace(/^.*?(?::|\bto\b\s+(?=(check|clean|count|make|put|take|log|read|tell|photo|send|wipe|restock|move|change|fix|replace|bin|throw|label|order|call|close|open|probe|record|remove)))/i, '')
    .replace(/\b(by|before|at|for|on)\b\s+(\d{1,2}([:.]\d{2})?\s*(am|pm)?|close|opening|noon|midday|tomorrow|today|tonight|end of (the )?day|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b.*$/i, '')
    .replace(/\b(every (day|morning|weekday|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|daily|tomorrow|today|tonight)\b.*$/i, '')
    .trim();
  if (!body || body.length < 4 || isSendTask(body)) return null;
  const parts = body.split(/\s*(?:[,;\n]|\band then\b|\bthen\b|\band\b(?= (?:check|clean|count|make|put|take|log|read|tell|photo|wipe|restock|move|change|fix|replace|bin|throw|label|order|call|probe|record|remove|write|note|sign|tick|empty|top up|refill|bag)\b))\s*/i).map(s => s.trim()).filter(s => s.length > 2);
  if (!parts.length) return null;
  const steps = parts.map(stepFrom);
  return { title: cap(parts[0]), steps, part: 'new' };
}

// ── When ────────────────────────────────────────────────────────────

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

function clock(t: string): string | null {
  if (/\b(noon|midday)\b/.test(t)) return '12:00';
  const m = /\b(?:by|before|at|for|until)?\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b|\b(?:by|before|at|until)\s+(\d{1,2})(?:[:.](\d{2}))?\b|\b(\d{1,2})[:.](\d{2})\b/.exec(t);
  if (!m) return null;
  let h = Number(m[1] ?? m[4] ?? m[6]);
  const min = Number(m[2] ?? m[5] ?? m[7] ?? 0);
  const ap = m[3];
  if (ap === 'pm' && h < 12) h += 12;
  if (ap === 'am' && h === 12) h = 0;
  if (!ap && m[4] && h < 7) h += 12;
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

export function parseWhen(text: string, siteIds: string[], now = new Date()): Pick<TaskAsk, 'dueAt' | 'dueText' | 'repeat'> | null {
  const t = norm(text);
  const site = siteIds[0] ?? 'fitzroy-kings-cross';
  const at = clock(t);
  const relative: TaskTime | null = /\b(before|by|at) clos(e|ing)\b|\bend of (the )?day\b|\btonight\b/.test(t)
    ? { kind: 'relative', event: 'close', offsetMin: /\bbefore\b/.test(t) ? -30 : 0 }
    : /\b(before|by|at) open(ing)?\b/.test(t)
      ? { kind: 'relative', event: 'opening', offsetMin: /\bbefore\b/.test(t) ? 0 : 30 }
      : /\b(before|by) (the )?(order )?cut-?off\b/.test(t)
        ? { kind: 'relative', event: 'cutoff', offsetMin: -60 }
        : null;

  const weekly = DAYS.map((d, i) => (new RegExp(`\\bevery ${d}s?\\b|\\b${d}s\\b`).test(t) ? i : -1)).filter(i => i >= 0);
  const every: TaskSchedule['every'] | null = /\bevery (day|morning|afternoon|evening)\b|\bdaily\b/.test(t)
    ? 'day'
    : /\b(every )?weekdays?\b/.test(t)
      ? [1, 2, 3, 4, 5]
      : weekly.length
        ? weekly
        : null;
  if (every) {
    const time: TaskTime = at ? { kind: 'clock', at } : relative ?? { kind: 'relative', event: 'opening', offsetMin: 60 };
    const first = new Date(now);
    if (every !== 'day') while (!every.includes(first.getDay())) first.setDate(first.getDate() + 1);
    return { repeat: { every, time }, dueAt: dueFor(time, site, first).toISOString() };
  }

  const inMatch = /\bin (an?|\d+) (hour|hours|minutes|mins)\b/.exec(t);
  if (inMatch) {
    const n = inMatch[1].startsWith('a') ? 1 : Number(inMatch[1]);
    const ms = /hour/.test(inMatch[2]) ? n * 3600000 : n * 60000;
    return { dueAt: new Date(now.getTime() + ms).toISOString() };
  }
  if (/\b(now|asap|straight away|right away|urgently)\b/.test(t)) return { dueAt: new Date(now.getTime() + 30 * 60000).toISOString() };

  const day = new Date(now);
  let dayGiven = false;
  if (/\btomorrow\b/.test(t)) { day.setDate(day.getDate() + 1); dayGiven = true; }
  const named = DAYS.findIndex(d => new RegExp(`\\b(on )?${d}\\b`).test(t));
  if (named >= 0 && !/\btomorrow\b/.test(t)) {
    while (day.getDay() !== named || day.toDateString() === now.toDateString()) day.setDate(day.getDate() + 1);
    dayGiven = true;
  }
  if (/\btoday\b/.test(t)) dayGiven = true;
  if (!at && !relative && !dayGiven) return null;

  const time: TaskTime = at ? { kind: 'clock', at } : relative ?? { kind: 'relative', event: 'close', offsetMin: -30 };
  let due = dueFor(time, site, day);
  if (!dayGiven && due.getTime() < now.getTime()) {
    day.setDate(day.getDate() + 1);
    due = dueFor(time, site, day);
  }
  return { dueAt: due.toISOString() };
}

// ── All together ────────────────────────────────────────────────────

export function parseTaskAsk(full: string, senderSite = currentSiteId(), now = new Date()): TaskAsk {
  const because = /,?\s*\bbecause\b\s+([^.;]+)/i.exec(full);
  const text = full.replace(/,?\s*\bbecause\b.*$/i, '').replace(MANAGER_ONLY, '').trim();
  const colon = text.indexOf(':');
  const head = colon > 0 ? text.slice(0, colon) : text.replace(/\b(to|that they|asking them to)\b\s+(?=(check|clean|count|make|put|take|log|read|tell|photo|wipe|restock|move|change|fix|replace|probe|record|remove)\b).*$/i, '');
  const who = findRecipients(head.replace(/^\/task\b/i, ''), senderSite);
  const allowed = allowedFor(senderSite, who.recipients);
  const what = parseWhat(colon > 0 ? text.slice(colon + 1) : text);
  const siteIds = allowed.recipients.flatMap(r => (r.kind === 'role' ? r.siteIds : [r.siteId]));
  const when = parseWhen(text, siteIds, now);
  return {
    recipients: allowed.recipients,
    notes: allowed.notes,
    steps: what?.steps ?? [],
    title: what?.title,
    templateId: what?.templateId,
    part: what?.part ?? 'new',
    partLabel: what?.partLabel,
    dueAt: when?.dueAt,
    repeat: when?.repeat,
    needsManager: who.needsManager || MANAGER_ONLY.test(full) || /\bmanager to\b/.test(norm(text)),
    why: because ? `${because[1].trim().charAt(0).toUpperCase()}${because[1].trim().slice(1)}.` : undefined,
  };
}

function list(items: string[]): string {
  return items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export function whoPhrase(recipients: Recipient[]): string {
  const shops = recipients.filter(r => r.kind === 'shop').map(r => (r as { siteId: string }).siteId);
  if (shops.length === TASK_SHOPS.length) return 'every shop';
  return list(recipients.map(r => (r.kind === 'person' ? firstName(r.name) : r.kind === 'shop' ? shopName(r.siteId) : `${r.role.toLowerCase()}s`)));
}

/** What Edify says above the confirm card. */
export function introFor(ask: TaskAsk): string {
  const due = ask.dueAt ? new Date(ask.dueAt) : new Date();
  const fallbacks = resolveDeliveries(ask.recipients, due).filter(d => d.fellBack).map(d => `${shopName(d.siteId)}: ${d.note}.`);
  const what = ask.part === 'whole' && ask.title ? ask.title : ask.part === 'step' ? `one step from ${findTemplateById(ask.templateId ?? '')?.name ?? 'the checklist'}` : 'the task';
  const when = ask.repeat ? `${everyLabel(ask.repeat.every).replace(/^Every/, 'every')}, ${timeLabel(ask.repeat.time)}` : `due ${dueLabelOf(due)}`;
  return [`Here's ${what} for ${whoPhrase(ask.recipients)}, ${when}.`, ...fallbacks, ...ask.notes, 'Check it and send. Nothing goes out until you do.'].join(' ');
}
