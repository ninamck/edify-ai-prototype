import type { AreaRouteTab } from '@/components/TopBar/AreaTopBar';
import type { CashAudience } from './cashOperators';

const T = {
  today: { id: 'today', label: 'Today', href: '/cash/today' },
  movements: { id: 'movements', label: 'Cash in and out', href: '/cash/movements' },
  collection: { id: 'collection', label: 'Collection', href: '/cash/collection' },
  paidOuts: { id: 'paid-outs', label: 'Paid outs', href: '/cash/paid-outs' },
  change: { id: 'change', label: 'Order change', href: '/cash/change' },
  pretChange: { id: 'change', label: 'Change', href: '/cash/change' },
  activity: { id: 'activity', label: 'Till activity', href: '/cash/activity' },
  statement: { id: 'statement', label: 'Statement', href: '/cash/statement' },
  history: { id: 'history', label: 'History', href: '/cash/history' },
  endOfDay: { id: 'end-of-day', label: 'End of day', href: '/cash/end-of-day' },
  deposit: { id: 'collection', label: 'Bank deposit', href: '/cash/collection' },
  overview: { id: 'overview', label: 'All shops', href: '/cash/overview' },
  audit: { id: 'audit', label: 'Cash audit', href: '/cash/audit' },
  bankMatching: { id: 'bank-matching', label: 'Bank matching', href: '/cash/bank-matching' },
  setup: { id: 'setup', label: 'Set-up', href: '/cash/setup' },
} satisfies Record<string, AreaRouteTab>;

export const CASH_TABS: Record<CashAudience, AreaRouteTab[]> = {
  pret: [T.today, T.collection, T.pretChange, T.activity, T.history, T.overview, T.audit, T.bankMatching, T.setup],
  pub: [T.today, T.movements, T.collection, T.paidOuts, T.change, T.activity, T.statement, T.history, T.overview, T.setup],
  dunkin: [T.today, T.history, T.overview, T.setup],
};
