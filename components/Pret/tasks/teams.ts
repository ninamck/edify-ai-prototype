import { SUPPORT_CENTRE } from '@/components/Pret/people';
import type { Where } from '@/components/Pret/rules/catalogue';

/**
 * Who works at each shop and today's shifts, so a task sent to a named person
 * can fall back to the shop when they're not on. Names match the cash team
 * lists and the walkthrough personas. Shifts are the same every day in the demo.
 */

export type TeamMember = {
  name: string;
  role: 'Shop manager' | 'Hub kitchen leader' | 'Shift lead' | 'Team member';
  siteId: string;
  /** "06:00-14:30", or null when they're not on today. */
  shift: string | null;
};

export type TaskShop = { siteId: string; name: string; short: string; type: 'station' | 'airport' | 'high-street'; hub?: boolean; open: string; close: string };

export const TASK_SHOPS: TaskShop[] = [
  { siteId: 'fitzroy-espresso', name: 'Pret Victoria Hub', short: 'Victoria Hub', type: 'high-street', hub: true, open: '06:30', close: '19:00' },
  { siteId: 'fitzroy-kings-cross', name: "Pret King's Cross", short: "King's Cross", type: 'station', open: '05:30', close: '21:00' },
  { siteId: 'fitzroy-heathrow', name: 'Pret Heathrow T5', short: 'Heathrow T5', type: 'airport', open: '04:30', close: '22:00' },
  { siteId: 'fitzroy-islington', name: 'Pret Islington', short: 'Islington', type: 'high-street', open: '07:00', close: '18:00' },
  { siteId: 'fitzroy-gatwick', name: 'Pret Gatwick Hub', short: 'Gatwick Hub', type: 'airport', hub: true, open: '04:00', close: '22:00' },
];

export const TEAM: TeamMember[] = [
  { name: 'Tom Bailey', role: 'Hub kitchen leader', siteId: 'fitzroy-espresso', shift: '05:00-13:30' },
  { name: 'Grace Lin', role: 'Shift lead', siteId: 'fitzroy-espresso', shift: '06:30-15:00' },
  { name: 'Femi Adebayo', role: 'Team member', siteId: 'fitzroy-espresso', shift: '11:00-19:00' },
  { name: 'Priya Shah', role: 'Shop manager', siteId: 'fitzroy-kings-cross', shift: '06:00-14:30' },
  { name: 'Ade Okoro', role: 'Team member', siteId: 'fitzroy-kings-cross', shift: '05:30-13:30' },
  { name: 'Lena Novak', role: 'Shift lead', siteId: 'fitzroy-kings-cross', shift: '13:00-21:00' },
  { name: 'Marta Silva', role: 'Shop manager', siteId: 'fitzroy-heathrow', shift: '13:00-22:00' },
  { name: 'Raj Patel', role: 'Shift lead', siteId: 'fitzroy-heathrow', shift: '04:30-13:00' },
  { name: 'Chloe Dunn', role: 'Team member', siteId: 'fitzroy-heathrow', shift: '12:00-22:00' },
  { name: 'Kofi Mensah', role: 'Team member', siteId: 'fitzroy-heathrow', shift: '04:30-12:30' },
  { name: 'Jo Evans', role: 'Shop manager', siteId: 'fitzroy-islington', shift: '07:00-15:30' },
  { name: 'Casey Park', role: 'Team member', siteId: 'fitzroy-islington', shift: '07:00-13:00' },
  { name: 'Sam Hill', role: 'Team member', siteId: 'fitzroy-islington', shift: '12:00-18:00' },
  { name: 'Dan Kerr', role: 'Hub kitchen leader', siteId: 'fitzroy-gatwick', shift: '04:00-12:30' },
  { name: 'Aisha Rahman', role: 'Shift lead', siteId: 'fitzroy-gatwick', shift: '12:00-22:00' },
  { name: 'Ben Ward', role: 'Team member', siteId: 'fitzroy-gatwick', shift: '04:00-12:00' },
];

/** Index of a day in Pret's Friday-start week: Friday is 0. */
export const weekIndex = (date = new Date()) => (date.getDay() + 2) % 7;

/** Colleagues on the staff room rota who aren't Edify users. Shifts run Friday to Thursday; null is a day off. */
export const ROTA_COLLEAGUES: { name: string; role: 'Team member'; siteId: string; week: (string | null)[] }[] = [
  { name: 'Ola Bankole', role: 'Team member', siteId: 'fitzroy-espresso', week: ['05:30-14:00', '05:30-14:00', null, null, '05:30-14:00', '05:30-14:00', '05:30-14:00'] },
  { name: 'Maya Costa', role: 'Team member', siteId: 'fitzroy-espresso', week: ['06:30-12:30', null, '06:30-15:00', '06:30-15:00', '06:30-15:00', null, '06:30-12:30'] },
  { name: 'Luca Romano', role: 'Team member', siteId: 'fitzroy-espresso', week: ['10:00-18:30', '10:00-18:30', '10:00-18:30', null, null, '10:00-18:30', '10:00-18:30'] },
  { name: 'Hana Sato', role: 'Team member', siteId: 'fitzroy-espresso', week: [null, '07:00-15:30', '07:00-15:30', '07:00-15:30', '07:00-15:30', '07:00-15:30', null] },
  { name: 'Kwame Asante', role: 'Team member', siteId: 'fitzroy-espresso', week: ['13:00-19:30', '13:00-19:30', null, '13:00-19:30', '13:00-19:30', null, '13:00-19:30'] },
];

/** Whether a rule or schedule's "where it applies" reaches a shop, Gatwick included. */
export function reaches(w: Where, siteId: string): boolean {
  const shop = TASK_SHOPS.find(s => s.siteId === siteId);
  if (!shop) return false;
  if (w.kind === 'all') return true;
  if (w.kind === 'shops') return w.ids.includes(siteId);
  return w.types.includes(shop.type) || (!!shop.hub && w.types.includes('hub'));
}

export const MANAGER_ROLES: TeamMember['role'][] = ['Shop manager', 'Hub kitchen leader'];

export function shopOf(siteId: string): TaskShop | undefined {
  return TASK_SHOPS.find(s => s.siteId === siteId);
}

export function shopName(siteId: string): string {
  return shopOf(siteId)?.short ?? siteId;
}

export function teamAt(siteId: string): TeamMember[] {
  return TEAM.filter(m => m.siteId === siteId);
}

/** A task for two people at one shop names both: "Grace Lin and Femi Adebayo". */
export function namesIn(assignee: string): string[] {
  return assignee.split(' and ');
}

export function memberNamed(name: string): TeamMember | undefined {
  return TEAM.find(m => m.name === name);
}

export function firstName(name: string): string {
  return name.split(' ')[0];
}

function minutes(hm: string): number {
  const [h, m] = hm.split(':').map(Number);
  return h * 60 + m;
}

/** Is the person on shift at that time today? */
export function onShiftAt(member: TeamMember, at: Date): boolean {
  if (!member.shift) return false;
  const [start, end] = member.shift.split('-').map(minutes);
  const m = at.getHours() * 60 + at.getMinutes();
  return m >= start && m <= end;
}

/** Why a named task can't go to the person, or null if it can. */
export function fallbackReason(member: TeamMember, due: Date): string | null {
  const today = new Date().toDateString() === due.toDateString();
  if (!member.shift) return `${firstName(member.name)} isn't on shift${today ? ' today' : ' that day'}`;
  if (!onShiftAt(member, due)) return `${firstName(member.name)} isn't on shift at ${due.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
  return null;
}

/** The senders the demo plays: the shop manager for a shop, Leah for the Support Centre. */
export function senderFor(activeSiteId: string): { name: string; label: string } {
  if (activeSiteId === 'all-sites') return { name: SUPPORT_CENTRE.name, label: `${SUPPORT_CENTRE.name}, Support Centre` };
  const manager = teamAt(activeSiteId).find(m => MANAGER_ROLES.includes(m.role));
  return manager ? { name: manager.name, label: `${manager.name}, ${shopName(activeSiteId)}` } : { name: 'Shop manager', label: 'Shop manager' };
}
