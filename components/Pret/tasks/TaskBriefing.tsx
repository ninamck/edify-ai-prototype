'use client';

import Link from 'next/link';
import { useState } from 'react';
import * as ui from '@/components/Pret/supportCentreUi';
import { mergeInstances, useChecklistStore } from '@/app/checklists/templatesStore';
import { useCorrectiveActions } from '@/app/checklists/correctiveActionsStore';
import { PRET_SHOP_NAMES } from '@/app/checklists/pretFixtures';
import { whenDate } from '@/components/Pret/countStore';
import { PACK_CHANGES, pretProduct } from '@/components/Pret/pretUnits';
import { dayLabel, todayIso, useCatalogue, type Where } from '@/components/Pret/rules/catalogue';
import { DEMO_TODAY, dayOffset } from '@/components/Production/fixtures';
import { aggregateForwardSignals, forwardTotalsFor, formatCurrency, narrateForwardWhy } from '@/components/Forecast/economics';
import { PRODUCTION_SITE, dueLabelOf, scheduleLabel, useSentTasks, useTaskSchedules } from './taskStore';
import { firstName, reaches, shopName, TASK_SHOPS } from './teams';
import type { TodoItem } from './todo';

type Line = { text: string; href?: string; tone?: 'bad' | 'warn' };

const time = (d: Date) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const since = (d: Date | null) => (!d ? 'earlier' : d.toDateString() === new Date().toDateString() ? time(d) : dueLabelOf(d));
/** "Leah Morgan, Support Centre" names a person; "the count plan, Support Centre" doesn't. */
const personFrom = (from: string) => (/^[A-Z][a-z]+ [A-Z][a-z]+, /.test(from) ? firstName(from.split(',')[0]) : null);

function partOfDay(now: Date): string {
  const h = now.getHours();
  return h < 11 ? 'morning' : h < 14 ? 'midday' : h < 18 ? 'afternoon' : 'evening';
}

/** "Mon 16 Nov" as a date this year, or null for free text like a delivery substitution. */
function packDate(label: string, now: Date): Date | null {
  const m = label.match(/^(?:\w{3}) (\d{1,2}) (\w{3})$/);
  if (!m) return null;
  const d = new Date(`${m[1]} ${m[2]} ${now.getFullYear()}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function startsLabel(d: Date, now: Date): string | null {
  const days = Math.round((new Date(d.toDateString()).getTime() - new Date(now.toDateString()).getTime()) / 86400000);
  if (days < 0 || days > 3) return null;
  return days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : dayLabel(todayIso(d));
}

/** Pack changes, rules and schedules starting in the next three days that reach these shops. */
function useStarting(siteIds: string[], now: Date): Line[] {
  const [catalogue] = useCatalogue();
  const [schedules] = useTaskSchedules();
  const reachesAny = (w: Where) => siteIds.some(id => reaches(w, id));
  const lines: Line[] = [];
  for (const c of PACK_CHANGES) {
    const d = packDate(c.effectiveFrom, now);
    const when = d && startsLabel(d, now);
    if (!when) continue;
    lines.push({ text: `${when}: ${pretProduct(c.productId)?.name ?? c.newCode} comes in a ${c.newPack} instead of a ${c.oldPack}. Count in ${c.newCountUnit}s.`, href: '/support-centre/units' });
  }
  for (const e of catalogue) {
    const when = startsLabel(new Date(`${e.from}T00:00:00`), now);
    if (!when || !reachesAny(e.where)) continue;
    lines.push({ text: `${when}: ${e.sentence}`, href: `/support-centre/rules?area=${e.area}` });
  }
  for (const s of schedules) {
    const when = startsLabel(new Date(`${s.from}T00:00:00`), now);
    if (!when || !reachesAny(s.where) || s.setBy === 'Edify') continue;
    lines.push({ text: `${when}: a new schedule, ${scheduleLabel(s).toLowerCase()}, set by ${firstName(s.setBy)}.`, href: '/support-centre/tasks' });
  }
  return lines;
}

/** One forecast line. The forecast runs on its own demo day, so it compares like with like a week earlier. */
function forecastLine(siteIds: string[]): Line {
  const prod = siteIds.map(id => PRODUCTION_SITE[id]).filter(Boolean);
  const today = prod.reduce((n, s) => n + forwardTotalsFor(s, DEMO_TODAY).revenue, 0);
  const lastWeek = prod.reduce((n, s) => n + forwardTotalsFor(s, dayOffset(-7, DEMO_TODAY)).revenue, 0);
  const pct = lastWeek ? Math.round(((today - lastWeek) / lastWeek) * 100) : 0;
  const vs = pct === 0 ? '' : `, ${Math.abs(pct)}% ${pct > 0 ? 'up on' : 'down on'} the same day last week`;
  const why = prod.length === 1 && aggregateForwardSignals(prod[0], DEMO_TODAY).length ? ` ${narrateForwardWhy(prod[0], DEMO_TODAY)}` : '';
  return { text: `Forecast ${formatCurrency(today)} today${prod.length > 1 ? ` across the ${prod.length} shops` : ''}${vs}.${why}`, href: '/forecast' };
}

function Part({ title, lines, empty }: { title: string; lines: Line[]; empty: string }) {
  return (
    <div>
      <h3 style={{ margin: 0, fontSize: 12, fontWeight: 700, color: 'var(--color-text-secondary)' }}>{title}</h3>
      {lines.length ? (
        <ul style={{ margin: '4px 0 0', padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 4 }}>
          {lines.map((l, k) => (
            <li key={k} style={{ fontSize: 13.5, lineHeight: 1.45, color: l.tone === 'bad' ? 'var(--color-error)' : 'var(--color-text-primary)' }}>
              {l.href ? <Link href={l.href} style={{ color: 'inherit' }}>{l.text}</Link> : l.text}
            </li>
          ))}
        </ul>
      ) : (
        <p style={{ ...ui.muted, marginTop: 4, fontSize: 13 }}>{empty}</p>
      )}
    </div>
  );
}

function Shell({ heading, sub, children }: { heading: string; sub: string; children: React.ReactNode }) {
  return (
    <section aria-label="Briefing" style={{ ...ui.card, gap: 12 }}>
      <div>
        <h2 style={ui.h2}>{heading}</h2>
        <p style={{ ...ui.muted, marginTop: 2 }}>{sub}</p>
      </div>
      {children}
    </section>
  );
}

/** A shop's briefing, read from its To do list: what needs you, what went wrong, what starts, the forecast. */
export function ShopBriefing({ siteId, me, items, mine }: { siteId: string; me: string; items: TodoItem[]; mine: TodoItem[] }) {
  const [now] = useState(() => new Date());
  const actions = useCorrectiveActions();
  const starting = useStarting([siteId], now);
  const tod = partOfDay(now);
  const open = mine.filter(i => i.status === 'overdue' || i.status === 'due');
  const needs: Line[] = open.slice(0, 3).map(i => ({
    text: `${i.title}, ${i.status === 'overdue' ? `overdue since ${since(i.due)}` : `by ${i.due ? time(i.due) : 'today'}`}${personFrom(i.from) ? `, from ${personFrom(i.from)}` : ''}.`,
    href: i.href,
  }));
  if (open.length > 3) needs.push({ text: `And ${open.length - 3} more on the list below.` });
  const others = items.filter(i => i.status === 'overdue' && !mine.includes(i));
  const myLate = mine.filter(i => i.status === 'overdue').length;
  const wrong: Line[] = [
    ...(myLate ? [{ text: `${myLate} of your ${myLate === 1 ? 'task is' : 'tasks are'} overdue. ${myLate === 1 ? 'It’s' : 'They’re'} at the top of the list.`, tone: 'bad' as const }] : []),
    ...others.slice(0, 2).map(i => ({ text: `${i.title} was due ${i.due && i.due.toDateString() !== new Date().toDateString() ? dueLabelOf(i.due) : `at ${since(i.due)}`} and isn’t done.`, href: i.href, tone: 'bad' as const })),
    ...actions.filter(a => a.site === PRET_SHOP_NAMES[siteId] && a.status !== 'resolved').slice(0, 2).map(a => ({
      text: `Still open from ${a.templateName}: ${a.questionText.replace(/\?$/, '')}. ${firstName(a.raisedBy)} raised it.`,
      href: `/checklists/actions/${a.id}`,
    })),
  ];
  return (
    <Shell heading={`Good ${tod === 'midday' ? 'afternoon' : tod}, ${firstName(me)}`} sub={`Your ${tod} briefing for ${shopName(siteId)}, ${time(now)}`}>
      <Part title="What needs you" lines={needs} empty="Nothing waiting on you right now." />
      <Part title="What went wrong" lines={wrong} empty="Nothing has gone wrong today." />
      <Part title="What starts soon" lines={starting} empty="Nothing new starts in the next few days." />
      <Part title="Forecast" lines={[forecastLine([siteId])]} empty="" />
    </Shell>
  );
}

/** The Support Centre's briefing: the estate, where only the exceptions show. */
export function EstateBriefing({ me }: { me: string }) {
  const [now] = useState(() => new Date());
  const store = useChecklistStore();
  const [sent] = useSentTasks();
  const [schedules] = useTaskSchedules();
  const actions = useCorrectiveActions();
  const siteIds = TASK_SHOPS.map(s => s.siteId);
  const starting = useStarting(siteIds, now);
  const tod = partOfDay(now);
  const records = mergeInstances(store.instances).filter(i => i.siteId && !i.cancelled);
  const overdue = (r: (typeof records)[number]) => r.status !== 'complete' && !!r.dueAt && whenDate(r.dueAt).getTime() < now.getTime();

  const needs: Line[] = [];
  for (const t of sent.filter(t => t.status === 'open')) {
    const late = t.deliveries.filter(d => { const r = records.find(x => x.id === d.instanceId); return r && overdue(r); });
    if (late.length) needs.push({ text: `${t.title}: ${late.length} of ${t.deliveries.length} shops haven't finished. It was due at ${time(whenDate(t.dueAt))}.`, href: `/support-centre/tasks?task=${t.id}` });
  }
  const openActions = actions.filter(a => Object.values(PRET_SHOP_NAMES).includes(a.site) && a.status !== 'resolved');
  if (openActions.length) needs.push({ text: `${openActions.length} corrective ${openActions.length === 1 ? 'action is' : 'actions are'} still open at the shops.`, href: '/checklists/actions' });

  const wrong: Line[] = [];
  const today = now.toDateString();
  for (const s of schedules) {
    const todays = records.filter(r => r.taskId === s.id && r.dueAt && whenDate(r.dueAt).toDateString() === today);
    const late = todays.filter(overdue);
    if (!late.length) continue;
    const name = todays[0].templateName;
    wrong.push(late.length >= Math.ceil(todays.length / 2) && todays.length > 1
      ? { text: `${name} is overdue at ${late.length} of ${todays.length} shops. If it keeps happening, the time is wrong, not the shops.`, href: '/support-centre/tasks', tone: 'bad' }
      : { text: `${name} (${scheduleLabel(s).replace(/^Every day, /, '')}) is overdue at ${late.map(r => shopName(r.siteId ?? '')).join(', ')}.`, href: '/support-centre/tasks', tone: 'bad' });
  }

  return (
    <Shell heading={`Good ${tod === 'midday' ? 'afternoon' : tod}, ${firstName(me)}`} sub={`The estate at ${time(now)}. Shops that are on track don't show.`}>
      <Part title="What needs you" lines={needs} empty="Every task you sent is on track." />
      <Part title="What went wrong" lines={wrong} empty="Every scheduled checklist is on time so far today." />
      <Part title="What starts soon" lines={starting} empty="Nothing new starts in the next few days." />
      <Part title="Forecast" lines={[forecastLine(siteIds)]} empty="" />
    </Shell>
  );
}
