/** The tabs on Day setup, drawn in the top bar. Tasks and Checklists share one page; Day plans has its own. */
export type ChecklistsTab = 'tasks' | 'checklists';
export const CHECKLISTS_TAB_KEY = 'checklists-tab';
export const DAY_PLANS_PATH = '/checklists/day-plans';
export const TASK_MANAGEMENT_TABS: { id: ChecklistsTab | 'day-plans'; label: string }[] = [
  { id: 'tasks', label: 'Tasks' },
  { id: 'checklists', label: 'Checklists' },
  { id: 'day-plans', label: 'Day plans' },
];
