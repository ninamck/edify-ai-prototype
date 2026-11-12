'use client';

import Link from 'next/link';
import { pretProduct } from '@/components/Pret/pretUnits';
import { fullCountDate, useCountPlan, type CountPlan, type KeyLine } from '@/components/Pret/countStore';
import { personFor } from '@/components/Pret/people';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import { ProductPicker, ShopChecks } from '@/components/Pret/SendCountCard';
import * as ui from '@/components/Pret/supportCentreUi';

const DAY_LABEL: Record<CountPlan['fullCountDay'], string> = {
  'last-sunday': 'Last Sunday of the month',
  'last-day': 'Last day of the month',
  'first-monday': 'First Monday of the month',
};
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function CountPlanPage() {
  const [plan, setPlan] = useCountPlan();
  const { activeSiteId } = useActiveSite();
  const person = personFor(activeSiteId);

  const update = (patch: Partial<CountPlan>) =>
    setPlan((prev) => ({ ...prev, ...patch, updatedBy: person.name, updatedAt: new Date().toISOString() }));
  const setLine = (productId: string, patch: Partial<KeyLine>) =>
    update({ keyLines: plan.keyLines.map((l) => (l.productId === productId ? { ...l, ...patch } : l)) });

  const due = fullCountDate(plan);
  const finishBy = new Date(due);
  finishBy.setHours(6 + plan.windowHours);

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

      <p style={ui.muted}>
        Need a count the plan doesn&apos;t cover, like a recall check? Send it from the{' '}
        <Link href="/support-centre/counts" style={{ color: 'var(--color-accent-active)', fontWeight: 600 }}>Count tracker</Link>.
      </p>
    </div>
  );
}
