import type { AreaRouteTab } from '@/components/TopBar/AreaTopBar';

export const CASH_TABS: AreaRouteTab[] = [
  { id: 'today', label: 'Today', href: '/cash/today' },
  { id: 'collection', label: 'Collection', href: '/cash/collection' },
  { id: 'change', label: 'Order change', href: '/cash/change' },
  { id: 'activity', label: 'Till activity', href: '/cash/activity' },
  { id: 'history', label: 'History', href: '/cash/history' },
];
