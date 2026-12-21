'use client';

import { useRef, useState } from 'react';

/**
 * Scripted state for the Ask Edify mock-ups: King's Cross at 09:40, just
 * after sales ran 18% ahead. Both directions share it, so they tell the
 * same story: say the fridge temps, Edify flags one and adds a recheck,
 * then tell Edify something that isn't on the plan.
 */

export type EdifyMark = { label: 'Added by Edify' | 'Moved by Edify' | 'Changed by Edify'; why: string; changeId: string };

export type Row = {
  id: string;
  at: string;
  /** The time before Edify moved it. */
  was?: string;
  title: string;
  meta?: string;
  edify?: EdifyMark;
  /** Words a person wrote, shown in the human voice. */
  note?: { text: string; by: string };
  action: 'tick' | 'open' | 'none';
  /** Just changed, so the row is highlighted for a moment. */
  fresh?: boolean;
};

export type Hero = { id: string; eyebrow: string; title: string; detail: string; kind: 'fridge' | 'recheck'; edify?: EdifyMark };

export type Entry =
  | { id: string; at: string; kind: 'you'; text: string; voice?: boolean }
  | { id: string; at: string; kind: 'event'; text: string }
  | { id: string; at: string; kind: 'edify'; text: string; changes?: { id: string; text: string }[]; readings?: boolean };

export type Phase = 'idle' | 'listening' | 'readings' | 'saved';

export const READINGS = [
  { name: 'Walk-in', temp: 3 },
  { name: 'Bar fridge', temp: 4 },
  { name: 'Grab and go', temp: 9 },
];
export const LIMIT = 5;
export const SAID = 'Walk-in three, bar fridge four, grab and go nine.';

export type DoneItem = { id: string; at: string; title: string; meta: string; mine?: boolean };

/** The mock's clock when you tick something off. */
const TICKED_AT = '09:42';
/** How long a ticked row stays in place, showing it's done, before it folds into the done list. */
const SETTLE_MS = 4000;
const FOLD_MS = 300;

export const DONE_EARLIER: DoneItem[] = [
  { id: 'd-hub1', at: '05:00', title: 'Victoria Hub run 1', meta: 'In full' },
  { id: 'd-open', at: '06:00', title: 'Opening checks', meta: 'Ade' },
  { id: 'd-float', at: '06:00', title: 'Count the float', meta: 'Priya' },
  { id: 'd-bfl', at: '06:20', title: 'BFL delivery', meta: 'Came late, in full' },
];

const BASE_RECORD: Entry[] = [
  { id: 'e-plan', at: '05:30', kind: 'edify', text: 'Edify planned your day and moved essentials on the order from 13:00 to 11:30, so it is out of the lunch rush.', changes: [{ id: 'essentials', text: 'Essentials on the order to 11:30' }] },
  { id: 'e-sales', at: '09:40', kind: 'event', text: 'Sales are 18% ahead of forecast.' },
  {
    id: 'e-sales-reply',
    at: '09:40',
    kind: 'edify',
    text: "So Edify added two trays of croissants for Ade, asked Victoria Hub for 14 more sandwiches, moved your key lines to 11:15 and raised tomorrow's order by 6%.",
    changes: [
      { id: 'bake', text: 'Croissants for Ade' },
      { id: 'hub', text: '14 more sandwiches on the 10:30 run' },
      { id: 'keylines', text: 'Key lines to 11:15' },
      { id: 'order', text: "Tomorrow's order up 6%" },
    ],
  },
];

export function useMockDay() {
  const [phase, setPhase] = useState<Phase>('idle');
  const [heard, setHeard] = useState(SAID);
  const [open, setOpen] = useState<string | null>(null);
  const [undone, setUndone] = useState<string[]>([]);
  const [said, setSaid] = useState<Entry[]>([]);
  const [told, setTold] = useState<Row[]>([]);
  const [answer, setAnswer] = useState<{ you: string; edify: string; added?: string } | null>(null);
  const [fresh, setFresh] = useState<string[]>([]);
  const [settling, setSettling] = useState<Record<string, 'done' | 'folding'>>({});
  const [ticked, setTicked] = useState<DoneItem[]>([]);
  const [doneFlash, setDoneFlash] = useState(false);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>[]>>({});
  const rows = useRef<Record<string, Row>>({});
  const n = useRef(0);
  const id = (p: string) => `${p}-${++n.current}`;

  const flash = (ids: string[]) => {
    setFresh(ids);
    setTimeout(() => setFresh([]), 2600);
  };

  const listen = (text = SAID) => {
    setHeard(text);
    setPhase('listening');
    setTimeout(() => setPhase('readings'), 1300);
  };

  const save = () => {
    setPhase('saved');
    setSaid(s => [
      ...s,
      { id: id('you'), at: '09:41', kind: 'you', text: heard, voice: true },
      { id: id('edify'), at: '09:41', kind: 'edify', text: `Saved. Grab and go is at 9°C, over the ${LIMIT}°C limit, so Edify added a recheck at 10:10. If it's still over, Edify will tell Leah.`, changes: [{ id: 'recheck', text: 'Recheck grab and go at 10:10' }] },
    ]);
    flash(['recheck', 'fridge-done']);
  };

  /** Anything typed or said into the bar. Returns where the answer went. */
  const send = (text: string): 'plan' | 'answer' => {
    const t = text.toLowerCase();
    if (/fridge|temp|walk-in|grab/.test(t) && phase !== 'saved') {
      listen(text);
      return 'plan';
    }
    if (/broke|broken|not working|leak|down/.test(t)) {
      const rowId = id('told');
      const what = /dishwasher/.test(t) ? 'the dishwasher' : /coffee|machine/.test(t) ? 'the coffee machine' : 'it';
      const reply = `Logged. Edify added "Call Pret maintenance about ${what}" for you at 09:50. Leah can see it too.`;
      setTold(r => [...r, { id: rowId, at: '09:50', title: `Call Pret maintenance about ${what}`, meta: 'You told Edify at 09:42', edify: { label: 'Added by Edify', why: `You said ${what === 'it' ? 'something' : what} isn't working.`, changeId: rowId }, action: 'tick' }]);
      setSaid(s => [...s, { id: id('you'), at: '09:42', kind: 'you', text }, { id: id('edify'), at: '09:42', kind: 'edify', text: reply, changes: [{ id: rowId, text: 'Call maintenance at 09:50' }] }]);
      setAnswer({ you: text, edify: reply, added: rowId });
      flash([rowId]);
      return 'answer';
    }
    const reply = /short|missing/.test(t)
      ? "Nothing came short today. BFL was 20 minutes late at 06:20, but it came in full. Victoria Hub's 10:30 run is bringing 14 extra sandwiches."
      : /order/.test(t)
        ? "Your order closes at 15:00. Edify raised it by 6% on the fastest sellers because sales are 18% ahead. Essentials are at 11:30, before the lunch rush."
        : "Added to today's record, so Lena sees it at handover.";
    setSaid(s => [...s, { id: id('you'), at: '09:42', kind: 'you', text }, { id: id('edify'), at: '09:42', kind: 'edify', text: reply }]);
    setAnswer({ you: text, edify: reply });
    return 'answer';
  };

  const stopTimers = (rowId: string) => {
    (timers.current[rowId] ?? []).forEach(clearTimeout);
    delete timers.current[rowId];
  };
  const unsettle = (rowId: string) => setSettling(s => Object.fromEntries(Object.entries(s).filter(([k]) => k !== rowId)));

  /** The row has shown it's done for long enough: it leaves the list and joins the done list. */
  const finish = (rowId: string) => {
    stopTimers(rowId);
    const row = rows.current[rowId];
    unsettle(rowId);
    if (!row) return;
    setTicked(d => [{ id: row.id, at: TICKED_AT, title: row.title, meta: 'You', mine: true }, ...d.filter(x => x.id !== row.id)]);
    setDoneFlash(true);
    setTimeout(() => setDoneFlash(false), 1600);
  };

  /** Ticking shows "Done" in place first, so a mis-tap is easy to see and undo. Ticking another job settles this one straight away. */
  const tick = (row: Row) => {
    Object.keys(timers.current).forEach(id => { if (id !== row.id) finish(id); });
    rows.current[row.id] = row;
    setSettling(s => ({ ...s, [row.id]: 'done' }));
    timers.current[row.id] = [
      setTimeout(() => setSettling(s => (s[row.id] ? { ...s, [row.id]: 'folding' } : s)), SETTLE_MS),
      setTimeout(() => finish(row.id), SETTLE_MS + FOLD_MS),
    ];
  };

  const untick = (rowId: string) => {
    stopTimers(rowId);
    unsettle(rowId);
    setTicked(d => d.filter(x => x.id !== rowId));
  };

  const toggleUndo = (changeId: string) => setUndone(u => (u.includes(changeId) ? u.filter(x => x !== changeId) : [...u, changeId]));

  const reset = () => {
    setPhase('idle');
    setHeard(SAID);
    setOpen(null);
    setUndone([]);
    setSaid([]);
    setTold([]);
    setAnswer(null);
    setFresh([]);
    Object.keys(timers.current).forEach(stopTimers);
    setSettling({});
    setTicked([]);
  };

  const plan = buildPlan({ phase, undone, told, fresh, gone: ticked.map(d => d.id) });
  const record: Entry[] = [...BASE_RECORD, ...said];
  const doneList: DoneItem[] = [
    ...ticked,
    ...(phase === 'saved' ? [{ id: 'fridge-done', at: '09:41', title: 'Fridge temperatures', meta: 'You', mine: true }] : []),
    ...[...DONE_EARLIER].reverse(),
  ];

  return { phase, heard, open, setOpen, undone, toggleUndo, listen, save, send, answer, setAnswer, reset, plan, record, fresh, settling, tick, untick, doneList, doneFlash };
}

function buildPlan({ phase, undone, told, fresh, gone }: { phase: Phase; undone: string[]; told: Row[]; fresh: string[]; gone: string[] }) {
  const on = (c: string) => !undone.includes(c);
  const saved = phase === 'saved';
  const left = (rs: Row[]) => rs.filter(r => !gone.includes(r.id));

  const hero: Hero = saved
    ? {
        id: 'recheck',
        eyebrow: 'Now · due 10:10 · food safety',
        title: 'Recheck the grab and go fridge',
        detail: `It read 9°C at 09:41. The limit is ${LIMIT}°C.`,
        kind: 'recheck',
        edify: { label: 'Added by Edify', why: 'It read 9°C when you logged the fridges.', changeId: 'recheck' },
      }
    : { id: 'fridge', eyebrow: 'Now · due 10:00 · food safety', title: 'Fridge temperatures', detail: `Walk-in, bar fridge and grab and go. The limit is ${LIMIT}°C.`, kind: 'fridge' };

  const alsoNow: Row[] = [
    ...told.map(r => ({ ...r, fresh: fresh.includes(r.id) })),
    ...(on('bake') ? [{ id: 'bake', at: '09:45', title: 'Bake two more trays of croissants', meta: 'For Ade', edify: { label: 'Added by Edify' as const, why: 'Sales are 18% ahead. At this rate croissants run out by 10:45.', changeId: 'bake' }, action: 'tick' as const }] : []),
    { id: 'forecast', at: '14:30', title: "Check tomorrow's forecast", meta: '347 items · not checked yet · due by 14:30', action: 'open' },
  ];

  const keylinesMoved = on('keylines');
  const before: Row[] = [
    ...(keylinesMoved ? [] : [{ id: 'keylines', at: '10:00', title: "Today's key lines", meta: 'Six lines from the count plan', action: 'open' as const }]),
    { id: 'hub', at: '10:30', title: 'Victoria Hub run 2 arrives', meta: on('hub') ? '14 extra sandwiches on it' : undefined, edify: on('hub') ? { label: 'Changed by Edify', why: 'Sales are 18% ahead, so Edify asked Victoria Hub for 14 more sandwiches on this run.', changeId: 'hub' } : undefined, action: 'none' },
    { id: 'allergen', at: '11:00', title: 'Allergen card change', meta: 'From Leah · 2 steps', note: { text: 'The wrap recipe now has mustard. Swap the card before lunch, please.', by: 'Leah' }, action: 'open' },
    { id: 'count', at: '11:00', title: 'Count bread and cucumbers', meta: 'The tills sold 4 bloomers yesterday with none in stock', action: 'open' },
    ...(keylinesMoved ? [{ id: 'keylines', at: '11:15', was: '10:00', title: "Today's key lines", meta: 'Six lines from the count plan', edify: { label: 'Moved by Edify' as const, why: "Sales are 18% ahead, so Edify moved this to 11:15 while you're busy on the till. It's still before the order closes.", changeId: 'keylines' }, action: 'open' as const }] : []),
    { id: 'essentials', at: '11:30', was: '13:00', title: 'Essentials on the order', meta: 'Ordering', edify: { label: 'Moved by Edify', why: 'It was due at 13:00, in the middle of the lunch rush, so Edify moved it to 11:30.', changeId: 'essentials' }, action: 'open' },
  ];

  const afterRush: Row[] = [{ id: 'safe', at: '14:00', title: 'Handover safe count', meta: 'Cash · with Lena', action: 'open' }];

  return {
    hero,
    alsoNow: left(alsoNow),
    sections: [
      { label: 'Before the lunch rush', rows: left(before) },
      { label: 'After the rush', rows: left(afterRush) },
    ],
    rush: { from: '11:45', to: '14:00', label: 'Lunch rush' },
    afterYou: 'After you leave at 14:30: 9 jobs stay with the shop. Lena has them.',
    fridgeDone: saved,
  };
}

export type MockDay = ReturnType<typeof useMockDay>;
