'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, ClipboardList, Edit2, Clock, MapPin, Users, History, AlertTriangle, Bell, Send } from 'lucide-react';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import SendChecklistDialog from '@/components/Pret/tasks/SendChecklistDialog';
import TasksTab from '@/components/Pret/dayplan/plans/TasksTab';
import { useDayPlans } from '@/components/Pret/dayplan/plans/store';
import { CHECKLISTS, listOf } from '@/components/Pret/dayplan/plans/data';
import { planChecklistId, planChecklistTemplates, registerPlanChecklists } from '@/components/Pret/dayplan/plans/shopRecords';
import { usePretState } from '@/components/Pret/pretStore';
import { CHECKLISTS_TAB_KEY, type ChecklistsTab } from './tabs';
import { MOCK_USERS } from './mockData';
import { useChecklistStore, mergeTemplates, mergeHistoryInstances } from './templatesStore';
import type { ChecklistTemplate, Frequency, UserRole } from './types';

const FREQUENCY_LABELS: Record<Frequency, string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
  once: 'One-off',
};

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  manager: 'Manager',
  employee: 'Employee',
};

// Role chips ride the categorical chip palette (fixed per value, never
// status colours).
const ROLE_COLORS: Record<UserRole, { bg: string; text: string }> = {
  admin: { bg: '#E9E8F7', text: '#191484' },
  manager: { bg: '#EFF5E1', text: '#4D7C0F' },
  employee: { bg: '#E0F2F7', text: '#0E7490' },
};

function Pill({ label, color }: { label: string; color?: { bg: string; text: string } }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '2px 8px',
        borderRadius: '100px',
        fontSize: '12px',
        fontWeight: 600,
        background: color?.bg ?? 'var(--color-bg-surface)',
        color: color?.text ?? 'var(--color-text-secondary)',
        border: color ? 'none' : '1px solid var(--color-border-subtle)',
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </span>
  );
}

function TemplateCard({ template, onEdit, onSend, usedBy }: { template: ChecklistTemplate; onEdit: () => void; onSend?: () => void; usedBy?: string[] }) {
  const notifyNames = template.notifyUserIds
    .map((id) => MOCK_USERS.find((u) => u.id === id)?.name)
    .filter(Boolean)
    .join(', ');

  const rootQuestions = template.questions.filter((q) => !q.parentQuestionId);

  return (
    <div
      style={{
        background: '#fff',
        borderRadius: '10px',
        border: '1px solid var(--color-border-subtle)',
        boxShadow: '0 1px 4px rgba(0, 28, 53,0.07)',
        padding: '16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }}
    >
      {/* Header row */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <ClipboardList size={15} color="var(--color-text-secondary)" />
            <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-text-primary)' }}>
              {template.name}
            </span>
            {!template.active && (
              <span style={{
                padding: '1px 7px',
                borderRadius: '100px',
                background: '#F5F4F2',
                color: 'var(--color-text-muted)',
                fontSize: '12px',
                fontWeight: 600,
              }}>
                Inactive
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            {!usedBy?.length && template.assignedRoles.map((r) => (
              <Pill key={r} label={ROLE_LABELS[r]} color={ROLE_COLORS[r]} />
            ))}
            {usedBy ? (
              <Pill label={usedBy.length ? `Used by ${listOf(usedBy)}` : 'Sent when needed'} />
            ) : (
              <>
                <Pill label={FREQUENCY_LABELS[template.frequency]} />
                {template.timeOfDay && (
                  <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)', display: 'flex', alignItems: 'center', gap: '3px' }}>
                    <Clock size={11} />
                    {template.timeOfDay}
                  </span>
                )}
              </>
            )}
            {template.version && template.version > 1 && (
              <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)' }}>Version {template.version}</span>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
        {onSend && (
          <button
            type="button"
            onClick={onSend}
            style={{
              display: 'flex', alignItems: 'center', gap: '5px', padding: '7px 12px', borderRadius: '8px', border: 'none',
              background: 'var(--color-accent-active)', fontSize: '12px', fontWeight: 600, color: 'var(--color-text-on-active)',
              cursor: 'pointer', whiteSpace: 'nowrap', fontFamily: 'var(--font-primary)',
            }}
          >
            <Send size={12} aria-hidden />
            Send
          </button>
        )}
        <button
          onClick={onEdit}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            padding: '7px 12px',
            borderRadius: '8px',
            border: '1px solid var(--color-border)',
            background: '#fff',
            fontSize: '12px',
            fontWeight: 600,
            color: 'var(--color-text-secondary)',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            flexShrink: 0,
            fontFamily: 'var(--font-primary)',
          }}
        >
          <Edit2 size={12} />
          Edit
        </button>
        </div>
      </div>

      {/* Meta row */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          <MapPin size={12} color="var(--color-text-muted)" />
          <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)' }}>
            {template.sites.length === 1
              ? template.sites[0]
              : `${template.sites.length} sites`}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          <ClipboardList size={12} color="var(--color-text-muted)" />
          <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)' }}>
            {rootQuestions.length} {rootQuestions.length === 1 ? 'question' : 'questions'}
          </span>
        </div>

        {notifyNames && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
            <Users size={12} color="var(--color-text-muted)" />
            <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)' }}>
              Notify {notifyNames}
            </span>
          </div>
        )}
      </div>

      {/* Site pills (if multiple) */}
      {template.sites.length > 1 && (
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {template.sites.map((s) => (
            <Pill key={s} label={s} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function ManageChecklistsPage() {
  const router = useRouter();
  const store = useChecklistStore();
  // Hidden templates are frozen copies made when a task is sent; they live with the task, not here.
  const templates = mergeTemplates(store.templates).filter((t) => !t.hidden);
  const [activeFilter, setActiveFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const { activeSiteId, brand } = useActiveSite();
  const [sending, setSending] = useState<ChecklistTemplate | null>(null);
  const [newTask, setNewTask] = useState(false);
  const pret = brand === 'pret';
  // Chosen in the top bar, which the layout draws.
  const [tab] = usePretState<ChecklistsTab>(CHECKLISTS_TAB_KEY, 'tasks');

  // For Pret the task holds the time; a checklist is what a task opens, or something sent when needed.
  const { draft } = useDayPlans();
  const taskChecklists = CHECKLISTS.filter((c) => draft.tasks.some((t) => t.kind === 'checklist' && t.checklist === c.name));
  const taskKey = taskChecklists.map((c) => c.name).join('|');
  useEffect(() => {
    if (pret) registerPlanChecklists(CHECKLISTS.filter((c) => taskKey.split('|').includes(c.name)));
  }, [pret, taskKey]);
  const usedBy = (tpl: ChecklistTemplate) =>
    draft.tasks.filter((t) => t.kind === 'checklist' && t.checklist && planChecklistId(t.checklist) === tpl.id).map((t) => t.title);
  const inTasks = planChecklistTemplates(taskChecklists).map((t) => store.templates.find((s) => s.id === t.id) ?? t);

  const byFilter = (t: ChecklistTemplate) => {
    if (activeFilter === 'active') return t.active;
    if (activeFilter === 'inactive') return !t.active;
    return true;
  };
  const filtered = templates.filter(byFilter).sort((a, b) => (pret ? Number(!a.id.startsWith('pret-')) - Number(!b.id.startsWith('pret-')) : 0));
  const card = (tpl: ChecklistTemplate) => (
    <TemplateCard
      key={tpl.id}
      template={tpl}
      onEdit={() => router.push(`/checklists/${tpl.id}`)}
      onSend={pret ? () => setSending(tpl) : undefined}
      usedBy={pret ? usedBy(tpl) : undefined}
    />
  );

  const history = mergeHistoryInstances(store.instances);
  const recentFlagged = history.filter((inst) => {
    // Quick flag check — any 'No' checkbox answer
    return inst.answers.some((a) => a.value === false);
  });

  return (
    <div style={{ padding: '24px', maxWidth: '860px', margin: '0 auto' }}>

      {/* History entry point card */}
      <button
        type="button"
        onClick={() => router.push('/checklists/history')}
        style={{
          width: '100%',
          textAlign: 'left',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
          padding: '14px 18px',
          borderRadius: '10px',
          border: recentFlagged.length > 0 ? '1px solid #EAD173' : '1px solid var(--color-border-subtle)',
          background: recentFlagged.length > 0 ? '#FEF6DA' : 'var(--color-bg-surface)',
          marginBottom: '20px',
          cursor: 'pointer',
          fontFamily: 'var(--font-primary)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '36px',
            height: '36px',
            borderRadius: '8px',
            background: recentFlagged.length > 0 ? '#FEF3C7' : '#fff',
            border: '1px solid var(--color-border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}>
            {recentFlagged.length > 0
              ? <AlertTriangle size={16} color="#001C35" />
              : <History size={16} color="var(--color-text-secondary)" />
            }
          </div>
          <div>
            <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-text-primary)' }}>
              View completion history
            </div>
            <div style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)', marginTop: '1px' }}>
              {history.length} completed records
              {recentFlagged.length > 0 && (
                <span style={{ color: '#B45309', fontWeight: 600 }}>
                  {' '}· {recentFlagged.length} with flags needing review
                </span>
              )}
            </div>
          </div>
        </div>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0 }}>
          <path d="M6 3l5 5-5 5" stroke="var(--color-text-muted)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </button>

      {/* Page header */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '16px',
        marginBottom: '20px',
        flexWrap: 'wrap',
      }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 700, color: 'var(--color-text-primary)' }}>
            {pret && tab === 'tasks' ? 'Tasks' : 'Checklists'}
          </h1>
          <p style={{ margin: '2px 0 0', fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)' }}>
            {pret
              ? tab === 'tasks' ? `${draft.tasks.length} tasks` : `${inTasks.length + templates.length} checklists`
              : `${templates.filter((t) => t.active).length} active · ${templates.length} total`}
          </p>
        </div>

        {(!pret || tab === 'checklists') && <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            onClick={() => router.push('/checklists/settings/alerts')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 16px',
              borderRadius: '9px',
              background: '#fff',
              border: '1px solid var(--color-border)',
              fontSize: '13px',
              fontWeight: 600,
              color: 'var(--color-text-secondary)',
              cursor: 'pointer',
              fontFamily: 'var(--font-primary)',
            }}
          >
            <Bell size={14} />
            Alert settings
          </button>
          <button
            onClick={() => router.push('/checklists/new')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 16px',
              borderRadius: '9px',
              background: 'var(--color-accent-active)',
              border: 'none',
              fontSize: '13px',
              fontWeight: 600,
              color: '#F4F1EC',
              cursor: 'pointer',
              fontFamily: 'var(--font-primary)',
            }}
          >
            <Plus size={15} strokeWidth={2.5} />
            Create checklist
          </button>
        </div>}
        {pret && tab === 'tasks' && (
          <button
            type="button"
            onClick={() => setNewTask(true)}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '9px 16px', borderRadius: '9px', background: 'var(--color-accent-active)', border: 'none', fontSize: '13px', fontWeight: 600, color: '#F4F1EC', cursor: 'pointer', fontFamily: 'var(--font-primary)' }}
          >
            <Plus size={15} strokeWidth={2.5} />
            New task
          </button>
        )}
        {newTask && <SendChecklistDialog senderSite="all-sites" initialKind="repeat" onClose={() => setNewTask(false)} />}
      </div>

      {pret && tab === 'tasks' ? (
        <div role="tabpanel" aria-label="Tasks"><TasksTab /></div>
      ) : (
      <div role={pret ? 'tabpanel' : undefined} aria-label={pret ? 'Checklists' : undefined}>
      {/* Filter, in the production tab bar chrome */}
      <div role="group" aria-label="Show checklists" style={{ display: 'inline-flex', alignItems: 'center', maxWidth: '100%', overflowX: 'auto', padding: 3, borderRadius: 999, background: 'var(--color-bg-track)', marginBottom: '20px' }}>
        {(['all', 'active', 'inactive'] as const).map((f) => {
          const on = activeFilter === f;
          const n = [...(pret ? inTasks : []), ...templates].filter((t) => (f === 'all' ? true : f === 'active' ? t.active : !t.active)).length;
          return (
            <button
              key={f}
              type="button"
              aria-pressed={on}
              onClick={() => setActiveFilter(f)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0, height: 40, padding: '0 18px', borderRadius: 999, border: 'none', background: on ? 'var(--color-accent-active)' : 'transparent', color: on ? 'var(--color-text-on-active)' : 'var(--color-text-secondary)', fontSize: 13, fontWeight: 600, fontFamily: 'var(--font-primary)', whiteSpace: 'nowrap', cursor: 'pointer' }}
            >
              {f === 'all' ? 'All' : f === 'active' ? 'Active' : 'Inactive'}
              <span style={{ minWidth: 18, padding: '1px 6px', borderRadius: 999, fontSize: 12, fontWeight: 700, lineHeight: 1.25, textAlign: 'center', background: on ? 'rgba(255,255,255,0.25)' : 'var(--color-border-subtle)', color: on ? 'var(--color-text-on-active)' : 'var(--color-text-secondary)' }}>
                {n}<span className="sr-only">{n === 1 ? " checklist" : " checklists"}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Template list */}
      {pret ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {[
            { id: 'used', label: 'Used in tasks', help: 'The task decides when it happens and who does it.', items: inTasks.filter(byFilter) },
            { id: 'sent', label: 'Sent when needed', help: 'Not in any task. Send one to shops when you need it.', items: filtered },
          ].filter((g) => g.items.length).map((g) => (
            <section key={g.id} aria-labelledby={`ckl-${g.id}`} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <h2 id={`ckl-${g.id}`} style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--color-text-primary)' }}>{g.label}</h2>
                <p style={{ margin: '2px 0 0', fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)' }}>{g.help}</p>
              </div>
              {g.items.map(card)}
            </section>
          ))}
        </div>
      ) : (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {filtered.length === 0 ? (
          <div style={{
            padding: '48px 24px',
            textAlign: 'center',
            color: 'var(--color-text-muted)',
            fontSize: '13px',
          }}>
            No checklists found
          </div>
        ) : (
          filtered.map(card)
        )}
      </div>
      )}
      </div>
      )}
      {sending && <SendChecklistDialog template={sending} senderSite={activeSiteId} onClose={() => setSending(null)} />}
    </div>
  );
}
