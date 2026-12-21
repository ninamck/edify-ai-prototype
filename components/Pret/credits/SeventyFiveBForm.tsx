'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import { BadgePoundSterling } from 'lucide-react';
import CardShell from '@/components/Feed/commands/cards/CardShell';
import { ChipPicker, Section, divider, fieldLabel, inputStyle, mutedStyle, type PickOption } from '@/components/Pret/tasks/TaskFields';
import StyledSelect from '@/components/ui/StyledSelect';
import { bflProducts } from '@/components/Pret/recall/recallStore';
import { PRET_SHOPS, send75B, use75Bs } from '@/components/Receiving/pret/bflClaims';
import { useDeliveryNow } from '@/components/Receiving/pret/bflDeliveries';
import { SEVENTY_FIVE_B_REASONS, shopType, toIsoDay, type SeventyFiveBReason } from '@/components/Receiving/pret/bflRules';

const weekday = (iso: string) => new Date(`${iso}T12:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

type ShopOption = PickOption & { siteIds: string[] };

/** S23: a 75B tells shops which special credits BFL allows, for which products, shops and dates. */
export default function SeventyFiveBForm({ onDone }: { onDone: () => void }) {
  const now = useDeliveryNow();
  const [sent] = use75Bs();
  const products = useMemo<PickOption[]>(
    () => (now ? bflProducts(now).map((p) => ({ key: p.productId, label: p.name, group: 'BFL products' })) : []),
    [now],
  );
  const shopOptions = useMemo<ShopOption[]>(() => {
    const groups = [
      { key: 'all', label: 'All shops', siteIds: PRET_SHOPS.map((s) => s.id) },
      { key: 'equity', label: 'Equity shops', siteIds: PRET_SHOPS.filter((s) => shopType(s.id) === 'equity').map((s) => s.id) },
      { key: 'franchise', label: 'Franchise shops', siteIds: PRET_SHOPS.filter((s) => shopType(s.id) === 'franchise').map((s) => s.id) },
    ].filter((g) => g.siteIds.length);
    return [
      ...groups.map((g) => ({ key: `group:${g.key}`, label: `${g.label}, ${count(g.siteIds.length, 'shop')}`, group: 'Groups', siteIds: g.siteIds })),
      ...PRET_SHOPS.map((s) => ({ key: s.id, label: s.name, group: 'Shops', siteIds: [s.id] })),
    ];
  }, []);
  const [reason, setReason] = useState<SeventyFiveBReason>('short-life');
  const [productIds, setProductIds] = useState<Set<string>>(new Set());
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set(['group:all']));
  const [ref, setRef] = useState('');
  if (!now) return null;

  const siteIds = [...new Set(shopOptions.filter((o) => picked.has(o.key)).flatMap((o) => o.siteIds))];
  const start = from || toIsoDay(now);
  const end = to || (() => { const d = new Date(now); while (d.getDay() !== 5) d.setDate(d.getDate() + 1); return toIsoDay(d); })();
  const problem = !productIds.size
    ? 'Add at least one product.'
    : end < start
      ? 'The end date is before the start.'
      : !siteIds.length
        ? 'Add at least one shop.'
        : null;
  const shopsLabel = count(siteIds.length, 'shop');
  const flip = (set: Set<string>, key: string) => {
    const next = new Set(set);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  };

  return (
    <div className="sfb" style={{ fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)' }}>
      <style>{CSS}</style>
      <CardShell
        icon={BadgePoundSterling}
        title="Special credit from BFL (75B)"
        subtitle={productIds.size ? `${count(productIds.size, 'product')} · ${shopsLabel} · until ${weekday(end)}` : 'Which products and shops?'}
        state="pending"
        confirmLabel={siteIds.length ? `Send to ${shopsLabel}` : 'Send'}
        confirmDisabled={!!problem}
        footerNote={problem ?? undefined}
        onConfirm={() => {
          if (problem) return;
          send75B({
            reason,
            productIds: [...productIds],
            productNames: products.filter((p) => productIds.has(p.key)).map((p) => p.label.replace(/\s*\(.*\)$/, '')),
            from: start,
            to: end,
            siteIds,
            ref,
          });
          onDone();
        }}
        onCancel={onDone}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, padding: 4 }}>
          <Section title="What BFL allows">
            <label style={FIELD}>
              <span style={fieldLabel}>Credit</span>
              <StyledSelect height={40} value={reason} onChange={(e) => setReason(e.target.value as SeventyFiveBReason)}>
                {SEVENTY_FIVE_B_REASONS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
              </StyledSelect>
            </label>
            <div className="sfb-grid">
              <label style={FIELD}><span style={fieldLabel}>From</span><input type="date" value={start} onChange={(e) => setFrom(e.target.value)} style={inputStyle} /></label>
              <label style={FIELD}><span style={fieldLabel}>To</span><input type="date" value={end} onChange={(e) => setTo(e.target.value)} style={inputStyle} /></label>
              <label style={FIELD}><span style={fieldLabel}>75B reference</span><input value={ref} onChange={(e) => setRef(e.target.value)} placeholder={`75B-${String(412 + sent.length).padStart(4, '0')}`} style={inputStyle} /></label>
            </div>
          </Section>

          <div style={divider} />

          <Section title="Products" aside={productIds.size ? <span style={mutedStyle}>{count(productIds.size, 'product')}</span> : undefined}>
            <ChipPicker
              chips={products.filter((p) => productIds.has(p.key)).map((p) => ({ key: p.key, label: p.label }))}
              onRemove={(key) => setProductIds((s) => flip(s, key))}
              options={products}
              groups={['BFL products']}
              chosen={(o) => productIds.has(o.key)}
              onToggle={(o) => setProductIds((s) => flip(s, o.key))}
              searchLabel="Search BFL products"
              noMatch="No BFL product matches that."
            />
          </Section>

          <div style={divider} />

          <Section title="Shops" aside={siteIds.length ? <span style={mutedStyle}>{shopsLabel}</span> : undefined}>
            <ChipPicker
              chips={shopOptions.filter((o) => picked.has(o.key)).map((o) => ({ key: o.key, label: o.label.split(', ')[0] }))}
              onRemove={(key) => setPicked((p) => flip(p, key))}
              options={shopOptions}
              groups={['Groups', 'Shops']}
              chosen={(o) => picked.has(o.key)}
              onToggle={(o) => setPicked((p) => flip(p, o.key))}
              searchLabel="Search groups or shops"
              noMatch="No group or shop matches that."
            />
          </Section>

          <div style={divider} />

          <p style={mutedStyle}>{`Shops can raise it from their accepted deliveries until ${weekday(end)}.`}</p>
        </div>
      </CardShell>
    </div>
  );
}

const CSS = `
.sfb-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; }
.sfb button:focus-visible, .sfb input:focus-visible, .sfb select:focus-visible { outline: 2px solid var(--color-accent-active); outline-offset: 2px; }
@media (max-width: 700px) { .sfb-grid { grid-template-columns: 1fr 1fr; } }
`;

const FIELD: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 };
