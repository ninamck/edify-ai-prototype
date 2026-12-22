'use client';

import Link from 'next/link';
import { useId, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { isPretPreview } from '@/lib/demoConfig';
import { usePretState } from '@/components/Pret/pretStore';
import { useCashAudience, type CashAudience } from '@/components/Pret/cashOperators';
import {
  BANK_RUN, COLLECTOR, RULES, SETUP, STAGES, baseValue, joinList, listOf, usePaidOutCodes, usePaidOutReasons, useShopBanking,
  type PickStep, type Stage, type Step,
} from '@/components/Pret/cashSetup';
import { CASH_SHOPS } from '@/components/Pret/cashFixtures';
import { useShopName } from '@/components/Pret/shopNames';

const T = { title: 28, section: 17, body: 14, meta: 13 } as const;
const hairline = '1px solid var(--color-border-subtle)';
const whiteCard: CSSProperties = { background: '#ffffff', borderRadius: 14, border: hairline };
const help: CSSProperties = { margin: 0, fontSize: T.meta, lineHeight: 1.5, color: 'var(--color-text-secondary)' };
const textBtn: CSSProperties = { minHeight: 44, padding: '0 14px', border: 'none', background: 'transparent', fontFamily: 'inherit', fontSize: T.meta, fontWeight: 700, textDecorationLine: 'underline', cursor: 'pointer', color: 'var(--color-text-primary)' };

/** The customers the first release is built for. The pub set-up stays in the engine. */
const CUSTOMERS: CashAudience[] = ['pret', 'dunkin', 'turtle'];
const SYMBOL: Record<CashAudience, string> = { pret: '£', pub: '£', dunkin: '$', turtle: '£' };

type Overrides = Partial<Record<CashAudience, Record<string, string>>>;

/** What each step of the day asks for and shows, per customer, with head office's rules apart. */
export default function CashSetupPage() {
  const [audience, setAudience] = useCashAudience();
  const [overrides, setOverrides] = usePretState<Overrides>('cash-setup-overrides', {});
  const [view, setView] = useState<'settings' | 'compare'>('settings');
  const narrow = useMediaQuery('(max-width: 900px)');

  const valueOf = (a: CashAudience, s: Step): string => overrides[a]?.[s.id] ?? baseValue(s, a);
  const setValue = (s: Step, v: string) =>
    setOverrides(prev => {
      const mine = { ...(prev[audience] ?? {}) };
      if (v === baseValue(s, audience)) delete mine[s.id];
      else mine[s.id] = v;
      return { ...prev, [audience]: mine };
    });
  const changed = Object.keys(overrides[audience] ?? {}).length;
  const parked = !CUSTOMERS.includes(audience);
  const stageList = (stage: Stage) => (
    <ul style={{ ...whiteCard, margin: 0, padding: 0, listStyle: 'none', overflow: 'hidden' }}>
      {stage.steps.map((s, i) => (
        <StepRow key={s.id} step={s} first={i === 0} audience={audience} value={valueOf(audience, s)} changed={overrides[audience]?.[s.id] !== undefined} onChange={v => setValue(s, v)} narrow={narrow} />
      ))}
    </ul>
  );
  const stageHead = (stage: Stage, extra?: ReactNode) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <h2 id={`${stage.id}-h`} style={{ margin: 0, fontSize: T.section, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>{stage.title}{extra}</h2>
      <p style={help}>{stage.description}</p>
    </div>
  );

  return (
    <div style={{ padding: narrow ? '24px 20px 64px' : '32px 32px 80px', maxWidth: 1040, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 32, fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)' }}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h1 style={{ margin: 0, fontSize: T.title, fontWeight: 700, lineHeight: 1.2 }}>Cash set-up</h1>
        <p style={{ ...help, fontSize: T.body, maxWidth: 700 }}>
          {isPretPreview
            ? 'Every shop runs the same day in the same order: count the cash, compare it with the till, get it to the bank, keep the record. Set-up decides what each step asks for and shows. Skims, spot checks and till activity are on for every shop.'
            : 'Every customer runs the same day in the same order: count the cash, compare it with the till, get it to the bank, keep the record. Set-up decides what each step asks for and shows. Skims, spot checks and till activity are on for everyone.'}
        </p>
      </header>

      {!isPretPreview && (
      <section aria-labelledby="customer-h" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 id="customer-h" style={{ margin: 0, fontSize: T.section, fontWeight: 700 }}>Customer</h2>
        <div role="radiogroup" aria-labelledby="customer-h" style={{ display: 'grid', gridTemplateColumns: narrow ? '1fr' : `repeat(${CUSTOMERS.length}, minmax(0, 1fr))`, gap: 12 }}>
          {CUSTOMERS.map(a => {
            const selected = a === audience;
            return (
              <button
                key={a}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setAudience(a)}
                style={{
                  ...whiteCard, textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit', color: 'inherit',
                  padding: selected ? '15px 17px' : '16px 18px', border: selected ? '2px solid var(--color-text-primary)' : hairline,
                  display: 'flex', flexDirection: 'column', gap: 4,
                }}
              >
                <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: T.body, fontWeight: 700 }}>{SETUP[a].name}</span>
                  {selected && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12.5, fontWeight: 700 }}><Check size={14} aria-hidden /> Selected</span>}
                </span>
                <span style={{ fontSize: T.meta, fontWeight: 600 }}>{SETUP[a].who}</span>
                <span style={help}>{SETUP[a].summary}</span>
              </button>
            );
          })}
        </div>
        <p style={help}>
          {parked ? 'The pub set-up is parked for the first release. Pick a customer above. ' : 'The shop Cash pages follow the customer you pick. '}
          {!parked && (
            <Link href="/cash/today" style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: 'var(--color-text-primary)', fontWeight: 600, whiteSpace: 'nowrap' }}>
              Open Cash as {SETUP[audience].name}<ArrowRight size={13} aria-hidden />
            </Link>
          )}
        </p>
      </section>
      )}

      {!parked && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            {!isPretPreview && <div role="tablist" aria-label="View" style={{ display: 'flex', background: 'var(--color-bg-hover)', borderRadius: 100, padding: 3, width: 'fit-content' }}>
              {([['settings', `Set up ${SETUP[audience].name}`], ['compare', 'Compare customers']] as const).map(([id, label]) => {
                const active = view === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setView(id)}
                    style={{
                      minHeight: 44, padding: '0 16px', borderRadius: 100, border: 'none', fontSize: T.meta, fontWeight: 600, fontFamily: 'inherit', cursor: 'pointer',
                      background: active ? 'var(--color-accent-active)' : 'transparent', color: active ? '#fff' : 'var(--color-text-secondary)',
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>}
            {view === 'settings' && changed > 0 && (
              <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap', fontSize: T.meta }}>
                <span>{changed} {changed === 1 ? 'change' : 'changes'} from the {SETUP[audience].name} starting set-up.</span>
                <button type="button" onClick={() => setOverrides(prev => ({ ...prev, [audience]: {} }))} style={textBtn}>Reset</button>
              </div>
            )}
          </div>

          {view === 'settings' ? (
            <>
              {STAGES.map(stage => (
                <section key={stage.id} aria-labelledby={`${stage.id}-h`} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {stageHead(stage)}
                  {stageList(stage)}
                  {stage.id === 'tills' && valueOf(audience, stage.steps.find(s => s.id === 'paid-outs')!) === 'on' && <PaidOutReasons />}
                  {stage.id === 'banking' && valueOf(audience, stage.steps.find(s => s.id === 'banking-method')!) !== COLLECTOR && <ShopBanking narrow={narrow} />}
                </section>
              ))}
              <section aria-labelledby={`${RULES.id}-h`} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {stageHead(RULES, <span style={{ fontSize: 12, fontWeight: 600, padding: '2px 9px', borderRadius: 999, background: 'var(--color-bg-hover)', color: 'var(--color-text-secondary)' }}>Moving to the Playbook</span>)}
                <p style={{ ...help, marginTop: -8 }}>These will live in the Playbook with the rest of head office&rsquo;s rules, so one place says who signs off and who reviews, for cash and everything else. Change them here until then.</p>
                {stageList(RULES)}
              </section>
            </>
          ) : (
            <Compare valueOf={valueOf} selected={audience} />
          )}
        </div>
      )}
    </div>
  );
}

function pretLine(step: Step): string | undefined {
  if (!step.pretRef) return undefined;
  return step.kind === 'switch' && step.use.pret === 'off' ? `Pret said no, ${step.pretRef}` : `Pret requirement ${step.pretRef}`;
}

function StepRow({ step, first, audience, value, changed, onChange, narrow }: {
  step: Step; first: boolean; audience: CashAudience; value: string; changed: boolean; onChange: (v: string) => void; narrow: boolean;
}) {
  const labelId = useId();
  const question = step.ask?.[audience];
  const ref = audience === 'pret' ? pretLine(step) : undefined;
  const stack = step.kind === 'pick' || (narrow && step.kind === 'choice');
  return (
    <li style={{
      display: 'grid', gridTemplateColumns: stack ? '1fr' : 'minmax(0, 1fr) auto', alignItems: 'center', gap: stack ? 12 : '8px 16px',
      padding: '16px 20px', borderTop: first ? 'none' : hairline,
    }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
        <span id={labelId} style={{ fontSize: T.body, fontWeight: 600 }}>
          {step.label}
          {changed && <span style={{ marginLeft: 8, fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Changed</span>}
        </span>
        <p style={help}>{step.help}</p>
        {ref && <span style={{ ...help, fontSize: 12 }}>{ref}</span>}
        {question && value === 'ask' && <p style={{ ...help, color: 'var(--color-text-primary)' }}><strong>To confirm:</strong> {question}</p>}
      </div>
      {step.kind === 'switch' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, justifySelf: 'end' }}>
          {value === 'ask' && <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--color-text-secondary)' }}>To confirm</span>}
          <Switch checked={value === 'on'} onChange={v => onChange(v ? 'on' : 'off')} labelledBy={labelId} />
        </div>
      )}
      {step.kind === 'choice' && <Choice options={step.options} value={value} onChange={onChange} labelledBy={labelId} />}
      {step.kind === 'pick' && <Pick step={step} value={listOf(value)} onChange={v => onChange(joinList(v))} labelledBy={labelId} />}
      {step.kind === 'amount' && <Amount value={value} symbol={SYMBOL[audience]} onChange={onChange} labelledBy={labelId} />}
    </li>
  );
}

/** Tick any number. Kept in the order they're offered, whatever order they're ticked in. */
function Pick({ step, value, onChange, labelledBy }: { step: PickStep; value: string[]; onChange: (v: string[]) => void; labelledBy: string }) {
  const chip = (selected: boolean): CSSProperties => ({
    minHeight: 44, padding: '0 12px', borderRadius: 10, display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: T.meta, fontWeight: 600, cursor: 'pointer',
    background: selected ? 'var(--color-bg-hover)' : '#ffffff', border: `1px solid ${selected ? 'var(--color-text-primary)' : 'var(--color-border)'}`,
  });
  const box: CSSProperties = { width: 18, height: 18, margin: 0, accentColor: 'var(--color-text-primary)', cursor: 'inherit' };
  return (
    <div role="group" aria-labelledby={labelledBy} style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
      {step.options.map(o => {
        const selected = value.includes(o);
        return (
          <label key={o} style={chip(selected)}>
            <input type="checkbox" checked={selected} style={box} onChange={() => onChange(step.options.filter(x => (x === o ? !selected : value.includes(x))))} />
            {o}
          </label>
        );
      })}
      {step.fixed?.map(o => (
        <label key={o} style={{ ...chip(true), cursor: 'default', color: 'var(--color-text-secondary)' }}>
          <input type="checkbox" checked disabled style={box} />
          {o}, always shown
        </label>
      ))}
    </div>
  );
}

function Amount({ value, symbol, onChange, labelledBy }: { value: string; symbol: string; onChange: (v: string) => void; labelledBy: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const save = () => {
    const n = Number(draft);
    if (draft !== null && draft.trim() && Number.isFinite(n) && n >= 0) onChange(String(Math.round(n * 100) / 100));
    setDraft(null);
  };
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, justifySelf: 'end' }}>
      <span aria-hidden style={{ fontSize: T.body, fontWeight: 600 }}>{symbol}</span>
      <input
        aria-labelledby={labelledBy}
        inputMode="decimal"
        value={draft ?? value}
        onChange={e => setDraft(e.target.value.replace(/[^\d.]/g, ''))}
        onBlur={save}
        onKeyDown={e => { if (e.key === 'Enter') save(); }}
        style={{ width: 96, minHeight: 44, padding: '0 12px', borderRadius: 10, border: '1px solid var(--color-border)', fontFamily: 'inherit', fontSize: T.body, color: 'inherit', textAlign: 'right' }}
      />
    </span>
  );
}

/** The list a manager picks from when saying what a paid out was for. */
function PaidOutReasons() {
  const [reasons, setReasons] = usePaidOutReasons();
  const [codes, setCodes] = usePaidOutCodes();
  const [adding, setAdding] = useState('');
  const [addingCode, setAddingCode] = useState('');
  const ids = useId();
  const add = () => {
    const name = adding.trim();
    if (!name || reasons.some(r => r.toLowerCase() === name.toLowerCase())) return;
    const other = reasons.indexOf('Other');
    setReasons(other === -1 ? [...reasons, name] : [...reasons.slice(0, other), name, ...reasons.slice(other)]);
    if (addingCode.trim()) setCodes({ ...codes, [name]: addingCode.trim() });
    setAdding('');
    setAddingCode('');
  };
  const rename = (from: string, to: string) => {
    setReasons(reasons.map(x => (x === from ? to : x)));
    if (codes[from]) {
      const next = { ...codes, [to]: codes[from] };
      delete next[from];
      setCodes(next);
    }
  };
  const setCode = (reason: string, code: string) => {
    const next = { ...codes, [reason]: code };
    if (!code) delete next[reason];
    setCodes(next);
  };
  const field: CSSProperties = { minHeight: 44, padding: '0 12px', borderRadius: 10, border: '1px solid var(--color-border)', fontFamily: 'inherit', fontSize: T.body, color: 'inherit', minWidth: 0 };
  const textBtn: CSSProperties = { minHeight: 44, padding: '0 12px', border: 'none', background: 'transparent', fontFamily: 'inherit', fontSize: T.meta, fontWeight: 700, textDecorationLine: 'underline', cursor: 'pointer', color: 'var(--color-text-primary)' };
  return (
    <div style={{ ...whiteCard, padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <h3 id={`${ids}-h`} style={{ margin: 0, fontSize: T.body, fontWeight: 600 }}>What a paid out can be for</h3>
        <p style={help}>Managers pick one of these for every paid out. &ldquo;Other&rdquo; asks them for a note. The account code is where each one posts in your accounts.</p>
      </div>
      <div aria-hidden style={{ display: 'flex', gap: 6, fontSize: 12.5, fontWeight: 600, color: 'var(--color-text-secondary)' }}>
        <span style={{ flex: '1 1 auto' }}>Reason</span>
        <span style={{ width: 130 }}>Account code</span>
        <span style={{ width: 84 }} />
      </div>
      <ul aria-labelledby={`${ids}-h`} style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 6, marginTop: -6 }}>
        {reasons.map((r, i) => (
          <li key={`${i}-${r}`} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <input
              aria-label={`Reason ${i + 1}`}
              defaultValue={r}
              onBlur={e => {
                const v = e.target.value.trim();
                if (v && v !== r && !reasons.includes(v)) rename(r, v);
                else e.target.value = r;
              }}
              style={{ ...field, flex: '1 1 auto' }}
            />
            <input
              aria-label={`Account code for ${r}`}
              defaultValue={codes[r] ?? ''}
              placeholder="None"
              inputMode="numeric"
              onBlur={e => { if (e.target.value.trim() !== (codes[r] ?? '')) setCode(r, e.target.value.trim()); }}
              style={{ ...field, width: 130, flex: '0 0 auto' }}
            />
            <button type="button" style={{ ...textBtn, width: 84 }} disabled={reasons.length < 2} onClick={() => setReasons(reasons.filter((_, j) => j !== i))} aria-label={`Remove ${r}`}>
              Remove
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={e => { e.preventDefault(); add(); }} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 8 }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12.5, fontWeight: 600, flex: '1 1 240px' }}>
          Add a reason
          <input value={adding} onChange={e => setAdding(e.target.value)} placeholder="For example, window cleaner" style={field} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12.5, fontWeight: 600, width: 130 }}>
          Account code
          <input value={addingCode} onChange={e => setAddingCode(e.target.value)} placeholder="Optional" inputMode="numeric" style={field} />
        </label>
        <button type="submit" style={{ ...field, background: 'var(--color-text-primary)', color: '#ffffff', border: 'none', fontWeight: 700, cursor: 'pointer' }}>Add</button>
        <button type="button" style={textBtn} onClick={() => setReasons(null)}>Reset to the starting list</button>
      </form>
    </div>
  );
}

/** Where each shop banks. With "Depends on the shop", each shop is either collected or takes its own cash in. */
function ShopBanking({ narrow }: { narrow: boolean }) {
  const { bankingFor, setBanking, collectorFor, byShop } = useShopBanking();
  const nameOf = useShopName();
  const ids = useId();
  return (
    <section aria-labelledby={`${ids}-h`} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h2 id={`${ids}-h`} style={{ margin: 0, fontSize: T.section, fontWeight: 700 }}>{byShop ? 'How each shop banks' : 'Where each shop banks'}</h2>
        <p style={help}>
          {byShop ? 'Pick who gets each shop\'s cash to the bank. Its Today page and banking follow. ' : ''}
          Where the manager takes it, the close fills in the branch so they never type it. Some branches need deposits in a numbered bag.
        </p>
      </div>
      <ul style={{ ...whiteCard, margin: 0, padding: 0, listStyle: 'none', overflow: 'hidden' }}>
        {CASH_SHOPS.map((shop, i) => {
          const b = bankingFor(shop.siteId);
          const collected = collectorFor(shop.siteId);
          const name = nameOf(shop.siteId, shop.name);
          const nameId = `${ids}-${shop.siteId}-name`;
          const bagLabel = `${ids}-${shop.siteId}-bag`;
          return (
            <li key={shop.siteId} style={{ padding: '14px 20px', borderTop: i === 0 ? 'none' : hairline, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <span id={nameId} style={{ fontSize: T.body, fontWeight: 600 }}>{name}</span>
                {byShop && (
                  <Choice options={[COLLECTOR, BANK_RUN]} value={b.collector ? COLLECTOR : BANK_RUN} onChange={v => setBanking(shop.siteId, { collector: v === COLLECTOR })} labelledBy={nameId} />
                )}
              </div>
              {collected ? (
                <p style={help}>The collector picks up sealed bags from the safe.</p>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: narrow ? '1fr' : 'minmax(0, 1fr) auto', alignItems: 'end', gap: narrow ? 10 : 16 }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12.5, fontWeight: 600 }}>
                    Bank and branch
                    <input
                      value={b.bank}
                      onChange={e => setBanking(shop.siteId, { bank: e.target.value })}
                      style={{ minHeight: 44, padding: '0 12px', borderRadius: 10, border: '1px solid var(--color-border)', fontFamily: 'inherit', fontSize: T.body, color: 'inherit' }}
                    />
                  </label>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4, justifySelf: narrow ? 'start' : 'end' }}>
                    <span id={bagLabel} style={{ fontSize: T.meta, fontWeight: 600 }}>Deposit bag needed<span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>, {name}</span></span>
                    <Switch checked={b.bagNeeded} onChange={v => setBanking(shop.siteId, { bagNeeded: v })} labelledBy={bagLabel} />
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Switch({ checked, onChange, labelledBy }: { checked: boolean; onChange: (v: boolean) => void; labelledBy: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      onClick={() => onChange(!checked)}
      style={{ display: 'grid', placeItems: 'center', width: 56, height: 44, padding: 0, border: 0, background: 'transparent', cursor: 'pointer' }}
    >
      <span aria-hidden style={{
        position: 'relative', width: 44, height: 26, borderRadius: 999, transition: 'background 120ms ease',
        background: checked ? 'var(--color-text-primary)' : '#ffffff',
        border: `1.5px solid ${checked ? 'var(--color-text-primary)' : 'var(--color-border)'}`,
      }}>
        <span style={{
          position: 'absolute', top: 2.5, left: checked ? 20.5 : 2.5, width: 18, height: 18, borderRadius: '50%', transition: 'left 120ms ease',
          background: checked ? '#ffffff' : 'var(--color-border)',
        }} />
      </span>
    </button>
  );
}

function Choice({ options, value, onChange, labelledBy }: { options: string[]; value: string; onChange: (v: string) => void; labelledBy: string }) {
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
      {options.map(o => {
        const selected = o === value;
        return (
          <button
            key={o}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(o)}
            style={{
              minHeight: 44, padding: '0 14px', borderRadius: 10, fontFamily: 'inherit', fontSize: T.meta, fontWeight: 600, cursor: 'pointer',
              background: selected ? 'var(--color-text-primary)' : '#ffffff', color: selected ? '#ffffff' : 'var(--color-text-primary)',
              border: `1px solid ${selected ? 'var(--color-text-primary)' : 'var(--color-border)'}`,
            }}
          >
            {o}
          </button>
        );
      })}
    </div>
  );
}

function Compare({ valueOf, selected }: { valueOf: (a: CashAudience, s: Step) => string; selected: CashAudience }) {
  const cell: CSSProperties = { padding: '12px 16px', borderTop: hairline, fontSize: T.meta, verticalAlign: 'top' };
  const col = (a: CashAudience): CSSProperties => (a === selected ? { background: 'var(--color-bg-hover)' } : {});
  const show = (a: CashAudience, s: Step): ReactNode => {
    const v = valueOf(a, s);
    if (s.kind === 'choice') return <span style={{ fontWeight: 600 }}>{v}</span>;
    if (s.kind === 'amount') return <span style={{ fontWeight: 600 }}>{SYMBOL[a]}{v}</span>;
    if (s.kind === 'pick') {
      const list = listOf(v);
      return list.length ? <span style={{ fontWeight: 600 }}>{list.join(', ')}</span> : <span style={{ color: 'var(--color-text-secondary)' }}>None</span>;
    }
    if (v === 'on') return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 600 }}><Check size={15} aria-hidden /> On</span>;
    if (v === 'ask') return <span style={{ fontWeight: 600 }}>To confirm</span>;
    return <span style={{ color: 'var(--color-text-secondary)' }}>Off</span>;
  };
  return (
    <div style={{ ...whiteCard, overflowX: 'auto' }} tabIndex={0} role="region" aria-label="Customers side by side">
      <table style={{ width: '100%', minWidth: 640, borderCollapse: 'collapse' }}>
        <caption style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>How each customer is set up</caption>
        <thead>
          <tr>
            <th scope="col" style={{ ...cell, borderTop: 'none', textAlign: 'left', fontWeight: 700 }}>Setting</th>
            {CUSTOMERS.map(a => <th key={a} scope="col" style={{ ...cell, ...col(a), borderTop: 'none', textAlign: 'left', fontWeight: 700, width: `${Math.floor(70 / CUSTOMERS.length)}%` }}>{SETUP[a].name}</th>)}
          </tr>
        </thead>
        {[...STAGES, RULES].map(stage => (
          <tbody key={stage.id}>
            <tr>
              <th colSpan={CUSTOMERS.length + 1} scope="colgroup" style={{ ...cell, textAlign: 'left', fontSize: 12, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', background: '#ffffff', paddingTop: 18 }}>{stage.title}</th>
            </tr>
            {stage.steps.map(s => (
              <tr key={s.id}>
                <th scope="row" style={{ ...cell, textAlign: 'left', fontWeight: 600 }}>{s.label}</th>
                {CUSTOMERS.map(a => <td key={a} style={{ ...cell, ...col(a) }}>{show(a, s)}</td>)}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}
