'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import s from './basket.module.css';
import { cx } from './ui';
import { formatMoney, formatShortDate, formatTime, isoDate, trimNumber, weekdayLong, weekdayShort } from './format';
import { aboutADay, lastUseText, needOverWindow, orderFigure, recipeFigure, runsOutOn, sameUnits, stockFigure, usualOrder } from './logic';
import type { BasketLine, BasketOrder, UseDay } from './types';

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

function differsFromUsual(day: UseDay): boolean {
  return day.usual > 0 && Math.abs(day.quantity - day.usual) / day.usual >= 0.1;
}

function barClass(day: UseDay, today: string): string {
  if (day.date === today) return cx(s.bar, s.barToday);
  return cx(s.bar, differsFromUsual(day) && s.barChanged);
}

/** "0.6 bags" from stock units. */
function packFigure(line: BasketLine, single: number): string {
  return orderFigure(Math.round((single / line.packSize) * 10) / 10, line);
}

/** "9.6 kg", or nothing when the pack and stock units say the same thing. */
function stockAside(line: BasketLine, single: number): string | null {
  return sameUnits(line) ? null : stockFigure(single, line);
}

function UsualNote({ line, day }: { line: BasketLine; day: UseDay }) {
  if (!differsFromUsual(day)) return null;
  return <span className={s.barUsual}>usually {packFigure(line, day.usual)}</span>;
}

function ForecastDays({ line, today, layout }: { line: BasketLine; today: string; layout: Layout }) {
  const busiest = Math.max(...line.forecast.map((d) => d.quantity));
  const scale = (day: UseDay) => (busiest > 0 ? Math.max(6, (day.quantity / busiest) * 100) : 6);

  if (layout === 'rows') {
    return (
      <ul className={s.dayRows}>
        {line.forecast.map((day) => {
          const aside = stockAside(line, day.quantity);
          return (
            <li key={day.date} className={s.dayRow}>
              <span className={s.barLabel}>{dayLabel(day.date, today)}</span>
              <span aria-hidden className={s.dayRowTrack}>
                <span className={cx(barClass(day, today), s.barRow)} style={{ width: `${scale(day)}%` }} />
              </span>
              <span className={s.dayRowValue}>
                <span className={s.barValue}>{packFigure(line, day.quantity)}</span>
                {aside && ` · ${aside}`}
              </span>
              {differsFromUsual(day) && (
                <span className={s.dayRowUsual}><UsualNote line={line} day={day} /></span>
              )}
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <ul className={s.bars}>
      {line.forecast.map((day) => {
        const aside = stockAside(line, day.quantity);
        return (
          <li key={day.date} className={s.barCol}>
            <span aria-hidden className={s.barArea}>
              <span className={barClass(day, today)} style={{ height: `${scale(day)}%` }} />
            </span>
            <span className={s.barLabel}>{dayLabel(day.date, today)}</span>
            <span className={s.barValue}>{packFigure(line, day.quantity)}</span>
            {aside && <span className={s.barSub}>{aside}</span>}
            <UsualNote line={line} day={day} />
          </li>
        );
      })}
    </ul>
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

function Workings({ line, quantity }: { line: BasketLine; quantity: number }) {
  const w = line.workings;
  if (!w) return null;
  const f = (n: number) => stockFigure(n, line);
  const packs = line.rule ? line.rule.from : w.packs;
  return (
    <>
      <p className={s.whyP}>
        Need until {weekdayLong(w.needUntil)}&apos;s delivery <span className={s.keyFact}>{f(w.need)}</span>, minus{' '}
        {trimNumber(w.onHand)} on hand{w.onHandGuessed ? ' (a guess, no recent count)' : ''}
        {w.coming > 0 ? `, minus ${trimNumber(w.coming)} already coming` : ''}, plus {trimNumber(w.safety)} safety stock.{' '}
        That&apos;s {f(w.units)},{' '}
        {w.units === 0
          ? 'so nothing to order.'
          : sameUnits(line)
            ? `so ${orderFigure(packs, line)}.`
            : `rounded up to ${orderFigure(packs, line)} of ${trimNumber(line.packSize)}.`}
      </p>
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

function ProductionNote({ line }: { line: BasketLine }) {
  if (!line.production) return null;
  const inRecipe = recipeFigure(line.production.quantity, line);
  return (
    <p className={s.whyP}>
      {line.production.where} {line.production.where.endsWith('plan') ? 'uses' : 'use'}{' '}
      <span className={s.keyFact}>{stockFigure(line.production.quantity, line)}</span>
      {inRecipe ? ` (${inRecipe})` : ''}. It&apos;s in the need above.
    </p>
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
      {line.incoming.map((d) => (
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
      {line.overdue.map((d) => (
        <p key={`late-${d.date}`} className={s.whyP}>
          <span className={s.keyFact}>{stockFigure(d.quantity, line)} due {weekdayShort(d.date)}, not arrived</span>{' '}
          · from {weekdayShort(d.orderedOn)}&apos;s order.{' '}
          <Link href="/receive" className={s.actionLink}>Chase it</Link>
        </p>
      ))}
      {runsOut && deliveryDate && (
        <p className={cx(s.whyP, s.keyText)}>
          Runs out {runsOut === today ? 'today' : weekdayShort(runsOut)} at the forecast rate, before this order arrives {weekdayShort(deliveryDate)}.
        </p>
      )}
    </>
  );
}

function hasStockToAct(line: BasketLine, deliveryDate: string | null): boolean {
  return line.incoming.length > 0 || line.overdue.length > 0 || line.stockWeak || line.onHand === null || !!runsOutOn(line, deliveryDate);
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
      {line.workings && (
        <WhyBox title={`How we got to ${orderFigure(line.suggested, line)}`}>
          <Workings line={line} quantity={quantity} />
          <ProductionNote line={line} />
        </WhyBox>
      )}
      {line.forecast.length > 0 && (
        <WhyBox title="Expected use each day">
          <ForecastDays line={line} today={today} layout={layout} />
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
  onCount,
}: {
  id: string;
  line: BasketLine;
  order: BasketOrder & { deliveryDate: string | null };
  quantity: number;
  today: string;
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
    notes.push(<>That&apos;s {trimNumber(quantity / usual)} times your usual order of {orderFigure(Math.round(usual), line)}. Check it before you send.</>);
  }
  if (line.lastChangedBy) notes.push(<>Last changed by {line.lastChangedBy}.</>);

  return (
    <div id={id} className={s.why}>
      <div className={s.desktopWhy}>
        <EachDayWhy line={line} deliveryDate={order.deliveryDate} today={today} layout="columns" quantity={quantity} onCount={onCount} />
      </div>

      <div className={s.mobileWhy}>
        <div className={s.glance}>
          <div className={s.glanceBox}>
            <div className={s.glanceLabel}>On hand</div>
            <div className={s.glanceValue}>{line.onHand === null ? 'Not known' : stockFigure(line.onHand, line)}</div>
          </div>
          <div className={s.glanceBox}>
            <div className={s.glanceLabel}>Need</div>
            <div className={s.glanceValue}>{line.forecast.length ? stockFigure(needOverWindow(line), line) : 'Not known'}</div>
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
