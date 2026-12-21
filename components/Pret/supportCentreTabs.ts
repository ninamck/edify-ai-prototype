import type { AreaRouteTab } from '@/components/TopBar/AreaTopBar';

export const SUPPORT_CENTRE_TABS: AreaRouteTab[] = [
  { id: 'tasks', label: 'Tasks', href: '/support-centre/tasks' },
  { id: 'orders', label: 'Orders', href: '/support-centre/orders' },
  { id: 'credits', label: 'Credits', href: '/support-centre/credits' },
  { id: 'rules', label: 'Playbook', href: '/support-centre/rules' },
  { id: 'forecast-plan', label: 'Forecast to plan', href: '/support-centre/forecast-plan', group: 'More' },
  { id: 'counts', label: 'Count tracker', href: '/support-centre/counts', group: 'More' },
  { id: 'cash', label: 'Cash', href: '/support-centre/cash', group: 'More' },
  { id: 'cash-audit', label: 'Cash audit', href: '/support-centre/cash-audit', group: 'More' },
  { id: 'cash-finance', label: 'Bank matching', href: '/support-centre/cash-finance', group: 'More' },
  { id: 'units', label: 'Units', href: '/support-centre/units', group: 'More' },
];
