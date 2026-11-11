'use client';

import { useState } from 'react';
import { DEMO_TODAY, PRET_SITES, dayOffset } from '@/components/Production/fixtures';
import { SHOP_POSTCODES, useShopEvents, type ShopEvent } from '@/components/Pret/shopEvents';
import { personFor } from '@/components/Pret/people';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import { fullDayName, shortDate } from '@/components/Pret/forecastFacts';
import { shopName } from '@/components/Pret/HubPlanSources';
import * as ui from '@/components/Pret/supportCentreUi';

const SHOPS = PRET_SITES.filter(s => SHOP_POSTCODES[s.id]);
const POSTCODES = [...new Set(Object.values(SHOP_POSTCODES))].sort();

function dayLabel(iso: string) {
  return `${fullDayName(iso).slice(0, 3)} ${shortDate(iso)}`;
}

function where(ev: ShopEvent): string {
  if (ev.postcode) {
    const shops = SHOPS.filter(s => SHOP_POSTCODES[s.id] === ev.postcode).map(s => s.name);
    return `Postcode ${ev.postcode}${shops.length ? ` (${shops.join(', ')})` : ''}`;
  }
  return ev.siteIds.map(shopName).join(', ');
}

export default function EventsPage() {
  const events = useShopEvents();
  const { activeSiteId } = useActiveSite();
  const person = personFor(activeSiteId);

  const [kind, setKind] = useState<ShopEvent['kind']>('event');
  const [name, setName] = useState('');
  const [mode, setMode] = useState<'shops' | 'postcode'>('shops');
  const [siteIds, setSiteIds] = useState<string[]>([]);
  const [postcode, setPostcode] = useState(POSTCODES[0] ?? '');
  const [from, setFrom] = useState(dayOffset(1, DEMO_TODAY));
  const [to, setTo] = useState(dayOffset(1, DEMO_TODAY));
  const [effect, setEffect] = useState(20);
  const [error, setError] = useState<string | null>(null);

  const upcoming = [...events.list].filter(e => e.to >= DEMO_TODAY).sort((a, b) => a.from.localeCompare(b.from));
  const past = events.list.filter(e => e.to < DEMO_TODAY);

  function add() {
    if (!name.trim()) return setError('Give it a name so shops recognise it, e.g. "Arsenal v Spurs".');
    if (mode === 'shops' && siteIds.length === 0) return setError('Pick at least one shop.');
    if (to < from) return setError('The end date is before the start date.');
    setError(null);
    const signed = kind === 'closure' ? -Math.abs(effect) : effect;
    events.add({
      id: `ev-${Date.now()}`,
      kind,
      name: name.trim(),
      siteIds: mode === 'shops' ? siteIds : [],
      postcode: mode === 'postcode' ? postcode : undefined,
      from,
      to,
      effectPct: signed,
      addedBy: `${person.name}, ${person.role}`,
    });
    setName('');
    setSiteIds([]);
  }

  return (
    <div style={ui.page}>
      <header>
        <h1 style={ui.h1}>Events and closures</h1>
        <p style={ui.lede}>
          Add anything that will move demand at a shop: a match, a concert, roadworks, a station entrance shut. It shows in
          &quot;Why this number?&quot; on those days with the expected change, so the manager sees it before deciding whether to
          adjust, and it counts in the 13-week view.
        </p>
      </header>

      <section style={ui.card} aria-labelledby="add-event">
        <h2 id="add-event" style={ui.h2}>
          Add an event or closure
        </h2>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <fieldset style={{ border: 'none', padding: 0, margin: 0, display: 'flex', gap: 4 }}>
            <legend style={{ ...ui.fieldLabel, marginBottom: 4 }}>Type</legend>
            {(['event', 'closure'] as const).map(k => (
              <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} style={kind === k ? ui.primaryBtn : ui.ghostBtn}>
                {k === 'event' ? 'Event' : 'Closure or roadworks'}
              </button>
            ))}
          </fieldset>
          <label style={{ ...ui.field, flex: 1, minWidth: 240 }}>
            <span style={ui.fieldLabel}>Name</span>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Arsenal v Spurs at the Emirates" style={ui.input} />
          </label>
          <label style={ui.field}>
            <span style={ui.fieldLabel}>From</span>
            <input type="date" value={from} onChange={e => setFrom(e.target.value)} style={ui.input} />
          </label>
          <label style={ui.field}>
            <span style={ui.fieldLabel}>To</span>
            <input type="date" value={to} onChange={e => setTo(e.target.value)} style={ui.input} />
          </label>
          <label style={ui.field}>
            <span style={ui.fieldLabel}>{kind === 'closure' ? 'Demand down by (%)' : 'Demand change (%)'}</span>
            <input type="number" value={effect} onChange={e => setEffect(Number(e.target.value))} style={{ ...ui.input, width: 120 }} />
          </label>
        </div>

        <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
          <legend style={{ ...ui.fieldLabel, marginBottom: 6 }}>Where</legend>
          <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
            <button type="button" aria-pressed={mode === 'shops'} onClick={() => setMode('shops')} style={mode === 'shops' ? ui.primaryBtn : ui.ghostBtn}>
              Pick shops
            </button>
            <button type="button" aria-pressed={mode === 'postcode'} onClick={() => setMode('postcode')} style={mode === 'postcode' ? ui.primaryBtn : ui.ghostBtn}>
              Every shop in a postcode
            </button>
          </div>
          {mode === 'shops' ? (
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              {SHOPS.map(s => (
                <label key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={siteIds.includes(s.id)}
                    onChange={e => setSiteIds(prev => (e.target.checked ? [...prev, s.id] : prev.filter(x => x !== s.id)))}
                  />
                  {s.name} <span style={ui.muted}>{SHOP_POSTCODES[s.id]}</span>
                </label>
              ))}
            </div>
          ) : (
            <select value={postcode} onChange={e => setPostcode(e.target.value)} style={ui.input} aria-label="Postcode">
              {POSTCODES.map(p => (
                <option key={p} value={p}>
                  {p} ({SHOPS.filter(s => SHOP_POSTCODES[s.id] === p).map(s => s.name).join(', ')})
                </option>
              ))}
            </select>
          )}
        </fieldset>

        {error && (
          <p role="alert" style={{ margin: 0, fontSize: 13, color: 'var(--color-error)', fontWeight: 600 }}>
            {error}
          </p>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button type="button" onClick={add} style={ui.primaryBtn}>
            Add to the forecast
          </button>
          <span style={ui.muted}>Added by {person.name}, {person.role}.</span>
        </div>
      </section>

      <section style={ui.card} aria-labelledby="upcoming-events">
        <h2 id="upcoming-events" style={ui.h2}>
          Coming up ({upcoming.length})
        </h2>
        <table style={ui.table}>
          <thead>
            <tr>
              <th style={ui.th}>What</th>
              <th style={ui.th}>Where</th>
              <th style={ui.th}>When</th>
              <th style={ui.thNum}>Demand</th>
              <th style={ui.th}>Added by</th>
              <th style={ui.th}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {upcoming.map(ev => (
              <tr key={ev.id}>
                <td style={ui.td}>
                  <span style={ui.pill(ev.kind === 'closure' ? 'warn' : 'neutral')}>{ev.kind === 'closure' ? 'Closure' : 'Event'}</span>{' '}
                  {ev.name}
                </td>
                <td style={ui.td}>{where(ev)}</td>
                <td style={ui.td}>{ev.from === ev.to ? dayLabel(ev.from) : `${dayLabel(ev.from)} to ${dayLabel(ev.to)}`}</td>
                <td style={ui.tdNum}>
                  {ev.effectPct > 0 ? '+' : ''}
                  {ev.effectPct}%
                </td>
                <td style={ui.td}>{ev.addedBy}</td>
                <td style={{ ...ui.td, textAlign: 'right' }}>
                  <button type="button" style={ui.ghostBtn} onClick={() => events.remove(ev.id)}>
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {past.length > 0 && <p style={ui.muted}>{past.length} past events kept for next year&apos;s comparison.</p>}
      </section>
    </div>
  );
}
