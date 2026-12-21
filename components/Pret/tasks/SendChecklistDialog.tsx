'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { X } from 'lucide-react';
import type { ChecklistTemplate } from '@/app/checklists/types';
import SeventyFiveBForm from '@/components/Pret/credits/SeventyFiveBForm';
import { RecallForm } from '@/components/Pret/recall/RecallDesk';
import { useDayPlans } from '@/components/Pret/dayplan/plans/store';
import RepeatingTaskCard from '@/components/Pret/dayplan/plans/RepeatingTaskCard';
import * as ui from '@/components/Pret/supportCentreUi';
import SendTaskCard from './SendTaskCard';
import type { TaskAsk } from './parseTask';

export type NewTaskKind = 'once' | 'repeat' | 'recall' | '75b';

const LABEL: Record<NewTaskKind, string> = { once: 'One-off', repeat: 'Repeating', recall: 'Recall', '75b': '75B special credit' };

/**
 * Everything the Support Centre asks shops to do starts here: a one-off task,
 * a repeating task in the day plan, a BFL recall or a 75B. With a checklist
 * passed in, it only sends that checklist.
 */
export default function SendChecklistDialog({ template, senderSite, onClose, initialKind = 'once' }: {
  template?: ChecklistTemplate;
  senderSite: string;
  onClose: () => void;
  initialKind?: NewTaskKind;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const hq = !template && senderSite === 'all-sites';
  const kinds: NewTaskKind[] = hq ? ['once', 'repeat', 'recall', '75b'] : ['once'];
  const [kind, setKind] = useState<NewTaskKind>(kinds.includes(initialKind) ? initialKind : 'once');
  const ask: TaskAsk = {
    recipients: senderSite === 'all-sites' ? [] : [{ kind: 'shop', siteId: senderSite }],
    notes: [],
    title: template?.name ?? '',
    steps: template?.questions ?? [],
    templateId: template?.id,
    part: template ? 'whole' : 'new',
    needsManager: false,
  };
  const name = template ? `Send ${template.name}` : 'New task';

  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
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
        {kinds.length > 1 && (
          <div role="group" aria-label="Type of task" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {kinds.map(k => (
              <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} style={kind === k ? KIND_ON : KIND}>{LABEL[k]}</button>
            ))}
          </div>
        )}
        {kind === 'recall' ? <RecallForm onDone={onClose} />
          : kind === '75b' ? <SeventyFiveBForm onDone={onClose} />
          : kind === 'repeat' ? <RepeatingTask onClose={onClose} />
          : <SendTaskCard ask={ask} senderSite={senderSite} state="pending" onSent={() => {}} onCancel={onClose} oneOff={hq} />}
      </div>
    </div>,
    document.body,
  );
}

/** A repeating task goes into the day plan draft, and reaches shops when the day plan is published. */
function RepeatingTask({ onClose }: { onClose: () => void }) {
  const { draft, edit } = useDayPlans();
  const onChecklists = usePathname() === '/checklists';
  const [added, setAdded] = useState<string | null>(null);

  if (added) {
    return (
      <div style={{ ...ui.card, gap: 12 }}>
        <p role="status" style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Added &ldquo;{added}&rdquo; to the day plan</p>
        <p style={{ ...ui.muted, fontSize: 13.5 }}>Shops get it once you publish the day plan.</p>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
          {onChecklists
            ? <button type="button" style={ui.primaryBtn} onClick={onClose}>Done</button>
            : <Link href="/checklists" style={{ ...ui.primaryBtn, textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}>Review and publish</Link>}
          {!onChecklists && <button type="button" style={ui.textBtn} onClick={onClose}>Publish later</button>}
        </div>
      </div>
    );
  }
  return <RepeatingTaskCard setup={draft} edit={edit} onAdded={setAdded} onCancel={onClose} />;
}

const KIND: CSSProperties = { minHeight: 40, padding: '0 16px', borderRadius: 999, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', background: '#ffffff', color: 'var(--color-text-primary)', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--font-primary)' };
const KIND_ON: CSSProperties = { ...KIND, background: 'var(--color-accent-active)', borderColor: 'var(--color-accent-active)', color: 'var(--color-text-on-active)' };
