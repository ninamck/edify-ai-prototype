'use client';

import { useState, type ReactNode } from 'react';
import { Clock, Plus, RotateCcw, Snowflake, TriangleAlert } from 'lucide-react';
import s from './basket.module.css';
import { Badge, Button, Dialog } from './ui';
import { closesIn, cutOffUrgency, formatCutOffLabel, formatMoney, formatShortDate, formatSupplierMoney, weekdayShort } from './format';
import { deliveryNote, freshPastCutOff } from './logic';
import { ProductSearch } from './ProductSearch';
import type { ActiveOrder, BasketState } from './useBasket';
import type { CatalogueProduct } from './types';
import BasketLineRow from './BasketLineRow';

export function CutOffMeta({ order, now }: { order: ActiveOrder; now: Date }) {
  if (!order.cutOffAt) return null;
  if (order.addOnFor) {
    return (
      <span className={s.cardMetaItem}>
        <Snowflake size={13} aria-hidden /> Frozen only · cut-off was {formatCutOffLabel(order.cutOffAt, now)}
      </span>
    );
  }
  const urgency = cutOffUrgency(order.cutOffAt, now);
  const closes = closesIn(order.cutOffAt, now);
  const label = `${formatCutOffLabel(order.cutOffAt, now)}${closes ? ` · closes in ${closes}` : ''}`;
  if (urgency === 'passed') {
    return <Badge tone="warn"><TriangleAlert size={12} aria-hidden /> Cut-off passed {formatCutOffLabel(order.cutOffAt, now)}</Badge>;
  }
  if (urgency === 'urgent') {
    return <Badge tone="warn"><Clock size={12} aria-hidden /> Cut-off {label}</Badge>;
  }
  return (
    <span className={s.cardMetaItem}>
      <Clock size={13} aria-hidden /> Cut-off {label}
    </span>
  );
}

export function CardHeader({ order, now, action }: { order: ActiveOrder; now: Date; action?: ReactNode }) {
  const urgency = order.cutOffAt && !order.addOnFor ? cutOffUrgency(order.cutOffAt, now) : 'normal';
  const fresh = freshPastCutOff(order, now);
  const moved = deliveryNote(order);
  return (
    <div className={s.cardHeader}>
      <div style={{ minWidth: 0 }}>
        <h2 className={s.cardName}>{order.supplierName}</h2>
        <div className={s.cardMeta}>
          <CutOffMeta order={order} now={now} />
          {order.deliveryDate ? (
            <span>
              {order.cutOffAt && urgency === 'normal' && '· '}Arrives {formatShortDate(order.deliveryDate)}
              {order.dateEstimated && ' (estimated)'}
            </span>
          ) : (
            <span>No delivery date yet</span>
          )}
          {order.builtByYou && <span>· Built by you</span>}
        </div>
        {urgency === 'passed' && fresh.length > 0 && (
          <div className={s.cardNote}>Fresh lines closed at the cut-off. Pick a later delivery date at checkout. Frozen lines can still go.</div>
        )}
        {order.addOnFor && (
          <div className={s.cardNoteQuiet}>These join the order Edify sent at the cut-off.</div>
        )}
        {moved && <div className={s.cardNoteQuiet}>{moved}</div>}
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

function FrozenAddOn({ order, basket, closedOn }: { order: ActiveOrder; basket: BasketState; closedOn: string }) {
  const [adding, setAdding] = useState(false);
  const { fixtures } = basket;
  const frozen = fixtures.catalogue.filter((p) => p.supplierId === order.supplierId && p.frozen);
  if (frozen.length === 0) return null;
  const addOn = basket.visibleOrders.find((o) => o.addOnFor === closedOn && o.supplierId === order.supplierId);
  const day = formatShortDate(closedOn);
  return (
    <div className={s.cardSearch}>
      <div className={s.cardNoteQuiet} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <span>Frozen lines can still go on {day}&apos;s delivery.</span>
        <Button size="sm" onClick={() => setAdding((v) => !v)} aria-expanded={adding}>
          <Snowflake size={14} aria-hidden /> Add frozen to {day}
        </Button>
      </div>
      {adding && (
        <ProductSearch
          title={`Add frozen to ${day}`}
          placeholder={`Search ${order.supplierName}'s frozen products`}
          products={frozen}
          suppliers={fixtures.suppliers}
          inBasket={(productId) => !!addOn?.activeLines.some((l) => l.productId === productId)}
          onAdd={(item) => basket.addFrozenAddOn(item, closedOn)}
          onClose={() => setAdding(false)}
          showAllWhenEmpty
          autoFocus
        />
      )}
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

export default function SupplierCard({ order, basket, now }: { order: ActiveOrder; basket: BasketState; now: Date }) {
  const [adding, setAdding] = useState(false);
  const { fixtures } = basket;
  const products = fixtures.catalogue.filter((p) => p.supplierId === order.supplierId && (!order.addOnFor || p.frozen));
  const addOnFor = order.addOnFor;
  const onAdd = addOnFor ? (item: CatalogueProduct) => basket.addFrozenAddOn(item, addOnFor) : basket.addProduct;
  const addingTo = order.deliveryDate
    ? `Adding to ${order.supplierName} · arrives ${formatShortDate(order.deliveryDate)}`
    : `Adding to ${order.supplierName}`;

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
      {order.movedFrom && !order.addOnFor && <FrozenAddOn order={order} basket={basket} closedOn={order.movedFrom} />}

      {adding && (
        <div className={s.cardSearch}>
          <ProductSearch
            title={addingTo}
            placeholder={`Search ${order.supplierName}'s products`}
            products={products}
            suppliers={fixtures.suppliers}
            inBasket={basket.inBasket}
            onAdd={onAdd}
            onClose={() => setAdding(false)}
            showAllWhenEmpty
            autoFocus
          />
        </div>
      )}

      <div className={s.cols} aria-hidden>
        <span>Product</span>
        <span>On hand</span>
        <span>Used, last 3 {weekdayShort(fixtures.today)}</span>
        <span>Order</span>
        <span className={s.right}>Subtotal</span>
      </div>
      <ul className={s.lines}>
        {order.lines.map((line) => (
          <BasketLineRow
            key={line.id}
            line={line}
            order={order}
            quantity={basket.quantities[line.id] ?? 0}
            removed={basket.removed.has(line.id)}
            stopped={basket.stopped.has(line.id)}
            reasons={basket.reasons[line.id]}
            today={fixtures.today}
            siteName={fixtures.siteName}
            onQuantity={(next) => basket.setQuantity(line.id, next)}
            onRemove={() => basket.removeLine(order, line)}
            onUndo={() => basket.undoRemove(line)}
            onStop={() => basket.stopSuggesting(line)}
            onReasons={(value) => basket.setLineReasons(line.id, value)}
            onCount={(n) => basket.recordCount(line, n)}
          />
        ))}
      </ul>
      <SuggestionsControl order={order} basket={basket} />
    </section>
  );
}
