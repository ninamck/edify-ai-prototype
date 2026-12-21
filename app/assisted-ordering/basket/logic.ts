import type { BasketLine } from './types';
import { cutOffUrgency, plural, trimNumber, weekdayShort } from './format';

export function orderFigure(quantity: number, line: Pick<BasketLine, 'orderUnit' | 'orderUnitPlural'>): string {
  return `${trimNumber(quantity)} ${quantity === 1 ? line.orderUnit : line.orderUnitPlural}`;
}

const SINGULAR_UNITS: Record<string, string> = {
  tins: 'tin', units: 'unit', bottles: 'bottle', pots: 'pot', loaves: 'loaf', cans: 'can', packs: 'pack',
  tubs: 'tub', cartons: 'carton', bags: 'bag', rolls: 'roll', sleeves: 'sleeve', bars: 'bar', boxes: 'box',
};

export function stockFigure(quantity: number, line: Pick<BasketLine, 'stockUnit'>): string {
  const unit = quantity === 1 ? SINGULAR_UNITS[line.stockUnit] ?? line.stockUnit : line.stockUnit;
  return `${trimNumber(quantity)} ${unit}`;
}

/** A stock quantity in the unit the line is ordered in: 26 bottles in crates of 6 is "4.3 crates". */
export function packFigure(quantity: number, line: Pick<BasketLine, 'orderUnit' | 'orderUnitPlural' | 'packSize'>): string {
  return orderFigure(quantity / line.packSize, line);
}

/** True when the stock unit says the same thing as the order unit, e.g. bottles. */
export function sameUnits(line: Pick<BasketLine, 'packSize' | 'stockUnit' | 'orderUnitPlural'>): boolean {
  return line.packSize === 1 && line.stockUnit === line.orderUnitPlural;
}

/** Average of the past orders that ordered something. */
export function usualOrder(line: BasketLine): number | null {
  const placed = line.lastOrders.filter((o) => o.quantity > 0);
  if (placed.length === 0) return null;
  return placed.reduce((sum, o) => sum + o.quantity, 0) / placed.length;
}

export function stockKnown(line: BasketLine): boolean {
  return line.onHand !== null && !line.stockWeak;
}

/** The day stock hits zero before this order arrives, if it does. */
export function runsOutOn(line: BasketLine, deliveryDate: string | null): string | null {
  if (!stockKnown(line) || !deliveryDate) return null;
  let stock = line.onHand ?? 0;
  for (const day of line.forecast) {
    if (day.date >= deliveryDate) break;
    stock += line.incoming.filter((d) => d.date === day.date).reduce((s, d) => s + d.quantity, 0);
    stock -= day.quantity;
    if (stock < 0) return day.date;
  }
  return null;
}

/** When the user orders less than Edify suggested, the first day the site runs short. */
export function shortFrom(line: BasketLine, quantity: number, deliveryDate: string | null): string | null {
  if (!deliveryDate || quantity >= line.suggested || line.forecast.length === 0) return null;
  let stock = line.onHand ?? 0;
  for (const day of line.forecast) {
    stock += line.incoming.filter((d) => d.date === day.date).reduce((s, d) => s + d.quantity, 0);
    if (day.date === deliveryDate) stock += quantity * line.packSize;
    stock -= day.quantity;
    if (stock < 0 && day.date >= deliveryDate) return day.date;
  }
  return null;
}

export type LineStatus =
  | { kind: 'strong'; text: string }
  | { kind: 'badge'; text: string }
  | { kind: 'quiet'; text: string };

/** One status per line, most important first. */
export function lineStatus(line: BasketLine, quantity: number, deliveryDate: string | null, today: string): LineStatus | null {
  const usual = usualOrder(line);
  if (usual && !line.forMinimum && quantity >= usual * 3) {
    return { kind: 'strong', text: `${trimNumber(quantity / usual)}× usual order` };
  }
  if (line.priceUp) return { kind: 'strong', text: `Price up ${line.priceUp}%` };
  if (line.overdue.length > 0) {
    const missing = line.overdue.reduce((s, d) => s + d.quantity, 0);
    return { kind: 'strong', text: `${packFigure(missing, line)} not arrived` };
  }
  const runsOut = runsOutOn(line, deliveryDate);
  if (runsOut) return { kind: 'badge', text: runsOut === today ? 'Runs out today' : `Runs out ${weekdayShort(runsOut)}` };
  if (!stockKnown(line) && !line.addedByYou) return { kind: 'strong', text: 'Stock unknown' };
  const notable = line.incoming.filter((d) => !d.routine);
  if (notable.length > 0) {
    const next = notable[0];
    return { kind: 'quiet', text: `${packFigure(next.quantity, line)} arriving ${weekdayShort(next.date)}` };
  }
  return null;
}

/** Ask why when the quantity moves by half the suggestion or more. */
export function editDirection(line: BasketLine, quantity: number): 'raised' | 'lowered' | null {
  if (line.addedByYou || line.suggested <= 0) return null;
  const diff = quantity - line.suggested;
  if (Math.abs(diff) < line.suggested * REASON_THRESHOLD) return null;
  return diff > 0 ? 'raised' : 'lowered';
}

export const REASONS = {
  removed: ['Not this time', 'Have stock already', 'Wrong supplier', "Don't need it anymore"],
  raised: ['Busy day or event', 'Need more from now on', 'Stock is lower than it shows', 'Covering waste or breakage'],
  lowered: ['Quiet day', 'Have stock already', 'Need less from now on'],
} as const;

export const REASON_PROMPTS = {
  removed: 'Why remove it?',
  raised: 'Why more? Choose any that apply.',
  lowered: 'Why less? Choose any that apply.',
} as const;

export function needOverWindow(line: BasketLine): number {
  return line.forecast
    .filter((day) => !line.needUntil || day.date < line.needUntil)
    .reduce((sum, day) => sum + day.quantity, 0);
}

export function lastOrdersText(line: BasketLine): string {
  if (line.lastOrders.every((o) => o.quantity === 0)) return 'None';
  return line.lastOrders.map((o) => trimNumber(o.quantity)).join(' · ');
}

/** Lines that can't go on a delivery whose cut-off has passed. Frozen lines still can. */
export function freshPastCutOff(order: { cutOffAt: Date | null; activeLines: BasketLine[] }, now: Date): BasketLine[] {
  if (!order.cutOffAt || cutOffUrgency(order.cutOffAt, now) !== 'passed') return [];
  return order.activeLines.filter((l) => !l.frozen);
}

export function linesLabel(count: number): string {
  return `${count} ${plural(count, 'line', 'lines')}`;
}

const PACK_NAME: Record<string, string> = { case: 'Case', tray: 'Tray', pack: 'Pack', crate: 'Crate', box: 'Box', bag: 'Bag', tub: 'Tub', bottle: 'Bottle' };

/** "Tray of 8 loaves", or just "Bottle" when the pack is one stock unit. */
export function packContents(line: Pick<BasketLine, 'orderUnit' | 'packSize' | 'stockUnit' | 'orderUnitPlural'>): string {
  const name = PACK_NAME[line.orderUnit] ?? line.orderUnit[0].toUpperCase() + line.orderUnit.slice(1);
  if (sameUnits(line)) return name;
  return `${name} of ${trimNumber(line.packSize)} ${line.packSize === 1 ? SINGULAR_UNITS[line.stockUnit] ?? line.stockUnit : line.stockUnit}`;
}

/** "1.2 · 1.2 · 1" for the last three same weekdays, in the unit the line is ordered in. */
export function lastUseText(line: BasketLine): string {
  if (line.lastUse.length === 0) return 'None';
  return line.lastUse.map((u) => trimNumber(u.quantity / line.packSize)).join(' · ');
}

/** "About 14 a day" */
export function aboutADay(line: BasketLine): string | null {
  if (!line.dailyAverage) return null;
  const n = line.dailyAverage < 2 ? trimNumber(line.dailyAverage) : String(Math.round(line.dailyAverage));
  return `About ${stockFigure(Number(n), line)} a day`;
}

/** "160 slices" when a loaf is used as 16 slices. */
export function recipeFigure(quantity: number, line: BasketLine): string | null {
  if (!line.recipeUnit || !line.recipePerCount) return null;
  return `${Math.round(quantity * line.recipePerCount).toLocaleString('en-GB')} ${line.recipeUnit}${quantity * line.recipePerCount === 1 ? '' : 's'}`;
}

/** Reasons are required once a change crosses this share of Edify's suggestion. */
export const REASON_THRESHOLD = 0.5;

export function needsReason(line: BasketLine, quantity: number, picked: { picked: string[]; other?: string } | undefined): boolean {
  if (!editDirection(line, quantity)) return false;
  return !picked || (picked.picked.length === 0 && !picked.other);
}
