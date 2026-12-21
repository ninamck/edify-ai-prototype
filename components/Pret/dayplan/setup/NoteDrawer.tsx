'use client';

import { useEffect, useRef, useState } from 'react';
import AddJobPanel from './AddJobPanel';
import { DAYS, ROLES, SEED_MEMO, SHOP_TYPES, TODAY, WHO_LABEL, dayLabel, everyLabel, extractNote, newId, whenLabel, type Extraction, type Job, type Note, type Role, type Setup, type ShopType, type Shops } from './setupData';
import { C, Check, EdifyBox, Field, JobIcon, Panel, T, btn, input } from './setupUi';

const FROM = [TODAY, ...DAYS.map(d => d.iso)];
const UNTIL = ['', '2026-12-20', '2026-12-23', '2026-12-31'];
const ROLE_LOWER: Record<Role, string> = { gm: 'GMs', lead: 'shift leads', team: 'team members' };

/** Head office writes or pastes a note. Edify pulls out what each role sees, the dates, and any tasks in it. */
export default function NoteDrawer({ note, startBody, setup, siteId, day, onClose, onSave }: {
  note?: Note; startBody?: string; setup: Setup; siteId: string; day: string;
  onClose: () => void; onSave: (n: Note, tasks: Job[]) => void;
}) {
  const [body, setBody] = useState(note?.body ?? startBody ?? SEED_MEMO);
  const [readFor, setReadFor] = useState(note?.body ?? '');
  const reading = !!body.trim() && body !== readFor;
  const [ex, setEx] = useState<Extraction | null>(note ? { title: note.title, forRole: note.forRole, shops: note.shops, from: note.from, until: note.until, datesText: '', jobs: [] } : null);
  const [title, setTitle] = useState(note?.title ?? '');
  const [forRole, setForRole] = useState<Partial<Record<Role, string>>>(note?.forRole ?? {});
  const [shops, setShops] = useState<Shops>(note?.shops ?? 'all');
  const [from, setFrom] = useState(note?.from ?? DAYS[0].iso);
  const [until, setUntil] = useState(note?.until ?? '');
  const [found, setFound] = useState<Job[]>([]);
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<Job | null>(null);
  const remembered = useRef<Partial<Record<Role, string>>>({ ...note?.forRole });
  const noteId = useRef(note?.id ?? newId('n'));

  useEffect(() => {
    if (!body.trim() || body === readFor) return;
    const t = window.setTimeout(() => {
      const e = extractNote(body);
      setEx(e);
      setTitle(e.title);
      setForRole(e.forRole);
      remembered.current = { ...e.forRole };
      setShops(e.shops);
      setFrom(e.from);
      setUntil(e.until ?? '');
      setFound(e.jobs);
      setSkipped(new Set());
      setReadFor(body);
    }, 1000);
    return () => window.clearTimeout(t);
  }, [body, readFor]);

  const shopOn = (t: ShopType) => shops === 'all' || shops.includes(t);
  const toggleShop = (t: ShopType) => {
    const now = shops === 'all' ? SHOP_TYPES.map(s => s.id) : shops;
    const next = now.includes(t) ? now.filter(x => x !== t) : [...now, t];
    if (next.length) setShops(next.length === 3 ? 'all' : next);
  };
  const toggleRole = (r: Role, on: boolean) => {
    setForRole(f => {
      const next = { ...f };
      if (on) next[r] = remembered.current[r] ?? body.trim();
      else { remembered.current[r] = f[r]; delete next[r]; }
      return next;
    });
  };

  const linked = note ? setup.jobs.filter(j => j.fromNote === note.id) : [];
  const picked = found.filter(j => !skipped.has(j.id));
  const roles = ROLES.filter(r => forRole[r]);
  const canSave = !!body.trim() && !!title.trim() && roles.length > 0 && !reading;
  const save = () => canSave && onSave(
    { id: noteId.current, title: title.trim(), body: body.trim(), forRole, shops, from, until: until || undefined },
    picked.map(j => ({ ...j, fromNote: noteId.current })),
  );
  const saveLabel = note ? 'Save changes' : picked.length ? `Add note and ${picked.length} ${picked.length === 1 ? 'task' : 'tasks'}` : 'Add note';

  const closeEdit = (id?: string) => {
    setEditing(null);
    if (id) window.setTimeout(() => document.getElementById(`nt-edit-${id}`)?.focus(), 0);
  };

  return (
    <Panel
      title={note ? `Change ${note.title}` : 'Add a note'}
      sub="Write it once. Edify works out what each person needs to know."
      onClose={onClose}
      width={600}
      footer={editing ? undefined : (
        <>
          <button type="button" style={btn('secondary')} onClick={onClose}>Cancel</button>
          <button type="button" style={{ ...btn('primary'), opacity: canSave ? 1 : 0.45 }} aria-disabled={!canSave} onClick={save}>{saveLabel}</button>
        </>
      )}
    >
      {editing ? (
        <AddJobPanel
          embedded
          job={editing}
          setup={setup}
          siteId={siteId}
          day={day}
          onClose={() => closeEdit(editing.id)}
          onSave={j => {
            setFound(list => list.map(x => (x.id === j.id ? j : x)));
            setSkipped(s => { const n = new Set(s); n.delete(j.id); return n; });
            closeEdit(j.id);
          }}
        />
      ) : (
        <>
          <Field id="note-body" name="The note">
            <textarea id="note-body" data-autofocus rows={6} value={body} onChange={e => setBody(e.target.value)} style={{ ...input, lineHeight: 1.55, resize: 'vertical' }} />
          </Field>

          {reading && (
            <EdifyBox title="Edify is reading the note…" live>
              <p style={{ margin: 0, fontSize: T.sm }}>Working out who it&apos;s for, the dates, and any tasks in it.</p>
            </EdifyBox>
          )}

          {!reading && ex && body.trim() && (
            <EdifyBox title="Edify pulled out" live>
              <Field id="note-title" name="Title">
                <input id="note-title" value={title} onChange={e => setTitle(e.target.value)} style={input} />
              </Field>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span style={{ fontSize: T.sm, fontWeight: 700 }}>What each role sees</span>
                {ROLES.map(r => {
                  const on = forRole[r] !== undefined;
                  return (
                    <div key={r} style={{ background: C.white, borderRadius: 10, border: `1px solid ${C.edifyTint}`, padding: '4px 12px 10px' }}>
                      <Check checked={on} onChange={v => toggleRole(r, v)}>Show to {ROLE_LOWER[r]}</Check>
                      {on ? (
                        <>
                          <label htmlFor={`note-${r}`} className="dps-sr">What {ROLE_LOWER[r]} see</label>
                          <textarea id={`note-${r}`} rows={3} value={forRole[r]} onChange={e => setForRole(f => ({ ...f, [r]: e.target.value }))} style={{ ...input, fontSize: T.sm, lineHeight: 1.5, resize: 'vertical' }} />
                        </>
                      ) : (
                        <p style={{ margin: 0, fontSize: T.xs, color: C.muted }}>Left off their plan.</p>
                      )}
                    </div>
                  );
                })}
              </div>

              <Field name="Which shops">
                <div style={{ display: 'flex', columnGap: 16, flexWrap: 'wrap' }}>
                  {SHOP_TYPES.map(s => <Check key={s.id} checked={shopOn(s.id)} onChange={() => toggleShop(s.id)}>{s.label}</Check>)}
                </div>
                {ex.leftOut && <span style={{ fontSize: T.xs, color: C.ink }}>{ex.leftOut}</span>}
              </Field>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={{ fontSize: T.sm, fontWeight: 600 }}>When</span>
                {ex.datesText && <span style={{ fontSize: T.xs, color: C.ink }}>{ex.datesText}</span>}
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: T.sm }}>From
                    <select value={from} onChange={e => setFrom(e.target.value)} style={{ ...input, width: 'auto' }}>
                      {FROM.map(d => <option key={d} value={d}>{d === TODAY ? 'Today' : dayLabel(d)}</option>)}
                    </select>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: T.sm }}>Until
                    <select value={until} onChange={e => setUntil(e.target.value)} style={{ ...input, width: 'auto' }}>
                      {UNTIL.map(d => <option key={d} value={d}>{d ? dayLabel(d) : 'No end date'}</option>)}
                    </select>
                  </label>
                </div>
              </div>

              {ex.also && <p style={{ margin: 0, fontSize: T.sm, lineHeight: 1.5 }}>{ex.also}</p>}

              {found.length > 0 && (
                <fieldset style={{ border: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <legend style={{ fontSize: T.sm, fontWeight: 700, padding: 0, marginBottom: 4 }}>Tasks Edify found. Ticked ones are added with the note.</legend>
                  {ex.jobsNote && <span style={{ fontSize: T.sm, lineHeight: 1.5 }}>{ex.jobsNote}</span>}
                  {found.map(j => (
                    <div key={j.id} style={{ display: 'flex', alignItems: 'center', gap: 10, background: C.white, borderRadius: 10, border: `1px solid ${C.edifyTint}`, padding: '6px 8px 6px 12px' }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                      <Check checked={!skipped.has(j.id)} onChange={v => setSkipped(s => { const n = new Set(s); if (v) n.delete(j.id); else n.add(j.id); return n; })}>
                        <span className="dps-sr">Add </span>
                        <JobIcon kind={j.kind} size={28} />
                        <span style={{ display: 'flex', flexDirection: 'column' }}>
                          <span style={{ fontSize: T.sm, fontWeight: 700 }}>{j.title}</span>
                          <span style={{ fontSize: T.xs, color: C.muted, lineHeight: 1.4 }}>{whenLabel(j)} · {everyLabel(j)} · {WHO_LABEL[j.who]}</span>
                        </span>
                      </Check>
                      </div>
                      <button id={`nt-edit-${j.id}`} type="button" style={{ ...btn('quiet'), flex: 'none' }} onClick={() => setEditing(j)}>Edit<span className="dps-sr"> {j.title}</span></button>
                    </div>
                  ))}
                </fieldset>
              )}
              {!found.length && !note && <p style={{ margin: 0, fontSize: T.sm }}>No tasks in this note.</p>}
              {linked.length > 0 && (
                <p style={{ margin: 0, fontSize: T.sm, lineHeight: 1.5 }}>Tasks from this note: {linked.map(j => j.title).join(', ')}. Change them in Tasks.</p>
              )}
            </EdifyBox>
          )}
        </>
      )}
    </Panel>
  );
}
