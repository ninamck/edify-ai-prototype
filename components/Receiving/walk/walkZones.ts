import type { POLine } from '../mockData';
import { tempGroupOf } from '../claims';
import { isFrozen } from '../pret/bflRules';

/**
 * The delivery the way it comes off the cage, not the way it's invoiced.
 * Chilled goes first because it can't wait; packaging last because it can.
 */
export type ZoneId = 'chilled' | 'frozen' | 'produce' | 'bread' | 'drinks' | 'ambient' | 'packaging';

export type Zone = { id: ZoneId; label: string; colour: string; why: string };

export const ZONES: Zone[] = [
  { id: 'chilled', label: 'Chilled', colour: '#1D4ED8', why: 'First, so it goes in the fridge cold.' },
  { id: 'frozen', label: 'Frozen', colour: '#4338CA', why: 'Straight into the freezer.' },
  { id: 'produce', label: 'Fruit and veg', colour: '#15803D', why: 'Check it for bruising and mould.' },
  { id: 'bread', label: 'Bread and bakery', colour: '#B45309', why: 'Check the count and for squashed bags.' },
  { id: 'drinks', label: 'Drinks', colour: '#0E7490', why: 'Check for leaks and crushed cans.' },
  { id: 'ambient', label: 'Snacks and dry', colour: '#7C3AED', why: 'Usually fine. Glance for crushed boxes.' },
  { id: 'packaging', label: 'Packaging', colour: '#475569', why: 'Last. Check the case count.' },
];

export const zoneById = (id: ZoneId) => ZONES.find((z) => z.id === id)!;

const PACKAGING = /\b(bag|pouch|tray|cover|sleeve|box|lid|wrap|packaging|cup|cups|pot|bowl|insert|combi)s?\b/i;
const CHILLED = /cheddar|mayo|halloumi|prosciutto|porchetta|pesto|kimchi|cheesecake|smoothie|kombucha|fruit salad|mac cheese base|chickpea|gherkin|egg|easy greens|pickled|peppers|chefs? special|new ingredient|masala|cranberry sauce/i;
const PRODUCE = /butternut|cucumber|avocado|banana|blueberr|aubergine|cauliflower|basil|chives|parsley|lemon(?! cheesecake)|lime|apple(?! fizz)|tomato|onion|herb/i;
const BREAD = /bread|bloomer|baguette|sourdough|croissant|danish|muffin|brioche|bagel|ciabatta/i;
const SNACKS = /choc|crisps|cookie|\bbar\b|nuts|popcorn|almond|biscuit|moose|fridge cake|espresso beans|cranberries in coats/i;
const DRINKS = /\b(coca-cola|cola|coke|water|fizz|ginger beer|pick me up|juice|alt milk)\b/i;

export function zoneOf(name: string): ZoneId {
  if (isFrozen(name)) return 'frozen';
  if (PACKAGING.test(name)) return 'packaging';
  if (BREAD.test(name)) return 'bread';
  if (DRINKS.test(name)) return 'drinks';
  if (SNACKS.test(name)) return 'ambient';
  if (PRODUCE.test(name)) return 'produce';
  if (tempGroupOf(name)?.id === 'chilled' || CHILLED.test(name)) return 'chilled';
  return 'ambient';
}

/**
 * The name as someone says it: "Bread - Fosters Bloomer" is "Fosters Bloomer",
 * "Crisps - Salt" is "Salt crisps". Years, internal dates and pack notes go.
 */
export function displayName(name: string): string {
  let n = name
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\s+-?\s*\d{4}(\s+\d{2}\s+\d{2})?\b/g, '')
    .replace(/\s+-\s+(\d+\s*(?:ml|g|l))$/i, ' $1')
    .trim();
  const m = n.match(/^([A-Za-z]+(?: [A-Za-z]+)?)\s+-\s+(.+)$/);
  if (m) {
    const kind = m[1].toLowerCase().replace('alt milk', 'milk');
    const rest = m[2];
    if (kind === 'bread' || rest.toLowerCase().includes(kind.split(' ')[0])) n = rest;
    else {
      const size = rest.match(/\s(\d+(?:ml|g|l))$/i);
      n = size ? `${rest.slice(0, size.index)} ${kind} ${size[1]}` : `${rest} ${kind}`;
    }
  }
  return n.replace(/^./, (c) => c.toUpperCase());
}

/**
 * Lines Edify asks about first, so the few likely problems get looked at
 * even when nobody reads the whole zone. History here is demo data; in the
 * product it comes from the shop's own claims and BFL's daily credit file.
 */
const HISTORY: [RegExp, string][] = [
  [/halloumi/i, 'BFL sent it short on 2 of the last 6 deliveries.'],
  [/avocado/i, 'Claimed for bruising last week.'],
  [/fosters bloomer/i, 'Bread went missing on Monday.'],
  [/coca-cola/i, 'A case arrived crushed last Friday.'],
];

export function watchReason(line: POLine, zoneLines: POLine[]): string | null {
  if (/new pack size/i.test(line.name)) return 'New pack size this week. Check what\'s in the case.';
  const hit = HISTORY.find(([re]) => re.test(line.name));
  if (hit) return hit[1];
  const top = [...zoneLines].sort((a, b) => b.price * b.expectedQty - a.price * a.expectedQty)[0];
  if (top?.id === line.id && line.price * line.expectedQty >= 40) return `£${(line.price * line.expectedQty).toFixed(2)}, the most valuable line here.`;
  return null;
}
