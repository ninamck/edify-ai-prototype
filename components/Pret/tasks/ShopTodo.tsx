'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Banknote, ClipboardCheck, CloudOff, History, ListChecks, Package, ShieldAlert, Sunrise, Wrench, type LucideIcon } from 'lucide-react';
import * as ui from '@/components/Pret/supportCentreUi';
import { personFor } from '@/components/Pret/people';
import { isForMe, useShopTodo, type TodoItem } from './todo';
import { firstName, memberNamed, namesIn, shopName, type TeamMember } from './teams';
import { dueLabelOf } from './taskStore';
import { greeting, ShopHeadsUp } from './TaskBriefing';
import { usePendingSync } from './TaskSteps';

const KIND_ICON: Record<TodoItem['kind'], LucideIcon> = {
  Checklist: ClipboardCheck,
  Task: ListChecks,
  Count: Package,
  'Stock check': Package,
  'Recall check': ShieldAlert,
  Cash: Banknote,
  'Corrective action': Wrench,
};

function time(d: Date): string {
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

/** Fixtures say "7:40am", records say "07:40". Show one format. */
function clock(t: string): string {
  const m = t.match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/i);
  if (!m) return t;
  const h = (Number(m[1]) % 12) + (m[3].toLowerCase() === 'pm' ? 12 : 0);
  return `${String(h).padStart(2, '0')}:${m[2]}`;
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Who or what asked, in a word or two. */
function source(from: string): string {
  if (/^Schedule/.test(from)) return 'Scheduled';
  if (/^Rule/.test(from)) return 'Rule';
  if (/count plan/i.test(from)) return 'Count plan';
  const person = from.match(/^([A-Z][a-z]+) [A-Z][a-z'-]+(,|$)/);
  return person ? person[1] : from.split(',')[0];
}

function forLabel(item: TodoItem, me: string): string | null {
  if (item.forName) {
    const names = namesIn(item.forName);
    return names.includes(me) ? 'For you' : `For ${names.map(firstName).join(' and ')}`;
  }
  if (item.forRole) return `For the ${item.forRole.toLowerCase()}`;
  if (item.needsManager) return 'Needs a manager';
  return null;
}

function dueText(item: TodoItem): string {
  if (!item.due) return '';
  const today = item.due.toDateString() === new Date().toDateString();
  if (item.status === 'overdue') return today ? time(item.due) : cap(dueLabelOf(item.due));
  if (item.status === 'later') return cap(dueLabelOf(item.due));
  return `By ${time(item.due)}`;
}

function TodoRow({ item, me }: { item: TodoItem; me: string }) {
  const done = item.status === 'done';
  const Icon = KIND_ICON[item.kind];
  const meta = done
    ? [item.doneBy ? firstName(item.doneBy) : null]
    : [source(item.from), item.progress && item.progress.total > 1 ? `${item.progress.done} of ${item.progress.total}` : null, forLabel(item, me)];
  return (
    <li>
      <Link href={item.href} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '10px 0', textDecoration: 'none', color: 'inherit' }}>
        <span aria-hidden style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--color-bg-hover)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
          <Icon size={16} color={done ? 'var(--color-text-secondary)' : 'var(--color-text-primary)'} />
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span className="sr-only">{item.kind}: </span>
          <span style={{ display: 'block', fontSize: 14, fontWeight: done ? 500 : 700, lineHeight: 1.3, color: done ? 'var(--color-text-secondary)' : 'var(--color-text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {item.title}
          </span>
          <span style={{ ...ui.muted, display: 'flex', gap: 6, alignItems: 'center', marginTop: 2, flexWrap: 'wrap' }}>
            {meta.filter(Boolean).join(' · ')}
            {item.nudgedAt && !done && <span style={{ color: 'var(--color-warning)', fontWeight: 600 }}>Reminder {time(new Date(item.nudgedAt))}</span>}
            {item.pendingSync && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}><CloudOff size={12} aria-hidden /> Not sent yet</span>}
          </span>
        </span>
        <span style={{ flexShrink: 0, fontSize: 13, fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: done ? 'var(--color-success)' : item.status === 'overdue' ? 'var(--color-error)' : 'var(--color-text-secondary)' }}>
          {done ? (item.doneAt ? `Done ${clock(item.doneAt)}` : 'Done') : dueText(item)}
        </span>
      </Link>
    </li>
  );
}

function Section({ title, items, me, empty, tone }: { title: string; items: TodoItem[]; me: string; empty?: string; tone?: 'bad' }) {
  if (!items.length && !empty) return null;
  return (
    <section aria-label={title}>
      <h2 style={{ margin: '0 0 2px', fontSize: 12, fontWeight: 700, letterSpacing: 0.4, textTransform: 'uppercase', color: tone === 'bad' ? 'var(--color-error)' : 'var(--color-text-secondary)' }}>
        {title} {items.length > 0 && <span>{items.length}</span>}
      </h2>
      {items.length ? (
        <ul className="row-list" style={ui.rowList}>
          {items.map(i => <TodoRow key={i.id} item={i} me={me} />)}
        </ul>
      ) : (
        <p style={{ ...ui.muted, padding: '8px 0' }}>{empty}</p>
      )}
    </section>
  );
}

function shiftLabel(me: TeamMember | undefined, now: Date): string | null {
  if (!me?.shift) return me ? 'not on shift today' : null;
  const [from, to] = me.shift.split('-');
  const hhmm = time(now);
  if (hhmm < from) return `on shift from ${from}`;
  if (hhmm >= to) return `off shift since ${to}`;
  return `on shift until ${to}`;
}

/** A shop's day: everything due today, whoever or whatever asked for it. */
export default function ShopTodo({ siteId }: { siteId: string }) {
  const person = personFor(siteId);
  const me = memberNamed(person.name);
  const items = useShopTodo(siteId);
  usePendingSync(siteId);
  const [now] = useState(() => new Date());
  const [view, setView] = useState<'me' | 'everyone'>('me');
  const mine = items.filter(i => isForMe(i, me));
  const shown = view === 'me' ? mine : items;
  const count = (status: TodoItem['status']) => shown.filter(i => i.status === status).length;
  const late = count('overdue');
  const shift = shiftLabel(me, now);

  return (
    <div style={{ maxWidth: 620, margin: '0 auto', padding: '20px 16px 48px', display: 'flex', flexDirection: 'column', gap: 18, fontFamily: 'var(--font-primary)' }}>
      <header style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 style={{ ...ui.h1, fontSize: 22 }}>{greeting(now)}, {firstName(person.name)}</h1>
          <p style={{ ...ui.muted, marginTop: 2, fontSize: 13 }}>{shopName(siteId)}{shift ? ` · ${shift}` : ''}</p>
          <p style={{ margin: '10px 0 0', fontSize: 15, color: 'var(--color-text-primary)' }}>
            {late > 0 && <strong style={{ color: 'var(--color-error)' }}>{late} overdue · </strong>}
            <strong>{count('due')}</strong> {late ? 'more ' : ''}due today · <span style={{ color: 'var(--color-text-secondary)' }}>{count('done')} done</span>
          </p>
        </div>
        <Link href="/briefing" style={{ ...ui.ghostBtn, display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none' }}>
          <Sunrise size={14} aria-hidden /> Briefing
        </Link>
        <Link href="/checklists/history" aria-label="History" style={{ ...ui.ghostBtn, display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none' }}>
          <History size={14} aria-hidden /> History
        </Link>
      </header>

      <ShopHeadsUp siteId={siteId} />

      <div role="tablist" aria-label="Whose tasks" style={{ display: 'flex', background: 'var(--color-bg-hover)', borderRadius: 100, padding: 3, width: 'fit-content' }}>
        {([['me', 'For me'], ['everyone', 'Everyone at the shop']] as const).map(([id, label]) => {
          const active = view === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setView(id)}
              style={{
                padding: '8px 14px',
                borderRadius: 100,
                border: 'none',
                fontSize: 13,
                fontWeight: 600,
                fontFamily: 'var(--font-primary)',
                cursor: 'pointer',
                background: active ? 'var(--color-accent-active)' : 'transparent',
                color: active ? '#fff' : 'var(--color-text-secondary)',
                transition: 'all 0.15s',
              }}
            >
              {label}
            </button>
          );
        })}
      </div>

      <Section title="Overdue" tone="bad" items={shown.filter(i => i.status === 'overdue')} me={person.name} />
      <Section
        title="Due today"
        items={shown.filter(i => i.status === 'due')}
        me={person.name}
        empty={view === 'me' ? 'Nothing else for you today.' : 'Nothing else due today.'}
      />
      <Section title="Coming up" items={shown.filter(i => i.status === 'later')} me={person.name} />
      <Section title="Done today" items={shown.filter(i => i.status === 'done')} me={person.name} />
    </div>
  );
}

/** The Support Centre has no shop day of its own. */
export function SupportCentreTodo() {
  return (
    <div style={{ maxWidth: 620, margin: '0 auto', padding: '40px 16px', fontFamily: 'var(--font-primary)' }}>
      <div style={ui.card}>
        <h1 style={ui.h1}>To do lists belong to shops</h1>
        <p style={ui.lede}>
          Pick a shop from the site switcher to see its day as the team sees it. To see how the tasks you sent are going, open Tasks in the Support Centre.
        </p>
        <div>
          <Link href="/support-centre/tasks" style={{ ...ui.primaryBtn, display: 'inline-block', textDecoration: 'none' }}>Open Tasks</Link>
        </div>
      </div>
    </div>
  );
}
