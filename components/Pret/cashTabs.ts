import type { AreaRouteTab } from '@/components/TopBar/AreaTopBar';
import type { CashAudience } from './cashOperators';

/** Pages opened from Today's cards. They have no tab of their own, so Today stays lit. */
const FROM_TODAY = ['/cash/count', '/cash/close', '/cash/end-of-day', '/cash/collection', '/cash/change', '/cash/charity', '/cash/movements', '/cash/paid-outs'];

const T = {
  today: { id: 'today', label: 'Today', href: '/cash/today', also: FROM_TODAY },
  activity: { id: 'activity', label: 'Till activity', href: '/cash/activity' },
  statement: { id: 'statement', label: 'Statement', href: '/cash/statement' },
  history: { id: 'history', label: 'History', href: '/cash/history' },
  setup: { id: 'setup', label: 'Set-up', href: '/cash/setup' },
} satisfies Record<string, AreaRouteTab & { also?: string[] }>;

export const CASH_TABS: Record<CashAudience, AreaRouteTab[]> = {
  pret: [T.today, T.activity, T.history, T.setup],
  pub: [T.today, T.activity, T.statement, T.history, T.setup],
  dunkin: [T.today, T.history, T.setup],
  turtle: [T.today, T.activity, T.history, T.setup],
};
