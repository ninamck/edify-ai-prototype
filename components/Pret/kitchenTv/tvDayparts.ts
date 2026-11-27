import { rushesAt, toMin, type Rush } from '@/components/Pret/dayplan/planner';
import { shopOf } from '@/components/Pret/tasks/teams';

/**
 * The six phases on the header timeline. Start times come from the shop's
 * production schedule and rushes, so the TV and the day plan agree.
 */

export type PhaseId = 'morning' | 'breakfast' | 'build' | 'peak' | 'afternoon' | 'close';
export type TileId = 'run' | 'sales' | 'pace' | 'duties' | 'onDemand';

export type TvPhase = {
  id: PhaseId;
  label: string;
  from: number;
  to: number;
  /** True in a rush: duties that aren't food safety wait for it to end. */
  rush: boolean;
};

export type TvDay = { phases: TvPhase[]; rushes: Rush[]; open: number; close: number; firstRun: number };

const SITE = 'fitzroy-espresso';

/**
 * Which tile is tall in the steady layout. Only lunch peak is designed;
 * the others are an open question, so they all keep the lunch peak layout.
 */
export const TALL_TILE: Record<PhaseId, TileId> = {
  morning: 'run',
  breakfast: 'run',
  build: 'run',
  peak: 'run',
  afternoon: 'run',
  close: 'run',
};

const LABEL: Record<PhaseId, string> = {
  morning: 'Morning run',
  breakfast: 'Breakfast',
  build: 'Lunch build',
  peak: 'Lunch peak',
  afternoon: 'Afternoon',
  close: 'Close',
};

export const PHASE_ORDER: PhaseId[] = ['morning', 'breakfast', 'build', 'peak', 'afternoon', 'close'];

export function dayFor(firstRun: number, siteId: string = SITE): TvDay {
  const rushes = rushesAt(siteId);
  const shop = shopOf(siteId);
  const open = toMin(shop?.open ?? '06:30');
  const close = toMin(shop?.close ?? '19:00');
  const breakfast = rushes[0] ?? { label: 'Breakfast rush', from: 7 * 60, to: 10 * 60 };
  const lunch = rushes[1] ?? { label: 'Lunch rush', from: 12 * 60, to: 14 * 60 + 30 };
  const starts: Record<PhaseId, number> = {
    morning: firstRun,
    breakfast: breakfast.from,
    build: breakfast.to,
    peak: lunch.from,
    afternoon: lunch.to,
    close: close - 120,
  };
  const end = close + 60;
  const phases = PHASE_ORDER.map((id, i) => ({
    id,
    label: LABEL[id],
    from: starts[id],
    to: i < PHASE_ORDER.length - 1 ? starts[PHASE_ORDER[i + 1]] : end,
    rush: id === 'breakfast' || id === 'peak',
  }));
  return { phases, rushes, open, close, firstRun };
}

export function phaseAt(day: TvDay, now: number): TvPhase | null {
  if (now < day.phases[0].from) return null;
  return day.phases.find(p => now >= p.from && now < p.to) ?? day.phases[day.phases.length - 1];
}

/** Where now sits on the timeline, 0 to 1. Each phase gets an equal sixth, as the labels do. */
export function timelinePosition(day: TvDay, now: number): number {
  const ps = day.phases;
  if (now <= ps[0].from) return 0;
  if (now >= ps[ps.length - 1].to) return 1;
  const i = ps.findIndex(p => now >= p.from && now < p.to);
  const p = ps[i];
  return (i + (now - p.from) / (p.to - p.from)) / ps.length;
}
