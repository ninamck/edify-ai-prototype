import { rushesAt, toMin, type Rush } from '@/components/Pret/dayplan/planner';
import { shopOf } from '@/components/Pret/tasks/teams';

/**
 * The kitchen TV's six parts of the day. The zones never move: each part
 * only changes how much room each zone gets and what it says. Breakfast
 * and lunch come from the shop's rushes, so the TV and the day plan agree.
 */

export type PartId = 'ready' | 'breakfast' | 'lull' | 'lunch' | 'afternoon' | 'close';
export type Zone = 'make' | 'sales' | 'kitchen' | 'cleaning';
export type ZoneSize = 'hero' | 'normal' | 'compact';

export type TvPart = {
  id: PartId;
  label: string;
  from: number;
  to: number;
  hero: Zone;
  /** True in a rush: cleaning that isn't food safety waits. */
  rush: boolean;
  sizes: Record<Zone, ZoneSize>;
  /** Share of the body width for Make now; the rest is sales over kitchen. */
  makeWidth: number;
  /** Share of the right column for sales; the rest is kitchen. */
  salesHeight: number;
  /** Height of the cleaning strip on the 1080px stage. */
  stripHeight: number;
  rushes: Rush[];
  open: number;
  close: number;
};

const SITE = 'fitzroy-espresso';

type Layout = Pick<TvPart, 'label' | 'hero' | 'rush' | 'sizes' | 'makeWidth' | 'salesHeight' | 'stripHeight'>;

const LAYOUT: Record<PartId, Layout> = {
  ready: {
    label: 'Getting ready',
    hero: 'kitchen',
    rush: false,
    sizes: { make: 'compact', sales: 'normal', kitchen: 'hero', cleaning: 'normal' },
    makeWidth: 0.34,
    salesHeight: 0.42,
    stripHeight: 150,
  },
  breakfast: {
    label: 'Breakfast rush',
    hero: 'make',
    rush: true,
    sizes: { make: 'hero', sales: 'normal', kitchen: 'compact', cleaning: 'compact' },
    makeWidth: 0.6,
    salesHeight: 0.56,
    stripHeight: 110,
  },
  lull: {
    label: 'Clean and prep for lunch',
    hero: 'cleaning',
    rush: false,
    sizes: { make: 'normal', sales: 'compact', kitchen: 'compact', cleaning: 'hero' },
    makeWidth: 0.5,
    salesHeight: 0.5,
    stripHeight: 330,
  },
  lunch: {
    label: 'Lunch rush',
    hero: 'make',
    rush: true,
    sizes: { make: 'hero', sales: 'normal', kitchen: 'compact', cleaning: 'compact' },
    makeWidth: 0.64,
    salesHeight: 0.64,
    stripHeight: 110,
  },
  afternoon: {
    label: 'Afternoon',
    hero: 'sales',
    rush: false,
    sizes: { make: 'compact', sales: 'hero', kitchen: 'compact', cleaning: 'normal' },
    makeWidth: 0.3,
    salesHeight: 0.7,
    stripHeight: 150,
  },
  close: {
    label: 'Closing down',
    hero: 'cleaning',
    rush: false,
    sizes: { make: 'compact', sales: 'normal', kitchen: 'compact', cleaning: 'hero' },
    makeWidth: 0.3,
    salesHeight: 0.6,
    stripHeight: 380,
  },
};

export const PART_ORDER: PartId[] = ['ready', 'breakfast', 'lull', 'lunch', 'afternoon', 'close'];

export function partsFor(siteId: string = SITE): TvPart[] {
  const rushes = rushesAt(siteId);
  const shop = shopOf(siteId);
  const open = toMin(shop?.open ?? '06:30');
  const close = toMin(shop?.close ?? '19:00');
  const breakfast = rushes[0] ?? { label: 'Breakfast rush', from: 7 * 60 + 30, to: 9 * 60 + 30 };
  const lunch = rushes[1] ?? { label: 'Lunch rush', from: 12 * 60, to: 14 * 60 };
  const bounds: Record<PartId, [number, number]> = {
    ready: [4 * 60, breakfast.from],
    breakfast: [breakfast.from, breakfast.to],
    lull: [breakfast.to, lunch.from - 30],
    lunch: [lunch.from - 30, lunch.to],
    afternoon: [lunch.to, 16 * 60 + 30],
    close: [16 * 60 + 30, close + 60],
  };
  return PART_ORDER.map(id => ({ id, ...LAYOUT[id], from: bounds[id][0], to: bounds[id][1], rushes, open, close }));
}

export function partAt(now: number, siteId: string = SITE): TvPart {
  const parts = partsFor(siteId);
  return parts.find(p => now >= p.from && now < p.to) ?? (now < parts[0].from ? parts[0] : parts[parts.length - 1]);
}
