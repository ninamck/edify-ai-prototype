'use client';

import { useRef, useState } from 'react';
import { CalendarClock, ChevronDown, Clock, Info, RefreshCw, TriangleAlert } from 'lucide-react';
import { freshnessWarning } from '@/components/Stock/live/LiveParts';
import s from './basket.module.css';
import LastSent, { LastSentPanel, useClosedToday } from './LastSent';
import OrderingDemoPanel from './OrderingDemoPanel';
import { Badge, Button, cx, useDismiss } from './ui';
import {
  addDays, closesIn, cutOffUrgency, formatCutOffLabel, formatMoney, formatMoneyRounded, formatShortDate, formatSignedPercent,
  formatTime, isoDate, parseIsoDate, relativeDayName,
} from './format';
import { deliveryOptions } from './fixtures';
import { ProductSearch } from './ProductSearch';
import SupplierCard from './SupplierCard';
import SendPanel from './SendPanel';
import { SIDES, SIDE_LABEL, sideOf, type SideView } from './side';
import type { ActiveOrder, BasketState } from './useBasket';
import type { ForecastTile } from './types';

function BetaBadge() {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" className={s.beta} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        beta
      </button>
      {open && (
        <div className={s.popover} role="dialog" aria-label="About predictive ordering">
          <p className={s.popoverTitle}>Predictive ordering is in beta</p>
          <p className={s.popoverBody}>Suggestions cover the products this site orders most. Anything else, add it yourself.</p>
        </div>
      )}
    </div>
  );
}

function FirstCutOff({ orders: all, now }: { orders: ActiveOrder[]; now: Date }) {
  const orders = all.filter((o) => !o.addOnFor);
  const passed = orders.find((o) => o.cutOffAt && cutOffUrgency(o.cutOffAt, now) === 'passed');
  if (passed) {
    return (
      <div className={s.cutOffLine}>
        <Badge tone="warn"><TriangleAlert size={12} aria-hidden /> {passed.supplierName} order closed</Badge>
      </div>
    );
  }
  const upcoming = orders
    .filter((o): o is ActiveOrder & { cutOffAt: Date } => !!o.cutOffAt)
    .sort((a, b) => a.cutOffAt.getTime() - b.cutOffAt.getTime())[0];
  if (!upcoming) return null;
  const closes = closesIn(upcoming.cutOffAt, now);
  const lines = `${upcoming.activeLines.length} ${upcoming.activeLines.length === 1 ? 'line' : 'lines'}`;
  const later = orders.filter((o) => o !== upcoming && o.cutOffAt && isoDate(o.cutOffAt) === isoDate(now)).length;
  const text = [
    `${upcoming.supplierName} order closes ${formatCutOffLabel(upcoming.cutOffAt, now)}`,
    isoDate(upcoming.cutOffAt) === isoDate(now) && closes && `in ${closes}`,
    lines,
    later > 0 && `${later} more due today`,
  ].filter(Boolean).join(' · ');
  return (
    <div className={s.cutOffLine}>
      {cutOffUrgency(upcoming.cutOffAt, now) === 'urgent' ? (
        <Badge tone="warn"><Clock size={12} aria-hidden /> {text}</Badge>
      ) : (
        <><Clock size={13} aria-hidden /> {text}</>
      )}
    </div>
  );
}

/** One line in the header; each moved line carries its own marker. */
function SinceLastLooked({ basket }: { basket: BasketState }) {
  const { resumedFrom, sinceLastLooked } = basket;
  if (!resumedFrom || sinceLastLooked.length === 0) return null;
  const who = resumedFrom.savedBy === basket.personName ? 'you' : resumedFrom.savedBy.split(' ')[0];
  const n = sinceLastLooked.length;
  return (
    <span className={s.moved} role="status">
      <RefreshCw size={12} aria-hidden />
      {`Edify updated ${n} ${n === 1 ? 'line' : 'lines'} since ${who} saved at ${formatTime(new Date(resumedFrom.savedAt))}, marked in blue`}
    </span>
  );
}

/** How Edify worked the orders out and the order that already went: there if you want it, out of the way when you don't. */
function AboutOrders({ basket, now }: { basket: BasketState; now: Date }) {
  const { fixtures, resumedFrom } = basket;
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  return (
    <div ref={ref} style={{ position: 'relative', display: 'flex' }}>
      <button type="button" className={s.aboutToggle} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <Info size={13} aria-hidden /> About these orders <ChevronDown size={13} aria-hidden />
      </button>
      {open && (
        <div className={cx(s.popover, s.aboutPanel)} role="dialog" aria-label="About these orders">
          <div className={s.aboutSection}>
            <h3 className={s.aboutTitle}>How Edify worked them out</h3>
            <p className={s.lastSentMeta}>
              {`From live stock at ${fixtures.stockAt} and ${fixtures.forecastSource}.`}
              {resumedFrom && ` ${resumedFrom.savedBy === basket.personName ? 'Your' : `${resumedFrom.savedBy.split(' ')[0]}'s`} changes from ${formatTime(new Date(resumedFrom.savedAt))} are kept.`}
            </p>
          </div>
          <LastSentPanel siteId={basket.siteId} today={fixtures.today} now={now} />
        </div>
      )}
    </div>
  );
}

function BasketHeader({ basket, now }: { basket: BasketState; now: Date }) {
  const { fixtures } = basket;
  const predicted = fixtures.orders.length > 0;
  const today = parseIsoDate(fixtures.today);
  const weekday = today.toLocaleDateString('en-GB', { weekday: 'short' });
  const mains = basket.ordersWithLines.filter((o) => !o.addOnFor);
  const delivery = mains.length === 1 ? mains[0].deliveryDate : undefined;
  return (
    <header className={s.header}>
      <div className={s.headerMain}>
        <div className={s.dateTile} aria-hidden>
          <span className={s.dateTileDay}>{weekday}</span>
          <span className={s.dateTileNum}>{today.getDate()}</span>
        </div>
        <div style={{ minWidth: 0 }}>
          <div className={s.titleRow}>
            <h1 className={s.title}>
              {delivery ? `${formatShortDate(delivery)}'s order` : (
                <>
                  {mains.length > 1 ? 'Your orders' : 'Your order'}
                  <span className={s.titleDate}> for {formatShortDate(fixtures.today)}</span>
                </>
              )}
            </h1>
            {predicted && <BetaBadge />}
            <CoEditing basket={basket} />
          </div>
          <div className={s.headerMetaRow}>
            <FirstCutOff orders={basket.ordersWithLines} now={now} />
            {predicted && <AboutOrders basket={basket} now={now} />}
            <SinceLastLooked basket={basket} />
          </div>
        </div>
      </div>
    </header>
  );
}

/** Each day an order covers, from its delivery until the supplier's next delivery, with what to say on the tile. */
function coveredDays(basket: BasketState): Map<string, string> {
  const { fixtures } = basket;
  const days = new Map<string, string>();
  for (const order of basket.visibleOrders) {
    if (order.addOnFor || !order.deliveryDate || order.lines.length === 0) continue;
    const supplier = fixtures.suppliers.find((sup) => sup.id === order.supplierId);
    if (!supplier) continue;
    const next = deliveryOptions(supplier, fixtures.today, 14).find((o) => o.date > order.deliveryDate!)?.date;
    if (!next) continue;
    for (let date = order.deliveryDate; date < next; date = addDays(date, 1)) {
      days.set(date, date === order.deliveryDate ? `${order.supplierName} delivery` : `Covered by ${order.supplierName}`);
    }
    // Demo only: the Pret story shows a second BFL delivery on the Friday. The order data doesn't model it.
    let friday = addDays(order.deliveryDate, 1);
    while (parseIsoDate(friday).getDay() !== 5) friday = addDays(friday, 1);
    days.set(friday, `${order.supplierName} delivery`);
  }
  return days;
}

function SalesForecastStrip({ tiles, today, covered }: { tiles: ForecastTile[]; today: string; covered: Map<string, string> }) {
  return (
    <ul className={s.strip} aria-label="Sales forecast">
      {tiles.map((tile) => {
        const label = relativeDayName(tile.date, today);
        const cover = covered.get(tile.date);
        return (
          <li key={tile.date} className={s.tile}>
            <div className={s.tileLabel}>{label}</div>
            <div className={s.tileAmount}>{tile.amount === null ? 'No forecast' : formatMoneyRounded(tile.amount)}</div>
            <div className={s.tileChange}>
              {tile.stale
                ? 'May be out of date'
                : tile.change !== null && `${formatSignedPercent(tile.change)} vs last ${parseIsoDate(tile.date).toLocaleDateString('en-GB', { weekday: 'short' })}`}
            </div>
            {cover && <div className={s.tileCover}>{cover}</div>}
          </li>
        );
      })}
    </ul>
  );
}

function ManualSuppliers({ basket }: { basket: BasketState }) {
  const [browsing, setBrowsing] = useState<string | null>(null);
  const { fixtures } = basket;
  const others = fixtures.suppliers.filter((sup) => !basket.visibleOrders.some((o) => o.supplierId === sup.id && !o.addOnFor));
  const supplier = others.find((sup) => sup.id === browsing);
  if (others.length === 0) return null;
  return (
    <section className={s.card} aria-labelledby="your-suppliers">
      <div style={{ padding: '14px 14px 0' }}>
        <h2 id="your-suppliers" className={s.sectionTitle}>Order from another supplier</h2>
      </div>
      <table className={s.table}>
        <thead>
          <tr>
            <th scope="col">Supplier</th>
            <th scope="col" className={s.categoriesCol}>Categories</th>
            <th scope="col"><span className={s.srOnly}>Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {others.map((sup) => (
            <tr key={sup.id}>
              <td className={s.supplierName}>{sup.name}</td>
              <td className={s.categoriesCol}>
                <span style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 4 }}>
                  {sup.categories.map((c) => <Badge key={c}>{c}</Badge>)}
                </span>
              </td>
              <td className={s.right}>
                <Button size="sm" onClick={() => setBrowsing(browsing === sup.id ? null : sup.id)} aria-expanded={browsing === sup.id}>
                  View products
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {supplier && (
        <div className={s.cardSearch}>
          <ProductSearch
            title={`${supplier.name} products`}
            placeholder={`Search ${supplier.name}'s products`}
            products={fixtures.catalogue.filter((p) => p.supplierId === supplier.id)}
            suppliers={fixtures.suppliers}
            inBasket={basket.inBasket}
            onAdd={basket.addProduct}
            onClose={() => setBrowsing(null)}
            showAllWhenEmpty
          />
        </div>
      )}
    </section>
  );
}

/** One order to the supplier; the switch only changes which lines each side works through. */
function SideSwitch({ orders, side, onSide }: { orders: ActiveOrder[]; side: SideView; onSide: (next: SideView) => void }) {
  const lines = orders.filter((o) => o.lines.some((l) => sideOf(l.productId))).flatMap((o) => o.activeLines);
  if (lines.length === 0) return null;
  const count = (which: SideView) => (which === 'all' ? lines.length : lines.filter((l) => (sideOf(l.productId) ?? 'back') === which).length);
  const options: { id: SideView; label: string }[] = [{ id: 'all', label: 'Everything' }, ...SIDES.map((id) => ({ id, label: SIDE_LABEL[id] }))];
  return (
    <div className={s.tabs} role="group" aria-label="Show lines for">
      {options.map((o) => (
        <button key={o.id} type="button" className={cx(s.tab, s.sideTab, side === o.id && s.tabActive)} aria-pressed={side === o.id} onClick={() => onSide(o.id)}>
          {o.label} <span className={s.tabCount}>{count(o.id)}</span>
        </button>
      ))}
    </div>
  );
}

function CoEditing({ basket }: { basket: BasketState }) {
  if (basket.coEditors.length === 0) return null;
  return (
    <>
      {basket.coEditors.map((e) => (
        <span key={e.name} className={s.presence} role="status">
          <span className={s.presenceAvatar} aria-hidden>{e.name.split(' ').map((p) => p[0]).join('')}</span>
          {e.name} is in this order too
        </span>
      ))}
    </>
  );
}

export default function BasketView({ basket, now }: { basket: BasketState; now: Date }) {
  const { fixtures, visibleOrders, ordersWithLines, basketTotal } = basket;
  const searchRef = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState<SideView>('all');
  const demand = fixtures.demandChange;
  const covered = coveredDays(basket);
  const cards = visibleOrders.filter((o) => o.lines.length > 0 || basket.cleared.has(o.id));
  const stockWarning = freshnessWarning(basket.stockFresh);
  const main = ordersWithLines.find((o) => !o.addOnFor && o.cutOffAt && cutOffUrgency(o.cutOffAt, now) !== 'passed');
  const goesAt = main?.cutOffAt ? formatCutOffLabel(main.cutOffAt, now) : null;
  const closedToday = useClosedToday(basket.siteId, fixtures.today, now);
  const [lookNow, setLookNow] = useState(false);
  const resting = !!closedToday && !!main && !lookNow;

  const continueShopping = () => {
    const input = searchRef.current?.querySelector('input');
    const scroller = searchRef.current?.closest<HTMLElement>(`.${s.scroll}`);
    if (!input || !scroller) return;
    // scrollIntoView also scrolls the layout's clipped wrapper, which lifts the bottom bar off the screen edge.
    const offset = input.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    scroller.scrollTo({ top: scroller.scrollTop + offset - scroller.clientHeight / 2, behavior: 'smooth' });
    input.focus({ preventScroll: true });
  };

  return (
    <>
      <div className={s.scroll}>
        <div className={s.page}>
          <BasketHeader basket={basket} now={now} />
          <div className={s.grid}>
            <div className={s.stack}>
              {stockWarning && (
                <p className={cx(s.note, s.noteWarn)} role="status">
                  <TriangleAlert size={16} aria-hidden />
                  <span>
                    <strong>{stockWarning.title}</strong>
                    {` ${stockWarning.body} ${basket.stockFresh.tills === 'stopped'
                      ? 'Edify may suggest too little. Count the lines that matter before the order closes.'
                      : 'Suggestions may run a little low until then.'}`}
                  </span>
                </p>
              )}
              <LastSent siteId={basket.siteId} today={fixtures.today} now={now} />
              {resting ? (
                <>
                  <section className={s.card} aria-labelledby="done-for-today">
                    <div className={s.restCard}>
                      <div>
                        <h2 id="done-for-today" className={s.sectionTitle}>Done for today</h2>
                        <p className={s.restLead}>Nothing to do tonight.</p>
                      </div>
                      <dl className={s.restFacts}>
                        <dt>Next order</dt>
                        <dd>{formatShortDate(main.deliveryDate!)}</dd>
                        <dt>Edify updates it</dt>
                        <dd>Tomorrow morning, with the latest sales and counts</dd>
                        {goesAt && (
                          <>
                            <dt>Closes</dt>
                            <dd>{goesAt}. Lines nobody changes take Edify&apos;s latest figure.</dd>
                          </>
                        )}
                        <dt>Frozen lines</dt>
                        <dd>Can still go on {formatShortDate(closedToday.deliveryDate)}&apos;s delivery</dd>
                      </dl>
                      <div className={s.restAction}>
                        <span className={s.restBody}>Know something for {formatShortDate(main.deliveryDate!)}, like a catering order?</span>
                        <Button onClick={() => setLookNow(true)}>Look at it now</Button>
                      </div>
                    </div>
                  </section>
                  {cards.filter((o) => o.addOnFor).map((order) => (
                    <SupplierCard key={order.id} order={order} basket={basket} now={now} side={side} />
                  ))}
                </>
              ) : (
              <>
              <SalesForecastStrip tiles={fixtures.forecast} today={fixtures.today} covered={covered} />
              {demand && covered.has(demand.date) && (
                <p className={s.note}>
                  <CalendarClock size={16} aria-hidden />
                  <span>
                    Your orders allow for {demand.name} on {formatShortDate(demand.date)}, {demand.percent}% of a normal day.
                  </span>
                </p>
              )}

              <SideSwitch orders={cards} side={side} onSide={setSide} />
              {cards.map((order) => (
                <SupplierCard key={order.id} order={order} basket={basket} now={now} side={side} />
              ))}

              <div ref={searchRef}>
                <ProductSearch
                  title="Add to your order"
                  placeholder="Search every supplier's products"
                  label="Search every supplier's products. Each product goes on its supplier's order."
                  products={fixtures.catalogue}
                  suppliers={fixtures.suppliers}
                  inBasket={basket.inBasket}
                  onAdd={basket.addProduct}
                />
              </div>

              <ManualSuppliers basket={basket} />
              </>
              )}
            </div>
            <OrderingDemoPanel basket={basket} />
            {!resting && (
              <SendPanel
                orders={ordersWithLines}
                total={basketTotal}
                quantities={basket.quantities}
                note={goesAt ? `Nobody needs to send it. Edify takes the order as it stands at ${goesAt}: lines someone changed keep that figure, every other line takes Edify's latest.` : undefined}
              />
            )}
          </div>
        </div>
      </div>

      {!resting && <div className={s.actionBar}>
        <div className={s.barInner}>
          {basket.clashes.length > 0 ? (
            <span className={s.barNote} role="status">
              Choose which figure goes on {basket.clashes.length} {basket.clashes.length === 1 ? 'line' : 'lines'} before the order closes
            </span>
          ) : basket.missingReasons.length > 0 && (
            <span className={s.barNote} role="status">
              {basket.missingReasons.length} {basket.missingReasons.length === 1 ? 'line needs' : 'lines need'} a reason before the order closes
            </span>
          )}
          <div className={s.barRight}>
            <span className={s.savedNote} role="status">
              {basket.savedDraft
                ? `Saved ${formatTime(new Date(basket.savedDraft.savedAt))}${basket.savedDraft.savedBy === basket.personName ? '' : ` by ${basket.savedDraft.savedBy.split(' ')[0]}`}`
                : 'Changes save automatically'}
              {goesAt && ` · Goes to BFL as it stands at ${goesAt}`}
            </span>
            <Button onClick={continueShopping}>Add a product</Button>
            <span className={s.barTotal}>Total <strong>{formatMoney(basketTotal)}</strong></span>
          </div>
        </div>
      </div>}

    </>
  );
}
