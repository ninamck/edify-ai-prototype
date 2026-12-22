'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { ChevronDown, ChevronUp, Search, Sparkles } from 'lucide-react';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import * as ui from '@/components/Pret/supportCentreUi';
import { AREAS, SHOPS, appliesTo, dayLabel, todayIso, useCatalogue, whereLabel, type Area, type CatalogueEntry, type Kind } from '@/components/Pret/rules/catalogue';
import RulesCommandPanel, { RuleStructure } from '@/components/Pret/rules/RulesCommandPanel';
import Link from 'next/link';
import { isPretPreview } from '@/lib/demoConfig';
import { mergeTemplates, useChecklistStore } from '@/app/checklists/templatesStore';
import { scheduleLabel, useTaskSchedules, type TaskSchedule } from '@/components/Pret/tasks/taskStore';

/** A task schedule read as a catalogue entry, so it sits with the other schedules. */
function scheduleEntry(s: TaskSchedule, name: string): CatalogueEntry {
  return {
    id: `task-${s.id}`, area: 'tasks', kind: 'schedule',
    sentence: `${name}, ${scheduleLabel(s).replace(/^E/, 'e')}${s.needsManager ? '. A manager does it' : ''}.`,
    where: s.where, from: s.from, setBy: s.setBy, why: s.why, reqs: [],
  };
}

const KIND_SECTION: { kind: Kind; title: string; blurb: string }[] = [
  { kind: 'rule', title: 'Rules', blurb: 'Edify checks or acts when something happens' },
  { kind: 'value', title: 'Values', blurb: 'Numbers and choices Edify works with' },
  { kind: 'schedule', title: 'Schedules', blurb: 'What happens when' },
];

const tag: CSSProperties = { display: 'inline-flex', padding: '2px 8px', borderRadius: 100, fontSize: 11.5, fontWeight: 600, background: 'rgba(0,28,53,0.06)', color: 'var(--color-text-secondary)' };
const term: CSSProperties = { fontSize: 11, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--color-text-secondary)', paddingTop: 2 };

function Facts({ rows }: { rows: [string, string | undefined][] }) {
  return (
    <dl style={{ display: 'grid', gridTemplateColumns: '64px 1fr', gap: '4px 10px', margin: 0, fontSize: 13 }}>
      {rows.filter(([, v]) => v).map(([k, v]) => (
        <div key={k} style={{ display: 'contents' }}>
          <dt style={term}>{k}</dt>
          <dd style={{ margin: 0, color: 'var(--color-text-primary)', lineHeight: 1.45 }}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function EntryRow({ entry, open, onToggle, highlighted }: { entry: CatalogueEntry; open: boolean; onToggle: () => void; highlighted: boolean }) {
  const future = entry.from > todayIso();
  const fired = entry.kind === 'rule' && !future ? entry.firedLastWeek ?? 0 : null;
  return (
    <li
      id={`rule-${entry.id}`}
      style={{ background: highlighted ? 'color-mix(in srgb, var(--color-accent-active) 7%, white)' : undefined, transition: 'background 600ms ease' }}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        style={{ display: 'flex', gap: 16, alignItems: 'center', width: '100%', padding: '12px 0', border: 'none', background: 'none', textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit' }}
      >
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
          <span style={{ fontSize: 14, lineHeight: 1.45, color: 'var(--color-text-primary)' }}>{entry.sentence}</span>
          {(entry.where.kind !== 'all' || future) && (
            <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {entry.where.kind !== 'all' && <span style={tag}>{whereLabel(entry.where)}</span>}
              {future && <span style={{ ...tag, background: '#FEF3E2', color: '#7A3800' }}>Starts {dayLabel(entry.from)}</span>}
            </span>
          )}
        </span>
        {fired !== null && (
          <span style={{ width: 64, flexShrink: 0, textAlign: 'right' }}>
            <span style={{ fontSize: 14, fontWeight: 700, color: fired ? 'var(--color-text-primary)' : 'var(--color-text-muted)' }} aria-label={`Fired ${fired} ${fired === 1 ? 'time' : 'times'} last week`}>{fired}</span>
          </span>
        )}
        {open ? <ChevronUp size={16} aria-hidden color="var(--color-text-muted)" /> : <ChevronDown size={16} aria-hidden color="var(--color-text-muted)" />}
      </button>
      {open && (
        <div style={{ margin: '0 0 14px', padding: '12px 14px', borderRadius: 10, background: 'rgba(0,28,53,0.03)', display: 'flex', flexDirection: 'column', gap: 4 }}>
          {entry.kind === 'rule' && <RuleStructure entry={entry} />}
          <Facts rows={[
            ...(entry.kind === 'rule' ? [] : [['Where', whereLabel(entry.where)], [future ? 'Starts' : 'Since', dayLabel(entry.from)]] as [string, string][]),
            ['Why', entry.why],
            ['Set by', entry.setBy],
            ['Pret ref', entry.reqs.join(', ') || undefined],
          ]} />
        </div>
      )}
    </li>
  );
}

/** Pret's rules, values and schedules by area. Changes go through the Command Centre, which previews them first. */
export default function RulesPage() {
  const [rules] = useCatalogue();
  const [schedules] = useTaskSchedules();
  const store = useChecklistStore();
  const templates = mergeTemplates(store.templates);
  const catalogue = [
    ...rules,
    ...schedules.flatMap(s => {
      const t = templates.find(x => x.id === s.templateId);
      return t ? [scheduleEntry(s, t.name)] : [];
    }),
  ];
  const [area, setArea] = useState<Area>('ordering');
  const { activeSiteId } = useActiveSite();
  const [picked, setShop] = useState<string | null>(null);
  const shop = picked ?? (SHOPS.some(x => x.id === activeSiteId) ? activeSiteId : 'all');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [request, setRequest] = useState<{ text: string; n: number } | null>(null);

  const openPanel = (text: string) => setRequest(r => ({ text, n: (r?.n ?? 0) + 1 }));

  const show = (id: string) => {
    const entry = catalogue.find(e => e.id === id);
    if (!entry) return;
    setSearch('');
    setShop('all');
    setArea(entry.area);
    setOpenId(id);
    setHighlight(id);
    setTimeout(() => document.getElementById(`rule-${id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50);
    setTimeout(() => setHighlight(h => (h === id ? null : h)), 2500);
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const a = params.get('area') as Area | null;
    if (a && AREAS.some(x => x.id === a)) setArea(a);
    const id = params.get('rule');
    if (id) show(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scoped = catalogue.filter(e => shop === 'all' || appliesTo(e.where, shop));
  const q = search.trim().toLowerCase();
  const searched = q ? scoped.filter(e => e.sentence.toLowerCase().includes(q) || e.reqs.some(r => r.toLowerCase().includes(q))) : [];
  const inArea = scoped.filter(e => e.area === area);

  const renderList = (entries: CatalogueEntry[]) => (
    <ul className="row-list" style={ui.rowList}>
      {entries.map(e => (
        <EntryRow key={e.id} entry={e} open={openId === e.id} highlighted={highlight === e.id} onToggle={() => setOpenId(o => (o === e.id ? null : e.id))} />
      ))}
    </ul>
  );

  return (
    <div style={ui.page}>
      <header style={{ display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div>
          <h1 style={ui.h1}>Playbook</h1>
          <p style={ui.lede}>What every shop works to. Edify previews any change before it goes live.</p>
        </div>
        <button type="button" style={{ ...ui.primaryBtn, display: 'inline-flex', alignItems: 'center', gap: 6 }} onClick={() => openPanel('')}>
          <Sparkles size={14} aria-hidden /> Add or change a rule
        </button>
      </header>

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ flex: '1 1 280px', display: 'flex', alignItems: 'center', gap: 8, padding: '0 12px', minHeight: 38, borderRadius: 10, border: '1px solid var(--color-border)', background: '#fff' }}>
          <Search size={15} aria-hidden color="var(--color-text-muted)" />
          <label htmlFor="rules-find" className="sr-only">Find a rule</label>
          <input id="rules-find" type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Find a rule, like photo, safe or CAS-004" style={{ flex: 1, border: 'none', background: 'transparent', fontSize: 13.5, fontFamily: 'inherit', color: 'var(--color-text-primary)', minHeight: 36 }} />
        </div>
        <div role="radiogroup" aria-label="Applies at" style={{ display: 'flex', background: 'var(--color-bg-hover)', borderRadius: 100, padding: 3, flexWrap: 'wrap' }}>
          {[{ id: 'all', name: 'All shops' }, ...SHOPS].map(x => {
            const on = shop === x.id;
            return (
              <button
                key={x.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setShop(x.id)}
                style={{ padding: '7px 12px', borderRadius: 100, border: 'none', fontSize: 12.5, fontWeight: 600, fontFamily: 'var(--font-primary)', cursor: 'pointer', background: on ? 'var(--color-accent-active)' : 'transparent', color: on ? '#fff' : 'var(--color-text-secondary)', transition: 'all 0.15s' }}
              >
                {x.name.replace(/^Pret /, '')}
              </button>
            );
          })}
        </div>
      </div>

      {q ? (
        <section style={ui.card} aria-live="polite" aria-labelledby="results-h">
          <h2 id="results-h" style={ui.h2}>{searched.length} {searched.length === 1 ? 'match' : 'matches'} for &quot;{search.trim()}&quot;</h2>
          {AREAS.filter(a => searched.some(e => e.area === a.id)).map(a => (
            <div key={a.id}>
              <h3 style={{ margin: '6px 0 0', fontSize: 13, fontWeight: 700, color: 'var(--color-text-secondary)' }}>{a.label}</h3>
              {renderList(searched.filter(e => e.area === a.id))}
            </div>
          ))}
          {searched.length === 0 && <p style={ui.muted}>Nothing matches. Ask Edify, it can find rules by what they do.</p>}
        </section>
      ) : (
        <>
          <div role="tablist" aria-label="Area" style={{ display: 'flex', gap: 4, flexWrap: 'wrap', borderBottom: '1px solid var(--color-border-subtle)' }}>
            {AREAS.map(a => {
              const n = scoped.filter(e => e.area === a.id).length;
              const selected = area === a.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  role="tab"
                  id={`tab-${a.id}`}
                  aria-selected={selected}
                  aria-controls={`panel-${a.id}`}
                  onClick={() => setArea(a.id)}
                  style={{
                    padding: '10px 12px', background: 'none', border: 'none', marginBottom: -1, cursor: 'pointer',
                    borderBottom: `3px solid ${selected ? 'var(--color-accent-active)' : 'transparent'}`,
                    fontFamily: 'inherit', fontSize: 13.5, fontWeight: selected ? 700 : 500,
                    color: selected ? 'var(--color-accent-active)' : 'var(--color-text-secondary)',
                  }}
                >
                  {a.label} <span style={{ fontWeight: 500, color: 'var(--color-text-muted)' }}>{n}</span>
                </button>
              );
            })}
          </div>
          <div role="tabpanel" id={`panel-${area}`} aria-labelledby={`tab-${area}`} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {KIND_SECTION.map(s => {
              const list = inArea.filter(e => e.kind === s.kind);
              if (list.length === 0) return null;
              return (
                <section key={s.kind} style={ui.card} aria-labelledby={`kind-${s.kind}`}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
                    <h2 id={`kind-${s.kind}`} style={ui.h2}>{s.title}</h2>
                    <span style={{ ...ui.muted, flex: 1 }}>{s.blurb}</span>
                    {s.kind === 'rule' && <span aria-hidden style={{ ...ui.muted, paddingRight: 32 }}>Fired last week</span>}
                  </div>
                  {renderList(list)}
                </section>
              );
            })}
            {inArea.length === 0 && <p style={ui.muted}>Nothing in this area applies at that shop.</p>}
            {area === 'tasks' && !isPretPreview && (
              <p style={ui.muted}>
                See today&rsquo;s progress on <Link href="/support-centre/tasks" style={{ color: 'var(--color-text-primary)', fontWeight: 600, textDecoration: 'underline' }}>Tasks</Link>.
              </p>
            )}
          </div>
        </>
      )}

      <RulesCommandPanel request={request} onClose={() => setRequest(null)} onShow={show} />
    </div>
  );
}
