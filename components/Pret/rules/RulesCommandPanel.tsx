'use client';

import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { newId } from '@/components/Pret/cashStore';
import { CASH_OFFICE, SUPPORT_CENTRE } from '@/components/Pret/people';
import * as ui from '@/components/Pret/supportCentreUi';
import { AREAS, EDIFY_LEVEL, EFFECTS, TRIGGERS, dayLabel, useCatalogue, whereLabel, type CatalogueEntry } from './catalogue';
import { RULE_EXAMPLES, askRules, coveredBy, impactFor, similarTo, type AskResult, type Draft } from './ask';

type Msg = { id: string; role: 'you' | 'edify'; text?: string; result?: AskResult; status?: 'open' | 'done' | 'cancelled'; receipt?: string; addedId?: string };

function bubble(role: 'you' | 'edify'): React.CSSProperties {
  return {
    margin: 0,
    alignSelf: role === 'you' ? 'flex-end' : 'flex-start',
    maxWidth: '88%',
    padding: '9px 12px',
    borderRadius: 12,
    fontSize: 13.5,
    lineHeight: 1.45,
    background: role === 'you' ? 'var(--color-accent-active)' : 'var(--color-bg-surface)',
    color: role === 'you' ? 'var(--color-text-on-active)' : 'var(--color-text-primary)',
    border: role === 'you' ? 'none' : '1px solid var(--color-border-subtle)',
  };
}

const term: React.CSSProperties = { fontSize: 11.5, fontWeight: 700, color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' };

function thenLabel(t: NonNullable<CatalogueEntry['then']>[number]): string {
  if (t.effect === 'ask-reason') return t.detail ? `Ask for ${t.detail.charAt(0).toLowerCase()}${t.detail.slice(1)}` : 'Ask for a reason';
  const level = t.level ? ` (${EDIFY_LEVEL[t.level].toLowerCase()})` : '';
  return `${EFFECTS[t.effect]}${level}${t.detail ? `: ${t.detail}` : ''}`;
}

/** The structure Edify stores and runs, shown under the sentence so nobody has to trust the wording alone. */
export function RuleStructure({ entry }: { entry: Pick<CatalogueEntry, 'when' | 'if' | 'then' | 'where' | 'from'> }) {
  const rows: [string, string][] = [
    ['When', entry.when ? TRIGGERS[entry.when].label : 'Always'],
    ['If', entry.if ?? 'Every time'],
    ['Then', (entry.then ?? []).map(thenLabel).join('; ')],
    ['Where', whereLabel(entry.where)],
    ['From', dayLabel(entry.from)],
  ];
  return (
    <dl style={{ display: 'grid', gridTemplateColumns: '64px 1fr', gap: '4px 10px', margin: 0, fontSize: 13 }}>
      {rows.map(([k, v]) => (
        <div key={k} style={{ display: 'contents' }}>
          <dt style={{ ...term, paddingTop: 2 }}>{k}</dt>
          <dd style={{ margin: 0, color: 'var(--color-text-primary)', lineHeight: 1.45 }}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function DraftCard({ msg, draft, onDone, onCancel, onShow }: { msg: Msg; draft: Draft; onDone: (receipt: string, addedId: string) => void; onCancel: () => void; onShow: (id: string) => void }) {
  const [catalogue, setCatalogue] = useCatalogue();
  const [why, setWhy] = useState('');
  const [replace, setReplace] = useState<string[]>([]);
  const [similar] = useState(() => similarTo(draft, catalogue));
  const [covered] = useState(() => coveredBy(draft, catalogue));
  const impact = impactFor(draft);
  const area = AREAS.find(a => a.id === draft.area)!;

  if (msg.status === 'done') {
    return (
      <p style={bubble('edify')}>
        Done. {msg.receipt}{' '}
        <button type="button" onClick={() => msg.addedId && onShow(msg.addedId)} style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', fontWeight: 600, color: 'var(--color-accent-active)', textDecoration: 'underline', cursor: 'pointer' }}>
          Show me
        </button>
      </p>
    );
  }
  if (msg.status === 'cancelled') return <p style={{ ...bubble('edify'), color: 'var(--color-text-secondary)' }}>Cancelled. Nothing changed.</p>;

  const confirm = () => {
    const id = newId('rule');
    const entry: CatalogueEntry = {
      ...draft,
      id,
      why: why.trim() || undefined,
      setBy: draft.area === 'cash' ? CASH_OFFICE.name : SUPPORT_CENTRE.name,
      reqs: [],
      firedLastWeek: 0,
    };
    setCatalogue(prev => [...prev.filter(e => !replace.includes(e.id)), entry]);
    const replaced = replace.length ? ` It replaces ${replace.length === 1 ? 'one rule' : `${replace.length} rules`}.` : '';
    onDone(`Added to ${area.label}, starting ${dayLabel(draft.from)}.${replaced}`, id);
  };

  return (
    <section aria-label="New rule" style={{ ...ui.card, gap: 12 }}>
      <div>
        <span style={ui.fieldLabel}>New rule · {area.label}</span>
        <p style={{ margin: '4px 0 0', fontSize: 14, fontWeight: 600, lineHeight: 1.45, color: 'var(--color-text-primary)' }}>{draft.sentence}</p>
      </div>
      <div>
        <span style={ui.fieldLabel}>How Edify reads it</span>
        <div style={{ marginTop: 6 }}><RuleStructure entry={draft} /></div>
      </div>

      {covered ? (
        <div style={{ ...ui.card, gap: 6, background: 'var(--color-bg-alert)', borderColor: 'var(--color-warning-border)' }}>
          <strong style={{ fontSize: 13 }}>You already have this</strong>
          <span style={{ fontSize: 13, lineHeight: 1.45 }}>&quot;{covered.sentence}&quot; ({whereLabel(covered.where)}). Adding it changes nothing.</span>
          <button type="button" style={{ ...ui.ghostBtn, alignSelf: 'flex-start' }} onClick={onCancel}>Keep the existing rule</button>
        </div>
      ) : (
        <>
          {similar.length > 0 && (
            <div>
              <span style={ui.fieldLabel}>{similar.length === 1 ? 'A similar rule fires at the same moment' : `${similar.length} similar rules fire at the same moment`}</span>
              <ul className="row-list" style={{ ...ui.rowList, marginTop: 4 }}>
                {similar.map(s => (
                  <li key={s.id} style={{ ...ui.listRow, alignItems: 'flex-start', padding: '8px 0' }}>
                    <span style={{ fontSize: 13, lineHeight: 1.45 }}>
                      {s.sentence}
                      <span style={{ display: 'block', ...ui.muted }}>{whereLabel(s.where)}</span>
                    </span>
                    <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12.5, flexShrink: 0 }}>
                      <input type="checkbox" checked={replace.includes(s.id)} onChange={e => setReplace(p => (e.target.checked ? [...p, s.id] : p.filter(x => x !== s.id)))} />
                      Replace it
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div>
            <span style={ui.fieldLabel}>Tested against the last 4 weeks (demo figures)</span>
            <p style={{ margin: '4px 0 0', fontSize: 13, lineHeight: 1.45 }}>
              It would have fired <strong>{impact.fired} times</strong>, about {impact.perShopWeek} a shop a week. Most at {impact.busiest}.
            </p>
          </div>
          <label style={ui.field}>
            <span style={ui.fieldLabel}>Why (goes in the log)</span>
            <input style={ui.input} value={why} onChange={e => setWhy(e.target.value)} placeholder="Optional" />
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" style={ui.primaryBtn} onClick={confirm}>Confirm</button>
            <button type="button" style={ui.ghostBtn} onClick={onCancel}>Cancel</button>
          </div>
        </>
      )}
    </section>
  );
}

function AnswerCard({ result, onShow }: { result: Extract<AskResult, { kind: 'answer' }>; onShow: (id: string) => void }) {
  const rules = result.entries.filter(e => e.kind === 'rule');
  const others = result.entries.filter(e => e.kind !== 'rule');
  return (
    <section aria-label={result.title} style={{ ...ui.card, gap: 10 }}>
      <div>
        <span style={ui.fieldLabel}>{result.title}</span>
        <p style={{ margin: '4px 0 0', fontSize: 13.5, lineHeight: 1.45 }}>{result.summary}</p>
      </div>
      {[['Rules', rules], ['Values and schedules', others]].map(([label, list]) =>
        (list as CatalogueEntry[]).length ? (
          <div key={label as string}>
            <span style={ui.fieldLabel}>{label as string}</span>
            <ul className="row-list" style={{ ...ui.rowList, marginTop: 4 }}>
              {(list as CatalogueEntry[]).map(e => (
                <li key={e.id} style={{ ...ui.listRow, alignItems: 'flex-start', padding: '7px 0' }}>
                  <button type="button" onClick={() => onShow(e.id)} style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', fontSize: 13, lineHeight: 1.45, textAlign: 'left', color: 'var(--color-text-primary)', cursor: 'pointer', textDecoration: 'underline', textDecorationColor: 'var(--color-border-subtle)' }}>
                    {e.sentence}
                  </button>
                  {e.kind === 'rule' && <span style={{ ...ui.muted, flexShrink: 0 }}>{e.firedLastWeek ?? 0} last week</span>}
                </li>
              ))}
            </ul>
          </div>
        ) : null,
      )}
    </section>
  );
}

/** The Command Centre, opened from Rules: describe a rule or ask about them. Nothing changes until you confirm. */
export default function RulesCommandPanel({ request, onClose, onShow }: { request: { text: string; n: number } | null; onClose: () => void; onShow: (id: string) => void }) {
  const [catalogue] = useCatalogue();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const open = request !== null;

  const send = (text: string) => {
    const t = text.trim();
    if (!t) return;
    const result = askRules(t, catalogue);
    setMsgs(prev => [...prev, { id: newId('you'), role: 'you', text: t }, { id: newId('edify'), role: 'edify', result, status: 'open' }]);
    setDraft('');
  };

  useEffect(() => {
    if (request?.text) send(request.text);
    if (request) setTimeout(() => inputRef.current?.focus(), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.n]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [msgs]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const settle = (id: string, patch: Partial<Msg>) => setMsgs(prev => prev.map(m => (m.id === id ? { ...m, ...patch } : m)));
  const show = (id: string) => { onShow(id); onClose(); };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 400, display: 'flex', justifyContent: 'flex-end' }}>
      <div aria-hidden onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0, 28, 53, 0.18)' }} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command Centre"
        style={{
          position: 'relative', width: 'min(480px, 100vw)', height: '100%', background: 'var(--color-bg-surface)',
          borderLeft: '1px solid var(--color-border-subtle)', display: 'flex', flexDirection: 'column',
          fontFamily: 'var(--font-primary)', boxShadow: '-12px 0 32px rgba(0, 28, 53, 0.12)',
        }}
      >
        <header style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '18px 20px 14px', borderBottom: '1px solid var(--color-border-subtle)' }}>
          <div style={{ flex: 1 }}>
            <h2 style={{ ...ui.h2, fontSize: 16 }}>Command Centre</h2>
            <p style={{ ...ui.muted, margin: '2px 0 0' }}>Describe a rule in your own words, or ask what applies where. Nothing changes until you confirm.</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} style={{ ...ui.ghostBtn, padding: 6, lineHeight: 0 }}>
            <X size={16} />
          </button>
        </header>

        <div style={{ flex: 1, overflowY: 'auto', padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {msgs.length === 0 && (
            <>
              <p style={bubble('edify')}>What rule do you want, or what would you like to know about your rules?</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start' }}>
                {RULE_EXAMPLES.map(e => (
                  <button key={e} type="button" style={{ ...ui.ghostBtn, textAlign: 'left' }} onClick={() => send(e)}>{e}</button>
                ))}
              </div>
            </>
          )}
          {msgs.map(m => {
            if (m.role === 'you') return <p key={m.id} style={bubble('you')}>{m.text}</p>;
            const r = m.result!;
            if (r.kind === 'unclear') return <p key={m.id} style={bubble('edify')}>{r.reply}</p>;
            if (r.kind === 'answer') return <AnswerCard key={m.id} result={r} onShow={show} />;
            return (
              <DraftCard
                key={m.id}
                msg={m}
                draft={r.draft}
                onDone={(receipt, addedId) => settle(m.id, { status: 'done', receipt, addedId })}
                onCancel={() => settle(m.id, { status: 'cancelled' })}
                onShow={show}
              />
            );
          })}
          <div ref={endRef} />
        </div>

        <form onSubmit={e => { e.preventDefault(); send(draft); }} style={{ display: 'flex', gap: 8, padding: '12px 20px 18px', borderTop: '1px solid var(--color-border-subtle)' }}>
          <label htmlFor="rules-cc-input" className="sr-only">Describe a rule or ask about your rules</label>
          <input id="rules-cc-input" ref={inputRef} style={{ ...ui.input, flex: 1 }} value={draft} onChange={e => setDraft(e.target.value)} placeholder="e.g. Notify the cash office if a safe holds over £5,000" />
          <button type="submit" style={ui.primaryBtn}>Send</button>
        </form>
      </div>
    </div>
  );
}
