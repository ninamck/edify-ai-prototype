'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { AlertTriangle, PackageX, Plus, Trash2 } from 'lucide-react';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import * as ui from '@/components/Pret/supportCentreUi';
import { Status } from '@/components/Pret/tasks/TaskBriefing';
import { RowNote, SentHeader, ShopList, linkBtn as TASK_LINK, type ShopRow } from '@/components/Pret/tasks/SentToShops';
import CardShell, { type CardState } from '@/components/Feed/commands/cards/CardShell';
import { writePretState } from '@/components/Pret/pretStore';
import { CHECKLISTS_TAB_KEY } from '@/app/checklists/tabs';
import { ChipPicker, Section, Toggle, divider, fieldLabel, inputStyle, linkBtn, mutedStyle, pillBtn } from '@/components/Pret/tasks/TaskFields';
import StyledSelect from '@/components/ui/StyledSelect';
import { Choice } from '@/components/Pret/dayplan/plans/ui';
import { RECALL } from '@/components/Pret/dayplan/planner';
import { hm, useNow } from '@/components/Stock/live/liveStock';
import {
  bflProducts,
  clearRecalls,
  defaultRecallSteps,
  hasRecipes,
  isLive,
  isRepack,
  kindOf,
  madeWithOf,
  liftRecall,
  liveRecallOf,
  lotOf,
  noticeOf,
  raiseDemoEstateRecall,
  raiseRecall,
  rangeName,
  rangesOf,
  recallLines,
  recallShopOptions,
  shopState,
  submitRecallCheck,
  unitOf,
  useRecalls,
  usedWith,
  RECALL_DUE_MINUTES,
  RECIPES,
  type FoodAction,
  type PackagingAction,
  type Recall,
  type RecallShop,
  type RecallStep,
} from './recallStore';

const units = (n: number, unit: string) => `${n} ${n === 1 ? unit.replace(/s$/, '') : unit}`;
const gbp = (n: number) => `£${n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const creditedOf = (s: RecallShop) => s.credited ?? 0;
const shelfOf = (s: RecallShop) => Object.entries(s.made ?? {}).map(([name, n]) => `${n} ${name}`).join(', ');
const at = (iso: string) => hm(new Date(iso));
/** Live recalls, top of Day setup's Tasks, so Leah sees which sites still owe a count and can lift a recall. */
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
          {live.length} recalls live, {live.reduce((n, r) => n + r.shops.filter((s) => !s.doneAt).length, 0)} site checks still to come in.
        </p>
      )}
      {live.map((r) => <LiveRecall key={r.id} recall={r} now={now} />)}
    </div>
  );
}

/** The recall form inside New task: the supplier product and/or recipes, the batch code and/or use-by date, the notice's reference, and the sites. */
export function RecallForm({ draft, state = 'pending', onDone, onSent = onDone }: { draft?: RecallDraft; state?: CardState; onDone: () => void; onSent?: (recall: Recall) => void }) {
  const now = useNow();
  const [recalls] = useRecalls();
  if (!now) return null;
  return (
    <div className="rdk" style={BODY}>
      <style>{CSS}</style>
      <RaiseRecall now={now} recalls={recalls} draft={draft} state={state} onCancel={onDone} onSent={onSent} />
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
                    <div style={{ fontWeight: 600 }}>{r.product}, {lotOf(r)}{r.productId && hasRecipes(r) ? `, and what was ${usedWith(kindOf(r.productId))}` : ''}</div>
                    <div style={SUB}>Raised {at(r.raisedAt)}, lifted {at(r.liftedAt!)} by {r.liftedBy?.split(' ')[0]}</div>
                  </div>
                  <span style={SUB}>{r.productId ? `${units(found, r.shops[0]?.unit ?? 'units')} found · ` : ''}{gbp(value)} credited</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
        <button type="button" onClick={() => raiseDemoEstateRecall()} style={LINK_BTN}>Demo: a recall at 500 sites</button>
        {recalls.length > 0 && <button type="button" onClick={clearRecalls} style={LINK_BTN}>Demo: clear all recalls</button>}
      </div>
    </div>
  );
}

/** The recall form's opening values, so Command Centre can fill it from what Leah typed. */
export type RecallDraft = { productId?: string; batch?: string; useBy?: string; ref?: string; why?: string; recipes?: string[]; siteKeys?: string[]; foodAction?: FoodAction; packagingAction?: PackagingAction };

function RaiseRecall({ now, recalls, draft, state, onCancel, onSent }: { now: Date; recalls: Recall[]; draft?: RecallDraft; state: CardState; onCancel: () => void; onSent: (recall: Recall) => void }) {
  const [sent, setSent] = useState<Recall | null>(null);
  if (state !== 'pending') {
    return (
      <CardShell icon={PackageX} title={sent ? `Recall: ${sent.product}, ${lotOf(sent)}` : 'Recall'} subtitle={sent ? `${sent.shops.length} ${sent.shops.length === 1 ? 'site' : 'sites'} · due by ${at(sent.dueAt)}` : undefined} state={state}>
        <p style={{ ...mutedStyle, margin: 4 }}>
          {state === 'cancelled' ? 'Not sent.' : <>Sent. Follow it on <Link href="/checklists" onClick={() => writePretState(CHECKLISTS_TAB_KEY, 'tasks')} style={{ color: 'var(--color-text-primary)', fontWeight: 600, textDecoration: 'underline', textUnderlineOffset: 3 }}>Day setup, Tasks</Link>.</>}
        </p>
      </CardShell>
    );
  }
  return <RecallFields now={now} recalls={recalls} draft={draft} onCancel={onCancel} onSent={(r) => { setSent(r); onSent(r); }} />;
}

function RecallFields({ now, recalls, draft, onCancel, onSent }: { now: Date; recalls: Recall[]; draft?: RecallDraft; onCancel: () => void; onSent: (recall: Recall) => void }) {
  const products = useMemo(() => bflProducts(now), [now]);
  const demoLive = !!liveRecallOf(recalls, RECALL.productId, { batch: RECALL.batch });
  const demo = !draft && !demoLive;
  const [productId, setProductId] = useState(draft ? draft.productId ?? '' : RECALL.productId);
  const [batch, setBatch] = useState(draft?.batch ?? (demo ? RECALL.batch : ''));
  const [useBy, setUseBy] = useState(draft?.useBy ?? '');
  const [ref, setRef] = useState(draft?.ref ?? (demo ? RECALL.ref : ''));
  const [why, setWhy] = useState(draft?.why ?? (demo ? RECALL.why : ''));
  const [ownRecipes, setOwnRecipes] = useState<string[] | null>(draft?.recipes ?? null);
  const [ownSteps, setOwnSteps] = useState<RecallStep[] | null>(null);
  const [editingSteps, setEditingSteps] = useState(false);
  const [tried, setTried] = useState(false);
  const [foodAction, setFoodAction] = useState<FoodAction>(draft?.foodAction ?? 'throw');
  const [packagingAction, setPackagingAction] = useState<PackagingAction>(draft?.packagingAction ?? 'throw');
  const fillNotice = (id: string, notice?: { batch: string; useBy?: string; ref: string; why: string }) => {
    const n = notice && liveRecallOf(recalls, id, notice) ? undefined : notice;
    setBatch(n?.batch ?? '');
    setUseBy(n?.useBy ?? '');
    setRef(n?.ref ?? '');
    setWhy(n?.why ?? '');
  };
  const pickProduct = (id: string) => {
    setProductId(id);
    setOwnRecipes(null);
    setOwnSteps(null);
    const notice = id === RECALL.productId ? { batch: RECALL.batch, ref: RECALL.ref, why: RECALL.why } : noticeOf(id, now);
    if (notice) fillNotice(id, notice);
    setFoodAction((notice && 'foodAction' in notice && notice.foodAction) || 'throw');
    setPackagingAction((notice && 'packagingAction' in notice && notice.packagingAction) || 'throw');
  };
  const kind = kindOf(productId);
  const packaging = kind !== 'food';
  const pickAction = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setOwnSteps(null);
  };
  const [block, setBlock] = useState(false);
  const shopOptions = useMemo(() => recallShopOptions(now), [now]);
  const [picked, setPicked] = useState<Set<string>>(new Set(draft?.siteKeys));
  const siteIds = [...new Set(shopOptions.filter((o) => picked.has(o.key)).flatMap((o) => o.siteIds))];
  const ranges = rangesOf(siteIds, now);
  const recipeOptions = RECIPES
    .filter((m) => !siteIds.length || !m.rangeId || ranges.has(m.rangeId))
    .map((m) => ({ key: m.name, label: m.name, group: `${rangeName(m.rangeId)} range` }));
  const chosenRecipes = new Set(ownRecipes ?? madeWithOf(productId).map((m) => m.name));
  const recipes = recipeOptions.filter((o) => chosenRecipes.has(o.key));
  const unit = useMemo(() => unitOf(productId, now), [productId, now]);
  const lot = { batch, useBy: useBy || undefined };
  const named = !!batch.trim() || !!useBy;
  const actions = packaging ? { foodAction, packagingAction } : {};
  const steps = ownSteps ?? defaultRecallSteps({ productId, ...lot, unit, madeWith: recipes.map((o) => o.key), ...actions });
  const already = named ? liveRecallOf(recalls, productId, lot) : undefined;
  const problem = !productId && recipes.length === 0
    ? 'Pick a supplier product, a recipe, or both.'
    : !named
      ? 'Add the batch code, the use-by date, or both, from the recall notice.'
      : already
        ? `${already.product} ${lotOf(already)} is already recalled, sent at ${at(already.raisedAt)}.`
        : !ref.trim()
          ? 'Add the recall reference. Every credit carries it.'
          : siteIds.length === 0
            ? 'Add at least one site.'
            : steps.some((s) => s.count && !s.text.trim())
              ? 'Write the count step.'
              : null;
  const sitesLabel = `${siteIds.length} ${siteIds.length === 1 ? 'site' : 'sites'}`;
  const flip = (set: Set<string>, key: string) => {
    const next = new Set(set);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  };
  const flipRecipe = (key: string) => {
    setOwnRecipes([...flip(chosenRecipes, key)]);
    setOwnSteps(null);
  };
  const editLot = (next: { batch?: string; useBy?: string }) => {
    if (next.batch !== undefined) setBatch(next.batch);
    if (next.useBy !== undefined) setUseBy(next.useBy);
    setOwnSteps(null);
  };

  return (
    <CardShell
      icon={PackageX}
      title="Recall"
      subtitle={siteIds.length ? `${sitesLabel} · due in ${RECALL_DUE_MINUTES} minutes` : 'Who is it for?'}
      state="pending"
      confirmLabel={siteIds.length ? `Send recall to ${sitesLabel}` : 'Send recall'}
      footerNote={tried && problem ? problem : undefined}
      onConfirm={() => {
        setTried(true);
        if (problem) return;
        onSent(raiseRecall({ productId, ...lot, ref, why, siteIds, blockOrdering: block, now: new Date(), recipes: recipes.map((o) => o.key), steps: steps.map((s) => s.text.trim()).filter(Boolean), ...actions }));
      }}
      onCancel={onCancel}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18, padding: 4 }}>
        <Section title="What's recalled">
          <div className="rdk-grid">
            <label style={FIELD}>
              <span style={fieldLabel}>Supplier product</span>
              <StyledSelect height={40} value={productId} onChange={(e) => pickProduct(e.target.value)}>
                <option value="">None, recipes only</option>
                {PRODUCT_GROUPS.map(([k, label]) => (
                  <optgroup key={k} label={label}>
                    {products.filter((p) => p.kind === k).map((p) => <option key={p.productId} value={p.productId}>{p.name}</option>)}
                  </optgroup>
                ))}
              </StyledSelect>
            </label>
            <label style={FIELD}>
              <span style={fieldLabel}>Recall reference</span>
              <input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="From the recall notice" style={inputStyle} />
            </label>
          </div>
          <div style={FIELD}>
            <span style={fieldLabel} id="rdk-recipes">{packaging ? `Recipes ${usedWith(kind)}` : 'Recipes'}</span>
            <div role="group" aria-labelledby="rdk-recipes">
              {recipeOptions.length ? (
                <ChipPicker
                  chips={recipes}
                  onRemove={flipRecipe}
                  options={recipeOptions}
                  groups={[...new Set(recipeOptions.map((o) => o.group))]}
                  chosen={(o) => chosenRecipes.has(o.key)}
                  onToggle={(o) => flipRecipe(o.key)}
                  searchLabel="Search recipes"
                  noMatch="No recipe matches that."
                />
              ) : (
                <p style={mutedStyle}>None of these sites sell a recipe on the list.</p>
              )}
            </div>
          </div>
          <div className="rdk-grid rdk-half">
            <label style={FIELD}>
              <span style={fieldLabel}>Batch code</span>
              <input value={batch} onChange={(e) => editLot({ batch: e.target.value })} placeholder="From the recall notice" style={inputStyle} />
            </label>
            <label style={FIELD}>
              <span style={fieldLabel}>Use-by date</span>
              <input type="date" value={useBy} onChange={(e) => editLot({ useBy: e.target.value })} style={inputStyle} />
            </label>
          </div>
          <label style={FIELD}>
            <span style={fieldLabel}>Why it’s recalled</span>
            <textarea value={why} onChange={(e) => setWhy(e.target.value)} rows={3} style={{ ...inputStyle, resize: 'vertical' }} />
          </label>
          {packaging && recipes.length > 0 && (
            <div style={FIELD}>
              <span style={fieldLabel} aria-hidden>Food {usedWith(kind)}</span>
              <Choice
                label={`Food ${usedWith(kind)}`}
                value={foodAction}
                onChange={pickAction(setFoodAction)}
                options={[{ id: 'throw', label: 'Throw it away' }, { id: 'repack', label: kind === 'label' ? 'Relabel it' : 'Repack it' }]}
              />
            </div>
          )}
          {packaging && (
            <div style={FIELD}>
              <span style={fieldLabel} aria-hidden>The recalled {kind === 'label' ? 'labels' : 'packaging'}</span>
              <Choice
                label={`The recalled ${kind === 'label' ? 'labels' : 'packaging'}`}
                value={packagingAction}
                onChange={pickAction(setPackagingAction)}
                options={[{ id: 'throw', label: 'Throw it away' }, { id: 'collect', label: 'Keep it for BFL to collect' }]}
              />
            </div>
          )}
        </Section>

        <div style={divider} />

        <Section title="Sites" aside={siteIds.length ? <span style={mutedStyle}>{sitesLabel}</span> : undefined}>
          <ChipPicker
            chips={shopOptions.filter((o) => picked.has(o.key)).map((o) => ({ key: o.key, label: o.label.split(', ')[0] }))}
            onRemove={(key) => setPicked((p) => flip(p, key))}
            options={shopOptions}
            groups={['Ranges', 'Sites']}
            chosen={(o) => picked.has(o.key)}
            onToggle={(o) => setPicked((p) => flip(p, o.key))}
            searchLabel="Search ranges or sites"
            noMatch="No range or site matches that."
          />
        </Section>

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

        {productId && (
          <>
            <div style={divider} />
            <Toggle checked={block} onChange={setBlock} label="Block ordering at these sites until the recall is lifted" />
          </>
        )}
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
    };
  });
  const others = recall.shops.filter((s, k) => rows[k].state !== 'done' && s.siteId !== activeSiteId && !s.siteId.startsWith('demo-'));

  return (
    <section aria-label={`Recall live: ${recall.product}, ${lotOf(recall)}`} style={{ ...ui.card, gap: 0 }}>
      <SentHeader
        title={`${recall.product}, ${lotOf(recall)}`}
        badge={<span style={{ ...PILL, ...PILL_BAD }}><AlertTriangle size={12} aria-hidden /> Recall live</span>}
        lines={[
          `${recall.ref ? `Recall ${recall.ref} · ` : ''}Sent by ${recall.raisedBy} at ${at(recall.raisedAt)} · due by ${at(recall.dueAt)}${recall.blockOrdering ? ' · ordering blocked' : ''}`,
          recall.productId && shelf.length > 0 && `${isRepack(recall) ? (kindOf(recall.productId) === 'label' ? 'Relabel' : 'Repack') : 'Also off the shelf'}: ${shelf.length > 2 ? `${shelf.slice(0, 2).join(', ')} and ${shelf.length - 2} more` : shelf.join(' and ')}`,
          recall.packagingAction === 'collect' && 'Kept for BFL to collect',
          recall.productId ? `${units(found, unit)} found · ${gbp(credited)} credited to BFL` : `${gbp(credited)} credited to BFL`,
        ]}
        rows={rows}
        noun="site"
        open={open}
        onToggle={() => setOpen(!open)}
      />

      {open && (
        <div style={{ marginTop: 12, marginLeft: 22, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'center' }}>
            <Link href="/credit-notes" style={TASK_LINK}>See the credit notes</Link>
            <button type="button" style={TASK_LINK} onClick={() => liftRecall(recall.id)}>Lift recall</button>
          </div>
          <ShopList rows={rows} noun="site" label={`Sites on the ${recall.product} recall`} />

      {others.length > 0 && (
        <div style={DEMO}>
          <span style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Demo, not part of the product</span>
          <button
            type="button"
            style={{ ...BTN, height: 32, fontSize: 12 }}
            onClick={() => others.forEach((shop) => {
              const found = recall.productId ? DEMO_FOUND[shop.siteId] ?? 1 : 0;
              const made = recall.madeWith?.[0] ? { [recall.madeWith[0].name]: (DEMO_FOUND[shop.siteId] ?? 1) + 1 } : undefined;
              const photos = Object.fromEntries(recallLines(recall, shop, found, made).map((l) => [l.key, DEMO_PHOTO]));
              submitRecallCheck(recall.id, shop.siteId, found, photos, made);
            })}
          >
            The other sites send their counts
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
.rdk-half { grid-template-columns: 1fr 1fr; }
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
const PRODUCT_GROUPS = [['food', 'Food and drink'], ['packaging', 'Packaging'], ['label', 'Labels']] as const;
export const PILL: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 10px', borderRadius: 999, borderWidth: 1, borderStyle: 'solid', fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap' };
export const PILL_BAD: CSSProperties = { background: 'var(--color-error-light)', borderColor: 'var(--color-error-border)', color: 'var(--color-error)' };
const BTN: CSSProperties = { height: 40, padding: '0 16px', borderRadius: 8, borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', background: '#fff', color: 'var(--color-text-primary)', font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' };
const STEP_NUM: CSSProperties = { width: 18, flexShrink: 0, fontSize: 13.5, fontWeight: 700, color: 'var(--color-text-secondary)', textAlign: 'right' };
const ICON_BTN: CSSProperties = { width: 40, height: 40, flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 8, border: 'none', background: 'transparent', color: 'var(--color-text-secondary)', cursor: 'pointer' };
const LINK_BTN: CSSProperties = { border: 0, background: 'none', padding: 4, font: 'inherit', fontSize: 12.5, fontWeight: 600, color: 'var(--color-link)', cursor: 'pointer' };
const DEMO: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', padding: '8px 12px', border: '1.5px dashed var(--color-border)', borderRadius: 10 };
