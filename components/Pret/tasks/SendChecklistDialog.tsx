'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { X } from 'lucide-react';
import type { ChecklistTemplate } from '@/app/checklists/types';
import { RecallForm } from '@/components/Pret/recall/RecallDesk';
import SendTaskCard from './SendTaskCard';
import type { TaskAsk } from './parseTask';

type Kind = 'task' | 'recall';

/** Send a checklist (or part of it), a new task when there's no template, or a BFL recall. */
export default function SendChecklistDialog({ template, senderSite, onClose }: { template?: ChecklistTemplate; senderSite: string; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [kind, setKind] = useState<Kind>('task');
  const ask: TaskAsk = {
    recipients: senderSite === 'all-sites' ? [] : [{ kind: 'shop', siteId: senderSite }],
    notes: [],
    title: template?.name ?? '',
    steps: template?.questions ?? [],
    templateId: template?.id,
    part: template ? 'whole' : 'new',
    needsManager: false,
  };
  const name = template ? `Send ${template.name}` : 'Send a task';
  const canRecall = !template && senderSite === 'all-sites';

  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 400, background: 'rgba(0, 28, 53, 0.35)', display: 'flex', justifyContent: 'flex-end' }} onClick={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={name}
        tabIndex={-1}
        onClick={e => e.stopPropagation()}
        style={{ width: 'min(680px, 100%)', height: '100%', overflowY: 'auto', background: 'var(--color-bg-surface)', padding: '20px', display: 'flex', flexDirection: 'column', gap: 12, outline: 'none' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: 'var(--color-text-primary)' }}>{name}</h2>
          <button type="button" onClick={onClose} aria-label="Close" style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 6, display: 'inline-flex' }}>
            <X size={18} aria-hidden />
          </button>
        </div>
        {canRecall && (
          <div role="group" aria-label="Type of task" style={{ display: 'flex', gap: 8 }}>
            {(['task', 'recall'] as const).map(k => (
              <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} style={kind === k ? KIND_ON : KIND}>
                {k === 'task' ? 'Task' : 'Recall'}
              </button>
            ))}
          </div>
        )}
        <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
          {template
            ? `Send the whole checklist, one section or a single step. It lands on each shop’s day plan. You can also type this on the home screen, like “send the ${template.name.toLowerCase()} to Islington by 8am”.`
            : kind === 'recall'
              ? 'When BFL recalls a batch, send it to the shops that received it. Each shop counts what it has, the stock comes off, and the recall credit goes to BFL.'
              : 'Name it, add the steps and choose who. You can also type it on the home screen, like “ask every shop to check the fridge seals by 3pm”.'}
        </p>
        {kind === 'recall' && canRecall
          ? <RecallForm onDone={onClose} />
          : <SendTaskCard ask={ask} senderSite={senderSite} state="pending" onSent={() => {}} onCancel={onClose} />}
      </div>
    </div>
  );
}

const KIND: CSSProperties = { minHeight: 40, padding: '0 16px', borderRadius: 999, border: '1px solid var(--color-border)', background: '#ffffff', color: 'var(--color-text-primary)', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--font-primary)' };
const KIND_ON: CSSProperties = { ...KIND, background: 'var(--color-accent-active)', borderColor: 'var(--color-accent-active)', color: 'var(--color-text-on-active)' };
