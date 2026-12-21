'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowUp } from 'lucide-react';
import s from './basket.module.css';
import { cx } from './ui';
import { formatMoney, formatShortDate, formatTime, isoDate, trimNumber, weekdayLong, weekdayShort } from './format';
import { aboutADay, lastUseText, needOverWindow, orderFigure, packFigure, runsOutOn, sameUnits, stockFigure, usualOrder } from './logic';
import type { BasketLine, BasketOrder, UseDay } from './types';
import type { SinceLastLooked } from './useBasket';

type Layout = 'columns' | 'rows';

function WhyBox({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={s.whyBox}>
      <h3 className={s.whyTitle}>{title}</h3>
      <div className={s.whyBody}>{children}</div>
    </section>
  );
}

function dayLabel(date: string, today: string): string {
  return date === today ? 'Today' : `${weekdayShort(date)} ${Number(date.slice(8, 10))}`;
}

const tenth = (n: number) => trimNumber(Math.round(n * 10) / 10);

/** What covers each day's use: stock on hand first, then deliveries already ordered, then this order. Stock units. */
type DayCover = { day: UseDay; stock: number; arriving: number; order: number; short: number; later: boolean };

function coverDays(line: BasketLine, deliveryDate: string | null, quantity: number): DayCover[] {
  let stock = Math.max(0, line.onHand ?? line.workings?.onHand ?? 0);
  let arriving = 0;
  let order = 0;
  const until = line.needUntil ?? line.workings?.needUntil;
  return line.forecast.map((day) => {
    arriving += line.incoming.filter((d) => d.date === day.date).reduce((sum, d) => sum + d.quantity, 0);
    if (day.date === deliveryDate) order += quantity * line.packSize;
    const fromStock = Math.min(stock, day.quantity);
    stock -= fromStock;
    const fromArriving = Math.min(arriving, day.quantity - fromStock);
    arriving -= fromArriving;
    const fromOrder = Math.min(order, day.quantity - fromStock - fromArriving);
    order -= fromOrder;
    return {
      day,
      stock: fromStock,
      arriving: fromArriving,
      order: fromOrder,
      short: day.quantity - fromStock - fromArriving - fromOrder,
      later: !!until && day.date >= until,
    };
  });
}

const SHORT_EPSILON = 0.005;

function CoverBar({ cover, direction }: { cover: DayCover; direction: 'up' | 'across' }) {
  const parts = cover.later
    ? [{ key: 'later', value: cover.day.quantity, className: s.coverLater }]
    : [
        { key: 'stock', value: cover.stock, className: s.coverStock },
        { key: 'arriving', value: cover.arriving, className: s.coverArriving },
        { key: 'order', value: cover.order, className: s.coverOrder },
        { key: 'short', value: cover.short > SHORT_EPSILON ? cover.short : 0, className: s.coverShort },
      ];
  return (
    <>
      {parts
        .filter((p) => p.value > 0)
        .map((p) => (
          <span key={p.key} className={cx(s.coverPart, p.className, direction === 'across' && s.coverPartAcross)} style={{ flexGrow: p.value }} />
        ))}
    </>
  );
}

function PlanMarker({ line }: { line: BasketLine }) {
  const split = line.production?.split;
  if (!split) return <span className={s.coverMarker}>From the plan</span>;
  return (
    <>
      <Link href="/production/plan" className={cx(s.coverMarker, s.actionLink)}>From the plan</Link>
      <span className={s.barSub}>Shop {trimNumber(split.shop)} · Spokes {trimNumber(split.spokes)}</span>
    </>
  );
}

function CoverChart({ line, deliveryDate, today, layout, quantity }: { line: BasketLine; deliveryDate: string | null; today: string; layout: Layout; quantity: number }) {
  const until = line.needUntil ?? line.workings?.needUntil;
  const days = coverDays(line, deliveryDate, quantity).filter((d) => !until || d.day.date <= until);
  const busiest = Math.max(...days.map((d) => d.day.quantity));
  const scale = (day: UseDay) => (busiest > 0 ? Math.max(8, (day.quantity / busiest) * 100) : 8);
  const firstShort = days.find((d) => !d.later && d.short > SHORT_EPSILON)?.day.date;
  const current = days.filter((d) => !d.later);
  const plan = line.production;

  const legend = [
    current.some((d) => d.stock > 0) && { key: 'stock', label: 'On hand', className: s.coverStock },
    current.some((d) => d.arriving > 0) && { key: 'arriving', label: 'Already ordered', className: s.coverArriving },
    current.some((d) => d.order > 0) && { key: 'order', label: 'This order', className: s.coverOrder },
    firstShort && { key: 'short', label: 'Short', className: s.coverShort },
  ].filter((x): x is { key: string; label: string; className: string } => !!x);

  const markers = (date: string) => (
    <>
      {line.incoming
        .filter((d) => d.date === date)
        .map((d) => (
          <span key={`in-${d.orderedOn}`} className={s.coverArrival}>
            <span className={cx(s.coverMarker, s.coverMarkerArriving)}>+{tenth(d.quantity)} arriving</span>
            <span className={s.barSub}>{weekdayShort(d.orderedOn)}&apos;s order</span>
          </span>
        ))}
      {date === firstShort && <span className={cx(s.coverMarker, s.coverMarkerBad)}>Runs out</span>}
      {date === deliveryDate && <span className={cx(s.coverMarker, s.coverMarkerOrder)}>This order</span>}
      {date === until && <span className={s.coverMarker}>Next order</span>}
      {date === plan?.date && <PlanMarker line={line} />}
    </>
  );

  return (
    <>
      <div className={s.coverHead}>
        <span>
          Expected use each day, in {line.stockUnit}
          {plan?.split && `, for your shop and ${plan.split.spokeCount} Spokes`}
        </span>
        <ul className={s.coverLegend}>
          {legend.map((item) => (
            <li key={item.key}>
              <span aria-hidden className={cx(s.coverSwatch, item.className)} />
              {item.label}
            </li>
          ))}
        </ul>
      </div>
      {layout === 'rows' ? (
        <ul className={s.dayRows}>
          {days.map((cover) => (
            <li key={cover.day.date} className={s.dayRow}>
              <span className={s.barLabel}>{dayLabel(cover.day.date, today)}</span>
              <span aria-hidden className={s.dayRowTrack}>
                <span className={s.coverRow} style={{ width: `${scale(cover.day)}%` }}>
                  <CoverBar cover={cover} direction="across" />
                </span>
              </span>
              <span className={cx(s.dayRowValue, s.barValue)}>{tenth(cover.day.quantity)}</span>
              <span className={s.dayRowMarkers}>
                {markers(cover.day.date)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <ul className={s.bars}>
          {days.map((cover) => (
            <li key={cover.day.date} className={s.barCol}>
              <span aria-hidden className={s.barArea}>
                <span className={s.coverCol} style={{ height: `${scale(cover.day)}%` }}>
                  <CoverBar cover={cover} direction="up" />
                </span>
              </span>
              <span className={s.barLabel}>{dayLabel(cover.day.date, today)}</span>
              <span className={s.barValue}>{tenth(cover.day.quantity)}</span>
              {markers(cover.day.date)}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

const dayAndDate = formatShortDate;

function UsedRows({ line, across }: { line: BasketLine; across: boolean }) {
  const about = aboutADay(line);
  return (
    <>
      <ul className={across ? s.historyAcross : s.historyRows}>
        {line.lastUse.map((u) => (
          <li key={u.date} className={across ? s.historyCell : s.historyRow}>
            <span className={s.nowrap}>{dayAndDate(u.date)}</span>
            <span className={across ? s.historyValue : s.historyRowValue}>{stockFigure(u.quantity, line)}</span>
          </li>
        ))}
      </ul>
      {about && <p className={s.whyP}>{about}</p>}
    </>
  );
}

function SumChip({ value, label, swatch, result }: { value: string; label: string; swatch?: string; result?: boolean }) {
  return (
    <span className={cx(s.sumChip, result && s.sumChipResult)}>
      <span className={s.sumValue}>
        {swatch && <span aria-hidden className={cx(s.coverSwatch, swatch)} />}
        {value}
      </span>
      <span className={s.sumLabel}>{label}</span>
    </span>
  );
}

function Workings({ line, quantity }: { line: BasketLine; quantity: number }) {
  const w = line.workings;
  if (!w) return null;
  const f = (n: number) => stockFigure(n, line);
  const packs = line.rule ? line.rule.from : w.packs;
  const sign = (text: string, spoken: string) => (
    <span className={s.sumSign}>
      <span aria-hidden>{text}</span>
      <span className={s.srOnly}>{spoken}</span>
    </span>
  );
  return (
    <>
      <div className={s.sum}>
        <SumChip value={f(w.need)} label={`use to ${weekdayShort(w.needUntil)}`} />
        {sign('−', 'minus')}
        <SumChip value={f(w.onHand)} label={w.onHandGuessed ? 'on hand, a guess' : 'on hand'} swatch={s.coverStock} />
        {w.coming > 0 && (
          <>
            {sign('−', 'minus')}
            <SumChip value={f(w.coming)} label="already ordered" swatch={s.coverArriving} />
          </>
        )}
        {sign('+', 'plus')}
        <SumChip value={f(w.safety)} label="safety" />
        {sign('=', 'equals')}
        <SumChip
          value={w.units === 0 ? 'Nothing' : orderFigure(packs, line)}
          label={w.units === 0 || sameUnits(line) ? 'to order' : `${f(w.units)}, rounded up`}
          swatch={w.units === 0 ? undefined : s.coverOrder}
          result
        />
      </div>
      {line.rule && (
        <p className={s.whyP}>
          Your rule &ldquo;{line.rule.name}&rdquo; adds {orderFigure(line.rule.to - line.rule.from, line)}: {orderFigure(line.rule.to, line)}.
        </p>
      )}
      {quantity !== line.suggested && (
        <p className={s.whyP}>
          Edify suggested {orderFigure(line.suggested, line)}. You have {orderFigure(quantity, line)}.
        </p>
      )}
    </>
  );
}

function readAt(asOf: Date, today: string): string {
  const day = isoDate(asOf);
  return day === today ? `today ${formatTime(asOf)}` : formatShortDate(day);
}

function OnHandDetail({ line, deliveryDate, today, onCount }: { line: BasketLine; deliveryDate: string | null; today: string; onCount?: () => void }) {
  const runsOut = runsOutOn(line, deliveryDate);
  const asOf = new Date(line.stockAsOf);
  return (
    <>
      {line.onHand === null ? (
        <p className={s.whyP}>
          No recent count, so we guessed.{' '}
          {onCount && <button type="button" className={s.inlineLink} onClick={onCount}>Count it now</button>}
        </p>
      ) : (
        <p className={s.whyP}>
          <span className={s.keyFact}>{stockFigure(line.onHand, line)} on hand</span> ·{' '}
          {line.counted ? `counted by ${line.counted.by}` : line.stockSource === 'live' ? 'estimated from the last count and sales' : 'stocktake'},{' '}
          {readAt(asOf, today)}
          {line.stockWeak && '. The last count is old'}.{' '}
          {onCount && (
            <button type="button" className={s.inlineLink} onClick={onCount}>
              {line.counted ? 'Count again' : 'Count it now'}
            </button>
          )}
        </p>
      )}
      {line.forecast.length === 0 && line.incoming.map((d) => (
        <p key={`in-${d.date}`} className={s.whyP}>
          <span className={s.keyFact}>+ {stockFigure(d.quantity, line)} arriving {weekdayShort(d.date)}</span>{' '}
          · from {weekdayShort(d.orderedOn)}&apos;s order
        </p>
      ))}
      {line.arrived && (
        <p className={s.whyP}>
          <span className={s.keyFact}>+ {stockFigure(line.arrived.quantity, line)} arrived</span> · the late delivery came in, so the suggestion went down.
        </p>
      )}
      {line.leftOff && (
        <p className={s.whyP}>
          <span className={s.keyFact}>None arriving {weekdayShort(line.leftOff.date)}</span> · it was taken off{' '}
          {weekdayLong(line.leftOff.orderedOn)}&apos;s order.
        </p>
      )}
      {line.overdue.map((d) => (
        <p key={`late-${d.date}`} className={s.whyP}>
          <span className={s.keyFact}>{stockFigure(d.quantity, line)} due {weekdayShort(d.date)}, not arrived</span>{' '}
          · from {weekdayShort(d.orderedOn)}&apos;s order.{' '}
          <Link href="/receive" className={s.actionLink}>Chase it</Link>
        </p>
      ))}
      {runsOut && deliveryDate && line.forecast.length === 0 && (
        <p className={cx(s.whyP, s.keyText)}>
          Runs out {runsOut === today ? 'today' : weekdayShort(runsOut)} at the forecast rate, before this order arrives {weekdayShort(deliveryDate)}.
        </p>
      )}
    </>
  );
}

function hasStockToAct(line: BasketLine, deliveryDate: string | null): boolean {
  return line.incoming.length > 0 || line.overdue.length > 0 || !!line.leftOff || line.stockWeak || line.onHand === null || !!runsOutOn(line, deliveryDate);
}

function EachDayWhy({
  line,
  deliveryDate,
  today,
  layout,
  quantity,
  onCount,
}: {
  line: BasketLine;
  deliveryDate: string | null;
  today: string;
  layout: Layout;
  quantity: number;
  onCount?: () => void;
}) {
  const ordered = line.lastUse.length > 0;
  const stock = !line.addedByYou || hasStockToAct(line, deliveryDate);
  const alone = layout === 'columns' && stock !== ordered;
  return (
    <div className={s.eachDay}>
      {(line.workings || line.forecast.length > 0) && (
        <WhyBox title={line.workings ? `How we got to ${orderFigure(line.suggested, line)}` : 'Expected use each day'}>
          {line.forecast.length > 0 && (
            <CoverChart line={line} deliveryDate={deliveryDate} today={today} layout={layout} quantity={quantity} />
          )}
          <Workings line={line} quantity={quantity} />
        </WhyBox>
      )}
      <div className={cx(s.whyPair, layout === 'columns' && !alone && s.whyPairTwo)}>
        {stock && (
          <WhyBox title="Stock">
            <OnHandDetail line={line} deliveryDate={deliveryDate} today={today} onCount={onCount} />
          </WhyBox>
        )}
        {ordered && (
          <WhyBox title={`Used, last 3 ${weekdayLong(today)}s`}>
            <UsedRows line={line} across={alone} />
          </WhyBox>
        )}
      </div>
    </div>
  );
}

export default function LineWhy({
  id,
  line,
  order,
  quantity,
  today,
  moved,
  onCount,
}: {
  id: string;
  line: BasketLine;
  order: BasketOrder & { deliveryDate: string | null };
  quantity: number;
  today: string;
  moved?: SinceLastLooked & { since: Date };
  onCount?: () => void;
}) {
  const [showDays, setShowDays] = useState(false);
  const usual = usualOrder(line);

  const notes: ReactNode[] = [];
  if (line.rule) {
    notes.push(<>Rule &ldquo;{line.rule.name}&rdquo; set by {line.rule.setBy}.</>);
  }
  if (line.forMinimum) {
    notes.push(<>Added to reach {order.supplierName}&apos;s {formatMoney(order.minimum, order.currency)} minimum.</>);
  }
  if (line.priceUp) {
    const before = line.unitPrice / (1 + line.priceUp / 100);
    notes.push(<>Price up {line.priceUp}% since your last order, from {formatMoney(before, order.currency)} to {formatMoney(line.unitPrice, order.currency)}.</>);
  }
  if (usual && !line.forMinimum && quantity >= usual * 3) {
    notes.push(<>That&apos;s {trimNumber(quantity / usual)} times your usual order of {orderFigure(Math.round(usual), line)}. Check it before the order closes.</>);
  }
  if (line.lastChangedBy) notes.push(<>Last changed by {line.lastChangedBy}.</>);

  return (
    <div id={id} className={s.why}>
      {moved && (
        <p className={cx(s.whyNote, s.moved)}>
          {moved.to > moved.from ? <ArrowUp size={12} aria-hidden /> : <ArrowDown size={12} aria-hidden />}
          {`Edify moved this from ${orderFigure(moved.from, line)} to ${orderFigure(moved.to, line)} since the save at ${formatTime(moved.since)}: ${moved.why}.`}
        </p>
      )}
      <div className={s.desktopWhy}>
        <EachDayWhy line={line} deliveryDate={order.deliveryDate} today={today} layout="columns" quantity={quantity} onCount={onCount} />
      </div>

      <div className={s.mobileWhy}>
        <div className={s.glance}>
          <div className={s.glanceBox}>
            <div className={s.glanceLabel}>On hand</div>
            <div className={s.glanceValue}>{line.onHand === null ? 'Not known' : packFigure(line.onHand, line)}</div>
          </div>
          <div className={s.glanceBox}>
            <div className={s.glanceLabel}>Need</div>
            <div className={s.glanceValue}>{line.workings ? packFigure(line.workings.need, line) : line.forecast.length ? packFigure(needOverWindow(line), line) : 'Not known'}</div>
          </div>
          <div className={s.glanceBox}>
            <div className={s.glanceLabel}>Used, last 3 {weekdayShort(today)}</div>
            <div className={s.glanceValue}>{lastUseText(line)}</div>
          </div>
        </div>
        {showDays && <EachDayWhy line={line} deliveryDate={order.deliveryDate} today={today} layout="rows" quantity={quantity} onCount={onCount} />}
        <div>
          <button type="button" className={s.textLink} onClick={() => setShowDays((v) => !v)} aria-expanded={showDays}>
            {showDays ? 'Hide each day' : 'See each day'}
          </button>
        </div>
      </div>

      {notes.map((note, index) => (
        <p key={index} className={s.whyNote}>{note}</p>
      ))}
    </div>
  );
}
