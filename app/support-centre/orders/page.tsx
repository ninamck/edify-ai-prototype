'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  attentionFor, bflSendAt, cutOffs, lastStatusLabel, nextStatusLabel, useDeskActions, useShopOrders,
  type LastOrder, type NextOrder, type ShopOrders,
} from '@/components/Pret/orderDesk';
import { stampNow, useDemoNow as useNow } from '@/components/Pret/orderingDemo';
import { SUPPORT_CENTRE } from '@/components/Pret/people';
import * as ui from '@/components/Pret/supportCentreUi';
import { closesIn, formatCutOffLabel, formatMoney, formatShortDate, formatTime, plural } from '@/app/assisted-ordering/basket/format';

function changeMoney(next: NextOrder): number {
  return next.changes.reduce((sum, c) => sum + c.money, 0);
}

function signedMoney(n: number): string {
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${formatMoney(Math.abs(n))}`;
}

function NextCard({ shop, now }: { shop: ShopOrders; now: Date }) {
  const { next } = shop;
  const [actions, setActions] = useDeskActions();
  const nudged = (actions[shop.siteId] ?? []).find((a) => a.kind === 'nudge');
  const status = nextStatusLabel(next);
  const left = closesIn(next.cutOffAt, now);
  return (
    <section style={{ ...ui.card, flex: '1 1 360px' }} aria-labelledby={`next-${shop.siteId}`}>
      <div>
        <h3 id={`next-${shop.siteId}`} style={ui.h2}>Next order: arrives {formatShortDate(next.deliveryDate)}</h3>
        <p style={{ ...ui.muted, marginTop: 4 }}>
          {`Shops close ${formatCutOffLabel(next.cutOffAt, now)}${left ? `, in ${left}` : ''} · goes to BFL at ${formatTime(bflSendAt(next.cutOffAt))}`} · {next.lines} lines · {formatMoney(next.total)}
        </p>
      </div>
      <div><span style={ui.pill(status.tone)}>{status.text}</span></div>

      {next.editors.length > 0 && (
        <p style={{ margin: 0, fontSize: 13 }}>
          In it now: {next.editors.map((e) => `${e.name} (${e.role.toLowerCase()}, since ${formatTime(e.since)})`).join(' and ')}.
          {' '}Each sees the other&apos;s changes, and Edify asks before one overwrites the other.
        </p>
      )}
      {next.lastChange && next.status !== 'editing' && (
        <p style={ui.muted}>Last changed by {next.lastChange.by} at {formatTime(next.lastChange.at)}</p>
      )}

      {next.held.length > 0 && (
        <div style={{ background: 'var(--color-warning-light)', border: '1px solid var(--color-warning-border)', borderRadius: 10, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <strong style={{ fontSize: 13 }}>
            {next.held.length} {plural(next.held.length, 'line waits', 'lines wait')} for {next.approver.name}
          </strong>
          <ul style={ui.list}>
            {next.held.map((h) => (
              <li key={h.name} style={{ fontSize: 13 }}>
                {h.name}: {h.by.split(' ')[0]} asked for {h.asked}, Edify suggests {h.edify} ({h.times.toFixed(1).replace('.0', '')} times)
              </li>
            ))}
          </ul>
          <p style={{ ...ui.muted, color: 'var(--color-text-primary)' }}>
            If nobody approves by {formatCutOffLabel(next.cutOffAt, now)}, these go at Edify&apos;s figure and the rest of the order goes as it is.
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            {nudged ? (
              <span style={ui.muted}>Nudged {next.approver.name.split(' ')[0]} at {formatTime(new Date(nudged.at))}</span>
            ) : (
              <button
                type="button"
                style={ui.ghostBtn}
                onClick={() => setActions((prev) => ({ ...prev, [shop.siteId]: [...(prev[shop.siteId] ?? []), { kind: 'nudge', at: stampNow().toISOString(), by: SUPPORT_CENTRE.name }] }))}
              >
                Nudge {next.approver.name.split(' ')[0]}
              </button>
            )}
          </div>
        </div>
      )}

      {(next.essentialsZero.length > 0 || next.inputsChanged) && (
        <ul style={ui.list}>
          {next.essentialsZero.map((e) => (
            <li key={e} style={{ fontSize: 13 }}><span style={ui.pill('warn')}>Reminder</span> {e} has no quantity. Edify reminds the shop an hour before the order closes.</li>
          ))}
          {next.inputsChanged && (
            <li style={{ fontSize: 13 }}><span style={ui.pill('warn')}>Review</span> {next.inputsChanged}. Edify has asked the shop to look again.</li>
          )}
        </ul>
      )}

      <div>
        <h4 style={{ ...ui.fieldLabel, margin: '0 0 4px' }}>Changed from Edify&apos;s figure</h4>
        {next.changes.length === 0 ? (
          <p style={ui.muted}>Nothing changed. Edify&apos;s suggestion goes as it is.</p>
        ) : (
          <ul className="row-list" style={ui.rowList}>
            {next.changes.map((c) => (
              <li key={c.name} style={ui.listRow}>
                <div>
                  <strong>{c.name}</strong>
                  <div style={ui.muted}>Edify {c.edify}, now {c.now} · {c.by}{c.reason ? ` · ${c.reason}` : ''}</div>
                </div>
                <span style={{ fontVariantNumeric: 'tabular-nums' }}>{signedMoney(c.money)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function LastCard({ shop, now }: { shop: ShopOrders; now: Date }) {
  const { last } = shop;
  const [, setActions] = useDeskActions();
  const status = lastStatusLabel(last);
  return (
    <section style={{ ...ui.card, flex: '1 1 360px' }} aria-labelledby={`last-${shop.siteId}`}>
      <div>
        <h3 id={`last-${shop.siteId}`} style={ui.h2}>
          {last.status === 'closed' ? `Going to BFL at ${formatTime(last.sentAt)}` : 'Last order'}: arrives {formatShortDate(last.deliveryDate)}
        </h3>
        <p style={{ ...ui.muted, marginTop: 4 }}>
          {`${last.po} · shops closed ${formatCutOffLabel(last.cutOffAt, now)} · ${last.status === 'closed' ? 'goes' : 'went'} to BFL at ${formatTime(last.sentAt)}`} · {last.lines} lines · {formatMoney(last.total)}
        </p>
      </div>
      <div><span style={ui.pill(status.tone)}>{status.text}</span></div>
      <p style={{ margin: 0, fontSize: 13 }}>{last.status === 'closed' ? 'What goes' : 'What went'}: {last.went}.</p>
      {last.status === 'closed' && (
        <p style={{ margin: 0, fontSize: 13 }}>
          {`The shop can't change it now. This is your window to check it before ${formatTime(last.sentAt)}. Changing it from here isn't built yet, and who can change what is still to confirm with Natalia.`}
        </p>
      )}
      {last.status === 'closed' && last.checks.length > 0 && (
        <ul style={ui.list}>
          {last.checks.map((c) => (
            <li key={c.text} style={{ fontSize: 13 }}><span style={ui.pill('warn')}>Check</span> {c.detail}</li>
          ))}
        </ul>
      )}

      <ol style={{ ...ui.list, gap: 8 }} aria-label="What happened">
        {last.timeline.map((t, i) => (
          <li key={i} style={{ display: 'flex', gap: 10, fontSize: 13 }}>
            <span style={{ ...ui.muted, minWidth: 40, fontVariantNumeric: 'tabular-nums', paddingTop: 1 }}>{formatTime(t.at)}</span>
            <span style={{ color: t.tone === 'bad' ? 'var(--color-error)' : 'var(--color-text-primary)', fontWeight: t.tone === 'bad' ? 600 : 400 }}>{t.what}</span>
          </li>
        ))}
      </ol>

      {last.additions.length > 0 && (
        <div>
          <h4 style={{ ...ui.fieldLabel, margin: '0 0 4px' }}>Frozen additions to this order</h4>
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
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {last.status === 'failed' && (
          <button
            type="button"
            style={ui.primaryBtn}
            onClick={() => setActions((prev) => ({ ...prev, [shop.siteId]: [...(prev[shop.siteId] ?? []), { kind: 'retry', at: stampNow().toISOString(), by: SUPPORT_CENTRE.name }] }))}
          >
            Send to BFL again
          </button>
        )}
      </div>
      <p style={ui.muted}>
        Cancelling or moving a sent order depends on BFL accepting changes after it&apos;s sent. That&apos;s still to confirm with Natalia.
      </p>
    </section>
  );
}

function Pill({ label }: { label: { text: string; tone: string } }) {
  return <span style={ui.pill(label.tone)}>{label.text}</span>;
}

function lastMeta(last: LastOrder): string {
  if (last.status === 'closed') return `${last.po} · goes to BFL at ${formatTime(last.sentAt)}`;
  if (last.status === 'acknowledged' && last.ackAt) return `${last.po} · acknowledged ${formatTime(last.ackAt)}`;
  if (last.status === 'failed') return `${last.po} · ${last.tries} tries, supply chain told`;
  return last.po;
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
  const rows = shops.map((shop) => ({ shop, attention: attentionFor(shop, now) }));
  const needing = rows.filter((r) => r.attention.some((a) => a.tone === 'bad' || a.tone === 'warn'));
  const shown = filter === 'attention' && needing.length > 0 ? needing : rows;
  const selected = shops.find((s) => s.siteId === open);
  const left = closesIn(next.cutOffAt, now);
  const sendAt = bflSendAt(last.cutOffAt);
  const inWindow = now.getTime() < sendAt.getTime();
  const sendIn = closesIn(sendAt, now);

  return (
    <div style={ui.page}>
      <header>
        <h1 style={ui.h1}>Orders</h1>
        <p style={ui.lede}>
          {inWindow
            ? `Shops closed at ${formatTime(last.cutOffAt)}. Edify sends every order to BFL at ${formatTime(sendAt)}${sendIn ? `, in ${sendIn}` : ''}, so this is the window to check them. `
            : `Every shop's BFL order. Shops close ${formatCutOffLabel(next.cutOffAt, now)}${left ? `, in ${left}` : ''}, for ${formatShortDate(next.date)}, and Edify sends to BFL at ${formatTime(bflSendAt(next.cutOffAt))}. `}
          When shops close, Edify takes each order as it stands: lines someone changed keep that figure, every other line takes Edify&apos;s latest suggestion
          (<Link href="/support-centre/rules" style={{ color: 'inherit' }}>the rule</Link>). {needing.length} of {shops.length} shops need someone.
        </p>
      </header>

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

      <section style={{ ...ui.card, overflowX: 'auto' }} aria-label="Shops">
        <table style={ui.table}>
          <thead>
            <tr>
              <th scope="col" style={ui.th}>Shop</th>
              {inWindow ? (
                <th scope="col" style={ui.th}>Going to BFL at {formatTime(sendAt)}, arrives {formatShortDate(last.date)}</th>
              ) : (
                <>
                  <th scope="col" style={ui.th}>Next order, closes {formatCutOffLabel(next.cutOffAt, now)}</th>
                  <th scope="col" style={ui.th}>Changed from Edify</th>
                  <th scope="col" style={ui.th}>Last order, closed {formatCutOffLabel(last.cutOffAt, now)}</th>
                </>
              )}
              <th scope="col" style={ui.th}>{inWindow ? `Check before ${formatTime(sendAt)}` : 'Needs'}</th>
              <th scope="col" style={ui.th}><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {shown.map(({ shop, attention }) => (
              <tr key={shop.siteId}>
                <td style={ui.td}>
                  <strong>{shop.siteName}</strong>
                  <div style={ui.muted}>{shop.manager.name}</div>
                </td>
                {inWindow ? (
                  <td style={ui.td}>
                    <div>{shop.last.went}</div>
                    <div style={{ ...ui.muted, marginTop: 4 }}>{shop.last.po} · {shop.last.lines} lines · {formatMoney(shop.last.total)}</div>
                  </td>
                ) : (
                <>
                <td style={ui.td}>
                  <Pill label={nextStatusLabel(shop.next)} />
                  <div style={{ ...ui.muted, marginTop: 4 }}>{shop.next.lines} lines · {formatMoney(shop.next.total)}</div>
                </td>
                <td style={ui.td}>
                  {shop.next.changes.length === 0 && shop.next.held.length === 0 && <span style={ui.muted}>None</span>}
                  {shop.next.changes.length > 0 && (
                    <div>{shop.next.changes.length} {plural(shop.next.changes.length, 'line', 'lines')}, {signedMoney(changeMoney(shop.next))}</div>
                  )}
                  {shop.next.held.length > 0 && (
                    <div>
                      {shop.next.held.length} {plural(shop.next.held.length, 'line', 'lines')} over 3 times, waiting
                      <div style={ui.muted}>{signedMoney(shop.next.held.reduce((sum, h) => sum + h.money, 0))} if approved</div>
                    </div>
                  )}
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
                <td style={ui.td}>
                  {attention.length === 0 ? <span style={ui.muted}>Nothing</span> : (
                    <ul style={{ ...ui.list, gap: 2 }}>
                      {attention.map((a) => (
                        <li key={a.text} style={{ fontSize: 13, color: a.tone === 'bad' ? 'var(--color-error)' : 'var(--color-text-primary)', fontWeight: a.tone === 'bad' ? 600 : 400 }}>
                          {a.text}
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
                <td style={ui.td}>
                  <button type="button" style={ui.ghostBtn} aria-expanded={open === shop.siteId} onClick={() => setOpen(open === shop.siteId ? null : shop.siteId)}>
                    {open === shop.siteId ? 'Close' : 'Open'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filter === 'attention' && needing.length === 0 && <p style={ui.muted}>Nothing needs anyone. Every order is in hand.</p>}
        {inWindow && (
          <p style={{ ...ui.muted, marginTop: 10 }}>
            {`Orders for ${formatShortDate(next.date)} opened at ${formatTime(last.cutOffAt)}. They show here once these have gone to BFL at ${formatTime(sendAt)}.`}
          </p>
        )}
      </section>

      {selected && (
        <section aria-label={`${selected.siteName} orders`} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={ui.h2}>{selected.siteName}</h2>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
            {inWindow ? (
              <>
                <LastCard shop={selected} now={now} />
                <NextCard shop={selected} now={now} />
              </>
            ) : (
              <>
                <NextCard shop={selected} now={now} />
                <LastCard shop={selected} now={now} />
              </>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
