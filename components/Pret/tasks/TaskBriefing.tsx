'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CalendarClock, ChevronRight, Package, TrendingUp, Wrench, type LucideIcon } from 'lucide-react';
import * as ui from '@/components/Pret/supportCentreUi';
import { mergeInstances, useChecklistStore } from '@/app/checklists/templatesStore';
import { useCorrectiveActions } from '@/app/checklists/correctiveActionsStore';
import { PRET_SHOP_NAMES } from '@/app/checklists/pretFixtures';
import { whenDate } from '@/components/Pret/countStore';
import { PACK_CHANGES, pretProduct } from '@/components/Pret/pretUnits';
import { AREAS, dayLabel, todayIso, useCatalogue, type Where } from '@/components/Pret/rules/catalogue';
import { DEMO_TODAY } from '@/components/Production/fixtures';
import { forwardTotalsFor, formatCurrency } from '@/components/Forecast/economics';
import { PRODUCTION_SITE, useSentTasks, useTaskSchedules } from './taskStore';
import { reaches, shopName, TASK_SHOPS } from './teams';

export type BriefLine = { icon: LucideIcon; text: string; tag?: string; tone?: 'bad' | 'neutral'; href: string };

const time = (d: Date) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

export function greeting(now: Date): string {
  const h = now.getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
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
export function useStarting(siteIds: string[], now: Date): BriefLine[] {
  const [catalogue] = useCatalogue();
  const [schedules] = useTaskSchedules();
  const store = useChecklistStore();
  const reachesAny = (w: Where) => siteIds.some(id => reaches(w, id));
  const lines: BriefLine[] = [];
  for (const c of PACK_CHANGES) {
    const d = packDate(c.effectiveFrom, now);
    const when = d && startsLabel(d, now);
    if (!when) continue;
    const name = (pretProduct(c.productId)?.name ?? c.newCode).replace(/\s*\(.*\)$/, '');
    lines.push({ icon: Package, text: `${name}: new pack size`, tag: when, href: '/support-centre/units' });
  }
  for (const e of catalogue) {
    const when = startsLabel(new Date(`${e.from}T00:00:00`), now);
    if (!when || !reachesAny(e.where)) continue;
    const area = AREAS.find(a => a.id === e.area)?.label ?? 'Rule';
    const rule = e.sentence.replace(/^[^:]{1,30}: /, '').replace(/\.$/, '');
    lines.push({ icon: CalendarClock, text: `${area}: ${rule.charAt(0).toLowerCase()}${rule.slice(1)}`, tag: when, href: `/support-centre/rules?area=${e.area}` });
  }
  for (const s of schedules) {
    const when = startsLabel(new Date(`${s.from}T00:00:00`), now);
    if (!when || !reachesAny(s.where) || s.setBy === 'Edify') continue;
    const name = store.templates.find(t => t.id === s.templateId)?.name ?? 'checklist';
    lines.push({ icon: CalendarClock, text: `New schedule: ${name}`, tag: when, href: '/support-centre/rules?area=tasks' });
  }
  return lines;
}

/** The forecast runs on its own demo day. */
function forecastLine(siteIds: string[]): BriefLine {
  const prod = siteIds.map(id => PRODUCTION_SITE[id]).filter(Boolean);
  const total = prod.reduce((n, s) => n + forwardTotalsFor(s, DEMO_TODAY).revenue, 0);
  return { icon: TrendingUp, text: `Forecast ${formatCurrency(total)} today${prod.length > 1 ? `, ${prod.length} shops` : ''}`, tag: 'Why?', href: '/forecast' };
}

function Row({ line }: { line: BriefLine }) {
  const Icon = line.icon;
  return (
    <li>
      <Link href={line.href} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 0', textDecoration: 'none', color: 'var(--color-text-primary)', minHeight: 24 }}>
        <Icon size={16} aria-hidden style={{ flexShrink: 0, color: line.tone === 'bad' ? 'var(--color-error)' : 'var(--color-text-secondary)' }} />
        <span style={{ flex: 1, minWidth: 0, fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{line.text}</span>
        {line.tag && <span style={ui.pill(line.tone === 'bad' ? 'bad' : 'neutral')}>{line.tag}</span>}
        <ChevronRight size={14} aria-hidden style={{ flexShrink: 0, color: 'var(--color-text-secondary)' }} />
      </Link>
    </li>
  );
}

/** Short lists of one-line links. Each group only shows when it has something in it. */
export function BriefCard({ groups }: { groups: { title: string; lines: BriefLine[] }[] }) {
  const shown = groups.filter(g => g.lines.length);
  if (!shown.length) return null;
  return (
    <section aria-label="Briefing" style={{ ...ui.card, gap: 8, padding: '12px 16px 6px' }}>
      {shown.map(g => (
        <div key={g.title}>
          <h2 style={{ margin: 0, fontSize: 12, fontWeight: 700, color: 'var(--color-text-secondary)' }}>{g.title}</h2>
          <ul className="row-list" style={ui.rowList}>
            {g.lines.map((l, k) => <Row key={k} line={l} />)}
          </ul>
        </div>
      ))}
    </section>
  );
}

/** What a shop needs to know that isn't on its list: changes starting soon, open fixes, the forecast. */
export function ShopHeadsUp({ siteId }: { siteId: string }) {
  const [now] = useState(() => new Date());
  const actions = useCorrectiveActions();
  const starting = useStarting([siteId], now);
  const fixes: BriefLine[] = actions
    .filter(a => a.site === PRET_SHOP_NAMES[siteId] && a.status !== 'resolved')
    .slice(0, 2)
    .map(a => ({ icon: Wrench, text: `Fix: ${a.questionText.replace(/\?$/, '')}`, tag: 'Open', href: `/checklists/actions/${a.id}` }));
  return <BriefCard groups={[{ title: 'Heads up', lines: [...fixes, ...starting, forecastLine([siteId])] }]} />;
}

/** The Support Centre's briefing: only the exceptions across the estate. */
export function EstateBriefing() {
  const [now] = useState(() => new Date());
  const store = useChecklistStore();
  const [sent] = useSentTasks();
  const [schedules] = useTaskSchedules();
  const siteIds = TASK_SHOPS.map(s => s.siteId);
  const starting = useStarting(siteIds, now);
  const records = mergeInstances(store.instances).filter(i => i.siteId && !i.cancelled);
  const overdue = (r: (typeof records)[number]) => r.status !== 'complete' && !!r.dueAt && whenDate(r.dueAt).getTime() < now.getTime();

  const needs: BriefLine[] = [];
  for (const t of sent.filter(t => t.status === 'open')) {
    const late = t.deliveries.filter(d => { const r = records.find(x => x.id === d.instanceId); return r && overdue(r); });
    if (late.length) needs.push({ icon: CalendarClock, text: t.title, tag: `${late.length} ${late.length === 1 ? 'shop' : 'shops'} late`, tone: 'bad', href: `/support-centre/tasks?task=${t.id}` });
  }
  const today = now.toDateString();
  for (const s of schedules) {
    const todays = records.filter(r => r.taskId === s.id && r.dueAt && whenDate(r.dueAt).toDateString() === today);
    const late = todays.filter(overdue);
    if (!late.length) continue;
    const due = whenDate(late[0].dueAt!);
    needs.push({
      icon: CalendarClock,
      text: `${todays[0].templateName}, ${time(due)}`,
      tag: late.length === 1 ? `Late at ${shopName(late[0].siteId ?? '')}` : `Late at ${late.length} shops`,
      tone: 'bad',
      href: '/support-centre/tasks#today',
    });
  }

  return <BriefCard groups={[{ title: 'Needs you', lines: needs }, { title: 'Heads up', lines: [...starting, forecastLine(siteIds)] }]} />;
}
