'use client';

import { useMemo, useState } from 'react';
import { ESTATE_SITES } from '@/components/Stock/fixtures';
import { PRET_CATALOGUE } from '@/components/Pret/pretCatalogue';
import { pretProduct } from '@/components/Pret/pretUnits';
import {
  COUNT_TASK_LABEL, fullCountDate, useCountPlan, useCountTasks,
  type CountPlan, type CountTaskKind, type KeyLine,
} from '@/components/Pret/countStore';
import { personFor } from '@/components/Pret/people';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import * as ui from '@/components/Pret/supportCentreUi';

const DAY_LABEL: Record<CountPlan['fullCountDay'], string> = {
  'last-sunday': 'Last Sunday of the month',
  'last-day': 'Last day of the month',
  'first-monday': 'First Monday of the month',
};
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function ProductPicker({ exclude, onPick, label }: { exclude: string[]; onPick: (id: string) => void; label: string }) {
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

function ShopChecks({ value, onChange, legend }: { value: string[]; onChange: (ids: string[]) => void; legend: string }) {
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

export default function CountPlanPage() {
  const [plan, setPlan] = useCountPlan();
  const [, setTasks] = useCountTasks();
  const { activeSiteId } = useActiveSite();
  const person = personFor(activeSiteId);

  const update = (patch: Partial<CountPlan>) =>
    setPlan((prev) => ({ ...prev, ...patch, updatedBy: person.name, updatedAt: new Date().toISOString() }));
  const setLine = (productId: string, patch: Partial<KeyLine>) =>
    update({ keyLines: plan.keyLines.map((l) => (l.productId === productId ? { ...l, ...patch } : l)) });

  const due = fullCountDate(plan);
  const finishBy = new Date(due);
  finishBy.setHours(6 + plan.windowHours);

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
    setSent(`Sent to ${shops.length} ${shops.length === 1 ? 'shop' : 'shops'}. It's on their To do now.`);
    setTitle('');
    setWhy('');
    setProducts([]);
    setShops([]);
  }

  return (
    <div style={ui.page}>
      <header>
        <h1 style={ui.h1}>Count plan</h1>
        <p style={ui.lede}>
          What every shop counts and when: one full count a month, plus the key lines that drive ordering and waste. This replaces the
          fixed &quot;count every 7 days&quot; rule. Changes save as you make them.
          {plan.updatedBy ? ` Last changed by ${plan.updatedBy}.` : ''}
        </p>
      </header>

      <section style={ui.card} aria-labelledby="full-count">
        <h2 id="full-count" style={ui.h2}>Monthly full count</h2>
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          <label style={ui.field}>
            <span style={ui.fieldLabel}>Day</span>
            <select style={ui.input} value={plan.fullCountDay} onChange={(e) => update({ fullCountDay: e.target.value as CountPlan['fullCountDay'] })}>
              {Object.entries(DAY_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label style={ui.field}>
            <span style={ui.fieldLabel}>Time to finish it</span>
            <select style={ui.input} value={plan.windowHours} onChange={(e) => update({ windowHours: Number(e.target.value) })}>
              {[24, 36, 48].map((h) => <option key={h} value={h}>{h} hours</option>)}
            </select>
          </label>
        </div>
        <p style={{ ...ui.muted, fontSize: 13 }}>
          This month: starts {due.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} at 06:00, done and signed off
          by {finishBy.toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.
        </p>
      </section>

      <section style={ui.card} aria-labelledby="key-lines">
        <div>
          <h2 id="key-lines" style={ui.h2}>Key lines</h2>
          <p style={ui.muted}>Counted on top of the monthly count. Edify adds them to the shop&apos;s To do on the day.</p>
        </div>
        <table style={ui.table}>
          <thead>
            <tr>
              <th scope="col" style={ui.th}>Product</th>
              <th scope="col" style={ui.th}>Count in</th>
              <th scope="col" style={ui.th}>How often</th>
              <th scope="col" style={ui.th}><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {plan.keyLines.map((l) => {
              const p = pretProduct(l.productId);
              return (
                <tr key={l.productId}>
                  <td style={ui.td}>{p?.name ?? l.productId}</td>
                  <td style={ui.td}>{p?.countUnitPlural}</td>
                  <td style={ui.td}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <select
                        aria-label={`How often for ${p?.name}`}
                        style={ui.input}
                        value={l.every}
                        onChange={(e) => setLine(l.productId, { every: e.target.value as KeyLine['every'], day: e.target.value === 'weekly' ? l.day ?? 'Mon' : undefined })}
                      >
                        <option value="daily">Every day</option>
                        <option value="weekly">Once a week</option>
                      </select>
                      {l.every === 'weekly' && (
                        <select aria-label={`Day for ${p?.name}`} style={ui.input} value={l.day ?? 'Mon'} onChange={(e) => setLine(l.productId, { day: e.target.value })}>
                          {WEEKDAYS.map((d) => <option key={d} value={d}>{d}</option>)}
                        </select>
                      )}
                    </div>
                  </td>
                  <td style={ui.td}>
                    <button type="button" style={ui.ghostBtn} onClick={() => update({ keyLines: plan.keyLines.filter((k) => k.productId !== l.productId) })}>
                      Remove
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <ProductPicker
          label="Add a key line"
          exclude={plan.keyLines.map((l) => l.productId)}
          onPick={(id) => update({ keyLines: [...plan.keyLines, { productId: id, every: 'daily' }] })}
        />
      </section>

      <section style={ui.card} aria-labelledby="which-shops">
        <h2 id="which-shops" style={ui.h2}>Which shops follow this plan</h2>
        <ShopChecks legend="Shops" value={plan.shopIds} onChange={(ids) => update({ shopIds: ids })} />
      </section>

      <section style={ui.card} aria-labelledby="push">
        <div>
          <h2 id="push" style={ui.h2}>Send a one-off count</h2>
          <p style={ui.muted}>For a stock check, a recall or anything the plan doesn&apos;t cover. It lands on each shop&apos;s To do and opens a count of just these lines.</p>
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
    </div>
  );
}
