'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CloudOff, History } from 'lucide-react';
import * as ui from '@/components/Pret/supportCentreUi';
import { personFor } from '@/components/Pret/people';
import { isForMe, useShopTodo, type TodoItem } from './todo';
import { firstName, memberNamed, shopName } from './teams';
import { dueLabelOf } from './taskStore';
import { ShopBriefing } from './TaskBriefing';
import { usePendingSync } from './TaskSteps';

function time(d: Date): string {
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function forLabel(item: TodoItem, me: string): string | null {
  if (item.forName) return item.forName === me ? 'For you' : `For ${firstName(item.forName)}`;
  if (item.forRole) return `For the ${item.forRole.toLowerCase()}`;
  if (item.needsManager) return 'Needs a manager';
  return null;
}

function TodoRow({ item, me }: { item: TodoItem; me: string }) {
  const done = item.status === 'done';
  const who = forLabel(item, me);
  const meta: string[] = [item.kind];
  if (item.progress && item.progress.total > 1 && !done) meta.push(`${item.progress.done} of ${item.progress.total} steps`);
  meta.push(`From ${item.from}`);
  if (who) meta.push(who);

  return (
    <li>
      <Link
        href={item.href}
        style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '12px 0', textDecoration: 'none', color: 'inherit' }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: 14, fontWeight: 700, lineHeight: 1.35, color: done ? 'var(--color-text-secondary)' : 'var(--color-text-primary)' }}>
            {item.title}
          </p>
          {item.why && !done && (
            <p style={{ ...ui.muted, margin: '3px 0 0', lineHeight: 1.45, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
              {item.why}
            </p>
          )}
          <p style={{ ...ui.muted, margin: '4px 0 0', lineHeight: 1.45 }}>{meta.join(' · ')}</p>
          {(item.nudgedAt || item.pendingSync) && (
            <p style={{ ...ui.muted, margin: '6px 0 0', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {item.nudgedAt && !done && <span style={ui.pill('warn')}>Support Centre sent a reminder at {time(new Date(item.nudgedAt))}</span>}
              {item.pendingSync && (
                <span style={{ ...ui.pill('neutral'), display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <CloudOff size={12} aria-hidden /> Saved on this device, sends when back online
                </span>
              )}
            </p>
          )}
        </div>
        <div style={{ flexShrink: 0, textAlign: 'right' }}>
          {done ? (
            <span style={ui.pill('good')}>Done{item.doneAt ? ` ${item.doneAt}` : ''}</span>
          ) : item.due ? (
            <span style={ui.pill(item.status === 'overdue' ? 'bad' : 'neutral')}>
              {item.status === 'overdue' ? `Overdue, ${item.due.toDateString() === new Date().toDateString() ? time(item.due) : dueLabelOf(item.due)}` : item.status === 'later' ? dueLabelOf(item.due).replace(/^./, c => c.toUpperCase()) : `By ${time(item.due)}`}
            </span>
          ) : null}
          {done && item.doneBy && <p style={{ ...ui.muted, marginTop: 4 }}>{firstName(item.doneBy)}</p>}
        </div>
      </Link>
    </li>
  );
}

function Section({ title, items, me, empty }: { title: string; items: TodoItem[]; me: string; empty?: string }) {
  if (!items.length && !empty) return null;
  return (
    <section aria-label={title} style={{ ...ui.card, gap: 0, padding: '12px 16px 4px' }}>
      <h2 style={{ ...ui.h2, fontSize: 13, color: 'var(--color-text-secondary)' }}>
        {title} <span style={{ fontWeight: 600 }}>{items.length}</span>
      </h2>
      {items.length ? (
        <ul className="row-list" style={ui.rowList}>
          {items.map(i => <TodoRow key={i.id} item={i} me={me} />)}
        </ul>
      ) : (
        <p style={{ ...ui.muted, padding: '10px 0 12px' }}>{empty}</p>
      )}
    </section>
  );
}

/** A shop's day: everything due today, whoever or whatever asked for it. */
export default function ShopTodo({ siteId }: { siteId: string }) {
  const person = personFor(siteId);
  const me = memberNamed(person.name);
  const items = useShopTodo(siteId);
  usePendingSync(siteId);
  const [view, setView] = useState<'me' | 'everyone'>('me');
  const mine = items.filter(i => isForMe(i, me));
  const shown = view === 'me' ? mine : items;
  const open = (list: TodoItem[]) => list.filter(i => i.status === 'overdue' || i.status === 'due').length;

  return (
    <div style={{ maxWidth: 620, margin: '0 auto', padding: '20px 16px 48px', display: 'flex', flexDirection: 'column', gap: 14, fontFamily: 'var(--font-primary)' }}>
      <div>
        <h1 style={ui.h1}>To do at {shopName(siteId)}</h1>
        <p style={{ ...ui.muted, marginTop: 4 }}>
          {person.name}, {person.role.toLowerCase()}
          {me?.shift ? `, on ${me.shift.replace('-', ' to ')} today` : ''}
        </p>
      </div>

      <ShopBriefing siteId={siteId} me={person.name} items={items} mine={mine} />

      <div role="group" aria-label="Whose tasks" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        {([['me', `For me (${open(mine)})`], ['everyone', `Everyone at the shop (${open(items)})`]] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={view === id}
            onClick={() => setView(id)}
            style={{
              ...ui.ghostBtn,
              background: view === id ? 'var(--color-accent-active)' : '#fff',
              color: view === id ? 'var(--color-text-on-active)' : 'var(--color-text-primary)',
              borderColor: view === id ? 'var(--color-accent-active)' : 'var(--color-border)',
            }}
          >
            {label}
          </button>
        ))}
        <Link href="/checklists/history" style={{ ...ui.ghostBtn, marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none' }}>
          <History size={14} aria-hidden /> History
        </Link>
      </div>

      <Section title="Overdue" items={shown.filter(i => i.status === 'overdue')} me={person.name} />
      <Section
        title="Due today"
        items={shown.filter(i => i.status === 'due')}
        me={person.name}
        empty={view === 'me' ? 'Nothing else for you today. Switch to Everyone at the shop to help the team.' : 'Nothing else due today.'}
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
