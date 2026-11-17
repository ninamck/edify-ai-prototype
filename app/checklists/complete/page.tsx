'use client';

import { useRouter } from 'next/navigation';
import {
  ClipboardList,
  Clock,
  MapPin,
  ChevronRight,
  CheckCircle2,
  History,
  AlertTriangle,
  UserCheck,
  Banknote,
} from 'lucide-react';
import { useCorrectiveActions } from '../correctiveActionsStore';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import { COUNT_TASK_LABEL, useCountTasks, whenDate, whenLabel, type CountTask } from '@/components/Pret/countStore';
import { useCashTasks } from '@/components/Pret/cash/useCashShop';
import { hmLabel } from '@/components/Pret/cashFixtures';
import type { CashTask } from '@/components/Pret/cashStore';
import { useChecklistStore, mergeInstances } from '../templatesStore';
import type { ChecklistInstance, CorrectiveAction, InstanceStatus, UserRole } from '../types';
import { SupportCentreTodo } from '@/components/Pret/tasks/ShopTodo';
import DayPlan from '@/components/Pret/dayplan/DayPlan';
import { shopOf } from '@/components/Pret/tasks/teams';

const STATUS_CONFIG: Record<InstanceStatus, { label: string; bg: string; text: string }> = {
  pending: { label: 'Pending', bg: '#FEF6DA', text: '#001C35' },
  in_progress: { label: 'In progress', bg: '#E4EDFB', text: '#3D5CA6' },
  complete: { label: 'Complete', bg: '#E3F2E8', text: '#166534' },
};

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  manager: 'Manager',
  employee: 'Employee',
};

function StatusPill({ status }: { status: InstanceStatus }) {
  const cfg = STATUS_CONFIG[status];
  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      padding: '3px 9px',
      borderRadius: '100px',
      fontSize: '12px',
      fontWeight: 700,
      background: cfg.bg,
      color: cfg.text,
    }}>
      {cfg.label}
    </span>
  );
}

function InstanceCard({ instance, onClick }: { instance: ChecklistInstance; onClick: () => void }) {
  const isComplete = instance.status === 'complete';

  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        width: '100%',
        textAlign: 'left',
        display: 'flex',
        alignItems: 'center',
        gap: '14px',
        padding: '16px',
        borderRadius: '12px',
        border: '1px solid var(--color-border-subtle)',
        background: isComplete ? 'var(--color-bg-surface)' : '#fff',
        boxShadow: isComplete ? 'none' : '0 1px 4px rgba(0, 28, 53,0.07)',
        cursor: 'pointer',
        fontFamily: 'var(--font-primary)',
        opacity: isComplete ? 0.85 : 1,
        transition: 'box-shadow 0.15s ease, border-color 0.15s ease',
      }}
    >
      {/* Icon */}
      <div style={{
        width: '44px',
        height: '44px',
        borderRadius: '10px',
        background: isComplete ? '#E3F2E8' : 'var(--color-bg-surface)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}>
        {isComplete
          ? <CheckCircle2 size={22} color="#166534" />
          : <ClipboardList size={20} color="var(--color-text-secondary)" />
        }
      </div>

      {/* Content */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: '14px',
          fontWeight: 700,
          color: 'var(--color-text-primary)',
          marginBottom: '4px',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}>
          {instance.templateName}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
          <StatusPill status={instance.status} />
          <span style={{
            fontSize: '12px', fontWeight: 500,
            color: 'var(--color-text-secondary)',
            display: 'flex',
            alignItems: 'center',
            gap: '3px',
          }}>
            <Clock size={11} />
            {instance.dueLabel}
          </span>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: '3px' }}>
            <MapPin size={11} />
            {instance.site}
          </span>
          <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-muted)' }}>
            {ROLE_LABELS[instance.assignedRole]} · {instance.questionCount} questions
          </span>
        </div>

        {/* Progress bar for in_progress */}
        {instance.status === 'in_progress' && instance.answers.length > 0 && (
          <div style={{ marginTop: '8px' }}>
            <div style={{
              height: '4px',
              borderRadius: '100px',
              background: 'var(--color-border-subtle)',
              overflow: 'hidden',
            }}>
              <div style={{
                height: '100%',
                width: `${Math.round((instance.answers.length / instance.questionCount) * 100)}%`,
                background: 'var(--color-accent-active)',
                borderRadius: '100px',
                transition: 'width 0.3s ease',
              }} />
            </div>
            <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-muted)', marginTop: '3px', display: 'block' }}>
              {instance.answers.length} of {instance.questionCount} answered
            </span>
          </div>
        )}
      </div>

      <ChevronRight size={16} color="var(--color-text-muted)" style={{ flexShrink: 0 }} />
    </button>
  );
}

// ─── Corrective action card ───────────────────────────────────────────────────

function CorrectiveActionCard({ action, onClick }: { action: CorrectiveAction; onClick: () => void }) {
  const isOpen = action.status !== 'resolved';
  const statusLabel = action.status === 'open' ? 'Open' : action.status === 'in_progress' ? 'In progress' : 'Resolved';

  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        width: '100%',
        textAlign: 'left',
        display: 'flex',
        alignItems: 'flex-start',
        gap: '14px',
        padding: '16px',
        borderRadius: '12px',
        border: isOpen ? '1px solid #E89AAE' : '1px solid var(--color-border-subtle)',
        boxShadow: isOpen ? 'inset 3px 0 0 #B01038, 0 1px 4px rgba(0, 28, 53, 0.07)' : 'none',
        background: isOpen ? '#fff' : 'var(--color-bg-surface)',
        cursor: 'pointer',
        fontFamily: 'var(--font-primary)',
        opacity: isOpen ? 1 : 0.85,
        transition: 'box-shadow 0.15s ease, border-color 0.15s ease',
      }}
    >
      <div style={{
        width: '44px',
        height: '44px',
        borderRadius: '10px',
        background: isOpen ? '#FCE5EB' : '#E3F2E8',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}>
        {isOpen
          ? <AlertTriangle size={20} color="#B01038" />
          : <CheckCircle2 size={22} color="#166534" />
        }
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: '14px',
          fontWeight: 700,
          color: 'var(--color-text-primary)',
          marginBottom: '4px',
          lineHeight: 1.35,
        }}>
          {action.questionText}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '3px 9px',
            borderRadius: '100px',
            fontSize: '12px',
            fontWeight: 700,
            background: action.status === 'open' ? '#FCE5EB' : action.status === 'in_progress' ? '#E4EDFB' : '#E3F2E8',
            color: action.status === 'open' ? '#B01038' : action.status === 'in_progress' ? '#3D5CA6' : '#166534',
          }}>
            {statusLabel}
          </span>
          {action.severity && (
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '3px 9px',
              borderRadius: '100px',
              fontSize: '12px',
              fontWeight: 700,
              background: action.severity === 'critical' ? '#FDE8E8' : action.severity === 'medium' ? '#FEF6DA' : '#EFF5E1',
              color: action.severity === 'critical' ? '#B91C1C' : action.severity === 'medium' ? '#B45309' : '#4D7C0F',
            }}>
              {action.severity === 'critical' ? 'Critical' : action.severity === 'medium' ? 'Medium' : 'Low'}
            </span>
          )}
          <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)', display: 'flex', alignItems: 'center', gap: '3px' }}>
            <UserCheck size={11} />
            {action.assigneeName}
          </span>
        </div>

        <div style={{
          fontSize: '12px',
          fontWeight: 500,
          color: 'var(--color-text-muted)',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          lineHeight: 1.45,
          marginBottom: '6px',
        }}>
          &ldquo;{action.issueSummary}&rdquo;
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: '3px' }}>
            <MapPin size={11} />
            {action.site}
          </span>
          <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-muted)' }}>
            {action.templateName} · raised by {action.raisedBy}
          </span>
        </div>
      </div>

      <ChevronRight size={16} color="var(--color-text-muted)" style={{ flexShrink: 0, alignSelf: 'center' }} />
    </button>
  );
}

function CountTaskCard({ task, onClick }: { task: CountTask; onClick: () => void }) {
  const overdue = task.status === 'open' && whenDate(task.dueAt).getTime() < Date.now();
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'flex-start', gap: '12px', width: '100%', textAlign: 'left',
        padding: '14px 16px', borderRadius: '12px', border: '1px solid var(--color-border-subtle)',
        background: '#fff', cursor: 'pointer', fontFamily: 'var(--font-primary)',
      }}
    >
      <ClipboardList size={18} color="var(--color-text-secondary)" style={{ flexShrink: 0, marginTop: 2 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
          <span style={{ padding: '2px 8px', borderRadius: '100px', background: 'var(--color-bg-hover)', fontSize: '12px', fontWeight: 700, color: 'var(--color-text-primary)' }}>
            {COUNT_TASK_LABEL[task.kind]}
          </span>
          <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-text-primary)' }}>{task.title}</span>
        </div>
        <div style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)', lineHeight: 1.45 }}>{task.why}</div>
        <div style={{ marginTop: '6px', fontSize: '12px', fontWeight: 600, color: overdue ? '#B01038' : 'var(--color-text-secondary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
          <Clock size={11} />
          {task.status === 'done'
            ? `Done by ${task.doneBy} ${whenLabel(task.doneAt ?? task.dueAt)}${task.found ? ` · ${task.found}` : ''}`
            : `${overdue ? 'Overdue, was due' : 'Due'} ${whenLabel(task.dueAt)} · ${task.productIds.length} lines · from ${task.raisedBy}`}
        </div>
      </div>
      <ChevronRight size={16} color="var(--color-text-muted)" style={{ flexShrink: 0, alignSelf: 'center' }} />
    </button>
  );
}

function CashTaskCard({ task, onClick }: { task: CashTask; onClick: () => void }) {
  const overdue = task.status === 'overdue';
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'flex-start', gap: '12px', width: '100%', textAlign: 'left',
        padding: '14px 16px', borderRadius: '12px', border: '1px solid var(--color-border-subtle)',
        background: '#fff', cursor: 'pointer', fontFamily: 'var(--font-primary)',
      }}
    >
      <Banknote size={18} color="var(--color-text-secondary)" style={{ flexShrink: 0, marginTop: 2 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
          <span style={{ padding: '2px 8px', borderRadius: '100px', background: 'var(--color-bg-hover)', fontSize: '12px', fontWeight: 700, color: 'var(--color-text-primary)' }}>
            Cash
          </span>
          <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-text-primary)' }}>{task.label}</span>
        </div>
        {task.detail && <div style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)', lineHeight: 1.45 }}>{task.detail}</div>}
        <div style={{ marginTop: '6px', fontSize: '12px', fontWeight: 600, color: overdue ? '#B01038' : 'var(--color-text-secondary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
          <Clock size={11} />
          {task.status === 'done' ? `Done ${task.doneAt}, ${task.doneBy}` : `${overdue ? 'Overdue, was due' : 'Due'} by ${hmLabel(task.due)}`}
        </div>
      </div>
      <ChevronRight size={16} color="var(--color-text-muted)" style={{ flexShrink: 0, alignSelf: 'center' }} />
    </button>
  );
}

export default function CompleteTasksPage() {
  const { activeSiteId, brand } = useActiveSite();
  if (brand === 'pret' && activeSiteId === 'all-sites') return <SupportCentreTodo />;
  if (brand === 'pret' && shopOf(activeSiteId)) return <DayPlan key={activeSiteId} siteId={activeSiteId} />;
  return <GenericTodo />;
}

function GenericTodo() {
  const router = useRouter();
  const { activeSiteId } = useActiveSite();
  const [countTasks] = useCountTasks();
  const shopCounts = countTasks.filter((t) => t.siteId === activeSiteId);
  const cashTasks = useCashTasks();
  const openCash = cashTasks.filter((t) => t.status === 'due' || t.status === 'overdue');
  const doneCash = cashTasks.filter((t) => t.status === 'done');
  const openCounts = shopCounts.filter((t) => t.status === 'open');
  const doneCounts = shopCounts.filter((t) => t.status === 'done');
  const correctiveActions = useCorrectiveActions();
  const store = useChecklistStore();
  const instances = mergeInstances(store.instances);

  const pending = instances.filter((i) => i.status !== 'complete');
  const complete = instances.filter((i) => i.status === 'complete');
  const openActions = correctiveActions.filter((a) => a.status !== 'resolved');
  const resolvedActions = correctiveActions.filter((a) => a.status === 'resolved');

  return (
    <div style={{ minHeight: '100%', background: '#fff' }}>
      {/* Mobile-friendly max-width container */}
      <div style={{ maxWidth: '560px', margin: '0 auto', padding: '20px 16px 40px' }}>

        {/* Summary strip */}
        <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
          <div style={summaryCardStyle}>
            <span style={{ fontSize: '22px', fontWeight: 800, color: 'var(--color-text-primary)' }}>{pending.length + openCounts.length + openCash.length}</span>
            <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)', fontWeight: 500 }}>To do</span>
          </div>
          <div style={summaryCardStyle}>
            <span style={{ fontSize: '22px', fontWeight: 800, color: '#166534' }}>{complete.length + doneCounts.length + doneCash.length}</span>
            <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)', fontWeight: 500 }}>Done today</span>
          </div>
          <button
            type="button"
            onClick={() => router.push('/checklists/history')}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '14px 16px',
              borderRadius: '10px',
              border: '1px solid var(--color-border-subtle)',
              background: 'var(--color-bg-surface)',
              gap: '3px',
              cursor: 'pointer',
              fontFamily: 'var(--font-primary)',
              flexShrink: 0,
            }}
          >
            <History size={18} color="var(--color-text-secondary)" />
            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-text-secondary)' }}>History</span>
          </button>
        </div>

        {/* Corrective actions assigned to this store */}
        {openActions.length > 0 && (
          <div style={{ marginBottom: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <div style={sectionHeaderStyle}>Corrective actions</div>
              <button
                type="button"
                onClick={() => router.push('/checklists/actions')}
                style={{
                  border: 'none',
                  background: 'none',
                  padding: 0,
                  marginBottom: '10px',
                  fontSize: '12px',
                  fontWeight: 600,
                  color: 'var(--color-accent-active)',
                  cursor: 'pointer',
                  fontFamily: 'var(--font-primary)',
                }}
              >
                View all actions →
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {openActions.map((a) => (
                <CorrectiveActionCard
                  key={a.id}
                  action={a}
                  onClick={() => router.push(`/checklists/actions/${a.id}`)}
                />
              ))}
            </div>
          </div>
        )}

        {/* Pending section */}
        {pending.length + openCounts.length + openCash.length > 0 && (
          <div style={{ marginBottom: '24px' }}>
            <div style={sectionHeaderStyle}>To do</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {openCash.map((t) => (
                <CashTaskCard key={t.id} task={t} onClick={() => router.push(t.href)} />
              ))}
              {openCounts.map((t) => (
                <CountTaskCard key={t.id} task={t} onClick={() => router.push(`/stock?tab=stocktake&task=${t.id}`)} />
              ))}
              {pending.map((inst) => (
                <InstanceCard
                  key={inst.id}
                  instance={inst}
                  onClick={() => router.push(`/checklists/complete/${inst.id}`)}
                />
              ))}
            </div>
          </div>
        )}

        {/* Complete section */}
        {complete.length + doneCounts.length + doneCash.length > 0 && (
          <div>
            <div style={sectionHeaderStyle}>Completed today</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {doneCash.map((t) => (
                <CashTaskCard key={t.id} task={t} onClick={() => router.push('/cash/today')} />
              ))}
              {doneCounts.map((t) => (
                <CountTaskCard key={t.id} task={t} onClick={() => router.push('/stock?tab=stocktake')} />
              ))}
              {complete.map((inst) => (
                <InstanceCard
                  key={inst.id}
                  instance={inst}
                  onClick={() => router.push(`/checklists/history/${inst.id}`)}
                />
              ))}
            </div>
          </div>
        )}

        {/* Resolved corrective actions */}
        {resolvedActions.length > 0 && (
          <div style={{ marginTop: '24px' }}>
            <div style={sectionHeaderStyle}>Resolved corrective actions</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {resolvedActions.map((a) => (
                <CorrectiveActionCard
                  key={a.id}
                  action={a}
                  onClick={() => router.push(`/checklists/actions/${a.id}`)}
                />
              ))}
            </div>
          </div>
        )}

        {instances.length === 0 && (
          <div style={{ padding: '60px 0', textAlign: 'center' }}>
            <CheckCircle2 size={40} color="#166534" style={{ marginBottom: '12px' }} />
            <p style={{ fontSize: '16px', fontWeight: 700, color: 'var(--color-text-primary)', margin: '0 0 4px' }}>
              All done!
            </p>
            <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', margin: 0 }}>
              No checklists due right now.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

const summaryCardStyle: React.CSSProperties = {
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  padding: '14px 12px',
  borderRadius: '10px',
  border: '1px solid var(--color-border-subtle)',
  background: 'var(--color-bg-surface)',
  gap: '2px',
};

const sectionHeaderStyle: React.CSSProperties = {
  fontSize: '12px',
  fontWeight: 700,
  letterSpacing: '0.04em',
  color: 'var(--color-text-muted)',
  marginBottom: '10px',
};
