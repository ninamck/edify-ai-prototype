'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, ChevronDown, Coffee, Megaphone, Sparkles } from 'lucide-react';
import { PREVIEW_DAYS, PREVIEW_SHOPS, TODAY, dayLabel, hm, peopleAt, shopFacts, type EventKind, type Line, type Preview, type Setup } from './setupData';
import { C, FONT, JobIcon, T, arrowKeys, btn, card, h2, lede } from './setupUi';
import { firstName } from '@/components/Pret/tasks/teams';

export type PreviewState = { siteId: string; person: string; time: number; event: EventKind; day: string };

const EVENTS: { id: EventKind; label: string; short: string }[] = [
  { id: 'normal', label: 'Nothing unusual', short: '' },
  { id: 'ahead', label: 'Sales run 18% ahead', short: 'sales 18% ahead' },
  { id: 'late', label: 'A hub run is 45 minutes late', short: 'hub run late' },
  { id: 'recall', label: 'A recall comes in', short: 'recall' },
];
const ROLE_SHORT = { gm: 'GM', lead: 'Shift lead', team: 'Team member' };
const pickerSelect = { width: '100%', minHeight: 44, borderRadius: 10, border: `1.5px solid ${C.edifyTint}`, padding: '0 10px', fontFamily: FONT, fontSize: T.sm, color: C.ink, background: C.white };

type Item = { band: true; key: string } | (Line & { band?: false });

/** The test run: one person's day plan, built from the draft setup. */
export default function SetupPreview({ setup, preview, state, onChange, onShow }: {
  setup: Setup; preview: Preview; state: PreviewState; onChange: (s: PreviewState) => void; onShow: (id: string) => void;
}) {
  const [picking, setPicking] = useState(false);
  const shop = shopFacts(state.siteId);
  const people = peopleAt(state.siteId).filter(p => p.shift);
  const me = people.find(p => p.name === state.person) ?? people[0];
  const first = firstName(me.name);
  const now = state.time;
  const end = me.shift?.[1] ?? 24 * 60;
  const event = EVENTS.find(e => e.id === state.event)!;
  const dayText = state.day === TODAY ? 'today' : dayLabel(state.day);

  const fresh = useFresh(preview, `${state.siteId}|${state.person}|${state.time}|${state.event}|${state.day}`, setup);

  const done = preview.lines.filter(l => l.time + l.minutes < now && l.kind !== 'fixed');
  const open = preview.lines.filter(l => !done.includes(l) && !(l.kind === 'fixed' && l.time < now));
  const withBand = (list: Line[], from: number, to: number): Item[] => {
    const items: Item[] = [...list];
    const at = preview.rush[0];
    if (at > now && at > from && at <= to) {
      const i = items.findIndex(l => !l.band && l.time >= at);
      items.splice(i === -1 ? items.length : i, 0, { band: true, key: 'band' });
    }
    return items;
  };
  const groups: { title: string; items: Item[] }[] = [
    { title: 'Now', items: withBand(open.filter(l => l.time <= now + 60), -1, now + 60) },
    { title: 'Later on your shift', items: withBand(open.filter(l => l.time > now + 60 && l.time <= end), now + 60, end) },
    { title: me.role === 'team' ? 'After you leave' : 'After you leave, for the next shift', items: withBand(open.filter(l => l.time > end && l.time > now + 60), Math.max(end, now + 60), 24 * 60) },
  ];

  const minT = shop.open - 60;
  const maxT = shop.close;

  return (
    <div style={{ ...card, display: 'flex', flexDirection: 'column', gap: 14, padding: 18 }}>
      <div>
        <h2 style={h2}>Preview</h2>
        <p style={lede}>Select a line to find where it comes from.</p>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: C.box, borderRadius: 12, padding: '6px 6px 6px 12px' }}>
        <p style={{ flex: 1, margin: 0, fontSize: T.sm, lineHeight: 1.4 }}>
          <strong>{first}</strong>, {me.role === 'gm' ? 'GM' : ROLE_SHORT[me.role].toLowerCase()} at {shop.name}, {dayText} at {hm(now)}{event.short ? `, ${event.short}` : ''}
        </p>
        <button type="button" aria-expanded={picking} aria-controls="pv-pickers" onClick={() => setPicking(p => !p)} style={{ ...btn('secondary'), background: C.white }}>
          {picking ? 'Done' : 'Change'}
        </button>
      </div>

      {picking && (
        <div id="pv-pickers" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: T.sm, fontWeight: 600 }}>
              Shop
              <select
                id="pv-shop"
                value={state.siteId}
                onChange={e => {
                  const siteId = e.target.value;
                  const gm = peopleAt(siteId).find(p => p.role === 'gm') ?? peopleAt(siteId)[0];
                  onChange({ ...state, siteId, person: gm.name });
                }}
                style={pickerSelect}
              >
                {PREVIEW_SHOPS.map(s => <option key={s.id} value={s.id}>{shopFacts(s.id).name}</option>)}
              </select>
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: T.sm, fontWeight: 600 }}>
              Day
              <select id="pv-day" value={state.day} onChange={e => onChange({ ...state, day: e.target.value })} style={pickerSelect}>
                {PREVIEW_DAYS.map(d => <option key={d.iso} value={d.iso}>{d.label}</option>)}
              </select>
            </label>
          </div>

          <div role="radiogroup" aria-label="Person" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {people.map(p => {
              const on = p.name === me.name;
              return (
                <button key={p.name} type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1} onKeyDown={e => arrowKeys(e)} onClick={() => onChange({ ...state, person: p.name })} style={{ minHeight: 44, padding: '4px 12px', borderRadius: 12, border: `1.5px solid ${on ? C.ink : C.divider}`, background: on ? C.ink : C.white, color: on ? C.white : C.ink, fontFamily: FONT, cursor: 'pointer', textAlign: 'left' }}>
                  <span style={{ display: 'block', fontSize: T.sm, fontWeight: 700 }}>{firstName(p.name)}</span>
                  <span style={{ display: 'block', fontSize: T.xs, opacity: 0.9 }}>{ROLE_SHORT[p.role]} · {hm(p.shift![0])} to {hm(p.shift![1])}</span>
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label htmlFor="pv-time" style={{ fontSize: T.sm, fontWeight: 600, display: 'flex', justifyContent: 'space-between' }}>
              <span>Time</span><output htmlFor="pv-time" style={{ fontWeight: 700 }}>{hm(now)}</output>
            </label>
            <input id="pv-time" type="range" min={minT} max={maxT} step={5} value={Math.min(maxT, Math.max(minT, now))} onChange={e => onChange({ ...state, time: Number(e.target.value) })} aria-valuetext={hm(now)} style={{ width: '100%', minHeight: 32, accentColor: C.ink }} />
          </div>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: T.sm, fontWeight: 600 }}>
            What if
            <select id="pv-event" value={state.event} onChange={e => onChange({ ...state, event: e.target.value as EventKind })} style={pickerSelect}>
              {EVENTS.map(e => <option key={e.id} value={e.id}>{e.label}</option>)}
            </select>
          </label>
        </div>
      )}

      <div style={{ background: C.cream, borderRadius: 16, border: `1px solid ${C.divider}`, padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: T.xs, fontWeight: 600, color: C.muted }}>
          <span>{shop.name} · {first}&apos;s day plan</span><span>{hm(now)}</span>
        </div>
        <p className={fresh.has('headline') ? 'dps-fresh' : undefined} style={{ margin: 0, fontSize: T.md, fontWeight: 700, lineHeight: 1.4, borderRadius: 6 }}>{preview.headline}</p>

        {preview.notes.length > 0 && (
          <div style={{ background: C.goldTint, borderRadius: 12, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: T.xs, fontWeight: 700 }}><Megaphone size={14} color={C.gold} aria-hidden /> From head office</div>
            {preview.notes.map(n => (
              <RowButton key={n.key} target={n.target} from={n.key === 'weather' ? 'Source: Weather' : `Note: ${n.title}`} onShow={onShow} className={fresh.has(n.key) ? 'dps-fresh' : undefined}>
                <span style={{ fontSize: T.sm, lineHeight: 1.45 }}><strong>{n.title}.</strong> {n.text}</span>
              </RowButton>
            ))}
          </div>
        )}

        {done.length > 0 && (
          <details>
            <summary style={{ minHeight: 44, display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: T.sm, fontWeight: 700, listStyle: 'none' }}>
              <ChevronDown size={16} aria-hidden /> Earlier today ({done.length})
            </summary>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {done.map(l => <PlanRow key={l.key} line={l} fresh={false} onShow={onShow} />)}
            </ul>
          </details>
        )}

        {groups.map(g => g.items.length > 0 && (
          <div key={g.title}>
            <h3 style={{ margin: '0 0 6px', fontSize: T.xs, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: C.muted }}>{g.title}</h3>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {g.items.map(item => item.band ? (
                <li key="band" style={{ display: 'flex', alignItems: 'center', gap: 8, background: C.goldTint, borderRadius: 10, padding: '6px 10px', fontSize: T.xs, fontWeight: 700 }}>
                  <Coffee size={14} color={C.gold} aria-hidden /> {hm(preview.rush[0])} to {hm(preview.rush[1])} · Lunch rush
                </li>
              ) : (
                <PlanRow key={item.key} line={item} fresh={fresh.has(item.key)} onShow={onShow} />
              ))}
            </ul>
          </div>
        ))}
        {!open.length && <p style={{ margin: 0, fontSize: T.sm }}>Nothing left today.</p>}
      </div>

      {preview.leftOut.length > 0 && (
        <details style={{ borderRadius: 12, border: `1px solid ${C.divider}`, padding: '0 12px' }}>
          <summary style={{ minHeight: 44, display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: T.sm, fontWeight: 700, listStyle: 'none' }}>
            <ChevronDown size={16} aria-hidden /> Not on {first}&apos;s plan ({preview.leftOut.length})
          </summary>
          <ul style={{ listStyle: 'none', margin: 0, padding: '0 0 10px', display: 'flex', flexDirection: 'column', gap: 4 }}>
            {preview.leftOut.map(l => (
              <li key={l.key}>
                <RowButton target={l.target} from="Show in setup" onShow={onShow}>
                  <span style={{ fontSize: T.sm, lineHeight: 1.45 }}><strong>{l.title}.</strong> {l.why}</span>
                </RowButton>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

/** A preview line is one button: selecting it finds the task, note, rule or source it came from. */
function RowButton({ target, from, onShow, className, children }: { target?: string; from: string; onShow: (id: string) => void; className?: string; children: ReactNode }) {
  if (!target) return <div className={className} style={{ padding: '6px 0' }}>{children}</div>;
  return (
    <button type="button" onClick={() => onShow(target)} className={`dps-rowbtn ${className ?? ''}`} style={{ all: 'unset', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 2, padding: '6px 6px', margin: '0 -6px', borderRadius: 8, cursor: 'pointer', color: C.ink }}>
      {children}
      <span style={{ fontSize: T.xs, color: C.muted }}><span className="dps-sr">Show in setup. </span>From {from}</span>
    </button>
  );
}

function PlanRow({ line: l, fresh, onShow }: { line: Line; fresh: boolean; onShow: (id: string) => void }) {
  const alert = l.unassigned || l.kind === 'recall';
  const body = (
    <>
      <span style={{ width: 42, flex: 'none', fontSize: T.sm, fontWeight: 700, paddingTop: 2 }}>{hm(l.time)}</span>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
        <span style={{ fontSize: T.sm, fontWeight: 700, lineHeight: 1.35, color: l.mine || l.kind === 'fixed' ? C.ink : C.muted }}>{l.title}</span>
        {l.meta && (
          <span style={{ fontSize: T.xs, color: C.muted, lineHeight: 1.4, display: 'flex', gap: 4, alignItems: 'flex-start' }}>
            {l.unassigned && <AlertTriangle size={13} color={C.pink} aria-hidden style={{ flex: 'none', marginTop: 1 }} />}
            <span style={{ color: l.unassigned ? C.ink : C.muted, fontWeight: l.unassigned ? 600 : 400 }}>{l.meta}</span>
          </span>
        )}
        {l.foodSafety && <span style={{ fontSize: T.xs, fontWeight: 600 }}>Food safety</span>}
        {l.moved && (
          <span style={{ display: 'inline-flex', alignItems: 'flex-start', gap: 5, alignSelf: 'flex-start', background: C.box, borderRadius: 8, padding: '3px 8px', fontSize: T.xs, lineHeight: 1.4, color: C.ink }}>
            <Sparkles size={12} color={C.edify} aria-hidden style={{ flex: 'none', marginTop: 2 }} /> {l.moved}
          </span>
        )}
        {l.source.target && <span style={{ fontSize: T.xs, color: C.muted }}><span className="dps-sr">Show in setup. </span>From {l.source.label}</span>}
      </span>
      <JobIcon kind={l.kind} size={28} />
    </>
  );
  const box = { display: 'flex', gap: 10, alignItems: 'flex-start', background: alert ? C.pinkWash : C.white, border: `1px solid ${alert ? C.pink : C.divider}`, borderRadius: 12, padding: '10px 10px' } as const;
  return (
    <li className={fresh ? 'dps-fresh' : undefined} style={{ borderRadius: 12 }}>
      {l.source.target ? (
        <button type="button" className="dps-rowbtn" onClick={() => onShow(l.source.target!)} style={{ all: 'unset', boxSizing: 'border-box', width: '100%', cursor: 'pointer', color: C.ink, ...box }}>{body}</button>
      ) : (
        <div style={box}>{body}</div>
      )}
    </li>
  );
}

/** Lines that changed because the setup changed, not because the pickers did. */
function useFresh(preview: Preview, ctx: string, setup: Setup): Set<string> {
  const prev = useRef<{ ctx: string; setup: Setup; sigs: Map<string, string> } | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  useEffect(() => {
    const sigs = new Map<string, string>();
    sigs.set('headline', preview.headline);
    preview.lines.forEach(l => sigs.set(l.key, `${l.time}|${l.title}|${l.meta}|${l.moved}|${l.unassigned}`));
    preview.notes.forEach(n => sigs.set(n.key, n.text));
    const p = prev.current;
    prev.current = { ctx, setup, sigs };
    if (!p || p.ctx !== ctx || p.setup === setup) return;
    const changed = new Set([...sigs].filter(([k, v]) => p.sigs.get(k) !== v).map(([k]) => k));
    if (!changed.size) return;
    setFresh(changed);
    const t = window.setTimeout(() => setFresh(new Set()), 1800);
    return () => window.clearTimeout(t);
  }, [preview, ctx, setup]);
  return fresh;
}
