'use client';

import { useState, type ReactNode } from 'react';
import { Clock, Plus, RotateCcw, Snowflake, TriangleAlert } from 'lucide-react';
import s from './basket.module.css';
import { Badge, Button, Dialog } from './ui';
import { closesIn, cutOffUrgency, formatCutOffLabel, formatMoney, formatShortDate, formatSupplierMoney, weekdayShort } from './format';
import { freshPastCutOff } from './logic';
import { ProductSearch } from './ProductSearch';
import { APPROVAL_MULTIPLE, type ActiveOrder, type BasketState } from './useBasket';
import type { BasketLine, CatalogueProduct } from './types';
import BasketLineRow from './BasketLineRow';
import { SIDES, SIDE_LABEL, sideOf, type Side, type SideView } from './side';

export function CutOffMeta({ order, now }: { order: ActiveOrder; now: Date }) {
  if (!order.cutOffAt) return null;
  if (order.addOnFor) {
    return (
      <span className={s.cardMetaItem}>
        <Snowflake size={13} aria-hidden /> Frozen only · fresh lines closed {formatCutOffLabel(order.cutOffAt, now)}
      </span>
    );
  }
  const urgency = cutOffUrgency(order.cutOffAt, now);
  const closes = closesIn(order.cutOffAt, now);
  const label = `${formatCutOffLabel(order.cutOffAt, now)}${closes ? ` · in ${closes}` : ''}`;
  if (urgency === 'passed') {
    return <Badge tone="warn"><TriangleAlert size={12} aria-hidden /> Closed {formatCutOffLabel(order.cutOffAt, now)}</Badge>;
  }
  if (urgency === 'urgent') {
    return <Badge tone="warn"><Clock size={12} aria-hidden /> Closes {label}</Badge>;
  }
  return (
    <span className={s.cardMetaItem}>
      <Clock size={13} aria-hidden /> Closes {label}
    </span>
  );
}

function movedSince(basket: BasketState, lineId: string) {
  const change = basket.sinceLastLooked.find((c) => c.lineId === lineId);
  return change && basket.resumedFrom ? { ...change, since: new Date(basket.resumedFrom.savedAt) } : undefined;
}

export function CardHeader({ order, now, action }: { order: ActiveOrder; now: Date; action?: ReactNode }) {
  const urgency = order.cutOffAt && !order.addOnFor ? cutOffUrgency(order.cutOffAt, now) : 'normal';
  const fresh = freshPastCutOff(order, now);
  return (
    <div className={s.cardHeader}>
      <div style={{ minWidth: 0 }}>
        <h2 className={s.cardName}>{order.supplierName}</h2>
        <div className={s.cardMeta}>
          <CutOffMeta order={order} now={now} />
          {order.deliveryDate ? (
            <span>
              {order.cutOffAt && urgency === 'normal' && '· '}Arrives {formatShortDate(order.deliveryDate)}
              {order.movedFrom && !order.addOnFor && ', the next delivery'}
              {order.dateEstimated && ' (estimated)'}
            </span>
          ) : (
            <span>No delivery date yet</span>
          )}
          {order.builtByYou && <span>· Built by you</span>}
        </div>
        {urgency === 'passed' && fresh.length > 0 && (
          <div className={s.cardNote}>This order has closed and Edify took it as it stood. Reload the page for the next order. Frozen lines can still go.</div>
        )}
        {order.needsApproval && urgency !== 'passed' && (
          <div className={s.cardNote}>
            {`Lines over ${APPROVAL_MULTIPLE} times Edify's figure wait for the shop manager's approval. If nobody approves before the order closes, they go at Edify's figure.`}
          </div>
        )}
        {order.addOnFor && (
          <div className={s.cardNoteQuiet}>These join the order that already went to {order.supplierName.replace(/ frozen add-on$/, '')}.</div>
        )}
      </div>
      <div className={s.cardSide}>
        {action}
        <div className={s.cardTotal}>
          <span className={s.srOnly}>{order.supplierName} total: </span>
          {formatSupplierMoney(order.total, order.currency)}
        </div>
      </div>
    </div>
  );
}

export function MovMeter({ order }: { order: ActiveOrder }) {
  if (order.minimum <= 0) return null;
  const met = order.total >= order.minimum;
  const percent = Math.min(100, (order.total / order.minimum) * 100);
  return (
    <div className={s.meter}>
      <div
        className={s.meterTrack}
        role="progressbar"
        aria-label={`${order.supplierName} minimum order`}
        aria-valuemin={0}
        aria-valuemax={order.minimum}
        aria-valuenow={Math.round(order.total * 100) / 100}
      >
        <div className={s.meterFill} style={{ width: `${percent}%`, background: met ? 'var(--ok)' : 'var(--warn-fill)' }} />
      </div>
      <div className={s.meterText}>
        {met ? (
          <><span className={s.meterOk}>Minimum met</span> · minimum {formatMoney(order.minimum, order.currency)}</>
        ) : (
          <><span className={s.meterUnder}>{formatMoney(order.minimum - order.total, order.currency)} to reach minimum</span> · minimum {formatMoney(order.minimum, order.currency)}</>
        )}
      </div>
    </div>
  );
}

function ClearedBanner({ order, basket }: { order: ActiveOrder; basket: BasketState }) {
  const original = basket.fixtures.orders.find((o) => o.id === order.id);
  if (!original || !basket.cleared.has(order.id)) return null;
  const count = original.lines.filter((l) => !l.addedByYou).length;
  const suggestions = count === 1 ? '1 suggestion' : `${count} suggestions`;
  return (
    <div className={s.clearedBanner} role="status">
      <div>
        <div className={s.clearedTitle}>You cleared Edify&apos;s {suggestions}</div>
        <div className={s.clearedText}>
          {order.lines.length === 0
            ? `Nothing is going to ${order.supplierName} yet. Add what you need, or bring them back.`
            : `Only what you added is going to ${order.supplierName}.`}
        </div>
      </div>
      <Button size="sm" onClick={() => basket.restoreSuggestions(order)}>
        <RotateCcw size={14} aria-hidden /> Bring back {suggestions}
      </Button>
    </div>
  );
}

function SuggestionsControl({ order, basket }: { order: ActiveOrder; basket: BasketState }) {
  const [confirming, setConfirming] = useState(false);
  const fromEdify = basket.fixtures.orders.some((o) => o.id === order.id);
  if (!fromEdify || basket.cleared.has(order.id)) return null;
  return (
    <div className={s.cardFoot}>
      <button type="button" className={s.textLink} onClick={() => setConfirming(true)}>Clear Edify&apos;s suggestions</button>
      <Dialog open={confirming} onClose={() => setConfirming(false)} title={`Clear Edify's suggestions from ${order.supplierName}?`}>
        <p className={s.dialogBody}>
          The lines Edify suggested come off this order. Anything you added stays. You can bring the suggestions back any time before cut-off.
        </p>
        <div className={s.dialogActions}>
          <Button onClick={() => setConfirming(false)}>Cancel</Button>
          <Button
            variant="primary"
            onClick={() => {
              basket.clearSuggestions(order);
              setConfirming(false);
            }}
          >
            Clear suggestions
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

export default function SupplierCard({ order, basket, now, side = 'all' }: { order: ActiveOrder; basket: BasketState; now: Date; side?: SideView }) {
  const [adding, setAdding] = useState(false);
  const split = order.lines.some((line) => sideOf(line.productId));
  const on = (which: Side) => (line: BasketLine) => (sideOf(line.productId) ?? 'back') === which;
  const going = (which: Side) => order.activeLines.filter(on(which)).length;
  const shown = split && side !== 'all' ? order.lines.filter(on(side)) : order.lines;
  const groups = split && side === 'all' ? SIDES.map((which) => ({ which, lines: order.lines.filter(on(which)) })).filter((g) => g.lines.length > 0) : [];
  const { fixtures } = basket;
  const products = fixtures.catalogue.filter((p) => p.supplierId === order.supplierId && (!order.addOnFor || p.frozen));
  const addOnFor = order.addOnFor;
  const onAdd = addOnFor ? (item: CatalogueProduct) => basket.addFrozenAddOn(item, addOnFor) : basket.addProduct;
  const addingTo = order.deliveryDate
    ? `Adding to ${order.supplierName} · arrives ${formatShortDate(order.deliveryDate)}`
    : `Adding to ${order.supplierName}`;
  const closedOn = !addOnFor ? order.movedFrom : undefined;
  const addOn = closedOn && basket.visibleOrders.find((o) => o.addOnFor === closedOn && o.supplierId === order.supplierId);
  const earlier = closedOn && order.deliveryDate
    ? {
        day: formatShortDate(closedOn),
        laterDay: formatShortDate(order.deliveryDate),
        applies: (item: CatalogueProduct) => !!item.frozen,
        inBasket: (productId: string) => !!addOn && addOn.activeLines.some((l) => l.productId === productId),
        laterInBasket: (productId: string) => order.activeLines.some((l) => l.productId === productId),
        onAdd: (item: CatalogueProduct) => basket.addFrozenAddOn(item, closedOn),
      }
    : undefined;

  return (
    <section className={s.card} aria-label={order.supplierName}>
      <CardHeader
        order={order}
        now={now}
        action={(
          <Button size="sm" onClick={() => setAdding((v) => !v)} aria-expanded={adding} aria-label={`Add from ${order.supplierName}`}>
            <Plus size={14} aria-hidden /> <span className={s.addLabel}>Add</span>
          </Button>
        )}
      />
      <MovMeter order={order} />
      <ClearedBanner order={order} basket={basket} />

      {adding && (
        <div className={s.cardSearch}>
          <ProductSearch
            title={addingTo}
            placeholder={`Search ${order.supplierName}'s products`}
            products={products}
            suppliers={fixtures.suppliers}
            inBasket={basket.inBasket}
            onAdd={onAdd}
            earlier={earlier}
            onClose={() => setAdding(false)}
            showAllWhenEmpty
            autoFocus
          />
        </div>
      )}

      {split && side !== 'all' && (
        <p className={s.sideNote}>
          {shown.length === 0
            ? `No ${SIDE_LABEL[side].toLowerCase()} lines on this order.`
            : `Showing the ${SIDE_LABEL[side].toLowerCase()} lines, ${going(side)} of ${order.activeLines.length} on this order.`}
          {' The total and minimum are for the whole order.'}
        </p>
      )}
      {shown.length > 0 && (
        <div className={s.cols} aria-hidden>
          <span>Product</span>
          <span>On hand</span>
          <span>Used, last 3 {weekdayShort(fixtures.today)}</span>
          <span>Order</span>
          <span className={s.right}>Subtotal</span>
        </div>
      )}
      {groups.length > 1 ? (
        groups.map((g) => (
          <div key={g.which}>
            <h3 className={s.sideTitle}>
              {SIDE_LABEL[g.which]} <span className={s.sideCount}>{going(g.which)} {going(g.which) === 1 ? 'line' : 'lines'}</span>
            </h3>
            <ul className={s.lines}>{g.lines.map(renderLine)}</ul>
          </div>
        ))
      ) : (
        <ul className={s.lines}>{shown.map(renderLine)}</ul>
      )}
      <SuggestionsControl order={order} basket={basket} />
      {addOnFor && order.activeLines.length > 0 && (
        <div className={s.cardFooter}>
          <p className={s.help} style={{ margin: 0 }}>Frozen additions don&apos;t go by themselves. Send them when you&apos;re done.</p>
          <div className={s.footerButtons}>
            <Button variant="primary" size="sm" onClick={() => basket.sendAddOn(order.id)}>
              Send {order.activeLines.length} frozen {order.activeLines.length === 1 ? 'line' : 'lines'} to {basket.fixtures.suppliers.find((sup) => sup.id === order.supplierId)?.name ?? 'the supplier'}
            </Button>
          </div>
        </div>
      )}
    </section>
  );

  function renderLine(line: BasketLine) {
    return (
      <BasketLineRow
        key={line.id}
        line={line}
        order={order}
        quantity={basket.quantities[line.id] ?? 0}
        removed={basket.removed.has(line.id)}
        stopped={basket.stopped.has(line.id)}
        recalled={basket.recalled.get(line.productId)}
        reasons={basket.reasons[line.id]}
        today={fixtures.today}
        siteName={fixtures.siteName}
        onQuantity={(next) => basket.setQuantity(line.id, next)}
        onRemove={() => basket.removeLine(order, line)}
        onUndo={() => basket.undoRemove(line)}
        onStop={() => basket.stopSuggesting(line)}
        onReasons={(value) => basket.setLineReasons(line.id, value)}
        onCount={(n) => basket.recordCount(line, n)}
        changedBy={basket.otherChanges[line.id]}
        moved={movedSince(basket, line.id)}
        clash={basket.clashes.find((c) => c.lineId === line.id)}
        onSettle={(keep) => basket.settleClash(line.id, keep)}
      />
    );
  }
}
