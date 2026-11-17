'use client';

import { useMemo, useState } from 'react';
import { ESTATE_SITES } from '@/components/Stock/fixtures';
import { PRET_CATALOGUE } from '@/components/Pret/pretCatalogue';
import { pretProduct } from '@/components/Pret/pretUnits';
import { COUNT_TASK_LABEL, useCountTasks, type CountTaskKind } from '@/components/Pret/countStore';
import { personFor } from '@/components/Pret/people';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import * as ui from '@/components/Pret/supportCentreUi';

export function ProductPicker({ exclude, onPick, label }: { exclude: string[]; onPick: (id: string) => void; label: string }) {
  const [q, setQ] = useState('');
  const matches = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (t.length < 2) return [];
    return PRET_CATALOGUE.filter((p) => !exclude.includes(p.id) && p.name.toLowerCase().includes(t)).slice(0, 8);
  }, [q, exclude]);
  return (
    <div style={{ ...ui.field, position: 'relative', maxWidth: 360 }}>
      <label style={ui.fieldLabel} htmlFor={`pick-${label}`}>{label}</label>
      <input id={`pick-${label}`} style={ui.input} value={q} placeholder="Type 2 letters, e.g. milk" onChange={(e) => setQ(e.target.value)} />
      {matches.length > 0 && (
        <ul style={{ ...ui.list, marginTop: 4 }}>
          {matches.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                style={{ ...ui.ghostBtn, width: '100%', textAlign: 'left' }}
                onClick={() => {
                  onPick(p.id);
                  setQ('');
                }}
              >
                {p.name} <span style={ui.muted}>· counted in {p.countUnitPlural}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ShopChecks({ value, onChange, legend }: { value: string[]; onChange: (ids: string[]) => void; legend: string }) {
  return (
    <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
      <legend style={ui.fieldLabel}>{legend}</legend>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 6 }}>
        {ESTATE_SITES.map((s) => (
          <label key={s.siteId} style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
            <input
              type="checkbox"
              checked={value.includes(s.siteId)}
              onChange={(e) => onChange(e.target.checked ? [...value, s.siteId] : value.filter((id) => id !== s.siteId))}
            />
            {s.siteName}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** A one-off count sent to chosen shops: a stock check, a recall or anything the count plan doesn't cover. */
export default function SendCountCard() {
  const [, setTasks] = useCountTasks();
  const { activeSiteId } = useActiveSite();
  const person = personFor(activeSiteId);

  const [kind, setKind] = useState<CountTaskKind>('count');
  const [title, setTitle] = useState('');
  const [why, setWhy] = useState('');
  const [products, setProducts] = useState<string[]>([]);
  const [shops, setShops] = useState<string[]>([]);
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dueTime, setDueTime] = useState('11:00');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  function push() {
    if (!title.trim()) return setError('Give it a title the shop will understand, e.g. "Check oat milk dates".');
    if (products.length === 0) return setError('Pick at least one product to count.');
    if (shops.length === 0) return setError('Pick at least one shop.');
    setError(null);
    const raisedAt = new Date().toISOString();
    const dueAt = new Date(`${dueDate}T${dueTime}:00`).toISOString();
    setTasks((prev) => [
      ...shops.map((siteId) => ({
        id: `task-${Date.now()}-${siteId}`,
        siteId,
        kind,
        title: title.trim(),
        why: why.trim() || `Sent by ${person.name}, Support Centre.`,
        productIds: products,
        dueAt,
        raisedBy: person.name,
        raisedAt,
        status: 'open' as const,
      })),
      ...prev,
    ]);
    setSent(`Sent to ${shops.length} ${shops.length === 1 ? 'shop' : 'shops'}. It's on their day plan now.`);
    setTitle('');
    setWhy('');
    setProducts([]);
    setShops([]);
  }

  return (
    <section style={ui.card} aria-labelledby="push">
      <div>
        <h2 id="push" style={ui.h2}>Send a one-off count</h2>
        <p style={ui.muted}>For a stock check, a recall or anything the count plan doesn&apos;t cover. It lands on each shop&apos;s day plan and opens a count of just these lines.</p>
      </div>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <label style={ui.field}>
          <span style={ui.fieldLabel}>Type</span>
          <select style={ui.input} value={kind} onChange={(e) => setKind(e.target.value as CountTaskKind)}>
            {Object.entries(COUNT_TASK_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label style={{ ...ui.field, flex: '1 1 260px' }}>
          <span style={ui.fieldLabel}>Title</span>
          <input style={ui.input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Check oat milk dates" />
        </label>
        <label style={ui.field}>
          <span style={ui.fieldLabel}>Due date</span>
          <input type="date" style={ui.input} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </label>
        <label style={ui.field}>
          <span style={ui.fieldLabel}>By</span>
          <input type="time" style={ui.input} value={dueTime} onChange={(e) => setDueTime(e.target.value)} />
        </label>
      </div>
      <label style={ui.field}>
        <span style={ui.fieldLabel}>Why (the shop sees this)</span>
        <input style={ui.input} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="BFL says one batch is short-dated" />
      </label>
      <ProductPicker label="Products to count" exclude={products} onPick={(id) => setProducts((prev) => [...prev, id])} />
      {products.length > 0 && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {products.map((id) => (
            <button key={id} type="button" style={ui.ghostBtn} onClick={() => setProducts((prev) => prev.filter((p) => p !== id))} aria-label={`Remove ${pretProduct(id)?.name}`}>
              {pretProduct(id)?.name} ×
            </button>
          ))}
        </div>
      )}
      <ShopChecks legend="Send to" value={shops} onChange={setShops} />
      {error && <p role="alert" style={{ ...ui.muted, color: 'var(--color-error)', fontWeight: 600 }}>{error}</p>}
      {sent && <p role="status" style={{ ...ui.muted, color: 'var(--color-success)', fontWeight: 600 }}>{sent}</p>}
      <button type="button" style={{ ...ui.primaryBtn, alignSelf: 'flex-start' }} onClick={push}>Send to shops</button>
    </section>
  );
}
