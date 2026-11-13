'use client';

import { useEffect, useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import * as ui from '@/components/Pret/supportCentreUi';
import { AREAS, SHOPS, appliesTo, dayLabel, todayIso, useCatalogue, whereLabel, type Area, type CatalogueEntry, type Kind } from '@/components/Pret/rules/catalogue';
import { RULE_EXAMPLES } from '@/components/Pret/rules/ask';
import RulesCommandPanel, { RuleStructure } from '@/components/Pret/rules/RulesCommandPanel';

const KIND_SECTION: { kind: Kind; title: string; blurb: string }[] = [
  { kind: 'rule', title: 'Rules', blurb: 'When something happens, Edify checks it or acts.' },
  { kind: 'value', title: 'Values', blurb: 'The numbers and choices Edify works with.' },
  { kind: 'schedule', title: 'Schedules', blurb: 'What happens when, and the tasks it creates.' },
];

function EntryRow({ entry, open, onToggle, highlighted }: { entry: CatalogueEntry; open: boolean; onToggle: () => void; highlighted: boolean }) {
  const future = entry.from > todayIso();
  return (
    <li
      id={`rule-${entry.id}`}
      style={{
        padding: '12px 10px',
        margin: '0 -10px',
        borderRadius: 8,
        background: highlighted ? 'color-mix(in srgb, var(--color-accent-active) 7%, white)' : undefined,
        transition: 'background 600ms ease',
      }}
    >
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.45, color: 'var(--color-text-primary)' }}>{entry.sentence}</p>
          <p style={{ ...ui.muted, margin: '3px 0 0', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <span>{whereLabel(entry.where)}</span>
            <span aria-hidden>·</span>
            {future ? <span style={ui.pill('neutral')}>Starts {dayLabel(entry.from)}</span> : <span>Since {dayLabel(entry.from)}</span>}
            <span aria-hidden>·</span>
            <span>Set by {entry.setBy}</span>
            {entry.kind === 'rule' && !future && (
              <>
                <span aria-hidden>·</span>
                <span>{entry.firedLastWeek ? `Fired ${entry.firedLastWeek} ${entry.firedLastWeek === 1 ? 'time' : 'times'} last week` : 'Not fired last week'}</span>
              </>
            )}
          </p>
        </div>
        <button type="button" style={{ ...ui.ghostBtn, flexShrink: 0 }} aria-expanded={open} onClick={onToggle}>
          {open ? 'Hide' : 'How it works'}
        </button>
      </div>
      {open && (
        <div style={{ marginTop: 10, paddingLeft: 12, borderLeft: '3px solid var(--color-border-subtle)', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {entry.kind === 'rule' ? <RuleStructure entry={entry} /> : <p style={{ ...ui.muted, margin: 0 }}>A {entry.kind} for {whereLabel(entry.where).toLowerCase()}, from {dayLabel(entry.from)}.</p>}
          {entry.why && <p style={{ ...ui.muted, margin: 0 }}>Why: {entry.why}</p>}
          {entry.reqs.length > 0 && <p style={{ ...ui.muted, margin: 0 }}>Pret requirements: {entry.reqs.join(', ')}</p>}
        </div>
      )}
    </li>
  );
}

/** Pret's rules, values and schedules by area. Changes go through the Command Centre, which previews them first. */
export default function RulesPage() {
  const [catalogue] = useCatalogue();
  const [area, setArea] = useState<Area>('ordering');
  const [shop, setShop] = useState('all');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [ask, setAsk] = useState('');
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

  const scoped = useMemo(() => catalogue.filter(e => shop === 'all' || appliesTo(e.where, shop)), [catalogue, shop]);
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
      <header>
        <h1 style={ui.h1}>Rules</h1>
        <p style={ui.lede}>
          What every shop works to: rules that check or act at a moment in the day, the values Edify works with, and the schedules that
          create tasks. To add or change one, describe it in your own words. Edify shows you similar rules and what it would have done
          before anything changes.
        </p>
      </header>

      <section style={{ ...ui.card, gap: 10 }} aria-label="Ask Edify about rules">
        <form onSubmit={e => { e.preventDefault(); if (ask.trim()) { openPanel(ask); setAsk(''); } }} style={{ display: 'flex', gap: 8 }}>
          <label htmlFor="rules-ask" className="sr-only">Describe a rule or ask about your rules</label>
          <input id="rules-ask" style={{ ...ui.input, flex: 1, fontSize: 14 }} value={ask} onChange={e => setAsk(e.target.value)} placeholder="Describe a rule, or ask what applies where" />
          <button type="submit" style={{ ...ui.primaryBtn, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={14} aria-hidden /> Ask Edify
          </button>
        </form>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={ui.muted}>Try:</span>
          {RULE_EXAMPLES.map(e => (
            <button key={e} type="button" style={{ ...ui.ghostBtn, fontSize: 12.5 }} onClick={() => openPanel(e)}>{e}</button>
          ))}
        </div>
      </section>

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <label style={{ ...ui.field, flex: '1 1 280px' }}>
          <span style={ui.fieldLabel}>Find a rule</span>
          <input style={ui.input} type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="e.g. photo, safe, CAS-004" />
        </label>
        <label style={ui.field}>
          <span style={ui.fieldLabel}>Applies at</span>
          <select style={ui.input} value={shop} onChange={e => setShop(e.target.value)}>
            <option value="all">All shops</option>
            {SHOPS.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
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
          {searched.length === 0 && <p style={ui.muted}>Nothing matches. Try asking Edify instead: it can find rules by what they do.</p>}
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
                  {a.label} <span style={{ fontWeight: 500 }}>({n})</span>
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
                  <div>
                    <h2 id={`kind-${s.kind}`} style={ui.h2}>{s.title}</h2>
                    <p style={ui.muted}>{s.blurb}</p>
                  </div>
                  {renderList(list)}
                </section>
              );
            })}
            {inArea.length === 0 && <p style={ui.muted}>Nothing in this area applies at that shop.</p>}
          </div>
        </>
      )}

      <RulesCommandPanel request={request} onClose={() => setRequest(null)} onShow={show} />
    </div>
  );
}
