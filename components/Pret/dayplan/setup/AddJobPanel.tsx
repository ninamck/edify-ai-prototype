'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { AlertTriangle, ArrowLeft, ChevronDown, Lock, Sparkles } from 'lucide-react';
import {
  ACTIONS, CHECKLISTS, DAYS, SHOP_TYPES, WHO_LABEL, blankJob, dayLabel, hm, jobMeta, parseJobAsk, peopleAt, previewFor, problemsFor, shopFacts, shopsLabel,
  type Anchor, type Job, type Setup, type ShopType, type Who,
} from './setupData';
import { C, Check, FONT, Field, JobIcon, Panel, Seg, T, arrowKeys, btn, h2, input } from './setupUi';

type Kind = Job['kind'];
const KINDS: { id: Kind; title: string; text: string }[] = [
  { id: 'edify', title: 'Open a screen in Edify', text: 'Ticks itself when the work is saved there' },
  { id: 'checklist', title: 'Checklist', text: 'All of it, one section or one step' },
  { id: 'read', title: 'Read and confirm', text: "Everyone confirms they've read it" },
];

const WHEN: { id: string; label: string; anchor: Anchor; sign: -1 | 0 | 1 }[] = [
  { id: 'clock', label: 'At a set time', anchor: 'clock', sign: 0 },
  { id: 'opening-before', label: 'Before opening', anchor: 'opening', sign: -1 },
  { id: 'opening-at', label: 'When the shop opens', anchor: 'opening', sign: 0 },
  { id: 'opening-after', label: 'After opening', anchor: 'opening', sign: 1 },
  { id: 'hub-at', label: 'When each hub run lands', anchor: 'hub', sign: 0 },
  { id: 'hub-after', label: 'After each hub run lands', anchor: 'hub', sign: 1 },
  { id: 'rush-before', label: 'Before the lunch rush', anchor: 'rush', sign: -1 },
  { id: 'cutoff-before', label: 'Before the order closes', anchor: 'cutoff', sign: -1 },
  { id: 'close-before', label: 'Before close', anchor: 'close', sign: -1 },
  { id: 'close-at', label: 'At close', anchor: 'close', sign: 0 },
  { id: 'shift', label: "At the start of each person's shift", anchor: 'shift', sign: 0 },
];
const AMOUNTS = [15, 30, 60, 120];
const amountLabel = (m: number) => (m >= 60 ? `${m / 60} ${m === 60 ? 'hour' : 'hours'}` : `${m} min`);
const join = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? '');

/**
 * Add or change a task. `embedded` renders it inside another panel (the note drawer)
 * with a Back button, instead of opening a second panel on top.
 */
export default function AddJobPanel({ job, prefill, setup, siteId, day, embedded, onClose, onSave, onRemove }: {
  job?: Job; prefill?: Partial<Job>; setup: Setup; siteId: string; day: string; embedded?: boolean;
  onClose: () => void; onSave: (j: Job) => void; onRemove?: (id: string) => void;
}) {
  const editing = !!job && setup.jobs.some(x => x.id === job.id);
  const [j, setJ] = useState<Job>(() => job ?? { ...blankJob(), ...prefill });
  const [ask, setAsk] = useState('');
  const [filled, setFilled] = useState(false);
  const [more, setMore] = useState(() => !!job && (job.shops !== 'all' || job.needsManager || job.foodSafety || !!job.why));
  const set = (patch: Partial<Job>) => setJ(x => ({ ...x, ...patch }));

  const foodLocked = j.foodSafety && setup.guardrails.find(g => g.id === 'g-food')!.on;
  const whenId = (WHEN.find(w => w.anchor === j.anchor && w.sign === Math.sign(j.offset)) ?? WHEN[0]).id;
  const action = ACTIONS.find(a => a.id === j.action);
  const title = j.title.trim() || (j.kind === 'edify' ? action?.label ?? '' : j.kind === 'checklist' ? j.checklist ?? '' : '');
  const final: Job = { ...j, title, action: j.kind === 'edify' ? j.action : undefined, flexible: foodLocked ? false : j.flexible };
  const onDay = j.every === 'once' && j.onceOn ? j.onceOn : day;

  const shop = shopFacts(siteId);
  const gm = peopleAt(siteId).find(p => p.role === 'gm') ?? peopleAt(siteId)[0];
  const key = JSON.stringify(final);
  const { sample, problems } = useMemo(() => {
    if (!title) return { sample: null, problems: [] };
    const only = { ...setup, jobs: [final] };
    return {
      sample: previewFor(only, siteId, gm.name, 0, 'normal', onDay).lines.filter(l => l.key.startsWith(final.id)),
      problems: problemsFor(only, onDay).get(final.id) ?? [],
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, setup, siteId, onDay]);

  const fill = (e: FormEvent) => {
    e.preventDefault();
    if (!ask.trim()) return;
    setJ(x => ({ ...x, ...parseJobAsk(ask) }));
    setFilled(true);
  };

  const toggleShop = (t: ShopType) => {
    const now = j.shops === 'all' ? SHOP_TYPES.map(s => s.id) : j.shops;
    const next = now.includes(t) ? now.filter(x => x !== t) : [...now, t];
    if (!next.length) return;
    set({ shops: next.length === 3 ? 'all' : next });
  };
  const shopOn = (t: ShopType) => j.shops === 'all' || j.shops.includes(t);
  const moreSummary = [shopsLabel(j.shops), foodLocked ? 'Keeps its time' : j.flexible ? 'Edify can move it' : 'Keeps its time', j.needsManager && 'Needs a manager', j.foodSafety && 'Food safety'].filter(Boolean).join(' · ');

  const heading = editing ? `Change ${job!.title}` : embedded ? 'Check the suggested task' : 'Add a task';
  const saveLabel = editing ? 'Save changes' : embedded ? 'Use this task' : 'Add task';
  const footer = (
    <>
      {editing && onRemove && <button type="button" style={{ ...btn('quiet'), marginRight: 'auto' }} onClick={() => onRemove(job!.id)}>Remove task</button>}
      <button type="button" style={btn('secondary')} onClick={onClose}>{embedded ? 'Back' : 'Cancel'}</button>
      <button type="button" style={{ ...btn('primary'), opacity: title ? 1 : 0.45 }} aria-disabled={!title} onClick={() => title && onSave(final)}>{saveLabel}</button>
    </>
  );

  const body = (
    <>
      {!editing && !embedded && (
        <form onSubmit={fill} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <label htmlFor="job-ask" style={{ fontSize: T.sm, fontWeight: 600 }}>Describe it, and Edify fills it in</label>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', background: C.box, borderRadius: 100, padding: 4, border: `1px solid ${C.edifyTint}` }}>
            <Sparkles size={18} color={C.edify} aria-hidden style={{ marginLeft: 10, flex: 'none' }} />
            <input id="job-ask" data-autofocus value={ask} onChange={e => setAsk(e.target.value)} placeholder="Count sandwiches at station shops before 11" style={{ flex: 1, minWidth: 0, minHeight: 40, border: 'none', background: 'transparent', fontFamily: FONT, fontSize: T.md, color: C.ink, outlineOffset: 4 }} />
            <button type="submit" style={{ ...btn('secondary'), minHeight: 40, background: C.white }}>Fill it in</button>
          </div>
          {filled && <p role="status" style={{ margin: 0, fontSize: T.sm, color: C.ink }}>Edify filled in the task below. Check it before you add it.</p>}
        </form>
      )}

      <Field name="What kind of task?">
        <div role="radiogroup" aria-label="What kind of task?" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
          {KINDS.map(k => {
            const on = j.kind === k.id;
            return (
              <button key={k.id} type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1} onKeyDown={e => arrowKeys(e)} onClick={() => set({ kind: k.id })} style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start', textAlign: 'left', padding: 12, minHeight: 72, borderRadius: 12, border: `2px solid ${on ? C.ink : C.divider}`, background: on ? '#F5F7FD' : C.white, fontFamily: FONT, color: C.ink, cursor: 'pointer' }}>
                <JobIcon kind={k.id} size={28} />
                <span style={{ fontSize: T.sm, fontWeight: 700 }}>{k.title}</span>
                <span style={{ fontSize: T.xs, color: C.muted, lineHeight: 1.4 }}>{k.text}</span>
              </button>
            );
          })}
        </div>
      </Field>

      {j.kind === 'edify' && (
        <Field name="Which screen?">
          <div role="radiogroup" aria-label="Which screen?" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {ACTIONS.map(a => {
              const on = j.action === a.id;
              return (
                <button key={a.id} type="button" role="radio" aria-checked={on} tabIndex={on || (!action && a === ACTIONS[0]) ? 0 : -1} onKeyDown={e => arrowKeys(e)} onClick={() => set({ action: a.id })} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 48, padding: '6px 12px', borderRadius: 10, border: `2px solid ${on ? C.ink : C.divider}`, background: on ? '#F5F7FD' : C.white, fontFamily: FONT, color: C.ink, cursor: 'pointer', textAlign: 'left' }}>
                  <span aria-hidden style={{ width: 18, height: 18, borderRadius: 100, border: `2px solid ${C.ink}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>{on && <span style={{ width: 8, height: 8, borderRadius: 100, background: C.ink }} />}</span>
                  <span style={{ flex: 1 }}>
                    <span style={{ fontSize: T.sm, fontWeight: 700 }}>{a.label}</span>
                    <span style={{ fontSize: T.xs, color: C.muted }}> · ticks itself {a.ticks}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </Field>
      )}

      {j.kind === 'checklist' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <Field id="job-checklist" name="Which checklist?">
            <select
              id="job-checklist"
              value={j.checklist ?? ''}
              onChange={e => {
                const c = CHECKLISTS.find(x => x.name === e.target.value);
                set({ checklist: e.target.value, steps: c?.steps, foodSafety: !!c?.foodSafety || j.foodSafety });
              }}
              style={input}
            >
              <option value="" disabled>Choose a checklist</option>
              {CHECKLISTS.map(c => <option key={c.name} value={c.name}>{c.name} · {c.steps} steps</option>)}
            </select>
          </Field>
          <Seg name="How much of it" value={j.part ?? 'whole'} options={[{ id: 'whole', label: 'All of it' }, { id: 'section', label: 'One section' }, { id: 'step', label: 'One step' }]} onChange={part => set({ part })} />
        </div>
      )}

      {j.kind === 'read' && (
        <Field id="job-body" name="What they read">
          <textarea id="job-body" rows={3} value={j.body ?? ''} onChange={e => set({ body: e.target.value })} style={{ ...input, lineHeight: 1.5, resize: 'vertical' }} />
        </Field>
      )}

      <Field id="job-title" name="Name" hint={!j.title.trim() && title ? `Leave it blank and it's called "${title}".` : undefined}>
        <input id="job-title" value={j.title} onChange={e => set({ title: e.target.value })} placeholder={title || 'What the shop sees on the plan'} style={input} />
      </Field>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
        <Field id="job-who" name="Who does it">
          <select id="job-who" value={j.who} onChange={e => set({ who: e.target.value as Who })} style={input}>
            {(Object.keys(WHO_LABEL) as Who[]).map(w => <option key={w} value={w}>{WHO_LABEL[w]}</option>)}
          </select>
        </Field>
        <Field id="job-when" name="When">
          <select
            id="job-when"
            value={whenId}
            onChange={e => {
              const w = WHEN.find(x => x.id === e.target.value)!;
              set({ anchor: w.anchor, offset: w.sign * (Math.abs(j.offset) || 30), at: j.at ?? '10:00' });
            }}
            style={input}
          >
            {WHEN.map(w => <option key={w.id} value={w.id}>{w.label}</option>)}
          </select>
        </Field>
        {j.anchor === 'clock' ? (
          <Field id="job-at" name="Time">
            <input id="job-at" type="time" step={900} value={j.at ?? '10:00'} onChange={e => set({ at: e.target.value })} style={input} />
          </Field>
        ) : Math.sign(j.offset) !== 0 ? (
          <Field id="job-offset" name={j.offset < 0 ? 'How long before' : 'How long after'}>
            <select id="job-offset" value={Math.abs(j.offset)} onChange={e => set({ offset: Math.sign(j.offset) * Number(e.target.value) })} style={input}>
              {AMOUNTS.map(m => <option key={m} value={m}>{amountLabel(m)}</option>)}
            </select>
          </Field>
        ) : null}
      </div>

      <Field name="How often">
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <Seg name="How often" value={j.every} options={[{ id: 'day', label: 'Every day' }, { id: 'weekdays', label: 'Weekdays' }, { id: 'once', label: 'Once' }]} onChange={every => set({ every, onceOn: every === 'once' ? j.onceOn ?? DAYS[0].iso : j.onceOn })} />
          {j.every === 'once' && (
            <select aria-label="On" value={j.onceOn ?? DAYS[0].iso} onChange={e => set({ onceOn: e.target.value })} style={{ ...input, width: 'auto' }}>
              {DAYS.map(d => <option key={d.iso} value={d.iso}>{d.label}</option>)}
            </select>
          )}
        </div>
      </Field>

      <div style={{ borderTop: `1px solid ${C.divider}`, paddingTop: 6 }}>
        <button type="button" aria-expanded={more} aria-controls="job-more" onClick={() => setMore(m => !m)} style={{ ...btn('quiet'), textDecoration: 'none', padding: 0, width: '100%', justifyContent: 'flex-start', gap: 8 }}>
          <ChevronDown size={18} aria-hidden style={{ transform: more ? 'rotate(180deg)' : undefined, transition: 'transform 0.15s' }} />
          More options
          {!more && <span style={{ fontWeight: 400, color: C.muted, overflow: 'hidden', textOverflow: 'ellipsis' }}>{moreSummary}</span>}
        </button>
        {more && (
          <div id="job-more" style={{ display: 'flex', flexDirection: 'column', gap: 16, paddingTop: 8 }}>
            <Field name="Which shops">
              <div style={{ display: 'flex', columnGap: 16, flexWrap: 'wrap' }}>
                {SHOP_TYPES.map(s => <Check key={s.id} checked={shopOn(s.id)} onChange={() => toggleShop(s.id)}>{s.label}</Check>)}
              </div>
            </Field>
            <Field name="Can Edify move it?">
              {foodLocked ? (
                <p style={{ margin: 0, display: 'flex', gap: 6, alignItems: 'center', fontSize: T.sm }}><Lock size={14} aria-hidden /> Food safety checks keep their time.</p>
              ) : (
                <Seg name="Can Edify move it?" value={j.flexible ? 'move' : 'keep'} options={[{ id: 'keep', label: 'Keep the time' }, { id: 'move', label: 'Edify can move it' }]} onChange={v => set({ flexible: v === 'move' })} />
              )}
            </Field>
            <div style={{ display: 'flex', columnGap: 16, flexWrap: 'wrap' }}>
              <Check checked={j.needsManager} onChange={needsManager => set({ needsManager })}>Needs a manager</Check>
              <Check checked={j.foodSafety} onChange={foodSafety => set({ foodSafety })}>Food safety check</Check>
            </div>
            <Field id="job-why" name="Why" hint="Shown when someone opens the task.">
              <input id="job-why" value={j.why ?? ''} onChange={e => set({ why: e.target.value })} placeholder="The order uses the count" style={input} />
            </Field>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span style={{ fontSize: T.sm, fontWeight: 600 }}>{shop.name}, {dayLabel(onDay)}</span>
        <div style={{ background: C.cream, borderRadius: 14, padding: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {!title && <p style={{ margin: 0, fontSize: T.sm, color: C.muted }}>Give the task a name to see it.</p>}
          {title && sample && !sample.length && (
            <p style={{ margin: 0, fontSize: T.sm }}>Not on {shop.name}&apos;s plan that day{j.shops !== 'all' ? ': this shop type is not included' : ''}.</p>
          )}
          {sample?.slice(0, 2).map(l => (
            <div key={l.key} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', background: l.unassigned ? C.pinkWash : C.white, border: `1px solid ${l.unassigned ? C.pink : C.divider}`, borderRadius: 12, padding: 10 }}>
              <span style={{ width: 42, flex: 'none', fontSize: T.sm, fontWeight: 700, paddingTop: 2 }}>{hm(l.time)}</span>
              <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                <span style={{ fontSize: T.sm, fontWeight: 700 }}>{l.title}</span>
                <span style={{ fontSize: T.xs, color: l.unassigned ? C.ink : C.muted, fontWeight: l.unassigned ? 600 : 400, display: 'flex', gap: 4 }}>
                  {l.unassigned && <AlertTriangle size={13} color={C.pink} aria-hidden style={{ flex: 'none', marginTop: 1 }} />}
                  {l.unassigned ? l.meta : l.assignee ? `${l.assignee.split(' ')[0]} · ${jobMeta(final)}` : jobMeta(final)}
                </span>
                {(l.moved || final.why) && (
                  <span style={{ display: 'inline-flex', alignItems: 'flex-start', gap: 5, alignSelf: 'flex-start', background: C.box, borderRadius: 8, padding: '3px 8px', fontSize: T.xs, lineHeight: 1.4 }}>
                    <Sparkles size={12} color={C.edify} aria-hidden style={{ flex: 'none', marginTop: 2 }} /> {l.moved ?? `Added by head office: ${final.why}`}
                  </span>
                )}
              </span>
              <JobIcon kind={final.kind} size={28} />
            </div>
          ))}
          {sample && sample.length > 2 && <p style={{ margin: 0, fontSize: T.xs, color: C.muted }}>And {sample.length - 2} more that day.</p>}
        </div>
        {problems.length > 0 && (
          <p role="status" style={{ margin: 0, display: 'flex', gap: 6, alignItems: 'flex-start', fontSize: T.sm, fontWeight: 600, lineHeight: 1.45 }}>
            <AlertTriangle size={16} color={C.pink} aria-hidden style={{ flex: 'none', marginTop: 2 }} />
            No one on shift to do this at {join(problems.map(p => p.shop))}. Change who or when.
          </p>
        )}
      </div>
    </>
  );

  if (embedded) return <Embedded title={heading} onBack={onClose} footer={footer}>{body}</Embedded>;

  return (
    <Panel title={heading} sub="It lands on the plan of whoever is on shift." onClose={onClose} width={560} footer={footer}>
      {body}
    </Panel>
  );
}

function Embedded({ title, onBack, footer, children }: { title: string; onBack: () => void; footer: ReactNode; children: ReactNode }) {
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => back.current?.focus(), []);
  return (
    <div role="group" aria-labelledby="job-embedded-h" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button ref={back} type="button" onClick={onBack} aria-label="Back to the note" style={{ ...btn('quiet'), width: 44, padding: 0, textDecoration: 'none' }}><ArrowLeft size={20} aria-hidden /></button>
        <h3 id="job-embedded-h" style={{ ...h2, fontSize: T.md }}>{title}</h3>
      </div>
      {children}
      <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap', borderTop: `1px solid ${C.divider}`, paddingTop: 14 }}>{footer}</div>
    </div>
  );
}
