'use client';

import { useState, type CSSProperties, type ReactNode } from 'react';
import Link from 'next/link';
import {
  attentionFor, bflSendAt, cutOffs, lastStatusLabel, nextStatusLabel, useDeskActions, useShopOrders,
  type Attention, type LastOrder, type NextOrder, type ShopOrders,
} from '@/components/Pret/orderDesk';
import { stampNow, useDemoNow as useNow } from '@/components/Pret/orderingDemo';
import { SUPPORT_CENTRE } from '@/components/Pret/people';
import * as ui from '@/components/Pret/supportCentreUi';
import { closesIn, formatCutOffLabel, formatMoney, formatShortDate, formatTime, plural } from '@/app/assisted-ordering/basket/format';

const kicker: CSSProperties = {
  margin: 0, fontSize: 11, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--color-text-secondary)',
};

const CALLOUT: Record<'warn' | 'bad' | 'neutral', { bg: string; border: string; title: string }> = {
  warn: { bg: 'var(--color-warning-light)', border: 'var(--color-warning-border)', title: 'var(--color-text-primary)' },
  bad: { bg: 'var(--color-error-light)', border: 'var(--color-error-border)', title: 'var(--color-error)' },
  neutral: { bg: 'var(--color-bg-hover)', border: 'var(--color-border-subtle)', title: 'var(--color-text-primary)' },
};

function changeMoney(next: NextOrder): number {
  return next.changes.reduce((sum, c) => sum + c.money, 0);
}

function signedMoney(n: number): string {
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${formatMoney(Math.abs(n))}`;
}

function firstName(name: string): string {
  return name.split(' ')[0];
}

function Pill({ label }: { label: { text: string; tone: string } }) {
  return <span style={ui.pill(label.tone)}>{label.text}</span>;
}

function Headline({ cells }: { cells: { label: string; value: string; note?: string }[] }) {
  return (
    <dl style={{
      ...ui.card, padding: 0, margin: 0, overflow: 'hidden', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
      gap: 1, background: 'var(--color-border-subtle)',
    }}>
      {cells.map((c) => (
        <div key={c.label} style={{ background: '#ffffff', padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 4 }}>
          <dt style={{ ...ui.muted, fontSize: 13 }}>{c.label}</dt>
          <dd style={{ margin: 0, fontSize: 22, fontWeight: 700, lineHeight: 1.2, fontVariantNumeric: 'tabular-nums' }}>{c.value}</dd>
          {c.note && <dd style={{ ...ui.muted, margin: 0, fontSize: 13 }}>{c.note}</dd>}
        </div>
      ))}
    </dl>
  );
}

function CardHead({ id, label, title, status }: { id: string; label: string; title: string; status: { text: string; tone: string } }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <p style={kicker}>{label}</p>
        <h3 id={id} style={{ ...ui.h2, fontSize: 17 }}>{title}</h3>
      </div>
      <Pill label={status} />
    </div>
  );
}

function Facts({ items }: { items: { label: string; value: string; note?: string }[] }) {
  return (
    <dl style={{ margin: 0, display: 'flex', flexWrap: 'wrap', gap: '8px 28px' }}>
      {items.map((f) => (
        <div key={f.label} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <dt style={ui.muted}>{f.label}</dt>
          <dd style={{ margin: 0, fontSize: 15, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
            {f.value}
            {f.note && <span style={{ ...ui.muted, fontWeight: 400, marginLeft: 6 }}>{f.note}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Callout({ tone, title, children }: { tone: keyof typeof CALLOUT; title: string; children: ReactNode }) {
  const t = CALLOUT[tone];
  return (
    <div style={{ background: t.bg, border: `1px solid ${t.border}`, borderRadius: 10, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <strong style={{ fontSize: 14, color: t.title }}>{title}</strong>
      {children}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <h4 style={kicker}>{title}</h4>
      {children}
    </div>
  );
}

function Checks({ items }: { items: string[] }) {
  return (
    <ul style={ui.list}>
      {items.map((t) => (
        <li key={t} style={{ fontSize: 13, paddingLeft: 10, borderLeft: '3px solid var(--color-warning)' }}>{t}</li>
      ))}
    </ul>
  );
}

function NextCard({ shop, now }: { shop: ShopOrders; now: Date }) {
  const { next } = shop;
  const [actions, setActions] = useDeskActions();
  const nudged = (actions[shop.siteId] ?? []).find((a) => a.kind === 'nudge');
  const left = closesIn(next.cutOffAt, now);
  const closes = formatCutOffLabel(next.cutOffAt, now);
  const approver = firstName(next.approver.name);
  const reminderAt = new Date(next.cutOffAt.getTime() - 60 * 60_000);
  const checks = [
    ...next.essentialsZero.map((e) => `${e} has no quantity. ${now >= reminderAt ? 'The shop was reminded' : 'The shop gets a reminder'} at ${formatTime(reminderAt)}.`),
    ...(next.inputsChanged ? [`${next.inputsChanged}. Edify asked the shop to check it.`] : []),
  ];
  return (
    <section style={{ ...ui.card, flex: '1 1 360px', gap: 16 }} aria-labelledby={`next-${shop.siteId}`}>
      <CardHead id={`next-${shop.siteId}`} label="Next order" title={`Arrives ${formatShortDate(next.deliveryDate)}`} status={nextStatusLabel(next)} />
      <Facts items={[
        { label: 'Lines', value: String(next.lines) },
        { label: 'Total', value: formatMoney(next.total) },
        { label: 'Shops close', value: closes, note: left ? `in ${left}` : undefined },
      ]} />

      {next.held.length > 0 && (
        <Callout tone="warn" title={`${next.held.length} ${plural(next.held.length, 'line needs', 'lines need')} ${next.approver.name}'s approval`}>
          <ul className="row-list" style={ui.rowList}>
            {next.held.map((h) => (
              <li key={h.name} style={{ ...ui.listRow, padding: '6px 0' }}>
                <div>
                  <strong>{h.name}</strong>
                  <div style={ui.muted}>
                    {firstName(h.by)} asked for {h.asked}, {h.times.toFixed(1).replace('.0', '')} times Edify&apos;s {h.edify}
                  </div>
                </div>
                <span style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{signedMoney(h.money)}</span>
              </li>
            ))}
          </ul>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
            <p style={{ ...ui.muted, color: 'var(--color-text-primary)', fontSize: 13 }}>
              Not approved by {closes}, {plural(next.held.length, 'it goes', 'they go')} at Edify&apos;s figure.
            </p>
            {nudged ? (
              <span style={ui.muted}>Nudged {approver} at {formatTime(new Date(nudged.at))}</span>
            ) : (
              <button
                type="button"
                style={ui.primaryBtn}
                onClick={() => setActions((prev) => ({ ...prev, [shop.siteId]: [...(prev[shop.siteId] ?? []), { kind: 'nudge', at: stampNow().toISOString(), by: SUPPORT_CENTRE.name }] }))}
              >
                Nudge {approver}
              </button>
            )}
          </div>
        </Callout>
      )}

      {checks.length > 0 && <Section title="To check"><Checks items={checks} /></Section>}

      <Section title={next.changes.length === 0 ? "Changes from Edify's suggestion" : `Changes from Edify's suggestion (${next.changes.length})`}>
        {next.changes.length === 0 ? (
          <p style={{ ...ui.muted, fontSize: 13 }}>No changes. Edify&apos;s suggestion goes as it is.</p>
        ) : (
          <ul className="row-list" style={ui.rowList}>
            {next.changes.map((c) => (
              <li key={c.name} style={ui.listRow}>
                <div>
                  <strong>{c.name}</strong>
                  <div style={ui.muted}>{c.edify} to {c.now} · {c.by}{c.reason ? ` · ${c.reason}` : ''}</div>
                </div>
                <span style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{signedMoney(c.money)}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {next.lastChange && next.status !== 'editing' && (
        <p style={ui.muted}>Last changed by {next.lastChange.by} at {formatTime(next.lastChange.at)}</p>
      )}
    </section>
  );
}

function LastCard({ shop }: { shop: ShopOrders }) {
  const { last } = shop;
  const [, setActions] = useDeskActions();
  const closed = last.status === 'closed';
  return (
    <section style={{ ...ui.card, flex: '1 1 360px', gap: 16 }} aria-labelledby={`last-${shop.siteId}`}>
      <CardHead id={`last-${shop.siteId}`} label={closed ? 'Closed order' : 'Last order'} title={`Arrives ${formatShortDate(last.deliveryDate)}`} status={lastStatusLabel(last)} />
      <Facts items={[
        { label: 'Order', value: last.po },
        { label: 'Lines', value: String(last.lines) },
        { label: 'Total', value: formatMoney(last.total) },
      ]} />

      {last.status === 'failed' && (
        <Callout tone="bad" title="This order didn't reach BFL">
          <p style={{ margin: 0, fontSize: 13 }}>
            Edify tried {last.tries} times{last.toldAt ? ` and told supply chain at ${formatTime(last.toldAt)}` : ''}. Nothing has changed on BFL&apos;s side.
          </p>
          <div>
            <button
              type="button"
              style={ui.primaryBtn}
              onClick={() => setActions((prev) => ({ ...prev, [shop.siteId]: [...(prev[shop.siteId] ?? []), { kind: 'retry', at: stampNow().toISOString(), by: SUPPORT_CENTRE.name }] }))}
            >
              Send to BFL again
            </button>
          </div>
        </Callout>
      )}

      {closed && (
        <Callout tone="neutral" title={`Check it before ${formatTime(last.sentAt)}`}>
          <p style={{ margin: 0, fontSize: 13 }}>Shops can&apos;t change this order now. You can&apos;t edit it from here yet.</p>
          {last.checks.length > 0 && <Checks items={last.checks.map((c) => c.detail)} />}
        </Callout>
      )}

      {last.additions.length > 0 && (
        <Section title="Frozen lines added after cut-off">
          <ul className="row-list" style={ui.rowList}>
            {last.additions.map((a, i) => (
              <li key={i} style={ui.listRow}>
                <div>
                  <strong>{a.lines.join(', ')}</strong>
                  <div style={ui.muted}>{a.by} at {formatTime(a.at)}{a.why ? ` · ${a.why}` : ''}</div>
                </div>
                <span style={ui.pill(a.status === 'acknowledged' ? 'good' : 'warn')}>{a.status === 'acknowledged' ? 'Acknowledged' : 'Waiting for BFL'}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="History">
        <ol style={{ ...ui.list, gap: 8 }}>
          {last.timeline.map((t, i) => (
            <li key={i} style={{ display: 'flex', gap: 12, fontSize: 13 }}>
              <span style={{ ...ui.muted, minWidth: 40, fontVariantNumeric: 'tabular-nums', paddingTop: 1 }}>{formatTime(t.at)}</span>
              <span style={{ color: t.tone === 'bad' ? 'var(--color-error)' : 'var(--color-text-primary)', fontWeight: t.tone === 'bad' ? 600 : 400 }}>{t.what}</span>
            </li>
          ))}
        </ol>
      </Section>
    </section>
  );
}

function lastMeta(last: LastOrder): string {
  if (last.status === 'acknowledged' && last.ackAt) return `${last.po} · ${formatTime(last.ackAt)}`;
  if (last.status === 'failed') return `${last.po} · ${last.tries} tries`;
  return last.po;
}

function urgency(attention: Attention[]): number {
  return attention.reduce((sum, a) => sum + (a.tone === 'bad' ? 10 : a.tone === 'warn' ? 1 : 0), 0);
}

function Needs({ attention }: { attention: Attention[] }) {
  if (attention.length === 0) return <span style={ui.muted}>Nothing</span>;
  const [first, ...rest] = attention;
  return (
    <div>
      <div style={{ fontWeight: 600, color: first.tone === 'bad' ? 'var(--color-error)' : 'var(--color-text-primary)' }}>{first.text}</div>
      {rest.length > 0 && (
        <ul style={{ ...ui.list, gap: 2, marginTop: 4 }}>
          {rest.map((a) => <li key={a.text} style={ui.muted}>{a.text}</li>)}
        </ul>
      )}
    </div>
  );
}

export default function OrdersTrackerPage() {
  const now = useNow();
  if (!now) return <div style={ui.page} />;
  return <Tracker now={now} />;
}

function Tracker({ now }: { now: Date }) {
  const shops = useShopOrders(now);
  const [filter, setFilter] = useState<'attention' | 'all'>('attention');
  const [open, setOpen] = useState<string | null>(null);
  const { last, next } = cutOffs(now);
  const rows = shops
    .map((shop) => ({ shop, attention: attentionFor(shop, now) }))
    .sort((a, b) => urgency(b.attention) - urgency(a.attention));
  const needing = rows.filter((r) => r.attention.some((a) => a.tone === 'bad' || a.tone === 'warn'));
  const shown = filter === 'attention' && needing.length > 0 ? needing : rows;
  const selected = shops.find((s) => s.siteId === open);
  const left = closesIn(next.cutOffAt, now);
  const sendAt = bflSendAt(last.cutOffAt);
  const inWindow = now.getTime() < sendAt.getTime();
  const sendIn = closesIn(sendAt, now);
  const needsCell = {
    label: 'Needs someone',
    value: `${needing.length} of ${shops.length} shops`,
    note: needing.length === 0 ? 'Every order is in hand' : undefined,
  };

  return (
    <div style={{ ...ui.page, gap: 20 }}>
      <header>
        <h1 style={ui.h1}>Orders</h1>
        <p style={ui.lede}>
          {inWindow ? (
            `Shops closed at ${formatTime(last.cutOffAt)}. Check each order before Edify sends it to BFL at ${formatTime(sendAt)}.`
          ) : (
            <>
              BFL orders for {formatShortDate(next.date)}. Lines nobody changed go at Edify&apos;s latest figure
              {' '}(<Link href="/support-centre/rules" style={{ color: 'inherit' }}>the rule</Link>).
            </>
          )}
        </p>
      </header>

      <Headline cells={inWindow ? [
        needsCell,
        { label: 'Goes to BFL', value: sendIn ?? formatTime(sendAt), note: `${formatTime(sendAt)}, arrives ${formatShortDate(last.date)}` },
        { label: 'Shops closed', value: formatTime(last.cutOffAt), note: `Next order closes ${formatCutOffLabel(next.cutOffAt, now)}` },
      ] : [
        needsCell,
        { label: 'Shops close', value: left ?? formatCutOffLabel(next.cutOffAt, now), note: left ? formatCutOffLabel(next.cutOffAt, now) : undefined },
        { label: 'Goes to BFL', value: formatTime(bflSendAt(next.cutOffAt)), note: `Arrives ${formatShortDate(next.date)}` },
      ]} />

      <section style={{ ...ui.card, overflowX: 'auto' }} aria-labelledby="shops-heading">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <h2 id="shops-heading" style={ui.h2}>Shops</h2>
          <div role="group" aria-label="Show" style={{ display: 'flex', gap: 6 }}>
            {([['attention', `Needs someone (${needing.length})`], ['all', `All shops (${shops.length})`]] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={filter === id}
                onClick={() => setFilter(id)}
                style={{
                  ...ui.ghostBtn,
                  ...(filter === id ? { background: 'var(--color-accent-active)', color: 'var(--color-text-on-active)', border: '1px solid var(--color-accent-active)' } : {}),
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <table style={ui.table}>
          <thead>
            <tr>
              <th scope="col" style={ui.th}>Shop</th>
              {inWindow ? (
                <th scope="col" style={ui.th}>Going to BFL</th>
              ) : (
                <>
                  <th scope="col" style={ui.th}>Next order</th>
                  <th scope="col" style={ui.th}>Last order</th>
                </>
              )}
              <th scope="col" style={ui.th}>Needs</th>
              <th scope="col" style={ui.th}><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {shown.map(({ shop, attention }) => (
              <tr key={shop.siteId} style={open === shop.siteId ? { background: 'var(--color-bg-hover)' } : undefined}>
                <td style={ui.td}>
                  <strong>{shop.siteName}</strong>
                  <div style={ui.muted}>{shop.manager.name}</div>
                </td>
                {inWindow ? (
                  <td style={ui.td}>
                    <div>{shop.last.lines} lines · {formatMoney(shop.last.total)}</div>
                    <div style={{ ...ui.muted, marginTop: 4 }}>{shop.last.po}</div>
                  </td>
                ) : (
                  <>
                    <td style={ui.td}>
                      <Pill label={nextStatusLabel(shop.next)} />
                      <div style={{ ...ui.muted, marginTop: 4 }}>
                        {shop.next.lines} lines · {formatMoney(shop.next.total)}
                        {shop.next.changes.length > 0 ? ` · ${shop.next.changes.length} changed, ${signedMoney(changeMoney(shop.next))}` : ''}
                      </div>
                    </td>
                    <td style={ui.td}>
                      <Pill label={lastStatusLabel(shop.last)} />
                      <div style={{ ...ui.muted, marginTop: 4 }}>
                        {lastMeta(shop.last)}
                        {shop.last.additions.length > 0 ? ` · ${shop.last.additions.length} frozen ${plural(shop.last.additions.length, 'addition', 'additions')}` : ''}
                      </div>
                    </td>
                  </>
                )}
                <td style={ui.td}><Needs attention={attention} /></td>
                <td style={{ ...ui.td, textAlign: 'right' }}>
                  <button type="button" style={ui.ghostBtn} aria-expanded={open === shop.siteId} onClick={() => setOpen(open === shop.siteId ? null : shop.siteId)}>
                    {open === shop.siteId ? 'Hide' : 'View'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filter === 'attention' && needing.length === 0 && <p style={ui.muted}>No shop needs anyone right now.</p>}
        {inWindow && (
          <p style={ui.muted}>Orders for {formatShortDate(next.date)} are open in shops. They show here after {formatTime(sendAt)}.</p>
        )}
      </section>

      {selected && (
        <section aria-labelledby="shop-detail" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <h2 id="shop-detail" style={{ ...ui.h2, fontSize: 18 }}>{selected.siteName}</h2>
            <p style={{ ...ui.muted, marginTop: 2 }}>{selected.manager.name}</p>
          </div>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
            {inWindow ? (
              <>
                <LastCard shop={selected} />
                <NextCard shop={selected} now={now} />
              </>
            ) : (
              <>
                <NextCard shop={selected} now={now} />
                <LastCard shop={selected} />
              </>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
