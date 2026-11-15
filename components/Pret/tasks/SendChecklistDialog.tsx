'use client';

import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { ChecklistTemplate } from '@/app/checklists/types';
import SendTaskCard from './SendTaskCard';
import type { TaskAsk } from './parseTask';

/** Send a checklist (or part of it) from the Checklists screen, with the same card the chat uses. */
export default function SendChecklistDialog({ template, senderSite, onClose }: { template: ChecklistTemplate; senderSite: string; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const ask: TaskAsk = {
    recipients: senderSite === 'all-sites' ? [] : [{ kind: 'shop', siteId: senderSite }],
    notes: [],
    title: template.name,
    steps: template.questions,
    templateId: template.id,
    part: 'whole',
    needsManager: false,
  };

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
        aria-label={`Send ${template.name}`}
        tabIndex={-1}
        onClick={e => e.stopPropagation()}
        style={{ width: 'min(680px, 100%)', height: '100%', overflowY: 'auto', background: 'var(--color-bg-surface)', padding: '20px', display: 'flex', flexDirection: 'column', gap: 12, outline: 'none' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: 'var(--color-text-primary)' }}>Send {template.name}</h2>
          <button type="button" onClick={onClose} aria-label="Close" style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 6, display: 'inline-flex' }}>
            <X size={18} aria-hidden />
          </button>
        </div>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
          Send the whole checklist, one section or a single step. It lands on each shop&rsquo;s To do list. You can also type this on the home screen, like {`“send the ${template.name.toLowerCase()} to Islington by 8am”`}.
        </p>
        <SendTaskCard ask={ask} senderSite={senderSite} state="pending" onSent={() => {}} onCancel={onClose} />
      </div>
    </div>
  );
}
