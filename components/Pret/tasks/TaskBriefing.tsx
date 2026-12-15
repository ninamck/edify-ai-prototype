'use client';

import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { CalendarClock, ChevronRight, Package, TrendingUp, type LucideIcon } from 'lucide-react';
import * as ui from '@/components/Pret/supportCentreUi';
import { mergeInstances, useChecklistStore } from '@/app/checklists/templatesStore';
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

export type StatusTone = 'good' | 'warn' | 'bad' | 'neutral';

const DOT: Record<StatusTone, string> = { good: 'var(--color-success)', warn: '#B45309', bad: 'var(--color-error)', neutral: 'var(--color-text-muted)' };

/** A state as words with a small coloured dot, so late things stand out without a wall of coloured pills. */
export function Status({ tone, children, strong }: { tone: StatusTone; children: ReactNode; strong?: boolean }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: strong ? 600 : 500, color: 'var(--color-text-primary)', whiteSpace: 'nowrap' }}>
      <span aria-hidden style={{ width: 8, height: 8, borderRadius: 99, background: DOT[tone], flexShrink: 0 }} />
      {children}
    </span>
  );
}

function Row({ line }: { line: BriefLine }) {
  const Icon = line.icon;
  const late = line.tone === 'bad';
  return (
    <li>
      <Link href={line.href} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 0', textDecoration: 'none', color: 'var(--color-text-primary)', minHeight: 24 }}>
        <Icon size={16} aria-hidden style={{ flexShrink: 0, color: 'var(--color-text-secondary)' }} />
        <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: late ? 600 : 400, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{line.text}</span>
        {line.tag && (late
          ? <Status tone="bad">{line.tag}</Status>
          : <span style={{ fontSize: 12.5, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>{line.tag}</span>)}
        <ChevronRight size={14} aria-hidden style={{ flexShrink: 0, color: 'var(--color-text-secondary)' }} />
      </Link>
    </li>
  );
}

function BriefSection({ id, title, lede, lines, quiet }: { id: string; title: string; lede: string; lines: BriefLine[]; quiet?: boolean }) {
  if (!lines.length) return null;
  return (
    <section aria-labelledby={id} style={{ ...ui.card, gap: 4, ...(quiet ? { background: 'transparent' } : {}) }}>
      <h2 id={id} style={quiet ? { ...ui.h2, fontSize: 14, color: 'var(--color-text-secondary)' } : ui.h2}>
        {title}
        {!quiet && <span style={{ marginLeft: 8, fontSize: 12, fontWeight: 700, padding: '2px 8px', borderRadius: 99, background: 'var(--color-bg-hover)', verticalAlign: 'middle' }}>{lines.length}</span>}
      </h2>
      <p style={ui.muted}>{lede}</p>
      <ul className="row-list" style={{ ...ui.rowList, marginTop: 4 }}>
        {lines.map((l, k) => <Row key={k} line={l} />)}
      </ul>
    </section>
  );
}

/** The Support Centre's briefing: the exceptions across the estate, and what starts soon. */
function useEstateBrief(): { needs: BriefLine[]; coming: BriefLine[] } {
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

  return { needs, coming: [...starting, forecastLine(siteIds)] };
}

export function EstateNeedsYou() {
  const { needs } = useEstateBrief();
  return <BriefSection id="needs-you" title="Needs you" lede="Late at one or more shops. Open one to chase it." lines={needs} />;
}

export function EstateComingUp() {
  const { coming } = useEstateBrief();
  return <BriefSection id="coming-up" title="Coming up" lede="Changes starting soon and today's forecast. Nothing to do." lines={coming} quiet />;
}
