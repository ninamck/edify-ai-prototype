'use client';

import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { PRET_CATALOGUE } from '@/components/Pret/pretCatalogue';
import type { PretCatalogueItem } from '@/components/Pret/pretCatalogueTypes';
import { PACK_CHANGES, packChangeFor, packLabel, recipeLabel } from '@/components/Pret/pretUnits';
import { usePretState } from '@/components/Pret/pretStore';
import { personFor } from '@/components/Pret/people';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import * as ui from '@/components/Pret/supportCentreUi';

type UnitEdit = { packQty?: number; countUnit?: string; recipePerCount?: number; by: string; at: string };

const NO_EDITS: Record<string, UnitEdit> = {};
const NO_ACCEPTED: Record<string, { by: string; at: string }> = {};
const PAGE = 50;

const CATEGORIES = [...new Set(PRET_CATALOGUE.map((p) => p.category))].sort();

function withEdit(p: PretCatalogueItem, e: UnitEdit | undefined): PretCatalogueItem {
  if (!e) return p;
  const countUnit = e.countUnit ?? p.countUnit;
  return {
    ...p,
    packQty: e.packQty ?? p.packQty,
    countUnit,
    countUnitPlural: e.countUnit ? (countUnit === 'each' ? 'each' : `${countUnit}s`) : p.countUnitPlural,
    recipePerCount: e.recipePerCount ?? p.recipePerCount,
  };
}

function UnitsTable() {
  const params = useSearchParams();
  const { activeSiteId } = useActiveSite();
  const person = personFor(activeSiteId);
  const [edits, setEdits] = usePretState('unit-edits', NO_EDITS);
  const [accepted, setAccepted] = usePretState('pack-changes-accepted', NO_ACCEPTED);
  const [query, setQuery] = useState(params.get('q') ?? '');
  const [category, setCategory] = useState('all');
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ packQty: string; countUnit: string; recipePerCount: string }>({ packQty: '', countUnit: '', recipePerCount: '' });

  const pending = PACK_CHANGES.filter((c) => !accepted[c.productId]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PRET_CATALOGUE.filter((p) => {
      if (category !== 'all' && p.category !== category) return false;
      if (flaggedOnly && !(packChangeFor(p.id) && !accepted[p.id])) return false;
      return !q || p.name.toLowerCase().includes(q) || p.pretCode.toLowerCase().includes(q);
    });
  }, [query, category, flaggedOnly, accepted]);

  function startEdit(p: PretCatalogueItem) {
    setEditing(p.id);
    setDraft({ packQty: String(p.packQty), countUnit: p.countUnit, recipePerCount: String(p.recipePerCount) });
  }

  function saveEdit(p: PretCatalogueItem) {
    const packQty = Number(draft.packQty);
    const recipePerCount = Number(draft.recipePerCount);
    if (!Number.isFinite(packQty) || packQty <= 0 || !Number.isFinite(recipePerCount) || recipePerCount <= 0 || !draft.countUnit.trim()) return;
    setEdits((prev) => ({
      ...prev,
      [p.id]: { packQty, countUnit: draft.countUnit.trim(), recipePerCount, by: person.name, at: new Date().toISOString() },
    }));
    setEditing(null);
  }

  return (
    <div style={ui.page}>
      <header>
        <h1 style={ui.h1}>Units</h1>
        <p style={ui.lede}>
          One table for all {PRET_CATALOGUE.length} Pret products. Each one has the pack BFL delivers, the unit a team member counts
          in and the unit recipes use. Counting, ordering and recipe costs all read from here, so a change here changes all three.
        </p>
      </header>

      {pending.length > 0 && (
        <section style={{ ...ui.card, borderColor: 'var(--color-warning-border)', background: 'var(--color-warning-light)' }} aria-labelledby="pack-changes">
          <h2 id="pack-changes" style={{ ...ui.h2, color: 'var(--color-warning)' }}>
            {pending.length} BFL pack {pending.length === 1 ? 'change needs' : 'changes need'} checking
          </h2>
          <ul className="row-list" style={ui.rowList}>
            {pending.map((c) => {
              const p = PRET_CATALOGUE.find((x) => x.id === c.productId);
              return (
                <li key={c.productId} style={{ ...ui.listRow, alignItems: 'flex-start', borderColor: 'var(--color-warning-border)' }}>
                  <div>
                    <div style={{ fontWeight: 700 }}>{p?.name ?? c.newCode}</div>
                    <div style={{ fontSize: 13, marginTop: 2 }}>
                      New code &ldquo;{c.newCode}&rdquo; from {c.effectiveFrom}: {c.oldPack} becomes {c.newPack}.
                    </div>
                    <div style={{ ...ui.muted, marginTop: 2 }}>{c.impact}</div>
                  </div>
                  <button
                    type="button"
                    style={ui.primaryBtn}
                    onClick={() => {
                      setAccepted((prev) => ({ ...prev, [c.productId]: { by: person.name, at: new Date().toISOString() } }));
                      if (p) {
                        setEdits((prev) => ({
                          ...prev,
                          [p.id]: { countUnit: c.newCountUnit, recipePerCount: c.newRecipePerCount, by: person.name, at: new Date().toISOString() },
                        }));
                      }
                    }}
                  >
                    Use the new pack
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section style={ui.card} aria-label="Products">
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label style={ui.field}>
            <span style={ui.fieldLabel}>Search</span>
            <input
              style={{ ...ui.input, width: 260 }}
              value={query}
              placeholder="Product name or Pret code"
              onChange={(e) => {
                setQuery(e.target.value);
                setShown(PAGE);
              }}
            />
          </label>
          <label style={ui.field}>
            <span style={ui.fieldLabel}>Category</span>
            <select style={ui.input} value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="all">All categories</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13, minHeight: 36 }}>
            <input type="checkbox" checked={flaggedOnly} onChange={(e) => setFlaggedOnly(e.target.checked)} />
            Only pack changes
          </label>
          <span style={{ ...ui.muted, marginLeft: 'auto' }}>{rows.length} {rows.length === 1 ? 'product' : 'products'}</span>
        </div>

        <table style={ui.table}>
          <thead>
            <tr>
              <th scope="col" style={ui.th}>Product</th>
              <th scope="col" style={ui.th}>BFL pack</th>
              <th scope="col" style={ui.th}>Count in</th>
              <th scope="col" style={ui.th}>Recipes use</th>
              <th scope="col" style={ui.thNum}>Cost per count unit</th>
              <th scope="col" style={ui.th}><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, shown).map((raw) => {
              const edit = edits[raw.id];
              const p = withEdit(raw, edit);
              const change = packChangeFor(p.id);
              const flagged = change && !accepted[p.id];
              if (editing === p.id) {
                return (
                  <tr key={p.id}>
                    <td style={ui.td}><strong>{p.name}</strong></td>
                    <td style={ui.td}>
                      <label style={ui.field}>
                        <span style={ui.fieldLabel}>{p.countUnitPlural} per {p.packUnit}</span>
                        <input style={{ ...ui.input, width: 80 }} inputMode="decimal" value={draft.packQty} onChange={(e) => setDraft({ ...draft, packQty: e.target.value })} />
                      </label>
                    </td>
                    <td style={ui.td}>
                      <label style={ui.field}>
                        <span style={ui.fieldLabel}>Count unit</span>
                        <input style={{ ...ui.input, width: 100 }} value={draft.countUnit} onChange={(e) => setDraft({ ...draft, countUnit: e.target.value })} />
                      </label>
                    </td>
                    <td style={ui.td}>
                      <label style={ui.field}>
                        <span style={ui.fieldLabel}>{p.recipeUnit} per {draft.countUnit || p.countUnit}</span>
                        <input style={{ ...ui.input, width: 90 }} inputMode="decimal" value={draft.recipePerCount} onChange={(e) => setDraft({ ...draft, recipePerCount: e.target.value })} />
                      </label>
                    </td>
                    <td style={ui.tdNum}>£{p.costPerCount.toFixed(2)}</td>
                    <td style={{ ...ui.td, whiteSpace: 'nowrap' }}>
                      <button type="button" style={ui.primaryBtn} onClick={() => saveEdit(raw)}>Save</button>{' '}
                      <button type="button" style={ui.ghostBtn} onClick={() => setEditing(null)}>Cancel</button>
                    </td>
                  </tr>
                );
              }
              return (
                <tr key={p.id}>
                  <td style={ui.td}>
                    <div style={{ fontWeight: 600 }}>{p.name}</div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
                      <span style={ui.muted}>{p.category} · {p.area}</span>
                      {flagged && <span style={ui.pill('warn')}>Pack changing {change.effectiveFrom}</span>}
                      {p.trial && <span style={ui.pill('neutral')}>Trial</span>}
                      {edit && <span style={ui.muted}>Changed by {edit.by}</span>}
                    </div>
                  </td>
                  <td style={ui.td}>{packLabel(p)}</td>
                  <td style={ui.td}>{p.countUnit}</td>
                  <td style={ui.td}>{recipeLabel(p)}</td>
                  <td style={ui.tdNum}>£{p.costPerCount.toFixed(2)}</td>
                  <td style={ui.td}>
                    <button type="button" style={ui.ghostBtn} onClick={() => startEdit(p)} aria-label={`Edit units for ${p.name}`}>Edit</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length > shown && (
          <button type="button" style={{ ...ui.ghostBtn, alignSelf: 'flex-start' }} onClick={() => setShown((n) => n + PAGE)}>
            Show {Math.min(PAGE, rows.length - shown)} more
          </button>
        )}
      </section>
    </div>
  );
}

export default function UnitsPage() {
  return (
    <Suspense fallback={null}>
      <UnitsTable />
    </Suspense>
  );
}
