'use client';

import { useState } from 'react';
import { AlertTriangle, BookMarked } from 'lucide-react';
import { DAYS, dayLabel, hm, peopleAt, previewFor, readBrief, shopFacts, type Change, type Problem, type Setup } from './setupData';
import { C, Chip, FONT, Panel, T, btn } from './setupUi';

const join = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? '');

/** The last check before a setup reaches the shops: what's wrong, what changes and from when, and one shop's day. */
export default function PublishSheet({ live, draft, changes, problems, siteId, onClose, onPublish, onFix }: {
  live: Setup; draft: Setup; changes: Change[]; problems: Map<string, Problem[]>; siteId: string;
  onClose: () => void; onPublish: () => void; onFix: (jobId: string) => void;
}) {
  const [day, setDay] = useState(() => changes.find(c => c.when > DAYS[0].iso)?.when ?? DAYS[0].iso);
  const unknown = readBrief(draft.brief).filter(r => r.key === 'unknown');
  const sections = Array.from(new Set(changes.map(c => c.section).filter(s => s !== 'Day plan')));
  const issues = [...problems].map(([id, list]) => ({ job: draft.jobs.find(j => j.id === id)!, list })).filter(x => x.job);
  const byDay = changes.reduce<Map<string, Change[]>>((m, c) => m.set(c.when, [...(m.get(c.when) ?? []), c]), new Map());

  const shop = shopFacts(siteId);
  const gm = peopleAt(siteId).find(p => p.role === 'gm') ?? peopleAt(siteId)[0];
  const before = previewFor(live, siteId, gm.name, 0, 'normal', day);
  const after = previewFor(draft, siteId, gm.name, 0, 'normal', day);
  const sig = (l: { key: string; time: number; title: string }) => `${l.key}|${l.time}|${l.title}`;
  const beforeKeys = new Set(before.lines.map(sig));
  const afterKeys = new Set(after.lines.map(sig));
  const gone = before.lines.filter(l => !afterKeys.has(sig(l)));
  const newNotes = after.notes.filter(n => !before.notes.some(b => b.key === n.key && b.text === n.text));

  return (
    <Panel
      title="Publish the day plan"
      sub="Each change reaches shops on its own date. Anything without one starts with tomorrow's plan."
      onClose={onClose}
      side="centre"
      width={720}
      footer={
        <>
          <button type="button" style={btn('secondary')} onClick={onClose}>Not yet</button>
          <button type="button" data-autofocus={!issues.length || undefined} style={btn('primary')} onClick={onPublish}>{issues.length ? 'Publish anyway' : 'Publish'}</button>
        </>
      }
    >
      {issues.length > 0 && (
        <section aria-labelledby="pub-fix" style={{ background: C.pinkWash, border: `1px solid ${C.pink}`, borderRadius: 12, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 id="pub-fix" style={{ margin: 0, fontSize: T.md, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertTriangle size={18} color={C.pink} aria-hidden /> {issues.length === 1 ? 'One task has' : `${issues.length} tasks have`} no one to do it
          </h3>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {issues.map(({ job, list }) => (
              <li key={job.id} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: T.sm, lineHeight: 1.5 }}>
                <span style={{ flex: '1 1 260px' }}>
                  <strong>{job.title}</strong>: no one on shift at {join(list.map(p => p.shop))}{job.every === 'once' && job.onceOn ? ` on ${dayLabel(job.onceOn)}` : ''}.
                </span>
                <button type="button" data-autofocus={job === issues[0].job || undefined} style={{ ...btn('secondary'), background: C.white }} onClick={() => onFix(job.id)}>Change the task<span className="dps-sr"> {job.title}</span></button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {unknown.length > 0 && (
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', background: C.pinkWash, border: `1px solid ${C.pink}`, borderRadius: 12, padding: '10px 12px', fontSize: T.sm, lineHeight: 1.5 }}>
          <AlertTriangle size={18} color={C.pink} aria-hidden style={{ flex: 'none', marginTop: 2 }} />
          <span>Edify can&apos;t use {unknown.length === 1 ? 'one line' : `${unknown.length} lines`} of the brief: {join(unknown.map(u => `“${u.sentence}”`))} It publishes without {unknown.length === 1 ? 'it' : 'them'}.</span>
        </div>
      )}

      <section aria-labelledby="pub-what">
        <h3 id="pub-what" style={{ margin: '0 0 8px', fontSize: T.md, fontWeight: 700 }}>What changes</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {[...byDay].map(([when, list]) => (
            <div key={when}>
              <h4 style={{ margin: '0 0 4px', fontSize: T.xs, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: C.muted }}>
                {when === DAYS[0].iso ? `From tomorrow, ${dayLabel(when)}` : `From ${dayLabel(when)}`}
              </h4>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {list.map(c => (
                  <li key={c.id} style={{ display: 'flex', gap: 10, alignItems: 'baseline', fontSize: T.sm, lineHeight: 1.5 }}>
                    <span style={{ flex: 1 }}>{c.text}</span>
                    <Chip>{c.section}</Chip>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="pub-see">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
          <h3 id="pub-see" style={{ margin: 0, fontSize: T.md, fontWeight: 700, flex: '1 1 auto' }}>{gm.name.split(' ')[0]}&apos;s day at {shop.name}</h3>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: T.sm, fontWeight: 600 }}>
            Day
            <select value={day} onChange={e => setDay(e.target.value)} style={{ minHeight: 44, borderRadius: 10, border: `1.5px solid ${C.edifyTint}`, padding: '0 10px', fontFamily: FONT, fontSize: T.sm, color: C.ink, background: C.white }}>
              {DAYS.map(d => <option key={d.iso} value={d.iso}>{d.label}</option>)}
            </select>
          </label>
        </div>
        <div style={{ background: C.cream, borderRadius: 14, padding: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {newNotes.map(n => (
            <div key={n.key} style={{ display: 'flex', gap: 10, alignItems: 'baseline', background: C.goldTint, borderRadius: 10, padding: '8px 10px', fontSize: T.sm }}>
              <span style={{ flex: 1 }}><strong>{n.title}.</strong> {n.text}</span>
              <Chip tone="edify">New</Chip>
            </div>
          ))}
          {after.lines.map(l => {
            const isNew = !beforeKeys.has(sig(l));
            return (
              <div key={l.key} style={{ display: 'flex', gap: 10, alignItems: 'baseline', background: l.unassigned ? C.pinkWash : C.white, borderRadius: 10, padding: '8px 10px', border: `1px solid ${l.unassigned ? C.pink : isNew ? C.edifyTint : C.divider}` }}>
                <span style={{ width: 42, flex: 'none', fontSize: T.sm, fontWeight: 700 }}>{hm(l.time)}</span>
                <span style={{ flex: 1, minWidth: 0, fontSize: T.sm, fontWeight: isNew ? 700 : 500 }}>
                  {l.title}
                  {l.unassigned ? <span style={{ fontWeight: 600 }}> · No one on shift to do it</span> : l.assignee && !l.mine ? <span style={{ fontWeight: 400, color: C.muted }}> · {l.assignee.split(' ')[0]}</span> : null}
                </span>
                {l.unassigned && <AlertTriangle size={16} color={C.pink} aria-hidden style={{ flex: 'none', alignSelf: 'center' }} />}
                {isNew && <Chip tone="edify">New</Chip>}
              </div>
            );
          })}
          {gone.length > 0 && (
            <p style={{ margin: '4px 0 0', fontSize: T.sm }}>
              <strong>No longer on the plan:</strong> {join(gone.map(l => `${l.title} (${hm(l.time)})`))}.
            </p>
          )}
        </div>
      </section>

      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: T.sm, lineHeight: 1.5 }}>
        <BookMarked size={18} aria-hidden color={C.ink} style={{ flex: 'none', marginTop: 2 }} />
        <span>
          {sections.length ? `Saved in the Playbook under ${join(sections)}, ` : 'Saved in the Playbook, '}with who changed it and when.
        </span>
      </div>
    </Panel>
  );
}
