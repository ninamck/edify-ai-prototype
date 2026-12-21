'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { AlertTriangle, PackageX, Plus, Trash2 } from 'lucide-react';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import * as ui from '@/components/Pret/supportCentreUi';
import { Status } from '@/components/Pret/tasks/TaskBriefing';
import { RowNote, SentHeader, ShopList, chaseOf, linkBtn as TASK_LINK, shopCount, type ShopRow } from '@/components/Pret/tasks/SentToShops';
import CardShell, { PillRow } from '@/components/Feed/commands/cards/CardShell';
import { ChipPicker, Section, Toggle, divider, fieldLabel, inputStyle, linkBtn, mutedStyle, pillBtn } from '@/components/Pret/tasks/TaskFields';
import StyledSelect from '@/components/ui/StyledSelect';
import { RECALL } from '@/components/Pret/dayplan/planner';
import { hm, useNow } from '@/components/Stock/live/liveStock';
import {
  bflProducts,
  clearRecalls,
  defaultRecallSteps,
  ingredientNoticeOf,
  ingredientOptions,
  isIngredientRecall,
  isLive,
  madeWithOf,
  liftRecall,
  liveRecallOf,
  lotOf,
  raiseDemoEstateRecall,
  raiseRecall,
  rangeName,
  rangesOf,
  recallShopOptions,
  remindShops,
  shopState,
  submitRecallCheck,
  unitOf,
  useRecalls,
  RECALL_DUE_MINUTES,
  type Recall,
  type RecallShop,
  type RecallStep,
} from './recallStore';

const units = (n: number, unit: string) => `${n} ${n === 1 ? unit.replace(/s$/, '') : unit}`;
const gbp = (n: number) => `£${n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const creditedOf = (s: RecallShop) => s.credited ?? 0;
const shelfOf = (s: RecallShop) => Object.entries(s.made ?? {}).map(([name, n]) => `${n} ${name}`).join(', ');
const at = (iso: string) => hm(new Date(iso));
/** Live recalls, top of the Support Centre Tasks page, so Leah sees which shops still owe a count. */
export function LiveRecalls() {
  const now = useNow();
  const [recalls] = useRecalls();
  const live = recalls.filter(isLive);
  if (!now || live.length === 0) return null;

  return (
    <div className="rdk" style={BODY}>
      <style>{CSS}</style>
      {live.length > 1 && (
        <p role="status" style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>
          {live.length} recalls live, {live.reduce((n, r) => n + r.shops.filter((s) => !s.doneAt).length, 0)} shop checks still to come in.
        </p>
      )}
      {live.map((r) => <LiveRecall key={r.id} recall={r} now={now} />)}
    </div>
  );
}

/** The recall form inside New task: the item, its batch code or use-by date, the notice's reference, and the shops that stock it. */
export function RecallForm({ onDone }: { onDone: () => void }) {
  const now = useNow();
  const [recalls] = useRecalls();
  if (!now) return null;
  return (
    <div className="rdk" style={BODY}>
      <style>{CSS}</style>
      <RaiseRecall now={now} recalls={recalls} onCancel={onDone} onSent={onDone} />
    </div>
  );
}

/** Recalls BFL has given the all-clear on, with what was found and credited. */
export function LiftedRecalls() {
  const [recalls] = useRecalls();
  const past = recalls.filter((r) => !isLive(r));

  return (
    <div className="rdk" style={BODY}>
      <style>{CSS}</style>
      {past.length > 0 && (
        <section aria-labelledby="rdk-past" style={CARD}>
          <h2 id="rdk-past" style={H2}>Lifted recalls</h2>
          <ul style={LIST}>
            {past.map((r) => {
              const found = r.shops.reduce((n, s) => n + (s.found ?? 0), 0);
              const value = r.shops.reduce((n, s) => n + creditedOf(s), 0);
              return (
                <li key={r.id} style={ROW}>
                  <div style={{ flex: '1 1 260px', minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{r.product}, {lotOf(r)}{isIngredientRecall(r) ? ', and what was made with it' : ''}</div>
                    <div style={SUB}>Raised {at(r.raisedAt)}, lifted {at(r.liftedAt!)} by {r.liftedBy?.split(' ')[0]}</div>
                  </div>
                  <span style={SUB}>{units(found, r.shops[0]?.unit ?? 'units')} found · {gbp(value)} credited</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
        <button type="button" onClick={() => raiseDemoEstateRecall()} style={LINK_BTN}>Demo: a recall at 500 shops</button>
        {recalls.length > 0 && <button type="button" onClick={clearRecalls} style={LINK_BTN}>Demo: clear all recalls</button>}
      </div>
    </div>
  );
}

function RaiseRecall({ now, recalls, onCancel, onSent }: { now: Date; recalls: Recall[]; onCancel: () => void; onSent: () => void }) {
  const [kind, setKind] = useState<'product' | 'ingredient'>('product');
  const ingredients = useMemo(() => ingredientOptions(now), [now]);
  const products = useMemo(() => (kind === 'ingredient' ? ingredients : bflProducts(now)), [kind, ingredients, now]);
  const demoLive = !!liveRecallOf(recalls, RECALL.productId, { batch: RECALL.batch });
  const [productId, setProductId] = useState(RECALL.productId);
  const [lotBy, setLotBy] = useState<'batch' | 'useBy'>('batch');
  const [batch, setBatch] = useState(demoLive ? '' : RECALL.batch);
  const [useBy, setUseBy] = useState('');
  const [ref, setRef] = useState(demoLive ? '' : RECALL.ref);
  const [why, setWhy] = useState(demoLive ? '' : RECALL.why);
  const madeWith = kind === 'ingredient' ? madeWithOf(productId) ?? [] : [];
  const [leftOn, setLeftOn] = useState<Set<string>>(new Set());
  const [ownSteps, setOwnSteps] = useState<RecallStep[] | null>(null);
  const [editingSteps, setEditingSteps] = useState(false);
  const fillNotice = (id: string, notice?: { batch: string; useBy?: string; ref: string; why: string }) => {
    const live = notice && liveRecallOf(recalls, id, notice);
    const n = live ? undefined : notice;
    setLotBy(notice?.useBy ? 'useBy' : 'batch');
    setBatch(n?.batch ?? '');
    setUseBy(n?.useBy ?? '');
    setRef(n?.ref ?? '');
    setWhy(n?.why ?? '');
  };
  const pickKind = (next: 'product' | 'ingredient') => {
    setKind(next);
    setLeftOn(new Set());
    setOwnSteps(null);
    if (next === 'product') {
      setProductId(RECALL.productId);
      fillNotice(RECALL.productId, demoLive ? undefined : { batch: RECALL.batch, ref: RECALL.ref, why: RECALL.why });
      return;
    }
    const first = ingredients[0]?.productId ?? '';
    setProductId(first);
    fillNotice(first, ingredientNoticeOf(first, now));
  };
  const [block, setBlock] = useState(false);
  const shopOptions = useMemo(() => recallShopOptions(now), [now]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const siteIds = [...new Set(shopOptions.filter((o) => picked.has(o.key)).flatMap((o) => o.siteIds))];
  const ranges = rangesOf(siteIds, now);
  const shelfOptions = madeWith
    .filter((m) => !siteIds.length || !m.rangeId || ranges.has(m.rangeId))
    .map((m) => ({ key: m.name, label: m.name, group: `${rangeName(m.rangeId)} range` }));
  const shelf = shelfOptions.filter((o) => !leftOn.has(o.key));
  const unit = useMemo(() => unitOf(productId, now), [productId, now]);
  const lot = lotBy === 'useBy' ? { batch: '', useBy } : { batch };
  const named = lotBy === 'useBy' ? !!useBy : !!batch.trim();
  const steps = ownSteps ?? defaultRecallSteps({ productId, ...lot, unit, madeWith: kind === 'ingredient' ? shelf.map((o) => o.key) : undefined });
  const already = named ? liveRecallOf(recalls, productId, lot) : undefined;
  const problem = !named
    ? lotBy === 'useBy' ? 'Add the use-by date from the recall notice.' : 'Add the batch code from the recall notice.'
    : already
      ? `${already.product} ${lotOf(already)} is already recalled, sent at ${at(already.raisedAt)}.`
      : !ref.trim()
        ? 'Add the recall reference. Every credit carries it.'
        : siteIds.length === 0
          ? 'Add at least one shop.'
          : steps.some((s) => s.count && !s.text.trim())
            ? 'Write the count step.'
            : null;
  const shopsLabel = `${siteIds.length} ${siteIds.length === 1 ? 'shop' : 'shops'}`;
  const flip = (set: Set<string>, key: string) => {
    const next = new Set(set);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  };

  return (
    <CardShell
      icon={PackageX}
      title="Recall"
      subtitle={siteIds.length ? `${shopsLabel} · due in ${RECALL_DUE_MINUTES} minutes` : 'Who is it for?'}
      state="pending"
      confirmLabel={siteIds.length ? `Send recall to ${shopsLabel}` : 'Send recall'}
      confirmDisabled={!!problem}
      footerNote={problem ?? undefined}
      onConfirm={() => {
        if (problem) return;
        raiseRecall({ productId, ...lot, ref, why, siteIds, blockOrdering: block, now: new Date(), kind, madeWith: kind === 'ingredient' ? shelf.map((o) => o.key) : undefined, steps: steps.map((s) => s.text.trim()).filter(Boolean) });
        onSent();
      }}
      onCancel={onCancel}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18, padding: 4 }}>
        <Section title="What's recalled">
          {ingredients.length > 0 && (
            <PillRow small options={[{ value: 'product', label: 'Product' }, { value: 'ingredient', label: 'Ingredient' }]} selected={kind} onSelect={pickKind} />
          )}
          <div className="rdk-grid">
            <label style={FIELD}>
              <span style={fieldLabel}>{kind === 'ingredient' ? 'Ingredient' : 'Product'}</span>
              <StyledSelect height={40} value={productId} onChange={(e) => {
                setProductId(e.target.value);
                setLeftOn(new Set());
                setOwnSteps(null);
                const notice = kind === 'ingredient' ? ingredientNoticeOf(e.target.value, now) : undefined;
                if (notice) fillNotice(e.target.value, notice);
              }}>
                {products.map((p) => <option key={p.productId} value={p.productId}>{p.name}</option>)}
              </StyledSelect>
            </label>
            <label style={FIELD}>
              <span style={fieldLabel}>Recall reference</span>
              <input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="From the recall notice" style={inputStyle} />
            </label>
          </div>
          <div style={FIELD}>
            <span style={fieldLabel} id="rdk-lot">Which ones</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }} role="group" aria-labelledby="rdk-lot">
              <PillRow small options={[{ value: 'batch', label: 'Batch code' }, { value: 'useBy', label: 'Use-by date' }]} selected={lotBy} onSelect={(v) => { setLotBy(v); setOwnSteps(null); }} />
              {lotBy === 'useBy' ? (
                <input type="date" value={useBy} onChange={(e) => { setUseBy(e.target.value); setOwnSteps(null); }} aria-label="Use-by date" style={{ ...inputStyle, width: 180 }} />
              ) : (
                <input value={batch} onChange={(e) => { setBatch(e.target.value); setOwnSteps(null); }} aria-label="Batch code" placeholder="From the recall notice" style={{ ...inputStyle, width: 180 }} />
              )}
            </div>
          </div>
          <label style={FIELD}>
            <span style={fieldLabel}>Why it’s recalled</span>
            <textarea value={why} onChange={(e) => setWhy(e.target.value)} rows={3} style={{ ...inputStyle, resize: 'vertical' }} />
          </label>
        </Section>

        <div style={divider} />

        <Section title="Shops" aside={siteIds.length ? <span style={mutedStyle}>{shopsLabel}</span> : undefined}>
          <ChipPicker
            chips={shopOptions.filter((o) => picked.has(o.key)).map((o) => ({ key: o.key, label: o.label.split(', ')[0] }))}
            onRemove={(key) => setPicked((p) => flip(p, key))}
            options={shopOptions}
            groups={['Ranges', 'Shops']}
            chosen={(o) => picked.has(o.key)}
            onToggle={(o) => setPicked((p) => flip(p, o.key))}
            searchLabel="Search ranges or shops"
            noMatch="No range or shop matches that."
          />
        </Section>

        {kind === 'ingredient' && (
          <>
            <div style={divider} />
            <Section title="Also take off the shelf">
              {shelfOptions.length ? (
                <ChipPicker
                  chips={shelf}
                  onRemove={(key) => setLeftOn((s) => flip(s, key))}
                  options={shelfOptions}
                  groups={[...new Set(shelfOptions.map((o) => o.group))]}
                  chosen={(o) => !leftOn.has(o.key)}
                  onToggle={(o) => setLeftOn((s) => flip(s, o.key))}
                  searchLabel="Search products"
                  noMatch="No product matches that."
                />
              ) : (
                <p style={mutedStyle}>None of these shops sell anything made with it.</p>
              )}
            </Section>
          </>
        )}

        <div style={divider} />

        <Section
          title="Steps"
          aside={
            <button type="button" onClick={() => setEditingSteps((e) => !e)} style={linkBtn} aria-expanded={editingSteps}>
              {editingSteps ? 'Done' : 'Edit'}
            </button>
          }
        >
          {editingSteps ? (
            <>
              <ol style={{ ...LIST, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {steps.map((s, i) => (
                  <li key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span aria-hidden style={STEP_NUM}>{i + 1}</span>
                    <textarea
                      rows={1}
                      value={s.text}
                      onChange={(e) => setOwnSteps(steps.map((x, k) => (k === i ? { ...x, text: e.target.value } : x)))}
                      aria-label={`Step ${i + 1}`}
                      style={{ ...inputStyle, flex: 1, resize: 'none', fieldSizing: 'content', lineHeight: 1.4 }}
                    />
                    {s.count ? (
                      <span style={{ width: 40, flexShrink: 0 }} />
                    ) : (
                      <button type="button" aria-label={`Remove step ${i + 1}`} onClick={() => setOwnSteps(steps.filter((_, k) => k !== i))} style={ICON_BTN}>
                        <Trash2 size={16} aria-hidden />
                      </button>
                    )}
                  </li>
                ))}
              </ol>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                <button type="button" onClick={() => setOwnSteps([...steps, { text: '' }])} style={pillBtn}>
                  <Plus size={14} aria-hidden /> Add a step
                </button>
                {ownSteps && <button type="button" onClick={() => setOwnSteps(null)} style={linkBtn}>Use the default steps</button>}
              </div>
            </>
          ) : (
            <ol style={{ ...LIST, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {steps.filter((s) => s.text.trim()).map((s, i) => (
                <li key={i} style={{ display: 'flex', alignItems: 'baseline', gap: 8, fontSize: 14.5, lineHeight: 1.45, fontWeight: 500 }}>
                  <span aria-hidden style={STEP_NUM}>{i + 1}</span>
                  {s.text}
                </li>
              ))}
            </ol>
          )}
        </Section>

        <div style={divider} />

        <Toggle checked={block} onChange={setBlock} label="Block ordering at these shops until the recall is lifted" />
      </div>
    </CardShell>
  );
}

function LiveRecall({ recall, now }: { recall: Recall; now: Date }) {
  const { activeSiteId } = useActiveSite();
  const [open, setOpen] = useState(false);
  const found = recall.shops.reduce((n, s) => n + (s.found ?? 0), 0);
  const credited = recall.shops.reduce((n, s) => n + creditedOf(s), 0);
  const unit = recall.shops[0]?.unit ?? 'units';
  const shelf = (recall.madeWith ?? []).map((m) => m.name);
  const lastReminder = recall.reminders?.at(-1);
  const rows: ShopRow[] = recall.shops.map((shop) => {
    const state = shopState(recall, shop, now);
    if (state === 'done') {
      return {
        id: shop.siteId,
        name: shop.siteName,
        state,
        status: <Status tone="good">Done by {shop.doneBy?.split(' ')[0]}, {at(shop.doneAt!)}</Status>,
        detail: (
          <RowNote>
            {shop.found ? `${units(shop.found, shop.unit)} set aside` : 'None found'}{shop.made ? `, plus ${shelfOf(shop)}` : ''}
            {creditedOf(shop) > 0 ? ` · ${gbp(creditedOf(shop))} credited` : ''}
          </RowNote>
        ),
      };
    }
    return {
      id: shop.siteId,
      name: shop.siteName,
      state,
      status: (
        <Status tone={state === 'late' ? 'bad' : 'neutral'} strong={state === 'late'}>
          {state === 'late' ? `Late since ${at(recall.dueAt)}` : `Waiting, due ${at(recall.dueAt)}`}
        </Status>
      ),
      detail: shop.remindedAt && <RowNote>Reminder sent {at(shop.remindedAt)}</RowNote>,
      action: <button type="button" style={ui.textBtn} onClick={() => remindShops(recall.id, [shop.siteId])} aria-label={`Send ${shop.siteName} a reminder`}>Remind</button>,
    };
  });
  const chase = chaseOf(rows);
  const others = recall.shops.filter((s, k) => rows[k].state !== 'done' && s.siteId !== activeSiteId && !s.siteId.startsWith('demo-'));

  return (
    <section aria-label={`Recall live: ${recall.product}, ${lotOf(recall)}`} style={{ ...ui.card, gap: 0 }}>
      <SentHeader
        title={`${recall.product}, ${lotOf(recall)}`}
        badge={<span style={{ ...PILL, ...PILL_BAD }}><AlertTriangle size={12} aria-hidden /> Recall live</span>}
        lines={[
          `${recall.ref ? `Recall ${recall.ref} · ` : ''}Sent by ${recall.raisedBy} at ${at(recall.raisedAt)} · due by ${at(recall.dueAt)}${recall.blockOrdering ? ' · ordering blocked' : ''}`,
          shelf.length > 0 && `Also off the shelf: ${shelf.length > 2 ? `${shelf.slice(0, 2).join(', ')} and ${shelf.length - 2} more` : shelf.join(' and ')}`,
          `${units(found, unit)} found · ${gbp(credited)} credited to BFL`,
        ]}
        rows={rows}
        open={open}
        onToggle={() => setOpen(!open)}
      />

      {open && (
        <div style={{ marginTop: 12, marginLeft: 22, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'center' }}>
            {chase.ids.length > 0 && (
              <button type="button" style={ui.primaryBtn} onClick={() => remindShops(recall.id, chase.ids)}>{chase.label}</button>
            )}
            <Link href="/credit-notes" style={TASK_LINK}>See the credit notes</Link>
            <button type="button" style={TASK_LINK} onClick={() => liftRecall(recall.id)}>Lift recall</button>
          </div>
          {lastReminder && <p style={ui.muted}>Last reminder {at(lastReminder.at)} to {shopCount(lastReminder.siteIds.length)}.</p>}
          <ShopList rows={rows} label={`Shops on the ${recall.product} recall`} />

      {others.length > 0 && (
        <div style={DEMO}>
          <span style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Demo, not part of the product</span>
          <button
            type="button"
            style={{ ...BTN, height: 32, fontSize: 12 }}
            onClick={() => others.forEach((shop) => {
              const found = DEMO_FOUND[shop.siteId] ?? 1;
              const made = isIngredientRecall(recall) && recall.madeWith?.[0] ? { [recall.madeWith[0].name]: found + 1 } : undefined;
              submitRecallCheck(recall.id, shop.siteId, found, found || made ? DEMO_PHOTO : undefined, made);
            })}
          >
            The other shops send their counts
          </button>
        </div>
      )}
        </div>
      )}
    </section>
  );
}

const DEMO_PHOTO = { src: 'demo', name: 'IMG_4471.jpg', takenAt: '' };
const DEMO_FOUND: Record<string, number> = { 'fitzroy-heathrow': 2, 'fitzroy-gatwick': 1, 'fitzroy-islington': 0, 'fitzroy-kings-cross': 0, 'fitzroy-espresso': 1 };

const CSS = `
.rdk-grid { display: grid; grid-template-columns: 2fr 1fr; gap: 12px; }
.rdk button:focus-visible, .rdk a:focus-visible, .rdk input:focus-visible, .rdk select:focus-visible, .rdk textarea:focus-visible { outline: 2px solid var(--color-accent-active); outline-offset: 2px; }
@media (max-width: 700px) { .rdk-grid { grid-template-columns: 1fr; } }
`;

const BODY: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 14, fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)' };
const CARD: CSSProperties = { background: '#ffffff', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border-subtle)', borderRadius: 12, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 };
const H2: CSSProperties = { margin: 0, fontSize: 16, fontWeight: 700 };
const LIST: CSSProperties = { listStyle: 'none', margin: 0, padding: 0 };
const ROW: CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '10px 0', borderBottom: '1px solid var(--color-border-subtle)', fontSize: 14 };
const SUB: CSSProperties = { fontSize: 12.5, color: 'var(--color-text-secondary)' };
const FIELD: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 };
const PILL: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 10px', borderRadius: 999, borderWidth: 1, borderStyle: 'solid', fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap' };
const PILL_BAD: CSSProperties = { background: 'var(--color-error-light)', borderColor: 'var(--color-error-border)', color: 'var(--color-error)' };
const BTN: CSSProperties = { height: 40, padding: '0 16px', borderRadius: 8, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', background: '#fff', color: 'var(--color-text-primary)', font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' };
const STEP_NUM: CSSProperties = { width: 18, flexShrink: 0, fontSize: 13.5, fontWeight: 700, color: 'var(--color-text-secondary)', textAlign: 'right' };
const ICON_BTN: CSSProperties = { width: 40, height: 40, flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 8, border: 'none', background: 'transparent', color: 'var(--color-text-secondary)', cursor: 'pointer' };
const LINK_BTN: CSSProperties = { border: 0, background: 'none', padding: 4, font: 'inherit', fontSize: 12.5, fontWeight: 600, color: 'var(--color-link)', cursor: 'pointer' };
const DEMO: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', padding: '8px 12px', border: '1.5px dashed var(--color-border)', borderRadius: 10 };
