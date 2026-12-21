export type CreditNoteStatus = 'Requested' | 'Chasing' | 'Overdue' | 'Received' | 'Applied';
export type CreditNoteReason =
  | 'Short delivery' | 'Missing' | 'Damaged goods' | 'Quality' | 'Short life' | 'Temperature'
  | 'Wrong product' | 'Recall' | 'Other' | 'Price variance' | 'Returned goods';
export type ChaseMethod = 'Email' | 'Phone call' | 'Supplier portal';

export interface ChaseEvent {
  id: string;
  date: string;
  type: 'raised' | 'chased' | 'escalated' | 'received' | 'applied';
  method?: ChaseMethod;
  note?: string;
  by: string;
  automated?: boolean;
}

export interface CreditNote {
  id: string;
  ref: string;
  supplier: string;
  /** The shop it's for, on estates where one person sees every shop's credits. */
  site?: string;
  raisedDate: string;
  daysOutstanding: number;
  amount: number;
  reason: CreditNoteReason;
  status: CreditNoteStatus;
  originRef: string;
  originType: 'GRN' | 'Invoice' | 'Recall';
  originDate: string;
  supplierRef?: string;
  linkedInvoice?: string;
  chaseHistory: ChaseEvent[];
}

export const MOCK_CREDIT_NOTES: CreditNote[] = [
  {
    id: 'cn-1',
    ref: 'CN-008',
    supplier: 'Bidfood',
    raisedDate: '8 Nov 2026',
    daysOutstanding: 21,
    amount: 54.00,
    reason: 'Short delivery',
    status: 'Overdue',
    originRef: 'GRN-1231',
    originType: 'GRN',
    originDate: '8 Nov 2026',
    chaseHistory: [
      {
        id: 'ce-1',
        date: '8 Nov 2026 · 09:12',
        type: 'raised',
        note: 'Short delivery — 6 units of Espresso Blend 1kg missing from delivery.',
        by: 'Sarah T.',
      },
      {
        id: 'ce-2',
        date: '12 Nov 2026 · 11:30',
        type: 'chased',
        method: 'Email',
        note: 'Edify sent an automated follow-up email to accounts@bidfood.co.uk on Sarah\u2019s behalf — referencing GRN-1231 and the £54.00 short-delivery credit.',
        by: 'Edify',
        automated: true,
      },
      {
        id: 'ce-3',
        date: '19 Nov 2026 · 14:00',
        type: 'chased',
        method: 'Phone call',
        note: 'Spoke to Bidfood accounts — they said it would be processed this week.',
        by: 'Sarah T.',
      },
    ],
  },
  {
    id: 'cn-2',
    ref: 'CN-009',
    supplier: 'Fresh Direct',
    raisedDate: '14 Nov 2026',
    daysOutstanding: 15,
    amount: 28.80,
    reason: 'Damaged goods',
    status: 'Chasing',
    originRef: 'GRN-1236',
    originType: 'GRN',
    originDate: '14 Nov 2026',
    chaseHistory: [
      {
        id: 'ce-4',
        date: '14 Nov 2026 · 10:05',
        type: 'raised',
        note: 'Cherry tomatoes 500g — 8 punnets arrived damaged/crushed.',
        by: 'James R.',
      },
      {
        id: 'ce-5',
        date: '21 Nov 2026 · 09:00',
        type: 'chased',
        method: 'Email',
        note: 'Edify sent an automated follow-up email to Fresh Direct on James\u2019s behalf — no response yet.',
        by: 'Edify',
        automated: true,
      },
    ],
  },
  {
    id: 'cn-3',
    ref: 'CN-010',
    supplier: 'Bidfood',
    raisedDate: '20 Nov 2026',
    daysOutstanding: 9,
    amount: 23.40,
    reason: 'Price variance',
    status: 'Chasing',
    originRef: 'INV-4401',
    originType: 'Invoice',
    originDate: '20 Nov 2026',
    chaseHistory: [
      {
        id: 'ce-6',
        date: '20 Nov 2026 · 15:20',
        type: 'raised',
        note: 'Full cream milk 2L invoiced at £4.50 vs agreed £4.20 — 18 units = £5.40 overcharge. Espresso blend invoiced at £19.20 vs agreed £18.00.',
        by: 'Sarah T.',
      },
      {
        id: 'ce-7',
        date: '26 Nov 2026 · 10:45',
        type: 'chased',
        method: 'Supplier portal',
        note: 'Logged dispute on Bidfood supplier portal.',
        by: 'Sarah T.',
      },
    ],
  },
  {
    id: 'cn-4',
    ref: 'CN-007',
    supplier: 'Metro',
    raisedDate: '1 Nov 2026',
    daysOutstanding: 28,
    amount: 48.00,
    reason: 'Returned goods',
    status: 'Received',
    supplierRef: 'METRO-CN-2241',
    linkedInvoice: 'INV-4415',
    originRef: 'GRN-1218',
    originType: 'GRN',
    originDate: '1 Nov 2026',
    chaseHistory: [
      {
        id: 'ce-8',
        date: '1 Nov 2026 · 08:30',
        type: 'raised',
        note: 'Returned 4 cases of takeaway cups (wrong size delivered).',
        by: 'James R.',
      },
      {
        id: 'ce-9',
        date: '8 Nov 2026 · 09:00',
        type: 'chased',
        method: 'Email',
        note: 'Edify emailed accounts@metro.co.uk on James\u2019s behalf to request the credit note.',
        by: 'Edify',
        automated: true,
      },
      {
        id: 'ce-10',
        date: '14 Nov 2026 · 11:15',
        type: 'chased',
        method: 'Phone call',
        note: 'Called Metro accounts. Confirmed they have the return logged.',
        by: 'Sarah T.',
      },
      {
        id: 'ce-11',
        date: '29 Nov 2026 · 09:00',
        type: 'received',
        note: 'Credit note METRO-CN-2241 received for £48.00.',
        by: 'System',
      },
    ],
  },
  {
    id: 'cn-5',
    ref: 'CN-006',
    supplier: 'Urban Fresh',
    raisedDate: '26 Oct 2026',
    daysOutstanding: 34,
    amount: 32.00,
    reason: 'Short delivery',
    status: 'Applied',
    supplierRef: 'UF-CN-0094',
    linkedInvoice: 'INV-4388',
    originRef: 'GRN-1209',
    originType: 'GRN',
    originDate: '26 Oct 2026',
    chaseHistory: [
      {
        id: 'ce-12',
        date: '26 Oct 2026 · 07:50',
        type: 'raised',
        note: 'Spinach 1kg — 4 bags missing from delivery.',
        by: 'James R.',
      },
      {
        id: 'ce-13',
        date: '2 Nov 2026 · 10:00',
        type: 'chased',
        method: 'Email',
        note: 'Edify emailed Urban Fresh accounts on James\u2019s behalf to request the credit note.',
        by: 'Edify',
        automated: true,
      },
      {
        id: 'ce-14',
        date: '9 Nov 2026 · 14:30',
        type: 'received',
        note: 'Credit note UF-CN-0094 received for £32.00.',
        by: 'System',
      },
      {
        id: 'ce-15',
        date: '29 Nov 2026 · 09:00',
        type: 'applied',
        note: 'Applied to INV-4388. Invoice balance adjusted.',
        by: 'Sarah T.',
      },
    ],
  },
  {
    id: 'cn-6',
    ref: 'CN-011',
    supplier: 'Fresh Direct',
    raisedDate: '27 Nov 2026',
    daysOutstanding: 2,
    amount: 16.80,
    reason: 'Price variance',
    status: 'Requested',
    originRef: 'INV-4418',
    originType: 'Invoice',
    originDate: '26 Nov 2026',
    chaseHistory: [
      {
        id: 'ce-16',
        date: '27 Nov 2026 · 11:30',
        type: 'raised',
        note: 'Baby spinach and cherry tomatoes invoiced above agreed price. Total overcharge £4.20.',
        by: 'Sarah T.',
      },
    ],
  },
  {
    id: 'cn-7',
    ref: 'CN-012',
    supplier: 'Bidfood',
    raisedDate: '29 Nov 2026',
    daysOutstanding: 0,
    amount: 16.80,
    reason: 'Short delivery',
    status: 'Received',
    supplierRef: 'BIDFOOD-CN-3302',
    linkedInvoice: 'INV-4432',
    originRef: 'GRN-1248',
    originType: 'GRN',
    originDate: '29 Nov 2026',
    chaseHistory: [
      {
        id: 'ce-17',
        date: '29 Nov 2026 · 08:10',
        type: 'raised',
        note: 'Dairy delivery short — 4 of 30 milk 2L not received. £16.80 credit requested.',
        by: 'Ed P.',
      },
      {
        id: 'ce-18',
        date: '29 Nov 2026 · 11:00',
        type: 'received',
        note: 'Credit note BIDFOOD-CN-3302 received for £16.80.',
        by: 'System',
      },
    ],
  },
];

export function getCreditNotesForInvoice(invoiceNumber: string): CreditNote[] {
  return MOCK_CREDIT_NOTES.filter(cn => cn.linkedInvoice === invoiceNumber);
}

export function pendingChaseCount(): number {
  return MOCK_CREDIT_NOTES.filter(
    (cn) => cn.status === 'Requested' || cn.status === 'Chasing' || cn.status === 'Overdue',
  ).length;
}

export function overdueCount(): number {
  return MOCK_CREDIT_NOTES.filter((cn) => cn.status === 'Overdue').length;
}

export function totalOutstanding(): number {
  return MOCK_CREDIT_NOTES.filter(
    (cn) => cn.status === 'Requested' || cn.status === 'Chasing' || cn.status === 'Overdue',
  ).reduce((sum, cn) => sum + cn.amount, 0);
}
