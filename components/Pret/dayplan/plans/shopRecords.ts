import { addTaskRecords, findTemplateById } from '@/app/checklists/templatesStore';
import { PRET_SHOP_NAMES } from '@/app/checklists/pretFixtures';
import type { ChecklistInstance, ChecklistQuestion, ChecklistTemplate } from '@/app/checklists/types';
import type { Planned } from './shopDay';

/** Pret's own checklists, where the plan's checklist is one of them. */
const PRET_TEMPLATE: Record<string, string> = {};

/** Steps for the plan's checklists Pret doesn't have a template for yet. */
const STEPS: Record<string, string[]> = {
  'Preps and weigh-ups': [
    'Weigh the chicken for tomorrow’s wraps',
    'Weigh the tuna mix',
    'Portion the cheese',
    'Slice the tomatoes',
    'Wash and spin the lettuce',
    'Label and date every tray',
    'Cover and store in the walk-in',
    'Clean the scales and the bench',
  ],
  'Flight delays check': ['Check the departures board for delays over 30 minutes', 'Tell the team if a big delay means a rush'],
  'Christmas display': ['Window decorations up', 'Festive range on its shelf', 'Price labels on every festive line', 'Allergen cards for festive lines', 'Photo of the display', 'Damaged stock taken off'],
};

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function templateFor(name: string, steps: number): ChecklistTemplate {
  const known = PRET_TEMPLATE[name] && findTemplateById(PRET_TEMPLATE[name]);
  if (known) return known;
  const names = STEPS[name] ?? Array.from({ length: steps }, (_, k) => `Step ${k + 1}`);
  const questions: ChecklistQuestion[] = names.map((n, k) => ({ id: `plan-${slug(name)}-${k + 1}`, name: n, mandatory: true, allowPhoto: false, responseType: 'checkbox', followUpRules: [] }));
  return {
    id: `plan-${slug(name)}`, name, questions, sites: Object.values(PRET_SHOP_NAMES), notifyUserIds: [], frequency: 'once', timeOfDay: '',
    assignedRoles: ['employee', 'manager'], active: true, version: 1, hidden: true,
  };
}

export const planChecklistId = (name: string) => PRET_TEMPLATE[name] ?? `plan-${slug(name)}`;

export const planChecklistTemplates = (list: { name: string; steps: number }[]) => list.map(c => templateFor(c.name, c.steps));

/** The checklists tasks use, saved so each can be opened and edited from Checklists. Adds nothing the second time. */
export function registerPlanChecklists(list: { name: string; steps: number }[]) {
  addTaskRecords(planChecklistTemplates(list).filter(t => t.id.startsWith('plan-')), []);
}

/** The day plan's checklists become records for the shop and day, so each one opens a checklist to fill in. Ids are stable, so this adds nothing the second time. */
export function materialisePlanChecklists(planned: Planned[], siteId: string, today: Date) {
  const templates: ChecklistTemplate[] = [];
  const instances: ChecklistInstance[] = [];
  for (const p of planned) {
    if (!p.checklist) continue;
    const template = templateFor(p.checklist.name, p.checklist.steps);
    if (!templates.some(t => t.id === template.id) && template.id.startsWith('plan-')) templates.push(template);
    const due = new Date(today);
    due.setHours(Math.floor(p.at / 60), p.at % 60, 0, 0);
    instances.push({
      id: p.checklist.record,
      templateId: template.id,
      templateName: p.checklist.name,
      site: PRET_SHOP_NAMES[siteId],
      siteId,
      status: 'pending',
      dueAt: due.toISOString(),
      dueLabel: `Due ${due.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`,
      assignedRole: 'employee',
      questionCount: template.questions.filter(q => !q.parentQuestionId).length,
      answers: [],
      fromLabel: 'Schedule: day plan',
    });
  }
  addTaskRecords(templates, instances);
}
