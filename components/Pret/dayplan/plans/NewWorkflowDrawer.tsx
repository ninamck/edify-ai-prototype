'use client';

import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import DrawerShell from '@/components/ScheduledReports/DrawerShell';
import * as ui from '@/components/Pret/supportCentreUi';
import { PEOPLE, PLACES, ROLES, listOf, newId, siteOf, workflowFor, type Member, type Place, type RoleId, type Setup, type Workflow } from './data';
import { Check, Choice, Field, meta, textarea } from './ui';

type Edit = (fn: (s: Setup) => Setup) => void;

/** Head office starts a workflow for a type of person. It starts empty; tasks are added on its page. */
export default function NewWorkflowDrawer({ open, setup, edit, onClose }: { open: boolean; setup: Setup; edit: Edit; onClose: () => void }) {
  return (
    <DrawerShell open={open} onClose={onClose} title="New workflow" width={520}>
      {open && <Body setup={setup} edit={edit} onClose={onClose} />}
    </DrawerShell>
  );
}

function Body({ setup, edit, onClose }: { setup: Setup; edit: Edit; onClose: () => void }) {
  const id = useId();
  const router = useRouter();
  const [place, setPlace] = useState<Place>('support-centre');
  const [roles, setRoles] = useState<RoleId[]>([]);
  const [name, setName] = useState<string | null>(null);
  const [context, setContext] = useState('');
  const [error, setError] = useState<string | null>(null);

  const options = ROLES.filter(r => r.places.includes(place));
  const people = (roleId: RoleId) => PEOPLE.filter(m => m.roleId === roleId && siteOf(m.siteId).place === place);
  const chosen = ROLES.filter(r => roles.includes(r.id));
  const suggested = chosen.length ? `${listOf(chosen.map(r => r.name))} workflow` : '';
  const title = name ?? suggested;

  // Each person follows one workflow, so anyone already on one moves to this.
  const joining = chosen.flatMap(r => people(r.id));
  const moving = new Map<string, Member[]>();
  for (const m of joining) {
    const from = workflowFor(setup, m.roleId, place);
    if (from) moving.set(from.name, [...(moving.get(from.name) ?? []), m]);
  }
  const fresh = joining.filter(m => !workflowFor(setup, m.roleId, place));

  const choosePlace = (p: Place) => { setPlace(p); setRoles(rs => rs.filter(r => ROLES.find(x => x.id === r)!.places.includes(p))); setError(null); };
  const toggle = (r: RoleId, on: boolean) => { setRoles(rs => (on ? [...rs, r] : rs.filter(x => x !== r))); setError(null); };

  const create = () => {
    if (!roles.length) return setError('Choose who it’s for');
    if (!title.trim()) return setError('Give the workflow a name');
    const wf: Workflow = { id: newId('wf'), name: title.trim(), place, roles };
    edit(s => ({ ...s, workflows: [...s.workflows, wf], context: { ...s.context, [wf.id]: context.trim() } }));
    onClose();
    router.push(`/checklists/day-plans/${wf.id}`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, padding: '16px 16px 16px' }}>
      <Field label="Where they work">
        <Choice label="Where they work" value={place} onChange={choosePlace} options={PLACES.map(p => ({ id: p.id, label: p.name }))} />
      </Field>

      <Field label="Who it’s for" error={error === 'Choose who it’s for' ? error : undefined}>
        <div>
          {options.map(r => {
            const ps = people(r.id);
            return (
              <Check key={r.id} checked={roles.includes(r.id)} onChange={on => toggle(r.id, on)}>
                <span style={{ fontWeight: 700 }}>{r.name}</span>
                <span style={{ display: 'block', ...meta }}>{ps.length === 0 ? 'No one has this role yet' : ps.length <= 2 ? listOf(ps.map(m => m.name)) : `${ps.length} people`}</span>
              </Check>
            );
          })}
        </div>
      </Field>

      {joining.length > 0 && (
        <div role="status" style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '10px 12px', borderRadius: 10, background: moving.size ? 'var(--color-warning-light)' : 'var(--color-bg-subtle, #F5F7FC)', border: `1px solid ${moving.size ? 'var(--color-warning-border)' : 'var(--color-border-subtle)'}` }}>
          {fresh.length > 0 && <span style={{ fontSize: 13, lineHeight: 1.5 }}>{listOf(fresh.map(m => m.name))} {fresh.length === 1 ? 'gets' : 'get'} a day plan for the first time.</span>}
          {Array.from(moving).map(([from, ms]) => (
            <span key={from} style={{ fontSize: 13, lineHeight: 1.5 }}>
              <strong>{ms.length <= 3 ? listOf(ms.map(m => m.name)) : `${ms.length} people`}</strong> {ms.length === 1 ? 'moves' : 'move'} off the {from.toLowerCase()}, so its tasks stop reaching them. Add the ones they still need here.
            </span>
          ))}
        </div>
      )}

      <Field label="Name" htmlFor={`${id}-name`} error={error === 'Give the workflow a name' ? error : undefined}>
        <input id={`${id}-name`} style={ui.input} value={title} placeholder="For example, Finance lead workflow" onChange={e => { setName(e.target.value); setError(null); }} />
      </Field>

      <Field label="How this plan works" htmlFor={`${id}-ctx`}>
        <textarea id={`${id}-ctx`} rows={3} style={{ ...textarea, width: '100%', boxSizing: 'border-box' }} value={context} placeholder="How a good day runs for them, in your own words. You can write this later." onChange={e => setContext(e.target.value)} />
      </Field>

      <p style={{ ...meta, margin: 0 }}>It starts with no tasks. You add them on the next screen, and nothing reaches anyone until you publish.</p>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8, paddingTop: 14, borderTop: '1px solid var(--color-border-subtle)' }}>
        <button type="button" style={ui.ghostBtn} onClick={onClose}>Cancel</button>
        <button type="button" style={ui.primaryBtn} onClick={create}>Create workflow</button>
      </div>
    </div>
  );
}
