import type { ChecklistInstance, ChecklistQuestion, ChecklistTemplate, CorrectiveActionConfig, Severity } from './types';

/**
 * Pret's checklists, on Pret's shops. Opening, closing, fridge temperatures and
 * the deep clean reach shops through schedules (components/Pret/tasks); the
 * allergen change below is a one-off Leah sent this morning.
 */

export const PRET_SHOP_NAMES: Record<string, string> = {
  'fitzroy-espresso': 'Pret Victoria Hub',
  'fitzroy-kings-cross': "Pret King's Cross",
  'fitzroy-heathrow': 'Pret Heathrow T5',
  'fitzroy-gatwick': 'Pret Gatwick Hub',
  'fitzroy-islington': 'Pret Islington',
};

const CA: CorrectiveActionConfig = { triggerOnNo: true, defaultAssignee: 'outlet_manager', requirePhotoEvidence: true };

function q(id: string, name: string, extra: Partial<ChecklistQuestion> = {}): ChecklistQuestion {
  return { id, name, mandatory: true, allowPhoto: false, responseType: 'checkbox', followUpRules: [], ...extra };
}

function audit(id: string, name: string, sectionId: string, severity: Severity): ChecklistQuestion {
  return q(id, name, { allowPhoto: true, severity, sectionId });
}

const ALL_SHOPS = Object.values(PRET_SHOP_NAMES);
const BASE = { notifyUserIds: [], frequency: 'once' as const, timeOfDay: '', assignedRoles: ['employee' as const, 'manager' as const], active: true, sites: ALL_SHOPS, version: 1 };

export const PRET_TEMPLATES: ChecklistTemplate[] = [
  {
    ...BASE,
    id: 'pret-opening',
    name: 'Pret opening checks',
    sections: [
      { id: 'po-cash', name: 'Cash' },
      { id: 'po-kitchen', name: 'Kitchen' },
      { id: 'po-front', name: 'Front of house' },
    ],
    questions: [
      q('po-1', 'Count the safe float', { responseType: 'edify_action', edifyAction: 'cash-safe-float', sectionId: 'po-cash' }),
      q('po-2', 'Receive the BFL delivery', { responseType: 'edify_action', edifyAction: 'receive', sectionId: 'po-kitchen' }),
      q('po-3', 'Display fridge temperature (°C)', {
        responseType: 'temperature', sectionId: 'po-kitchen',
        followUpRules: [{ id: 'po-3r', condition: { type: 'greater_than', value: 5 }, followUpQuestionId: 'po-3a' }],
      }),
      q('po-3a', 'Above 5°C: move the stock to another fridge and say what you did', { responseType: 'text', allowPhoto: true, parentQuestionId: 'po-3' }),
      q('po-4', 'Hot food probe reads 99 to 101°C in boiling water', { sectionId: 'po-kitchen', correctiveActionConfig: CA }),
      q('po-5', 'Sandwich shelves full, labelled and faced up', { allowPhoto: true, sectionId: 'po-front' }),
      q('po-6', 'Allergen folder on the counter and up to date', { sectionId: 'po-front', correctiveActionConfig: CA }),
      q('po-7', 'Coffee machine cleaned and calibrated', { sectionId: 'po-front' }),
    ],
  },
  {
    ...BASE,
    id: 'pret-fridge-temps',
    name: 'Fridge temperatures',
    questions: [
      q('pf-1', 'Each fridge', {
        responseType: 'repeating_group',
        groupFields: [
          { id: 'pf-name', name: 'Fridge', type: 'text' },
          { id: 'pf-temp', name: 'Temperature', type: 'temperature', maxThreshold: 5, followUpPrompt: 'Above 5°C: move the stock and say what you did' },
          { id: 'pf-seal', name: 'Door seal intact', type: 'checkbox', followUpPrompt: 'Describe the damage' },
        ],
      }),
    ],
  },
  {
    ...BASE,
    id: 'pret-allergen-change',
    name: 'Allergen card change',
    questions: [
      q('pa-1', 'Read the new allergen card: Chicken Caesar & Bacon Wrap', {
        responseType: 'read_confirm',
        readBody: "From today the Chicken Caesar & Bacon Wrap contains mustard. The new card replaces the old one on the counter and in the allergen folder. If a customer asks about mustard, show them the new card. Don't guess.",
      }),
      q('pa-2', 'Old card removed from the counter and the folder', { allowPhoto: true, correctiveActionConfig: CA }),
      q('pa-3', 'Team on shift told about the change'),
    ],
  },
  {
    ...BASE,
    id: 'pret-recall',
    name: 'Recall check',
    questions: [
      q('pr-1', 'Checked the use-by on every pack of the recalled product'),
      q('pr-2', 'How many packs did you set aside?', { responseType: 'number' }),
      q('pr-3', 'Set-aside packs labelled DO NOT SELL and in the returns cage', { allowPhoto: true, correctiveActionConfig: CA }),
    ],
  },
  {
    ...BASE,
    id: 'pret-deep-clean',
    name: 'Weekly deep clean',
    sections: [
      { id: 'pd-kitchen', name: 'Kitchen' },
      { id: 'pd-front', name: 'Front of house' },
    ],
    questions: [
      q('pd-1', 'Behind and under the fridges cleaned', { sectionId: 'pd-kitchen' }),
      q('pd-2', 'Extraction filters cleaned', { sectionId: 'pd-kitchen' }),
      q('pd-3', 'Floor drains cleared', { sectionId: 'pd-kitchen' }),
      q('pd-4', 'Coffee machine descaled', { sectionId: 'pd-front' }),
      q('pd-5', 'Chiller door seals wiped and checked', { allowPhoto: true, sectionId: 'pd-front', correctiveActionConfig: CA }),
      q('pd-6', 'Bins washed and dried', { sectionId: 'pd-front' }),
    ],
  },
  {
    ...BASE,
    id: 'pret-area-visit',
    name: 'Area manager visit',
    scoringEnabled: true,
    passThresholdPct: 80,
    sections: [
      { id: 'pv-food', name: 'Food safety' },
      { id: 'pv-customer', name: 'Customer' },
      { id: 'pv-team', name: 'Team' },
    ],
    questions: [
      audit('pv-1', 'Fridge logs complete for the last 7 days', 'pv-food', 'critical'),
      audit('pv-2', 'Allergen cards match the current range', 'pv-food', 'critical'),
      audit('pv-3', 'No out-of-date stock on the shelves or in the back', 'pv-food', 'critical'),
      audit('pv-4', 'Shelves full at 12:00', 'pv-customer', 'medium'),
      audit('pv-5', 'Queue under 5 minutes at the busiest time', 'pv-customer', 'medium'),
      audit('pv-6', 'Team in full uniform', 'pv-team', 'low'),
      audit('pv-7', 'Rota posted for next week', 'pv-team', 'low'),
    ],
  },
  {
    ...BASE,
    id: 'pret-closing',
    name: 'Pret closing checks',
    questions: [
      q('pc-1', "Log today's waste", { responseType: 'edify_action', edifyAction: 'log-waste' }),
      q('pc-2', 'Unsold food bagged for the charity collection'),
      q('pc-3', 'Close the day', { responseType: 'edify_action', edifyAction: 'cash-close' }),
      q('pc-4', 'Fridge temperature at close (°C)', {
        responseType: 'temperature',
        followUpRules: [{ id: 'pc-4r', condition: { type: 'greater_than', value: 5 }, followUpQuestionId: 'pc-4a' }],
      }),
      q('pc-4a', 'Above 5°C: move the stock and say what you did', { responseType: 'text', allowPhoto: true, parentQuestionId: 'pc-4' }),
      q('pc-5', 'Doors locked and alarm set'),
    ],
  },
  {
    ...BASE,
    id: 'pret-essentials',
    name: 'Essentials on the order',
    hidden: true,
    sites: [],
    questions: [
      q('pe-1', "Milk, bread and bananas have a quantity on tomorrow's order, or you've confirmed zero with a reason"),
    ],
  },
];

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const ALLERGEN = {
  templateId: 'pret-allergen-change',
  templateName: 'Allergen card change',
  assignedRole: 'manager' as const,
  questionCount: 3,
  dueAt: 'd0@11:00',
  dueLabel: 'Due today · 11:00am',
  taskId: 'task-allergen-wrap',
  fromLabel: 'Leah Morgan, Support Centre',
  why: 'The wrap recipe changed overnight: it now contains mustard.',
};

export const PRET_INSTANCES: ChecklistInstance[] = [
  {
    ...ALLERGEN,
    id: 'pi-allergen-kx',
    site: PRET_SHOP_NAMES['fitzroy-kings-cross'],
    siteId: 'fitzroy-kings-cross',
    assignee: 'Priya Shah',
    status: 'in_progress',
    answers: [{ questionId: 'pa-1', value: true }],
  },
  {
    ...ALLERGEN,
    id: 'pi-allergen-hr',
    site: PRET_SHOP_NAMES['fitzroy-heathrow'],
    siteId: 'fitzroy-heathrow',
    why: `${ALLERGEN.why} Sent to Marta Silva, who isn't on shift until 13:00, so it went to the shop.`,
    status: 'pending',
    answers: [],
  },
  {
    ...ALLERGEN,
    id: 'pi-allergen-is',
    site: PRET_SHOP_NAMES['fitzroy-islington'],
    siteId: 'fitzroy-islington',
    assignee: 'Jo Evans',
    status: 'complete',
    dueLabel: 'Completed today · 7:40am',
    answers: [
      { questionId: 'pa-1', value: true },
      { questionId: 'pa-2', value: true },
      { questionId: 'pa-3', value: true },
    ],
    completedAt: '7:40am',
    completedDate: todayIso(),
    completedBy: 'Jo Evans',
  },
  {
    ...ALLERGEN,
    id: 'pi-allergen-vh',
    site: PRET_SHOP_NAMES['fitzroy-espresso'],
    siteId: 'fitzroy-espresso',
    assignee: 'Tom Bailey',
    status: 'pending',
    answers: [],
  },
  {
    id: 'pi-essentials-kx',
    templateId: 'pret-essentials',
    templateName: 'Essentials on the order',
    site: PRET_SHOP_NAMES['fitzroy-kings-cross'],
    siteId: 'fitzroy-kings-cross',
    status: 'pending',
    dueAt: 'd0@13:00',
    dueLabel: 'Due today · 1:00pm',
    assignedRole: 'manager',
    questionCount: 1,
    answers: [],
    fromLabel: 'Rule: essentials an hour before cut-off',
    why: "Semi-skimmed milk has no quantity on tomorrow's order.",
  },
];
