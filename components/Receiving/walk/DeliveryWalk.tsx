'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Camera, Check, ChevronRight, Clock, Mic, MicOff, Minus, Phone, Plus, Search, Thermometer, Undo2, Volume2, X } from 'lucide-react';
import { readPretState, writePretState } from '@/components/Pret/pretStore';
import { T } from '@/components/Stock/voice/parts';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import type { PO, POLine } from '../mockData';
import { TEMP_GROUPS, claimValue, reasonById, tempGroupOf, type Claim, type ClaimPhoto, type ClaimReasonId } from '../claims';
import { doorInvestigation } from '../pret/bflClaims';
import { OUTCOMES as COMMODITY_OUTCOMES, PROBLEMS as CLOSED_PROBLEMS, closedBlocker, type ClosedCheck, type ClosedProblem, type CommodityOutcome } from '../pret/BflDoor';
import { BFL_REASONS, REFUSALS, bflClaimProblem, cutoffOf, exceptionChip, isFrozen, photosNeeded, refusalLabel, toIsoDay } from '../pret/bflRules';
import { commodityOf } from '../pret/pretPos';
import CameraFlow, { type LabelRead } from './CameraFlow';
import { EMPTY_DRAFT, acceptWalk, arrivedOf, expectedOf, inCommodity, type WalkDraft } from './saveWalk';
import { parseUtterance, type Parsed, type WalkLine, type WalkReason } from './walkParse';
import { ZONES, displayName, watchReason, zoneById, zoneOf, type ZoneId } from './walkZones';
import { useVoice } from './useVoice';

type Props = { po: PO; siteId: string; person: string; now: Date; startClosed?: boolean; onDone: (url: string) => void; onExit: () => void };

type Step = 'start' | ZoneId | 'review';
type Chip = { label: string; run: () => void };
type Reply = { text: string; tone: 'ok' | 'ask' | 'warn' | 'info'; chips?: Chip[]; undo?: () => void };
type Asking = { kind: 'comment' | 'what-came' | 'underweight'; claimId: string } | { kind: 'product'; pending: Extract<Parsed, { kind: 'problem' }> };
type Capture = { kind: 'claim'; claimId: string } | { kind: 'temp'; group: 'chilled' | 'frozen' } | { kind: 'closed' };
type Commodity = { group: string; label: string; outcome?: CommodityOutcome };
type Info = { line: POLine; zone: ZoneId; label: string; expected: number; settled: boolean };

const plural = (n: number, unit: string) => `${n} ${n === 1 ? unit : /(s|x|ch|sh)$/.test(unit) ? `${unit}es` : `${unit}s`}`;
const gbp = (n: number) => `£${n.toFixed(2)}`;
const COUNT_REASONS: ClaimReasonId[] = ['missing', 'short'];
const isCount = (c: Claim) => COUNT_REASONS.includes(c.reason);
/** Lines the shop can still claim on: BFL settled the rest itself. */
const claimable = (l: POLine) => !l.bflException || l.bflException.kind === 'part' || l.bflException.kind === 'substitute';

const REASON_WORD: Record<WalkReason, string> = {
  missing: 'missing', short: 'short', damaged: 'damaged', quality: 'poor quality', 'short-life': 'short shelf life', wrong: 'wrong product', temperature: 'too warm',
};
const claimWords = (c: Claim, unit: string) => (c.reason === 'price'
  ? `price query on ${plural(c.qty, unit)}`
  : `${plural(c.qty, unit)} ${REASON_WORD[c.reason as WalkReason] ?? reasonById(c.reason).label.toLowerCase()}`);
const NO_CLOSED: ClosedCheck = { on: false, problems: {}, reading: '' };
const BFL_SAID: Record<CommodityOutcome, string> = { today: 'BFL is bringing it back today.', tomorrow: "BFL is adding it to tomorrow's delivery.", lost: "BFL can't recover it." };

export default function DeliveryWalk({ po: livePo, siteId, person, now, startClosed, onDone, onExit }: Props) {
  // Accepting trims the live order's lines, and this screen still shows them while it moves on.
  const [po] = useState<PO>(() => ({ ...livePo, lines: livePo.lines.map((l) => ({ ...l })) }));
  const key = `walk-${po.id}`;
  const [draft, setDraftState] = useState<WalkDraft>(() => readPretState<WalkDraft>(key, EMPTY_DRAFT));
  const setDraft = useCallback((fn: (d: WalkDraft) => WalkDraft) => {
    setDraftState((prev) => {
      const next = fn(prev);
      writePretState(key, next);
      return next;
    });
  }, [key]);

  const [step, setStep] = useState<Step>('start');
  const [text, setText] = useState('');
  const [reply, setReplyState] = useState<Reply | null>(null);
  const [asking, setAsking] = useState<Asking | null>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  const [capture, setCapture] = useState<Capture | null>(null);
  const [reading, setReading] = useState<{ zone: ZoneId; index: number } | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [trayOpen, setTrayOpen] = useState(false);
  const [tried, setTried] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const narrow = useMediaQuery('(max-width: 1100px)');

  const infos = useMemo<Info[]>(() => po.lines.map((line) => ({
    line,
    zone: zoneOf(line.name),
    label: displayName(line.name),
    expected: expectedOf(line),
    settled: !!line.bflException && !claimable(line),
  })), [po.lines]);
  const infoOf = useCallback((id: string) => infos.find((i) => i.line.id === id)!, [infos]);
  const zones = ZONES.filter((z) => infos.some((i) => i.zone === z.id));
  const linesIn = useCallback((z: ZoneId) => infos.filter((i) => i.zone === z), [infos]);
  const walkLines = useMemo<WalkLine[]>(() => infos.map((i) => ({
    id: i.line.id,
    name: i.line.name,
    label: `${i.label}${/coca-cola/i.test(i.line.name) ? ' coke' : ''}`,
  })), [infos]);

  const claimsOn = (id: string) => draft.claims.filter((c) => c.lineId === id);
  const problemOf = useCallback((c: Claim) => {
    if (isCount(c)) return null;
    return bflClaimProblem(c, { name: infoOf(c.lineId).line.name, deliveredOn: now });
  }, [infoOf, now]);
  const cutoff = cutoffOf(now);
  const late = now >= cutoff;
  const groupsToProbe = TEMP_GROUPS.filter((g) => infos.some((i) => !i.settled && tempGroupOf(i.line.name)?.id === g.id));
  /** BFL's notice says it was sent, but none of a whole group came. */
  const detected = useMemo<Commodity | undefined>(() => {
    const seen = new Set<string>();
    for (const i of infos) {
      const g = !i.line.bflException ? commodityOf(i.line.name) : undefined;
      if (!g || seen.has(g.id)) continue;
      seen.add(g.id);
      if (infos.filter((x) => inCommodity(x.line, g.id)).every((x) => x.line.arrived === 0)) return { group: g.id, label: g.label };
    }
    return undefined;
  }, [infos]);
  const commodity: Commodity | undefined = draft.commodity ?? detected;
  const inMissing = (id: string) => !!commodity && inCommodity(infoOf(id).line, commodity.group);
  const closed: ClosedCheck = draft.closed ?? { ...NO_CLOSED, on: !!startClosed };

  // ── Voice ──────────────────────────────────────────────────────────

  const handleRef = useRef<(t: string) => void>(() => {});
  const voice = useVoice(useCallback((t: string) => handleRef.current(t), []));

  const setReply = useCallback((r: Reply | null, speak = true) => {
    setReplyState(r);
    if (r && speak && voice.handsFree) voice.say(r.text);
  }, [voice]);

  const readingLine = reading ? linesIn(reading.zone)[reading.index] : undefined;

  const speakItem = useCallback((zone: ZoneId, index: number, prefix = '') => {
    const i = linesIn(zone)[index];
    if (!i) return;
    voice.say(`${prefix}${i.label}. ${plural(i.expected, i.line.unit)}.`);
  }, [linesIn, voice]);

  const advance = useCallback((prefix = '') => {
    if (!reading) return;
    const list = linesIn(reading.zone);
    const next = reading.index + 1;
    if (next >= list.length) {
      setReading(null);
      const z = zoneById(reading.zone);
      setReply({ text: `That's everything in ${z.label.toLowerCase()}. Say "all here" to finish it.`, tone: 'info' });
      return;
    }
    setReading({ zone: reading.zone, index: next });
    speakItem(reading.zone, next, prefix);
  }, [reading, linesIn, setReply, speakItem]);

  // ── Changes to the draft ───────────────────────────────────────────

  const addClaim = (c: Claim) => setDraft((d) => ({ ...d, claims: [...d.claims.filter((x) => x.id !== c.id), c], ok: d.ok.filter((id) => id !== c.lineId) }));
  const removeClaim = (id: string) => setDraft((d) => ({ ...d, claims: d.claims.filter((c) => c.id !== id) }));
  const patchClaim = (id: string, patch: Partial<Claim>) => setDraft((d) => ({ ...d, claims: d.claims.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
  const markOk = (id: string) => setDraft((d) => ({ ...d, ok: d.ok.includes(id) ? d.ok : [...d.ok, id] }));
  const removeWithUndo = (c: Claim) => {
    removeClaim(c.id);
    setReply({ text: `Removed the ${infoOf(c.lineId).label} claim.`, tone: 'info', undo: () => addClaim(c) });
  };
  const restoreRefusal = (lineId: string, before?: { code: string; qty: number }) => setDraft((d) => {
    const r = { ...d.refusals };
    if (before) r[lineId] = before;
    else delete r[lineId];
    return { ...d, refusals: r };
  });
  const refuse = (lineId: string, code: string, qty: number) => {
    const i = infoOf(lineId);
    const before = draft.refusals[lineId];
    setDraft((d) => ({ ...d, refusals: { ...d.refusals, [lineId]: { code, qty } }, ok: d.ok.filter((x) => x !== lineId) }));
    setReply({ text: `${i.label}: ${plural(qty, i.line.unit)} going back with the driver, ${refusalLabel(code).toLowerCase()}. BFL credits it.`, tone: 'ok', undo: () => restoreRefusal(lineId, before) });
  };
  const unrefuse = (lineId: string) => {
    const before = draft.refusals[lineId];
    restoreRefusal(lineId);
    setReply({ text: `${infoOf(lineId).label} is staying. It goes into stock.`, tone: 'info', undo: () => restoreRefusal(lineId, before) });
  };
  /** A price query needs no photo: BFL checks the price list and corrects the invoice. */
  const queryPrice = (lineId: string, expected: number, qty: number) => {
    const i = infoOf(lineId);
    const claim: Claim = { id: `walk-price-${lineId}`, lineId, reason: 'price', qty, price: Math.round((i.line.price - expected) * 100) / 100, expected };
    addClaim(claim);
    setReply({ text: `${i.label}: invoiced at ${gbp(i.line.price)}, you expected ${gbp(expected)}. That's ${gbp(claimValue(claim))} on ${plural(qty, i.line.unit)}. BFL corrects the invoice.`, tone: 'ok', undo: () => removeClaim(claim.id) });
  };
  const sendBackWrong = (c: Claim) => {
    const i = infoOf(c.lineId);
    const before = draft.refusals[c.lineId];
    setDraft((d) => ({
      ...d,
      claims: d.claims.filter((x) => x.id !== c.id),
      refusals: { ...d.refusals, [c.lineId]: { code: 'K', qty: (d.refusals[c.lineId]?.qty ?? 0) + c.qty, what: c.detail ?? 'wrong product' } },
    }));
    setReply({
      text: `The ${c.detail?.toLowerCase() ?? 'wrong product'} went back with the driver, so it's a refusal at the door. BFL credits ${i.label}.`,
      tone: 'ok',
      undo: () => { restoreRefusal(c.lineId, before); addClaim(c); },
    });
  };
  const recordCommodity = (c: Commodity, outcome: CommodityOutcome) => {
    const lines = infos.filter((i) => inCommodity(i.line, c.group));
    const ids = new Set(lines.map((i) => i.line.id));
    setDraft((d) => ({
      ...d,
      commodity: { group: c.group, label: c.label, outcome },
      claims: [
        ...d.claims.filter((x) => !(ids.has(x.lineId) && (isCount(x) || x.id.startsWith('walk-commodity-')))),
        ...(outcome === 'lost' ? lines.map((i) => ({ id: `walk-commodity-${i.line.id}`, lineId: i.line.id, reason: 'missing' as const, qty: i.expected, price: i.line.price })) : []),
      ],
      ok: d.ok.filter((x) => !ids.has(x)),
    }));
    const o = COMMODITY_OUTCOMES.find((x) => x.id === outcome)!;
    setReply({ text: `${BFL_SAID[outcome]} ${o.then}`, tone: 'ok' });
  };
  const setClosed = (fn: (c: ClosedCheck) => ClosedCheck) => setDraft((d) => ({ ...d, closed: fn(d.closed ?? { ...NO_CLOSED, on: !!startClosed }) }));

  /** The group on screen first, then fresh before ambient, so "milk" means milk before chocolate. */
  const rankOf = (id: string) => {
    const z = infoOf(id).zone;
    return z === step ? -1 : ZONES.findIndex((x) => x.id === z);
  };
  const ranked = (ids: string[]) => [...ids].sort((a, b) => rankOf(a) - rankOf(b));

  const goTo = (s: Step) => {
    setStep(s);
    setSheet(null);
    if (reading && s !== reading.zone) setReading(null);
  };

  const show = (id: string) => {
    const i = infoOf(id);
    goTo(i.zone);
    setFocus(id);
    setTimeout(() => document.getElementById(`tile-${id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50);
  };

  const closeZone = (z: ZoneId) => {
    setReading(null);
    setDraft((d) => ({ ...d, done: d.done.includes(z) ? d.done : [...d.done, z] }));
    const left = zones.find((x) => x.id !== z && !draft.done.includes(x.id));
    const n = draft.claims.filter((c) => infoOf(c.lineId).zone === z).length;
    setReply({
      text: `${zoneById(z).label} done${n ? `, with ${plural(n, 'claim')}` : ', all here'}.${left ? ` Next, ${left.label.toLowerCase()}.` : ' That was the last one.'}`,
      tone: 'ok',
      undo: () => setDraft((d) => ({ ...d, done: d.done.filter((x) => x !== z) })),
    });
    goTo(left ? left.id : 'review');
  };

  const fillLabel = (i: Info, reason: ClaimReasonId): LabelRead => {
    const days = reason === 'short-life' ? 0 : i.zone === 'chilled' ? 3 : i.zone === 'produce' ? 2 : i.zone === 'bread' ? 1 : 120;
    const d = new Date(now);
    d.setDate(d.getDate() + days);
    const initials = i.label.split(/\s+/).map((w) => w[0]).join('').replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase() || 'BF';
    const n = [...i.line.id].reduce((s, ch) => s + ch.charCodeAt(0), 0);
    return { useBy: toIsoDay(d), batch: `${initials}-${1000 + (n * 37) % 9000}` };
  };

  /** A claim from what was said or tapped. Missing and short need no photo; the rest open the camera. */
  const raise = (lineId: string, p: { reason: WalkReason; qty?: number; arrived?: number; comment?: string; whatCame?: string }) => {
    const i = infoOf(lineId);
    const name = i.label;
    if (i.settled) {
      setReply({ text: `BFL already credits ${name}: ${exceptionChip(i.line.bflException!).toLowerCase()}. Nothing to claim.`, tone: 'info' });
      return;
    }
    if (late) {
      setReply({ text: `It's past 11:00, so BFL won't take a claim from the door. Accept the delivery, then raise a special credit from the delivery page.`, tone: 'warn' });
      return;
    }
    if (p.reason === 'temperature') {
      setReply({ text: 'Probe it and say the reading, like "chilled 7 degrees". A warm reading rejects everything chilled.', tone: 'info' });
      return;
    }
    const counted = claimsOn(lineId).filter(isCount).reduce((n, c) => n + c.qty, 0);
    const left = Math.max(0, i.expected - counted);
    let qty: number;
    let reason: ClaimReasonId = p.reason;
    if (p.reason === 'missing') qty = left;
    else if (p.reason === 'short') {
      qty = p.arrived !== undefined ? i.expected - p.arrived : p.qty ?? 1;
      if (p.arrived === 0) reason = 'missing';
    } else qty = Math.min(p.qty ?? 1, i.expected);
    if (qty <= 0 || (isCount({ reason } as Claim) && qty > left)) {
      setReply({ text: `${name}: ${plural(i.expected, i.line.unit)} were due${counted ? `, and ${counted} ${counted === 1 ? 'is' : 'are'} already claimed` : ''}. Say how many came.`, tone: 'ask' });
      return;
    }
    const claim: Claim = {
      id: `walk-${lineId}-${Date.now()}`,
      lineId,
      reason,
      qty,
      price: i.line.price,
      ...(p.comment ? { comment: p.comment.replace(/^./, (c) => c.toUpperCase()) } : {}),
      ...(p.whatCame ? { detail: p.whatCame.replace(/^./, (c) => c.toUpperCase()) } : {}),
      ...(reason === 'quality' && /underweight|too light|\bweigh/i.test(p.comment ?? '') ? { underweight: true } : {}),
    };
    addClaim(claim);
    const what = `${name}: ${claimWords(claim, i.line.unit)}`;
    if (isCount(claim)) {
      setReply({ text: `${what}. No photo needed. BFL checks its warehouse.`, tone: 'ok', undo: () => removeClaim(claim.id) }, !reading);
      if (reading) advance(`Got it, ${reason === 'missing' ? 'missing' : 'short'}. `);
      return;
    }
    if (reason === 'quality' && !claim.underweight) {
      setAsking({ kind: 'underweight', claimId: claim.id });
      setReply({
        text: `${what}. Is it underweight? BFL needs it on the scales if it is.`, tone: 'ask', undo: () => removeClaim(claim.id),
        chips: [{ label: 'No', run: () => answerUnderweight(claim, false) }, { label: 'Yes, it\'s light', run: () => answerUnderweight(claim, true) }],
      });
      return;
    }
    openCamera(claim, what);
  };

  const openCamera = (c: Claim, what: string) => {
    const first = photosNeeded(c, infoOf(c.lineId).line.name)[0];
    setReply({ text: `${what}. ${first ? `Show me ${first.of}.` : ''}`, tone: 'ask', undo: () => removeClaim(c.id) });
    setCapture({ kind: 'claim', claimId: c.id });
  };

  const answerUnderweight = (c: Claim, yes: boolean) => {
    setAsking(null);
    patchClaim(c.id, { underweight: yes });
    openCamera({ ...c, underweight: yes }, yes ? 'Underweight' : 'Not underweight');
  };

  /** After the photos: anything BFL still needs, asked one thing at a time. */
  const followUp = (c: Claim) => {
    const problem = problemOf(c);
    const name = infoOf(c.lineId).label;
    if (!problem) {
      const recharge = c.reason === 'wrong' && c.kept && c.detail ? ` You kept the ${c.detail.toLowerCase()}, so BFL charges for it.` : '';
      setReply({ text: `${name} is ready to send: ${plural(c.qty, infoOf(c.lineId).line.unit)}, ${gbp(claimValue(c))}.${recharge}`, tone: 'ok', undo: () => removeClaim(c.id) }, !reading);
      if (reading) advance('Added. ');
      return;
    }
    const r = BFL_REASONS[c.reason];
    if (r?.kept && c.kept === undefined && c.detail) {
      setReply({
        text: `Did you keep the ${c.detail.toLowerCase()}, or send it back with the driver?`, tone: 'ask',
        chips: [
          { label: 'Kept it', run: () => { patchClaim(c.id, { kept: true }); followUp({ ...c, kept: true }); } },
          { label: 'Sent it back', run: () => sendBackWrong(c) },
        ],
      });
      return;
    }
    if (r?.whatCame && !c.detail?.trim()) {
      setAsking({ kind: 'what-came', claimId: c.id });
      setReply({ text: `What came instead of the ${name.toLowerCase()}?`, tone: 'ask' });
      return;
    }
    if (r?.comment && /^Say what's wrong/.test(problem)) {
      setAsking({ kind: 'comment', claimId: c.id });
      setReply({ text: c.comment ? `BFL needs more than "${c.comment}". What's wrong with it, in a few words? Like "tub cracked".` : `What's wrong with the ${name.toLowerCase()}, in a few words? Like "tub cracked".`, tone: 'ask' });
      return;
    }
    setReply({ text: `${name}: ${problem}`, tone: 'warn', chips: [{ label: 'Open the camera', run: () => setCapture({ kind: 'claim', claimId: c.id }) }] });
  };

  // ── What was said or typed ─────────────────────────────────────────

  const pick = (ids: string[], then: (id: string) => void, prompt: string) => {
    const top = ranked(ids).slice(0, 4);
    setReply({
      text: ids.length > top.length ? `${prompt} Or say more of the name.` : prompt,
      tone: 'ask',
      chips: top.map((id) => ({ label: infoOf(id).label, run: () => { setReply(null, false); then(id); } })),
    });
  };

  const handle = (raw: string) => {
    const t = raw.trim();
    if (!t) return;
    setText('');

    if (asking?.kind === 'comment' || asking?.kind === 'what-came') {
      const c = draft.claims.find((x) => x.id === asking.claimId);
      setAsking(null);
      if (c) {
        const value = t.replace(/^./, (ch) => ch.toUpperCase());
        const next = asking.kind === 'comment' ? { ...c, comment: value } : { ...c, detail: value };
        patchClaim(c.id, asking.kind === 'comment' ? { comment: value } : { detail: value });
        followUp(next);
        return;
      }
    }

    if (asking?.kind === 'underweight') {
      const c = draft.claims.find((x) => x.id === asking.claimId);
      const yes = /^(yes|yeah|yep|it is|it's light|light|underweight)\b/i.test(t);
      if (c && (yes || /^(no|nope|not|it isn't|it's not)\b/i.test(t))) { answerUnderweight(c, yes); return; }
    }

    const whole = t.toLowerCase().match(/^(?:no|none of the)\s+(bread|frozen)\b|^(?:all (?:of )?)?(?:the )?(bread|frozen)\b(?: stuff)?(?: is| are)?(?: all)? (?:missing|didn't come|never came|not here)/);
    if (whole) {
      const g = commodityOf(whole[1] ?? whole[2]);
      if (g && infos.some((i) => inCommodity(i.line, g.id))) {
        const c = { group: g.id, label: g.label };
        setDraft((d) => ({ ...d, commodity: { ...c, outcome: d.commodity?.group === g.id ? d.commodity.outcome : undefined } }));
        goTo('start');
        setReply({ text: `All the ${g.label} is missing. Call BFL Customer Services before you accept, then tell Edify what they said.`, tone: 'warn', chips: COMMODITY_OUTCOMES.map((o) => ({ label: o.label, run: () => recordCommodity(c, o.id) })) });
        return;
      }
    }

    if (/^(please\s+)?read\b.*\b(out|to me)\b|^read (it|them|the list)$/i.test(t)) {
      if (step === 'start' || step === 'review') setReply({ text: 'Open a group first, then say "read it out".', tone: 'info' });
      else startReading(step);
      return;
    }
    if (reading && /^stop( reading)?\b/i.test(t)) {
      setReading(null);
      voice.stop();
      setReply({ text: 'Stopped reading. Tap the tiles, or say "read it out" to carry on.', tone: 'info' }, false);
      return;
    }

    const current = readingLine?.line.id ?? focus ?? undefined;
    const p = parseUtterance(t, walkLines, { current });

    if (asking?.kind === 'product') {
      const ids = p.kind === 'find' || p.kind === 'ok' || p.kind === 'problem' ? p.lineIds : [];
      if (ids.length) {
        setAsking(null);
        if (ids.length === 1) raise(ids[0], asking.pending);
        else pick(ids, (id) => raise(id, asking.pending), 'Which one?');
        return;
      }
    }

    switch (p.kind) {
      case 'temp': {
        const g = TEMP_GROUPS.find((x) => x.id === p.group)!;
        setDraft((d) => ({ ...d, temps: { ...d.temps, [p.group]: { reading: String(p.reading) } } }));
        if (p.reading > g.limit) {
          setReply({
            text: `${g.label} at ${p.reading}°C is over ${g.limit}°C, so it's all rejected. BFL needs photos of where the box was found and the probe in the product.`,
            tone: 'warn',
            chips: [{ label: 'Take the photos', run: () => setCapture({ kind: 'temp', group: p.group }) }],
          });
        } else setReply({ text: `${g.label} at ${p.reading}°C. That's fine.`, tone: 'ok' });
        return;
      }
      case 'next':
        if (readingLine) { markOk(readingLine.line.id); advance(); return; }
        setReply({ text: 'Say what\'s wrong, like "no halloumi", or a product to find it.', tone: 'info' });
        return;
      case 'zone-ok':
        if (step !== 'start' && step !== 'review') closeZone(step);
        else setReply({ text: 'Open a group first, then say "all here" when it is.', tone: 'info' });
        return;
      case 'ok':
        if (p.lineIds.length === 1) {
          markOk(p.lineIds[0]);
          setReply({ text: `${infoOf(p.lineIds[0]).label}, all here.`, tone: 'ok' });
          if (readingLine?.line.id === p.lineIds[0]) advance();
        } else pick(p.lineIds, (id) => { markOk(id); setReply({ text: `${infoOf(id).label}, all here.`, tone: 'ok' }); }, 'Which one is all here?');
        return;
      case 'find':
        if (p.lineIds.length === 1) {
          const i = infoOf(p.lineIds[0]);
          show(i.line.id);
          setReply({ text: `${i.label}: ${plural(i.expected, i.line.unit)}, in ${zoneById(i.zone).label.toLowerCase()}. Say what's wrong with it, or tap it.`, tone: 'info' });
        } else pick(p.lineIds, (id) => show(id), `${p.lineIds.length} lines match. Which one?`);
        return;
      case 'problem':
        if (!p.lineIds.length) {
          setAsking({ kind: 'product', pending: p });
          setReply({ text: `Which product is ${REASON_WORD[p.reason]}?`, tone: 'ask' });
        } else if (p.lineIds.length === 1) raise(p.lineIds[0], p);
        else pick(p.lineIds, (id) => raise(id, p), `Which ${firstWord(t, p)} is ${REASON_WORD[p.reason]}?`);
        return;
      default:
        setReply({ text: 'Edify didn\'t catch a product in that. Try "no halloumi" or "mayo, one case, tub cracked".', tone: 'warn' });
    }
  };
  useEffect(() => { handleRef.current = handle; });

  // "/" jumps to the box from anywhere, the way search does elsewhere.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key === '/' && !/input|textarea|select/i.test(el.tagName)) { e.preventDefault(); input.current?.focus(); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  useEffect(() => {
    if (!focus) return;
    const t = setTimeout(() => setFocus((f) => (f === focus ? null : f)), 6000);
    return () => clearTimeout(t);
  }, [focus]);

  const startReading = (z: ZoneId) => {
    if (!voice.supported) {
      setReply({ text: 'This browser can\'t listen, so Edify can\'t read it out. Use Chrome or Safari, or tap the tiles.', tone: 'warn' });
      return;
    }
    const first = linesIn(z).findIndex((i) => !i.settled && !draft.ok.includes(i.line.id) && !claimsOn(i.line.id).length);
    const index = Math.max(0, first);
    setReading({ zone: z, index });
    voice.listen(true);
    speakItem(z, index, `${zoneById(z).label}. Say yes, or what's wrong. `);
  };

  // ── Capture ────────────────────────────────────────────────────────

  const captureClaim = capture?.kind === 'claim' ? draft.claims.find((c) => c.id === capture.claimId) : undefined;

  const onCaptured = (photos: Record<string, ClaimPhoto>, read: LabelRead) => {
    if (capture?.kind === 'claim' && captureClaim) {
      const r = BFL_REASONS[captureClaim.reason];
      const next: Claim = {
        ...captureClaim,
        photos: { ...captureClaim.photos, ...photos },
        ...(r?.useBy && read.useBy ? { useBy: read.useBy } : {}),
        ...(r?.batch && read.batch ? { batch: read.batch } : {}),
      };
      patchClaim(next.id, next);
      setCapture(null);
      followUp(next);
    } else if (capture?.kind === 'temp') {
      const g = TEMP_GROUPS.find((x) => x.id === capture.group)!;
      const reading = draft.temps[capture.group]?.reading ?? '';
      const claims: Claim[] = infos
        .filter((i) => !i.settled && tempGroupOf(i.line.name)?.id === g.id)
        .map((i) => ({ id: `walk-temp-${i.line.id}`, lineId: i.line.id, reason: 'temperature' as const, qty: arrivedOf(i.line), price: i.line.price, detail: reading, photos }));
      setDraft((d) => ({
        ...d,
        temps: { ...d.temps, [capture.group]: { reading, photos } },
        claims: [...d.claims.filter((c) => !claims.some((x) => x.id === c.id)), ...claims],
      }));
      setCapture(null);
      setReply({ text: `${plural(claims.length, 'line')} of ${g.label.toLowerCase()} rejected at ${reading}°C. They go back with the driver.`, tone: 'ok' });
    } else if (capture?.kind === 'closed') {
      setClosed((c) => ({ ...c, problems: { ...c.problems, ...photos } }));
      setCapture(null);
      setReply({ text: 'Photos taken. Call BFL Customer Services and tell them what you found.', tone: 'ok' });
    }
  };

  const cancelCapture = () => {
    const c = captureClaim;
    setCapture(null);
    if (c) setReply({ text: `${infoOf(c.lineId).label} is in the claims, but BFL needs the photos before you accept.`, tone: 'warn', chips: [{ label: 'Open the camera', run: () => setCapture({ kind: 'claim', claimId: c.id }) }] });
  };

  // ── Totals ─────────────────────────────────────────────────────────

  const claimTotal = draft.claims.reduce((s, c) => s + claimValue(c), 0);
  const closedOn = closed.on && Object.keys(closed.problems).length > 0;
  const checkedFirst = (c: Claim) => (commodity?.outcome === 'lost' && inMissing(c.lineId)
    ? `all the ${commodity.label} was missing and BFL couldn't recover it`
    : closedOn && c.reason !== 'price' ? 'it was delivered while the shop was closed' : doorInvestigation(po, siteId, c));
  const incomplete = draft.claims.filter((c) => problemOf(c));
  const notProbed = groupsToProbe.filter((g) => !draft.temps[g.id]?.reading.trim());
  const notDone = zones.filter((z) => !draft.done.includes(z.id));
  const settled = infos.filter((i) => i.line.bflException);
  const blockers = [
    ...(commodity && !commodity.outcome ? [`Call BFL about the missing ${commodity.label} and choose what they said.`] : []),
    ...(closedBlocker(closed) ? [closedBlocker(closed)!] : []),
    ...notProbed.map((g) => `Probe the ${g.label.toLowerCase()} and say the reading.`),
    ...incomplete.map((c) => `${infoOf(c.lineId).label}: ${problemOf(c)}`),
  ];

  const accept = () => {
    setTried(true);
    if (blockers.length) return;
    const investigate = Object.fromEntries(draft.claims.flatMap((c) => { const why = checkedFirst(c); return why ? [[c.id, why]] : []; }));
    const url = acceptWalk(po, siteId, { ...draft, closed }, investigate);
    writePretState(key, EMPTY_DRAFT);
    onDone(url);
  };

  // ── Layout ─────────────────────────────────────────────────────────

  const minsLeft = Math.max(0, Math.round((cutoff.getTime() - now.getTime()) / 60000));

  const commodityCard = commodity ? (
    <CommodityCard label={commodity.label} lines={infos.filter((i) => inMissing(i.line.id)).length} outcome={commodity.outcome} onOutcome={(o) => recordCommodity(commodity, o)} />
  ) : null;
  const flagOf = (id: string) => {
    if (!commodity || commodity.outcome === 'lost' || !inMissing(id)) return undefined;
    return commodity.outcome === 'today' ? { text: 'None came. BFL brings it today', alert: false }
      : commodity.outcome === 'tomorrow' ? { text: 'None came. Coming tomorrow', alert: false }
        : { text: 'None came. Call BFL', alert: true };
  };

  const main = step === 'start'
    ? (
      <StartStep
        {...{ person, infos, zones, groupsToProbe, draft, setDraft, settled, late, closed, setClosed }}
        commodityCard={commodityCard}
        onGo={() => goTo(zones[0]?.id ?? 'review')}
        onSay={handle}
        onClosedPhotos={() => setCapture({ kind: 'closed' })}
      />
    )
    : step === 'review'
      ? <ReviewStep {...{ infos, draft, settled, notDone, blockers, tried, problemOf, infoOf, checkedFirst, inMissing }} onAccept={accept} onGo={goTo} onOpen={(c) => resume(c)} />
      : (
        <ZoneStep
          zone={zoneById(step)}
          infos={linesIn(step)}
          draft={draft}
          focus={focus}
          reading={reading?.zone === step ? readingLine?.line.id : undefined}
          onTile={(id) => setSheet(id)}
          onAllHere={() => closeZone(step)}
          readingNow={reading?.zone === step}
          readingAt={reading?.zone === step ? reading.index : 0}
          onNext={() => { if (readingLine) { markOk(readingLine.line.id); advance(); } }}
          onStop={() => { setReading(null); voice.stop(); }}
          problemOf={problemOf}
          flagOf={flagOf}
          top={commodity && linesIn(step).some((i) => inMissing(i.line.id)) ? commodityCard : null}
          narrow={narrow}
        />
      );

  function resume(c: Claim) {
    const missingPhotos = photosNeeded(c, infoOf(c.lineId).line.name).some((s) => !c.photos?.[s.key]);
    if (missingPhotos) setCapture({ kind: 'claim', claimId: c.id });
    else followUp(c);
    setTrayOpen(false);
  }

  const tray = (
    <Tray
      claims={draft.claims}
      infoOf={infoOf}
      problemOf={problemOf}
      total={claimTotal}
      onOpen={resume}
      onRemove={removeWithUndo}
      onReview={() => { goTo('review'); setTrayOpen(false); }}
    />
  );

  return createPortal(
    <div style={SHELL}>
      <header style={TOP}>
        <button type="button" onClick={onExit} style={GHOST_BTN}><X size={20} aria-hidden /> Save and exit</button>
        <div style={{ flex: '1 1 160px', minWidth: 0 }}>
          <div style={{ fontSize: 17, fontWeight: 700, whiteSpace: 'nowrap' }}>{narrow ? 'BFL' : 'BFL delivery'} · {po.poNumber}</div>
          <div style={{ fontSize: 14, color: MUTED }}>{narrow ? '' : `${po.lines.length} lines · `}{draft.done.length} of {zones.length} groups checked</div>
        </div>
        <div role="status" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 12px', borderRadius: R, background: T.white, ...(late ? { background: ALERT.edge } : minsLeft <= 30 ? WARN_NOTE : null), color: INK, fontSize: 14, fontWeight: 600 }}>
          <Clock size={16} aria-hidden /> {late ? 'Claims closed at 11:00' : `${narrow ? 'Claim by' : 'Claims close at'} 11:00 · ${minsLeft >= 60 ? `${Math.floor(minsLeft / 60)}h ${minsLeft % 60}m` : `${minsLeft}m`} left`}
        </div>
        {narrow && step !== 'review' && (
          <button type="button" onClick={() => setTrayOpen(true)} style={GHOST_BTN} aria-haspopup="dialog">
            {plural(draft.claims.length, 'claim')}{draft.claims.length ? ` · ${gbp(claimTotal)}` : ''}
          </button>
        )}
      </header>

      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: narrow ? 'column' : 'row' }}>
        <Rail step={step} zones={zones} infos={infos} draft={draft} narrow={narrow} onGo={goTo} startDue={commodity && !commodity.outcome ? 'Call BFL' : closedBlocker(closed) ? 'Needs you' : notProbed.length ? 'Probe first' : undefined} />

        <main style={{ flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <div style={{ flex: 1, minHeight: 0, overflow: 'auto', padding: `${(narrow ? PAD_NARROW : PAD_WIDE)[0]}px ${(narrow ? PAD_NARROW : PAD_WIDE)[1]}px 12px` }}>{main}</div>
          <CommandBar
            inputRef={input}
            text={text}
            setText={setText}
            onSubmit={() => handle(text)}
            reply={reply}
            onDismiss={() => setReply(null, false)}
            voice={voice}
            walkLines={walkLines}
            infoOf={infoOf}
            onFind={(id) => { setText(''); show(id); setSheet(id); }}
            rankOf={rankOf}
            asking={!!asking}
          />
        </main>

        {!narrow && step !== 'review' && <aside aria-label="Claims" style={{ width: 320, flexShrink: 0, borderLeft: `1px solid ${LINE}`, background: T.white, display: 'flex', flexDirection: 'column', minHeight: 0 }}>{tray}</aside>}
      </div>

      {narrow && trayOpen && (
        <div role="dialog" aria-modal="true" aria-label="Claims" style={{ position: 'fixed', inset: 0, zIndex: 5010, background: SCRIM, display: 'flex', justifyContent: 'flex-end' }} onClick={() => setTrayOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: 'min(380px, 100%)', height: '100%', background: T.white, display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end', padding: 10 }}><button type="button" onClick={() => setTrayOpen(false)} aria-label="Close claims" style={ICON_BTN}><X size={20} aria-hidden /></button></div>
            {tray}
          </div>
        </div>
      )}

      {sheet && (
        <LineSheet
          info={infoOf(sheet)}
          claims={claimsOn(sheet)}
          ok={draft.ok.includes(sheet)}
          late={late}
          problemOf={problemOf}
          onClose={() => setSheet(null)}
          onOk={() => { markOk(sheet); setReply({ text: `${infoOf(sheet).label}, all here.`, tone: 'ok' }); setSheet(null); }}
          onReason={(reason, qty) => { const id = sheet; setSheet(null); raise(id, reason === 'short' ? { reason, arrived: qty } : { reason, qty }); }}
          onOpenClaim={(c) => { setSheet(null); resume(c); }}
          onRemove={(c) => { setSheet(null); removeWithUndo(c); }}
          refused={draft.refusals[sheet]}
          onRefuse={(code, qty) => { const id = sheet; setSheet(null); refuse(id, code, qty); }}
          onUnrefuse={() => { const id = sheet; setSheet(null); unrefuse(id); }}
          onPrice={(expected, qty) => { const id = sheet; setSheet(null); queryPrice(id, expected, qty); }}
        />
      )}

      {capture?.kind === 'claim' && captureClaim && (
        <CameraFlow
          heading={`${infoOf(captureClaim.lineId).label} · ${claimWords(captureClaim, infoOf(captureClaim.lineId).line.unit)}`}
          slots={photosNeeded(captureClaim, infoOf(captureClaim.lineId).line.name).filter((s) => !captureClaim.photos?.[s.key])}
          needs={{ useBy: BFL_REASONS[captureClaim.reason]?.useBy, batch: BFL_REASONS[captureClaim.reason]?.batch }}
          readLabel={() => fillLabel(infoOf(captureClaim.lineId), captureClaim.reason)}
          onDone={onCaptured}
          onCancel={cancelCapture}
        />
      )}
      {capture?.kind === 'temp' && (
        <CameraFlow
          heading={`${capture.group === 'chilled' ? 'Chilled' : 'Frozen'} at ${draft.temps[capture.group]?.reading}°C`}
          slots={BFL_REASONS.temperature.photos.filter((s) => s.key !== 'product' || infos.some((i) => isFrozen(i.line.name)))}
          needs={{}}
          onDone={onCaptured}
          onCancel={() => setCapture(null)}
        />
      )}
      {capture?.kind === 'closed' && CLOSED_PROBLEMS.some((p) => p.id in closed.problems && !closed.problems[p.id]) && (
        <CameraFlow
          heading="Delivered while you were closed"
          slots={CLOSED_PROBLEMS.filter((p) => p.id in closed.problems && !closed.problems[p.id]).map((p) => ({ key: p.id, label: p.photo.replace(/^./, (c) => c.toUpperCase()), of: p.photo }))}
          needs={{}}
          onDone={onCaptured}
          onCancel={() => setCapture(null)}
        />
      )}
    </div>,
    document.body,
  );
}

/** "Croissant Plain, BFL alternative" for "Croissant Plain" reads as BFL's own swap, not the name twice. */
function swapTitle(sent: string, ordered: string) {
  const rest = ordered && sent.startsWith(ordered) ? sent.slice(ordered.length).replace(/^[,\s]+/, '') : '';
  return rest ? `BFL swapped ${ordered} for its ${rest.replace(/^BFL\s+/i, 'own ')}` : `BFL sent ${sent} instead of ${ordered}`;
}

function firstWord(t: string, p: Extract<Parsed, { kind: 'problem' }>) {
  const w = t.toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/).find((x) => x.length > 2 && !['only', 'the', 'one', 'two', 'case', 'missing', 'short'].includes(x) && !new RegExp(p.reason).test(x));
  return w ?? 'one';
}

// ── Start ─────────────────────────────────────────────────────────────

function StartStep({ person, infos, zones, groupsToProbe, draft, setDraft, settled, late, closed, setClosed, commodityCard, onGo, onSay, onClosedPhotos }: {
  person: string; infos: Info[]; zones: typeof ZONES; groupsToProbe: typeof TEMP_GROUPS; draft: WalkDraft; setDraft: (fn: (d: WalkDraft) => WalkDraft) => void;
  settled: Info[]; late: boolean; closed: ClosedCheck; setClosed: (fn: (c: ClosedCheck) => ClosedCheck) => void; commodityCard: ReactNode;
  onGo: () => void; onSay: (t: string) => void; onClosedPhotos: () => void;
}) {
  const subs = settled.filter((i) => i.line.bflException?.kind === 'substitute');
  const others = settled.filter((i) => i.line.bflException?.kind !== 'substitute');
  return (
    <div style={{ maxWidth: 760 }}>
      <h1 style={H1}>BFL is here, {person.split(' ')[0]}.</h1>
      <p style={{ ...LEAD, marginTop: 8 }}>
        {`${infos.length} lines in ${zones.length} groups. Go through each group and tell Edify only what's wrong. Everything else goes into stock as it is.`}
      </p>
      {late && <p role="status" style={{ ...NOTE, ...WARN_NOTE, marginTop: 16 }}><AlertTriangle size={18} aria-hidden fill={ALERT.sign} /> It&apos;s past 11:00. BFL won&apos;t take claims from the door now, so this is just a count.</p>}

      <div style={{ display: 'grid', gap: 14, marginTop: 24 }}>
        {commodityCard}
        {closed.on && <ClosedCard value={closed} onChange={setClosed} onPhotos={onClosedPhotos} />}
        {groupsToProbe.map((g) => {
          const t = draft.temps[g.id];
          const warm = !!t?.reading && Number(t.reading) > g.limit;
          return (
            <section key={g.id} aria-labelledby={`probe-${g.id}`} style={CARD}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                <span aria-hidden style={{ ...BADGE, background: T.lighter, color: T.dark }}><Thermometer size={20} /></span>
                <div style={{ flex: '1 1 220px' }}>
                  <h2 id={`probe-${g.id}`} style={H2}>Probe the {g.label.toLowerCase()}</h2>
                </div>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>{g.label} reading in °C</span>
                  <input
                    inputMode="decimal"
                    value={t?.reading ?? ''}
                    onChange={(e) => setDraft((d) => ({ ...d, temps: { ...d.temps, [g.id]: { ...d.temps[g.id], reading: e.target.value.replace(/[^\d.-]/g, '') } } }))}
                    onBlur={(e) => e.target.value && onSay(`${g.id} ${e.target.value} degrees`)}
                    style={{ ...FIELD_INPUT, width: 96, textAlign: 'center', fontSize: 22, fontWeight: 700 }}
                  />
                  <span style={{ fontSize: 18, fontWeight: 700 }}>°C</span>
                </label>
              </div>
              {t?.reading && <p style={{ ...NOTE, marginTop: 12, ...(warm ? WARN_NOTE : OK_NOTE) }}>{warm ? <AlertTriangle size={18} aria-hidden fill={ALERT.sign} /> : <Check size={18} aria-hidden />} {warm ? `Over ${g.limit}°C. Everything ${g.label.toLowerCase()} is rejected.${t.photos ? ' Photos taken.' : ' Edify needs two photos.'}` : `${t.reading}°C, that's fine.`}</p>}
            </section>
          );
        })}

        {subs.map((i) => {
          const e = i.line.bflException!;
          const back = !!draft.refusals[i.line.id];
          return (
            <section key={i.line.id} aria-labelledby={`sub-${i.line.id}`} style={CARD}>
              <h2 id={`sub-${i.line.id}`} style={H2}>{swapTitle(i.label, displayName(e.otherName ?? ''))}</h2>
              <p style={{ ...SMALL, margin: '4px 0 12px' }}>Keep it and it goes into stock. Send it back and BFL credits it.</p>
              <div role="radiogroup" aria-label={`Keep or send back ${i.label}`} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button type="button" role="radio" aria-checked={!back} onClick={() => setDraft((d) => { const r = { ...d.refusals }; delete r[i.line.id]; return { ...d, refusals: r }; })} style={{ ...CHOICE, ...(!back ? CHOICE_ON : null) }}>Keep it</button>
                <button type="button" role="radio" aria-checked={back} onClick={() => setDraft((d) => ({ ...d, refusals: { ...d.refusals, [i.line.id]: { code: 'M', qty: arrivedOf(i.line) } } }))} style={{ ...CHOICE, ...(back ? CHOICE_ON : null) }}>Send it back with the driver</button>
              </div>
            </section>
          );
        })}

      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap', marginTop: 22 }}>
        <button type="button" onClick={onGo} style={PRIMARY_BTN}>Start with {zones[0]?.label.toLowerCase()} <ChevronRight size={20} aria-hidden /></button>
        {!closed.on && <button type="button" onClick={() => setClosed((c) => ({ ...c, on: true }))} style={LINK_BTN}>It came while we were closed</button>}
      </div>

      {others.length > 0 && (
        <details style={{ ...CARD, marginTop: 22, padding: '4px 18px' }}>
          <summary style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 48, cursor: 'pointer', fontSize: 15, fontWeight: 600 }}>
            <ChevronRight size={18} aria-hidden className="walk-disclose" />
            BFL already told us about {plural(others.length, 'line')}. Nothing to claim on {others.length === 1 ? 'it' : 'these'}.
          </summary>
          <ul style={{ margin: 0, padding: '0 0 14px', listStyle: 'none', display: 'grid', gap: 6 }}>
            {others.map((i) => (
              <li key={i.line.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 15 }}>
                <span>{i.label}</span><span style={{ color: MUTED, fontWeight: 600 }}>{exceptionChip(i.line.bflException!)}</span>
              </li>
            ))}
          </ul>
          <style>{`details > summary { list-style: none } details > summary::-webkit-details-marker { display: none } details[open] .walk-disclose { transform: rotate(90deg) }`}</style>
        </details>
      )}
    </div>
  );
}

/** None of a whole group came: BFL Customer Services decides what happens before the shop accepts. */
function CommodityCard({ label, lines, outcome, onOutcome }: { label: string; lines: number; outcome?: CommodityOutcome; onOutcome: (o: CommodityOutcome) => void }) {
  const [changing, setChanging] = useState(false);
  const chosen = COMMODITY_OUTCOMES.find((o) => o.id === outcome);
  return (
    <section aria-labelledby="commodity-title" style={{ ...CARD, ...(chosen ? null : { background: ALERT.fill, borderColor: ALERT.strong }) }}>
      <h2 id="commodity-title" style={{ ...H2, display: 'flex', alignItems: 'center', gap: 8 }}>
        {chosen ? <Check size={18} aria-hidden style={{ color: T.dark }} /> : <AlertTriangle size={18} aria-hidden fill={ALERT.sign} />} All the {label} is missing
      </h2>
      <p style={{ ...SMALL, color: INK, margin: '4px 0 0' }}>None of the {plural(lines, `${label} line`)} came, though BFL&apos;s notice says {lines === 1 ? 'it was' : 'they were'} sent.</p>
      {chosen && !changing ? (
        <p style={{ ...NOTE, ...OK_NOTE, marginTop: 12, justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span>{BFL_SAID[chosen.id]} {chosen.then}</span>
          <button type="button" onClick={() => setChanging(true)} style={{ ...LINK_BTN, minHeight: 40 }}>Change</button>
        </p>
      ) : (
        <>
          <p style={{ fontSize: 15, fontWeight: 600, margin: '10px 0 12px', display: 'flex', alignItems: 'center', gap: 8 }}><Phone size={16} aria-hidden /> Call BFL Customer Services before you accept. The number is on your delivery note.</p>
          <div role="radiogroup" aria-label={`What BFL said about the ${label}`} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8 }}>
            {COMMODITY_OUTCOMES.map((o) => (
              <button key={o.id} type="button" role="radio" aria-checked={outcome === o.id} onClick={() => { onOutcome(o.id); setChanging(false); }} style={{ ...CHOICE, ...(outcome === o.id ? CHOICE_ON : null), display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2, textAlign: 'left' }}>
                <span style={{ fontSize: 15, fontWeight: 700 }}>{o.label}</span>
                <span style={{ fontSize: 13, fontWeight: 500 }}>{o.then}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

/** BFL left it while the shop was shut: a photo of each problem, and a reading if the cold chain broke. */
function ClosedCard({ value, onChange, onPhotos }: { value: ClosedCheck; onChange: (fn: (c: ClosedCheck) => ClosedCheck) => void; onPhotos: () => void }) {
  const picked = CLOSED_PROBLEMS.filter((p) => p.id in value.problems);
  const missing = picked.filter((p) => !value.problems[p.id]);
  const toggle = (id: ClosedProblem) => onChange((c) => {
    const problems = { ...c.problems };
    if (id in problems) delete problems[id];
    else problems[id] = null;
    return { ...c, problems };
  });
  return (
    <section aria-labelledby="closed-title" style={CARD}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <h2 id="closed-title" style={H2}>Delivered while you were closed</h2>
        <button type="button" onClick={() => onChange(() => ({ ...NO_CLOSED }))} style={{ ...LINK_BTN, minHeight: 40 }}>We weren&apos;t closed</button>
      </div>
      <p style={{ ...SMALL, margin: '4px 0 0' }}>What went wrong? Pick all that apply. Edify marks the claims for BFL to investigate.</p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
        {CLOSED_PROBLEMS.map((p) => (
          <button key={p.id} type="button" aria-pressed={p.id in value.problems} onClick={() => toggle(p.id)} style={{ ...CHOICE, ...(p.id in value.problems ? CHOICE_ON : null) }}>{p.label}</button>
        ))}
      </div>
      {picked.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', marginTop: 14 }}>
          {missing.length
            ? <button type="button" onClick={onPhotos} style={SECONDARY_BTN}><Camera size={18} aria-hidden /> {missing.length === 1 ? `Photo of ${missing[0].photo}` : `Take the ${missing.length} photos`}</button>
            : <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 15, fontWeight: 600 }}><Check size={18} aria-hidden style={{ color: T.dark }} /> {picked.length === 1 ? 'Photo taken' : 'Photos taken'}</span>}
          {picked.some((p) => p.probe) && (
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 15, fontWeight: 600 }}>
              Fridge or freezer reading
              <input inputMode="decimal" value={value.reading} onChange={(e) => { const reading = e.target.value.replace(/[^\d.-]/g, ''); onChange((c) => ({ ...c, reading })); }} style={{ ...FIELD_INPUT, width: 84, textAlign: 'center', fontWeight: 700 }} />
              °C
            </label>
          )}
        </div>
      )}
      {picked.length > 0 && <p style={{ ...NOTE, ...WARN_NOTE, marginTop: 14 }}><Phone size={16} aria-hidden /> Call BFL Customer Services and tell them what you found. The number is on your delivery note. Claim anything spoiled as you go.</p>}
    </section>
  );
}

// ── A group ───────────────────────────────────────────────────────────

function ZoneStep({ zone, infos, draft, focus, reading, readingNow, readingAt, onTile, onAllHere, onNext, onStop, problemOf, flagOf, top, narrow }: {
  narrow: boolean; zone: (typeof ZONES)[number]; infos: Info[]; draft: WalkDraft; focus: string | null; reading?: string; readingNow: boolean; readingAt: number;
  onTile: (id: string) => void; onAllHere: () => void; onNext: () => void; onStop: () => void; problemOf: (c: Claim) => string | null;
  flagOf: (id: string) => Flag | undefined; top: ReactNode;
}) {
  const lines = infos.map((i) => i.line);
  const watch = new Map(infos.filter((i) => !i.line.bflException).map((i) => [i.line.id, watchReason(i.line, lines)] as const).filter(([, why]) => why).slice(0, 3));
  const ordered = [...infos.filter((i) => watch.has(i.line.id)), ...infos.filter((i) => !watch.has(i.line.id))];
  const done = draft.done.includes(zone.id);
  const claims = draft.claims.filter((c) => infos.some((i) => i.line.id === c.lineId));
  const [padT, padX] = narrow ? PAD_NARROW : PAD_WIDE;
  return (
    <div>
      <div style={{ position: 'sticky', top: -padT, zIndex: 2, margin: `-${padT}px -${padX}px 0`, padding: `${padT}px ${padX}px 14px`, background: PAPER, borderBottom: `1px solid ${LINE}` }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 280px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span aria-hidden style={{ width: 14, height: 14, borderRadius: 4, background: zone.colour }} />
            <h1 style={{ ...H1, fontSize: 30 }}>{zone.label}</h1>
          </div>
          <p style={{ ...LEAD, margin: '6px 0 0' }}>{plural(infos.length, 'line')}{claims.length ? ` · ${plural(claims.length, 'claim')}` : ''}. {done ? 'Done.' : zone.why}</p>
        </div>
        <button type="button" onClick={onAllHere} style={PRIMARY_BTN}><Check size={20} aria-hidden /> {done ? 'Done' : 'All here'}</button>
      </div>

      {readingNow && (
        <div role="status" style={{ ...NOTE, marginTop: 16, background: T.dark, color: T.white, justifyContent: 'space-between' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Volume2 size={18} aria-hidden /> Reading {readingAt + 1} of {infos.length}. Say &ldquo;yes&rdquo; or what&apos;s wrong.</span>
          <span style={{ display: 'flex', gap: 8 }}>
            <button type="button" onClick={onStop} style={{ ...GHOST_BTN, color: T.white, borderColor: 'rgba(255,255,255,0.5)' }}>Stop</button>
            <button type="button" onClick={onNext} style={{ ...GHOST_BTN, color: T.white, borderColor: 'rgba(255,255,255,0.5)' }}>Yes, next</button>
          </span>
        </div>
      )}
      </div>

      {top && <div style={{ marginTop: 22 }}>{top}</div>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 10, marginTop: 22 }}>
        {ordered.map((i) => <Tile key={i.line.id} info={i} draft={draft} focus={focus} reading={reading} onTap={onTile} problemOf={problemOf} flag={flagOf(i.line.id)} why={done ? undefined : watch.get(i.line.id) ?? undefined} />)}
      </div>
    </div>
  );
}

type Flag = { text: string; alert: boolean };

function Tile({ info, draft, focus, reading, onTap, problemOf, flag, why }: {
  info: Info; draft: WalkDraft; focus: string | null; reading?: string; onTap: (id: string) => void; problemOf: (c: Claim) => string | null; flag?: Flag; why?: string;
}) {
  const { line } = info;
  const claims = draft.claims.filter((c) => c.lineId === line.id);
  const refused = draft.refusals[line.id];
  const ok = draft.ok.includes(line.id) || draft.done.includes(info.zone);
  const open = claims.some((c) => problemOf(c));
  const tone = claims.length || flag?.alert ? 'claim' : info.settled || refused || flag ? 'settled' : ok ? 'ok' : 'idle';
  const status = claims.length
    ? claims.map((c) => claimWords(c, line.unit)).join(', ')
    : flag ? flag.text : refused ? `${plural(refused.qty, line.unit)} going back: ${refused.what ? `${refused.what.toLowerCase()} came instead` : refusalLabel(refused.code).toLowerCase()}` : line.bflException ? `BFL: ${exceptionChip(line.bflException)}` : ok ? 'All here' : '';
  const ring = reading === line.id ? T.bright : focus === line.id ? T.bright : undefined;
  return (
    <button
      id={`tile-${line.id}`}
      type="button"
      onClick={() => onTap(line.id)}
      aria-label={`${info.label}, ${plural(info.expected, line.unit)}${status ? `. ${status}` : ''}${open ? '. Needs evidence' : ''}`}
      aria-current={reading === line.id ? 'true' : undefined}
      style={{
        position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 6, textAlign: 'left',
        minHeight: 92, padding: '12px 14px', borderRadius: R, cursor: 'pointer', fontFamily: 'inherit',
        borderWidth: ring ? 3 : 1, borderStyle: 'solid',
        borderColor: ring ?? (tone === 'claim' ? ALERT.strong : LINE),
        background: tone === 'claim' ? ALERT.fill : tone === 'settled' ? T.surface : T.white,
        color: INK,
        boxShadow: ring ? '0 0 0 4px rgba(67, 116, 239, 0.18)' : 'none',
      }}
    >
      <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ fontSize: 15, fontWeight: 600, lineHeight: 1.3 }}>{info.label}</span>
        {tone === 'ok' && <Check size={18} aria-hidden style={{ color: T.dark, flexShrink: 0 }} />}
        {tone === 'claim' && (open ? <Camera size={18} aria-hidden style={{ color: INK, flexShrink: 0 }} /> : <AlertTriangle size={18} aria-hidden fill={ALERT.sign} style={{ color: INK, flexShrink: 0 }} />)}
      </span>
      <span style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.01em' }}>{plural(info.expected, line.unit)}</span>
      {why && !status && <span style={{ fontSize: 13, color: MUTED, lineHeight: 1.35 }}>{why}</span>}
      {status && <span style={{ fontSize: 13, fontWeight: 600, color: tone === 'claim' || tone === 'ok' ? INK : MUTED, lineHeight: 1.35 }}>{status.replace(/^./, (c) => c.toUpperCase())}{open ? '. Needs a photo' : ''}</span>}
    </button>
  );
}

// ── Tapping a tile ────────────────────────────────────────────────────

const SHEET_REASONS: { id: WalkReason; label: string; hint: string }[] = [
  { id: 'missing', label: 'Missing', hint: 'None came' },
  { id: 'short', label: 'Fewer came', hint: 'Say how many did' },
  { id: 'damaged', label: 'Damaged', hint: 'Crushed, split, leaking' },
  { id: 'quality', label: 'Poor quality', hint: 'Mouldy, bruised, off' },
  { id: 'short-life', label: 'Short shelf life', hint: 'Use-by too close' },
  { id: 'wrong', label: 'Wrong product', hint: 'Something else came' },
];

function LineSheet({ info, claims, ok, late, problemOf, onClose, onOk, onReason, onOpenClaim, onRemove, refused, onRefuse, onUnrefuse, onPrice }: {
  info: Info; claims: Claim[]; ok: boolean; late: boolean; problemOf: (c: Claim) => string | null;
  onClose: () => void; onOk: () => void; onReason: (r: WalkReason, qty: number) => void; onOpenClaim: (c: Claim) => void; onRemove: (c: Claim) => void;
  refused?: WalkDraft['refusals'][string]; onRefuse: (code: string, qty: number) => void; onUnrefuse: () => void; onPrice: (expected: number, qty: number) => void;
}) {
  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState<WalkReason | null>(null);
  const [mode, setMode] = useState<'refuse' | 'price' | null>(null);
  const isSub = info.line.bflException?.kind === 'substitute';
  const [code, setCode] = useState<string>(refused?.code ?? (isSub ? 'M' : ''));
  const [expected, setExpected] = useState('');
  const asked = Number(expected);
  const priceOk = expected.trim() !== '' && asked >= 0 && asked < info.line.price;
  const pricedAlready = claims.some((c) => c.reason === 'price');
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => { first.current?.focus(); }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  const { line } = info;
  const max = reason === 'short' ? info.expected - 1 : info.expected;
  const stepper = (lo: number, hi: number) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 10 }}>
      <button type="button" onClick={() => setQty((q) => Math.max(lo, q - 1))} aria-label="One fewer" style={STEP_BTN}><Minus size={20} aria-hidden /></button>
      <span aria-live="polite" style={{ minWidth: 110, textAlign: 'center', fontSize: 24, fontWeight: 700 }}>{plural(qty, line.unit)}</span>
      <button type="button" onClick={() => setQty((q) => Math.min(hi, q + 1))} aria-label="One more" style={STEP_BTN}><Plus size={20} aria-hidden /></button>
    </div>
  );
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 5010, background: SCRIM, display: 'grid', placeItems: 'center', padding: 16 }} onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="sheet-title" onClick={(e) => e.stopPropagation()} style={{ width: 'min(560px, 100%)', maxHeight: '90vh', overflow: 'auto', background: T.white, borderRadius: R_LG, padding: 24, color: INK }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <h2 id="sheet-title" style={{ ...H1, fontSize: 24 }}>{info.label}</h2>
            <p style={{ ...LEAD, margin: '4px 0 0' }}>{plural(info.expected, line.unit)} due · {gbp(line.price)} a {line.unit}</p>
          </div>
          <button ref={first} type="button" onClick={onClose} aria-label="Close" style={ICON_BTN}><X size={20} aria-hidden /></button>
        </div>

        {claims.length > 0 && (
          <ul style={{ listStyle: 'none', margin: '16px 0 0', padding: 0, display: 'grid', gap: 8 }}>
            {claims.map((c) => (
              <li key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: R, background: ALERT.fill, borderWidth: 1, borderStyle: 'solid', borderColor: ALERT.edge }}>
                <button type="button" onClick={() => onOpenClaim(c)} style={{ flex: 1, textAlign: 'left', background: 'transparent', borderWidth: 0, padding: 0, cursor: 'pointer', fontFamily: 'inherit', color: INK }}>
                  <div style={{ fontSize: 15, fontWeight: 600 }}>{claimWords(c, line.unit)}</div>
                  <div style={{ fontSize: 13, color: problemOf(c) ? INK : MUTED, fontWeight: 600 }}>{problemOf(c) ?? `${gbp(claimValue(c))}, ready to send`}</div>
                </button>
                <button type="button" onClick={() => onRemove(c)} aria-label={`Remove the ${reasonById(c.reason).label.toLowerCase()} claim`} style={ICON_BTN}><X size={18} aria-hidden /></button>
              </li>
            ))}
          </ul>
        )}
        {refused && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: claims.length ? 8 : 16, padding: '10px 12px', borderRadius: R, background: T.surface }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 15, fontWeight: 600 }}>{plural(refused.qty, line.unit)} going back with the driver</div>
              <div style={{ fontSize: 13, color: MUTED, fontWeight: 600 }}>{refused.what ? `${refused.what} came instead` : refusalLabel(refused.code)}. BFL credits it.</div>
            </div>
            <button type="button" onClick={onUnrefuse} aria-label="Keep it instead" style={ICON_BTN}><X size={18} aria-hidden /></button>
          </div>
        )}

        {info.settled ? (
          <p style={{ ...NOTE, marginTop: 16, background: T.surface }}>BFL already credits this: {exceptionChip(line.bflException!).toLowerCase()}. Nothing to claim.</p>
        ) : mode === 'refuse' ? (
          <div style={{ marginTop: 18 }}>
            <div id="refuse-why" style={{ fontSize: 15, fontWeight: 700 }}>Why is it going back?</div>
            <div role="radiogroup" aria-labelledby="refuse-why" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8, marginTop: 10 }}>
              {REFUSALS.filter((r) => r.code !== 'M' || isSub).map((r) => (
                <button key={r.code} type="button" role="radio" aria-checked={code === r.code} onClick={() => setCode(r.code)} style={{ ...CHOICE, ...(code === r.code ? CHOICE_ON : null), textAlign: 'left' }}>{r.label}</button>
              ))}
            </div>
            {info.expected > 1 && <><div style={{ fontSize: 15, fontWeight: 700, marginTop: 18 }}>How many are going back?</div>{stepper(1, info.expected)}</>}
            <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
              <button type="button" disabled={!code} onClick={() => onRefuse(code, qty)} style={{ ...PRIMARY_BTN, ...(code ? null : { opacity: 0.5, cursor: 'not-allowed' }) }}>Send {plural(qty, line.unit)} back</button>
              <button type="button" onClick={() => setMode(null)} style={SECONDARY_BTN}>Back</button>
            </div>
          </div>
        ) : late ? (
          <>
            <p style={{ ...NOTE, ...WARN_NOTE, marginTop: 16 }}>It&apos;s past 11:00, so BFL won&apos;t take a claim from the door. Raise a special credit from the delivery page once it&apos;s accepted.</p>
            {!refused && <button type="button" onClick={() => { setMode('refuse'); setQty(info.expected); }} style={{ ...LINK_BTN, marginTop: 14 }}>Send it back with the driver</button>}
          </>
        ) : mode === 'price' ? (
          <div style={{ marginTop: 18 }}>
            <label htmlFor="expected-price" style={{ fontSize: 15, fontWeight: 700 }}>What price did you expect, per {line.unit}?</label>
            <p style={{ ...SMALL, margin: '2px 0 0' }}>The invoice says {gbp(line.price)}.</p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}>
              <span style={{ fontSize: 20, fontWeight: 700 }}>£</span>
              <input id="expected-price" inputMode="decimal" value={expected} onChange={(e) => setExpected(e.target.value.replace(/[^\d.]/g, ''))} style={{ ...FIELD_INPUT, width: 120, fontSize: 20, fontWeight: 700 }} />
            </div>
            {expected.trim() !== '' && !priceOk && <p role="status" style={{ ...NOTE, ...WARN_NOTE, marginTop: 12 }}>That isn&apos;t below {gbp(line.price)}, so there&apos;s nothing to claim.</p>}
            {info.expected > 1 && <><div style={{ fontSize: 15, fontWeight: 700, marginTop: 18 }}>How many at that price?</div>{stepper(1, info.expected)}</>}
            <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
              <button type="button" disabled={!priceOk} onClick={() => onPrice(Math.round(asked * 100) / 100, qty)} style={{ ...PRIMARY_BTN, ...(priceOk ? null : { opacity: 0.5, cursor: 'not-allowed' }) }}>Add the price query</button>
              <button type="button" onClick={() => setMode(null)} style={SECONDARY_BTN}>Back</button>
            </div>
          </div>
        ) : reason ? (
          <div style={{ marginTop: 18 }}>
            <div style={{ fontSize: 15, fontWeight: 700 }}>{reason === 'short' ? 'How many came?' : `How many ${reason === 'missing' ? 'are missing' : 'are affected'}?`}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 10 }}>
              <button type="button" onClick={() => setQty((q) => Math.max(reason === 'short' ? 0 : 1, q - 1))} aria-label="One fewer" style={STEP_BTN}><Minus size={20} aria-hidden /></button>
              <span aria-live="polite" style={{ minWidth: 110, textAlign: 'center', fontSize: 24, fontWeight: 700 }}>{plural(qty, line.unit)}</span>
              <button type="button" onClick={() => setQty((q) => Math.min(max, q + 1))} aria-label="One more" style={STEP_BTN}><Plus size={20} aria-hidden /></button>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
              <button type="button" onClick={() => onReason(reason, qty)} style={PRIMARY_BTN}>{reason === 'short' || reason === 'missing' ? 'Add the claim' : <><Camera size={18} aria-hidden /> Take the photos</>}</button>
              <button type="button" onClick={() => setReason(null)} style={SECONDARY_BTN}>Back</button>
            </div>
          </div>
        ) : (
          <>
            <button type="button" onClick={onOk} style={{ ...PRIMARY_BTN, width: '100%', marginTop: 18, justifyContent: 'center' }} aria-pressed={ok}><Check size={20} aria-hidden /> All here</button>
            <div style={{ fontSize: 14, fontWeight: 700, color: MUTED, margin: '18px 0 8px' }}>Or what&apos;s wrong?</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8 }}>
              {SHEET_REASONS.filter((r) => r.id !== 'short' || info.expected > 1).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => (r.id === 'missing' ? onReason('missing', info.expected) : info.expected === 1 && r.id !== 'short' ? onReason(r.id, 1) : (setReason(r.id), setQty(r.id === 'short' ? Math.max(0, info.expected - 1) : 1)))}
                  style={{ ...CHOICE, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2, minHeight: 64, textAlign: 'left' }}
                >
                  <span style={{ fontSize: 15, fontWeight: 700 }}>{r.label}</span>
                  <span style={{ fontSize: 13, color: MUTED }}>{r.hint}</span>
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginTop: 14 }}>
              {!pricedAlready && <button type="button" onClick={() => { setMode('price'); setQty(info.expected); }} style={LINK_BTN}>The price is wrong</button>}
              {!refused && <button type="button" onClick={() => { setMode('refuse'); setQty(info.expected); }} style={LINK_BTN}>Send it back with the driver</button>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ── Rail, tray and review ─────────────────────────────────────────────

function Rail({ step, zones, infos, draft, narrow, onGo, startDue }: { step: Step; zones: typeof ZONES; infos: Info[]; draft: WalkDraft; narrow: boolean; onGo: (s: Step) => void; startDue?: string }) {
  const item = (id: Step, label: string, sub: string, mark: ReactNode, colour?: string) => (
    <li key={id}>
      <button type="button" onClick={() => onGo(id)} aria-current={step === id ? 'step' : undefined} style={{
        display: 'flex', alignItems: 'center', gap: 10, width: narrow ? 'auto' : '100%', minHeight: 56, padding: '8px 12px', borderRadius: R, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left', whiteSpace: 'nowrap',
        borderWidth: 0, background: step === id ? T.white : 'transparent', color: INK, boxShadow: step === id ? '0 1px 3px rgba(8, 32, 94, 0.14)' : 'none',
      }}>
        <span aria-hidden style={{ width: 10, height: 28, borderRadius: 3, background: colour ?? 'transparent', flexShrink: 0 }} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontSize: 15, fontWeight: step === id ? 700 : 600 }}>{label}</span>
          <span style={{ display: 'block', fontSize: 13, color: MUTED }}>{sub}</span>
        </span>
        {mark}
      </button>
    </li>
  );
  return (
    <nav aria-label="Delivery groups" style={{ width: narrow ? 'auto' : 232, flexShrink: 0, borderRight: narrow ? 'none' : `1px solid ${LINE}`, borderBottom: narrow ? `1px solid ${LINE}` : 'none', padding: narrow ? '6px 10px' : '16px 10px', overflow: 'auto' }}>
      <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: narrow ? 'row' : 'column', gap: 4 }}>
        {item('start', 'Before you unpack', startDue ?? 'Done', startDue ? null : <Check size={18} aria-label="Done" style={{ color: T.dark }} />, INK)}
        {zones.map((z) => {
          const lines = infos.filter((i) => i.zone === z.id);
          const n = draft.claims.filter((c) => lines.some((i) => i.line.id === c.lineId)).length;
          const done = draft.done.includes(z.id);
          return item(z.id, z.label, `${lines.length} lines${n ? ` · ${plural(n, 'claim')}` : ''}`, done ? <Check size={18} aria-label="Done" style={{ color: T.dark }} /> : null, z.colour);
        })}
        {item('review', 'Review and accept', `${plural(draft.claims.length, 'claim')}`, null, T.bright)}
      </ol>
    </nav>
  );
}

function Tray({ claims, infoOf, problemOf, total, onOpen, onRemove, onReview }: {
  claims: Claim[]; infoOf: (id: string) => Info; problemOf: (c: Claim) => string | null; total: number; onOpen: (c: Claim) => void; onRemove: (c: Claim) => void; onReview: () => void;
}) {
  return (
    <>
      <div style={{ padding: '20px 18px 10px' }}>
        <h2 style={H2}>Claims</h2>
        <p style={{ ...SMALL, margin: '2px 0 0' }}>{claims.length ? `${plural(claims.length, 'claim')} · ${gbp(total)}` : 'Nothing yet. Say what\'s wrong as you find it.'}</p>
      </div>
      <ul style={{ listStyle: 'none', margin: 0, padding: '0 12px', flex: 1, minHeight: 0, overflow: 'auto', display: 'grid', alignContent: 'start', gap: 8 }}>
        {claims.map((c) => {
          const i = infoOf(c.lineId);
          const problem = problemOf(c);
          const photos = c.photos ? Object.values(c.photos) : [];
          return (
            <li key={c.id} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', padding: 12, borderRadius: R, background: ALERT.fill, borderWidth: 1, borderStyle: 'solid', borderColor: problem ? ALERT.strong : ALERT.edge }}>
              <button type="button" onClick={() => onOpen(c)} style={{ flex: 1, minWidth: 0, textAlign: 'left', background: 'transparent', borderWidth: 0, padding: 0, cursor: 'pointer', fontFamily: 'inherit', color: INK }}>
                <div style={{ fontSize: 15, fontWeight: 700 }}>{i.label}</div>
                <div style={{ fontSize: 14 }}>{claimWords(c, i.line.unit)} · {gbp(claimValue(c))}</div>
                {c.comment && <div style={{ fontSize: 13, color: MUTED }}>&ldquo;{c.comment}&rdquo;</div>}
                {photos.length > 0 && (
                  <div style={{ display: 'flex', gap: 4, marginTop: 6 }}>
                    {photos.map((p, n) => p.src === 'demo'
                      ? <span key={n} aria-hidden style={{ width: 32, height: 32, borderRadius: 6, background: T.lighter, color: T.dark, display: 'grid', placeItems: 'center' }}><Camera size={14} /></span>
                      // eslint-disable-next-line @next/next/no-img-element
                      : <img key={n} src={p.src} alt="" style={{ width: 32, height: 32, borderRadius: 6, objectFit: 'cover' }} />)}
                    <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>{plural(photos.length, 'photo')}</span>
                  </div>
                )}
                <div style={{ fontSize: 13, fontWeight: 600, marginTop: 4, color: problem ? INK : T.dark }}>{problem ?? 'Ready to send'}</div>
              </button>
              <button type="button" onClick={() => onRemove(c)} aria-label={`Remove the ${i.label} claim`} style={{ ...ICON_BTN, width: 40, height: 40, background: T.white }}><X size={16} aria-hidden /></button>
            </li>
          );
        })}
      </ul>
      <div style={{ padding: 14, borderTop: `1px solid ${LINE}` }}>
        <button type="button" onClick={onReview} style={{ ...PRIMARY_BTN, width: '100%', justifyContent: 'center' }}>Review and accept</button>
      </div>
    </>
  );
}

function ReviewStep({ infos, draft, settled, notDone, blockers, tried, problemOf, infoOf, checkedFirst, inMissing, onAccept, onGo, onOpen }: {
  infos: Info[]; draft: WalkDraft; settled: Info[]; notDone: typeof ZONES; blockers: string[]; tried: boolean; inMissing: (id: string) => boolean;
  problemOf: (c: Claim) => string | null; infoOf: (id: string) => Info; checkedFirst: (c: Claim) => string | undefined; onAccept: () => void; onGo: (s: Step) => void; onOpen: (c: Claim) => void;
}) {
  const claimed = new Set(draft.claims.map((c) => c.lineId));
  const asIs = infos.filter((i) => !claimed.has(i.line.id) && !i.line.bflException && !draft.refusals[i.line.id] && !inMissing(i.line.id)).length;
  const straight = draft.claims.filter((c) => !checkedFirst(c));
  const checks = draft.claims.filter((c) => checkedFirst(c));
  const sum = (cs: Claim[]) => cs.reduce((s, c) => s + claimValue(c), 0);
  const summary = !draft.claims.length
    ? 'No claims.'
    : checks.length && straight.length
      ? `${gbp(sum(straight))} goes straight to BFL. BFL checks the other ${gbp(sum(checks))} first.`
      : checks.length
        ? `${plural(checks.length, 'claim')} to BFL, ${gbp(sum(checks))}. BFL checks ${checks.length === 1 ? 'it' : 'them'} first.`
        : `${plural(straight.length, 'claim')} to BFL, ${gbp(sum(straight))} credit.`;

  const rows = (cs: Claim[]) => (
    <ul style={{ listStyle: 'none', margin: '10px 0 0', padding: 0, display: 'grid', gap: 2 }}>
      {cs.map((c) => {
        const i = infoOf(c.lineId);
        const note = problemOf(c) ?? checkedFirst(c);
        return (
          <li key={c.id}>
            <button type="button" onClick={() => onOpen(c)} style={{ display: 'flex', width: '100%', justifyContent: 'space-between', gap: 12, minHeight: 48, padding: '6px 0', background: 'transparent', borderWidth: 0, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left', color: INK }}>
              <span>
                <span style={{ display: 'block', fontSize: 15, fontWeight: 600 }}>{i.label}: {claimWords(c, i.line.unit)}</span>
                {note && <span style={{ display: 'block', fontSize: 13, fontWeight: 600, color: problemOf(c) ? INK : MUTED }}>{note.replace(/^./, (ch) => ch.toUpperCase())}</span>}
              </span>
              <span style={{ fontSize: 15, fontWeight: 700 }}>{gbp(claimValue(c))}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
  const group = (id: string, title: string, cs: Claim[], foot?: string) => cs.length > 0 && (
    <section aria-labelledby={id} style={{ ...CARD, marginTop: 14 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
        <h2 id={id} style={H2}>{title}</h2>
        <span style={{ fontSize: 17, fontWeight: 700 }}>{gbp(sum(cs))}</span>
      </div>
      {rows(cs)}
      {foot && <p style={{ ...SMALL, margin: '8px 0 0' }}>{foot}</p>}
    </section>
  );

  return (
    <div style={{ maxWidth: 760 }}>
      <h1 style={H1}>{asIs} lines go into stock as they are.</h1>
      <p style={{ ...LEAD, marginTop: 8 }}>
        {summary} {settled.length ? `BFL credits ${plural(settled.length, 'line')} itself.` : ''}
      </p>

      {notDone.length > 0 && (
        <div role="status" style={{ ...NOTE, ...WARN_NOTE, marginTop: 18, alignItems: 'flex-start' }}>
          <AlertTriangle size={18} aria-hidden fill={ALERT.sign} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            You haven&apos;t been through {listOf(notDone.map((z) => z.label.toLowerCase()))}. Accepting says it all arrived.{' '}
            <button type="button" onClick={() => onGo(notDone[0].id)} style={{ ...LINK_BTN, color: INK, minHeight: 0, padding: 0 }}>Go to {notDone[0].label.toLowerCase()}</button>
          </span>
        </div>
      )}

      {group('to-bfl', 'Goes straight to BFL', straight)}
      {group('bfl-checks', 'BFL checks these first', checks, 'BFL checks before it decides, which can include CCTV of the delivery.')}

      {tried && blockers.length > 0 && (
        <div role="alert" style={{ marginTop: 18, padding: '14px 16px', borderRadius: R, ...WARN_NOTE }}>
          <div style={{ fontSize: 15, fontWeight: 700 }}>Before you accept</div>
          <ul style={{ margin: '6px 0 0', paddingLeft: 20, fontSize: 14, fontWeight: 600, lineHeight: 1.5 }}>{blockers.map((b) => <li key={b}>{b}</li>)}</ul>
        </div>
      )}

      <button type="button" onClick={onAccept} style={{ ...PRIMARY_BTN, marginTop: 22 }}>
        <Check size={22} aria-hidden /> {notDone.length ? 'Accept, the rest all arrived' : 'Accept the delivery'}
      </button>
    </div>
  );
}

// ── The box ───────────────────────────────────────────────────────────

function CommandBar({ inputRef, text, setText, onSubmit, reply, onDismiss, voice, walkLines, infoOf, onFind, rankOf, asking }: {
  inputRef: React.RefObject<HTMLInputElement | null>; text: string; setText: (t: string) => void; onSubmit: () => void; reply: Reply | null; onDismiss: () => void;
  voice: ReturnType<typeof useVoice>; walkLines: WalkLine[]; infoOf: (id: string) => Info; onFind: (id: string) => void; rankOf: (id: string) => number; asking: boolean;
}) {
  const q = text.trim().toLowerCase();
  const results = q.length >= 2 && !/\s(missing|short|damaged|cracked|broken|instead|only)\b/.test(q)
    ? walkLines.filter((l) => l.label.toLowerCase().includes(q) || l.name.toLowerCase().includes(q)).sort((a, b) => rankOf(a.id) - rankOf(b.id)).slice(0, 6)
    : [];
  const listening = voice.state === 'listening';
  const tone = reply?.tone ?? 'info';
  return (
    <div style={{ position: 'relative', padding: '8px 18px 14px', background: PAPER }}>
      {results.length > 0 && (
        <ul role="listbox" aria-label="Matching lines" style={{ position: 'absolute', left: 18, right: 18, bottom: '100%', margin: 0, padding: 8, listStyle: 'none', background: T.white, borderRadius: R_LG, boxShadow: '0 8px 30px rgba(8, 32, 94, 0.18)', display: 'grid', gap: 2 }}>
          {results.map((l) => {
            const i = infoOf(l.id);
            return (
              <li key={l.id} role="option" aria-selected={false}>
                <button type="button" onClick={() => onFind(l.id)} style={{ display: 'flex', width: '100%', alignItems: 'center', gap: 10, minHeight: 48, padding: '6px 10px', borderRadius: R_SM, borderWidth: 0, background: 'transparent', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left', color: INK }}>
                  <span aria-hidden style={{ width: 8, height: 22, borderRadius: 3, background: zoneById(i.zone).colour }} />
                  <span style={{ flex: 1, fontSize: 15, fontWeight: 600 }}>{i.label}</span>
                  <span style={{ fontSize: 14, color: MUTED }}>{plural(i.expected, i.line.unit)} · {zoneById(i.zone).label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div aria-live="polite" style={{ minHeight: reply || voice.interim || voice.error ? undefined : 0 }}>
        {voice.interim && <p style={{ margin: '0 0 8px', fontSize: 17, fontWeight: 600, color: MUTED }}>&ldquo;{voice.interim}&rdquo;</p>}
        {voice.error && <p style={{ ...NOTE, ...WARN_NOTE, margin: '0 0 8px' }}>{voice.error}</p>}
        {reply && (
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 8, padding: '10px 12px', borderRadius: R, background: tone === 'warn' ? ALERT.fill : T.white, color: INK, borderWidth: 1, borderStyle: 'solid', borderColor: tone === 'warn' ? ALERT.edge : LINE }}>
            <span style={{ flex: 1 }}>
              <span style={{ display: 'block', fontSize: 15, fontWeight: 600, lineHeight: 1.4 }}>{reply.text}</span>
              {reply.chips && (
                <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                  {reply.chips.map((c) => <button key={c.label} type="button" onClick={c.run} style={CHIP}>{c.label}</button>)}
                </span>
              )}
            </span>
            {reply.undo && <button type="button" onClick={() => { reply.undo!(); onDismiss(); }} style={{ ...GHOST_BTN, minHeight: 40, background: T.white }}><Undo2 size={16} aria-hidden /> Undo</button>}
            <button type="button" onClick={onDismiss} aria-label="Dismiss" style={{ ...ICON_BTN, width: 40, height: 40, background: tone === 'info' || tone === 'ask' ? T.surface : T.white }}><X size={16} aria-hidden /></button>
          </div>
        )}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); onSubmit(); }} style={{ display: 'flex', alignItems: 'center', gap: 6, height: BAR_H, borderRadius: BAR_H / 2, background: INK }}>
        <button
          type="button"
          onClick={() => (listening ? voice.stop() : voice.supported ? voice.listen(false) : undefined)}
          aria-pressed={listening}
          aria-label={!voice.supported ? "This browser can't listen. Type instead." : listening ? 'Stop listening' : 'Talk to Edify'}
          aria-disabled={!voice.supported}
          style={{ ...BAR_HIT, width: BAR_H, cursor: voice.supported ? 'pointer' : 'not-allowed', opacity: voice.supported ? 1 : 0.6 }}
        >
          <span style={{ position: 'relative', display: 'grid', placeItems: 'center', width: BAR_INNER, height: BAR_INNER, borderRadius: '50%', background: listening ? T.bright : T.white, color: listening ? T.white : INK }}>
            {listening && <span aria-hidden className="walk-pulse" style={{ position: 'absolute', inset: -3, borderRadius: '50%', borderWidth: 2, borderStyle: 'solid', borderColor: T.bright }} />}
            {voice.supported ? <Mic size={18} aria-hidden /> : <MicOff size={18} aria-hidden />}
          </span>
        </button>
        <label style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <Search size={18} aria-hidden style={{ color: T.lighter, flexShrink: 0 }} />
          <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Say or type what&apos;s wrong, or a product to find it</span>
          <input
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={asking ? 'Type your answer' : listening ? 'Listening…' : 'Say or type what\'s wrong'}
            className="walk-input"
            style={{ flex: 1, minWidth: 0, height: BAR_H, borderWidth: 0, outline: 'none', background: 'transparent', color: T.white, fontSize: 16, fontFamily: 'inherit' }}
          />
        </label>
        <button type="button" role="switch" onClick={() => (voice.handsFree ? voice.stop() : voice.listen(true))} disabled={!voice.supported} aria-checked={voice.handsFree} style={{ ...BAR_HIT, paddingRight: BAR_PAD, cursor: 'pointer', opacity: voice.supported ? 1 : 0.5 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, height: BAR_INNER, padding: '0 8px 0 14px', boxSizing: 'border-box', borderRadius: BAR_INNER_R, borderWidth: 1, borderStyle: 'solid', borderColor: 'rgba(255,255,255,0.35)', color: T.white, fontSize: 14, fontWeight: 600 }}>
            Hands-free
            <span aria-hidden style={{ position: 'relative', width: 32, height: 18, borderRadius: 9, background: voice.handsFree ? T.bright : 'rgba(255,255,255,0.3)', flexShrink: 0 }}>
              <span style={{ position: 'absolute', top: 2, left: voice.handsFree ? 16 : 2, width: 14, height: 14, borderRadius: 7, background: T.white, transition: 'left 120ms' }} />
            </span>
          </span>
        </button>
      </form>
      <style>{`@keyframes walkPulse { 0% { transform: scale(1); opacity: .9 } 100% { transform: scale(1.35); opacity: 0 } } .walk-pulse { animation: walkPulse 1.2s ease-out infinite } @media (prefers-reduced-motion: reduce) { .walk-pulse { animation: none } } .walk-input::placeholder { color: ${T.lighter}; opacity: 1 }`}</style>
    </div>
  );
}

const listOf = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

// ── Look: the voice stocktake's colours on the walk's own shapes ──────

const PAPER = T.surface;
const INK = T.navy;
const MUTED = T.caption;
const LINE = T.hair;
const SCRIM = 'rgba(8, 32, 94, 0.45)';
const R_LG = 12;
const R = 8;
const R_SM = 6;
/** The box is a pill; the shapes inside keep the same curve, so their radius is the box's minus the gap to the edge. */
const BAR_H = 44;
const BAR_PAD = 4;
const BAR_INNER = BAR_H - BAR_PAD * 2;
const BAR_INNER_R = BAR_H / 2 - BAR_PAD;
/** The tap area fills the bar's full height; only the shape inside is inset. */
const BAR_HIT: CSSProperties = { display: 'grid', placeItems: 'center', height: BAR_H, padding: 0, borderWidth: 0, background: 'transparent', flexShrink: 0, fontFamily: 'inherit', borderRadius: BAR_H / 2 };
/** Top and side padding of the scrolling area, which the sticky group header reaches back over. */
const PAD_WIDE = [26, 28] as const;
const PAD_NARROW = [18, 18] as const;
const OK_NOTE: CSSProperties = { background: T.white, color: INK, borderWidth: 1, borderStyle: 'solid', borderColor: LINE };
/** Claims, warnings and errors: anything that needs a person to look. */
const ALERT = { fill: '#FFF6D1', edge: '#F5CB45', strong: '#E5A800', sign: '#FFC21A' };
const WARN_NOTE: CSSProperties = { background: ALERT.fill, color: INK, borderWidth: 1, borderStyle: 'solid', borderColor: ALERT.edge };

const SHELL: CSSProperties = { position: 'fixed', inset: 0, zIndex: 5000, display: 'flex', flexDirection: 'column', background: PAPER, color: INK, fontFamily: 'var(--font-primary)' };
const TOP: CSSProperties = { display: 'flex', alignItems: 'center', gap: 14, padding: '12px 18px', borderBottom: `1px solid ${LINE}`, background: T.white, flexWrap: 'wrap' };
const H1: CSSProperties = { margin: 0, fontSize: 34, fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.15 };
const H2: CSSProperties = { margin: 0, fontSize: 18, fontWeight: 700 };
const LEAD: CSSProperties = { margin: 0, fontSize: 17, color: MUTED, lineHeight: 1.45 };
const SMALL: CSSProperties = { fontSize: 14, color: MUTED, lineHeight: 1.45 };
const CARD: CSSProperties = { padding: 18, borderRadius: R_LG, background: T.white, borderWidth: 1, borderStyle: 'solid', borderColor: LINE };
const NOTE: CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, margin: 0, padding: '10px 14px', borderRadius: R, fontSize: 15, fontWeight: 600 };
const BADGE: CSSProperties = { display: 'grid', placeItems: 'center', width: 44, height: 44, borderRadius: R, flexShrink: 0 };
const BTN: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 44, padding: '0 18px', borderRadius: R, fontSize: 16, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', borderWidth: 1, borderStyle: 'solid' };
const PRIMARY_BTN: CSSProperties = { ...BTN, background: INK, color: T.white, borderColor: INK };
const SECONDARY_BTN: CSSProperties = { ...BTN, background: T.white, color: INK, borderColor: INK };
const GHOST_BTN: CSSProperties = { ...BTN, minHeight: 44, padding: '0 14px', fontSize: 15, fontWeight: 600, background: 'transparent', color: INK, borderColor: T.lighter };
const LINK_BTN: CSSProperties = { minHeight: 44, padding: '0 4px', borderWidth: 0, background: 'transparent', color: T.dark, fontSize: 15, fontWeight: 600, textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit' };
const ICON_BTN: CSSProperties = { display: 'grid', placeItems: 'center', width: 44, height: 44, borderRadius: R, borderWidth: 0, background: T.surface, color: INK, cursor: 'pointer', flexShrink: 0 };
const STEP_BTN: CSSProperties = { ...ICON_BTN, borderRadius: R };
const CHOICE: CSSProperties = { minHeight: 44, padding: '8px 14px', borderRadius: R, borderWidth: 1, borderStyle: 'solid', borderColor: T.lighter, background: T.white, color: INK, fontSize: 15, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' };
const CHOICE_ON: CSSProperties = { background: INK, color: T.white, borderColor: INK };
const CHIP: CSSProperties = { minHeight: 40, padding: '0 12px', borderRadius: R_SM, borderWidth: 1, borderStyle: 'solid', borderColor: T.lighter, background: T.white, color: INK, fontSize: 14, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' };
const FIELD_INPUT: CSSProperties = { minHeight: 44, padding: '0 12px', borderRadius: R, borderWidth: 1, borderStyle: 'solid', borderColor: T.caption, fontFamily: 'inherit', color: INK, background: T.white };
