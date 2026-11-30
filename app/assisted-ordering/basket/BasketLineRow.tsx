'use client';

import { useCallback, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown } from 'lucide-react';
import s from './basket.module.css';
import { Badge, Button, DeleteIconButton, Dialog, QuantityStepper, cx } from './ui';
import { REASONS, REASON_PROMPTS, editDirection, lastUseText, lineStatus, needsReason, orderFigure, packContents, shortFrom, stockFigure } from './logic';
import { formatMoney, formatTime, weekdayLong, weekdayShort } from './format';
import type { BasketLine, BasketOrder } from './types';
import type { Clash, LineReasons, OtherChange, SinceLastLooked } from './useBasket';
import LineWhy from './LineWhy';
import type { Recall } from '@/components/Pret/recall/recallStore';

type RowProps = {
  line: BasketLine;
  order: BasketOrder & { deliveryDate: string | null };
  quantity: number;
  removed: boolean;
  stopped: boolean;
  recalled?: Recall;
  reasons: LineReasons | undefined;
  today: string;
  siteName: string;
  onQuantity: (next: number) => void;
  onRemove: () => void;
  onUndo: () => void;
  onStop: () => void;
  onReasons: (value: LineReasons) => void;
  onCount: (quantity: number) => void;
  changedBy?: OtherChange;
  /** Edify's suggestion moved since the draft was saved. */
  moved?: SinceLastLooked & { since: Date };
  clash?: Clash;
  onSettle?: (keep: 'mine' | 'theirs') => void;
};

function ClashChoice({ line, clash, onSettle }: { line: BasketLine; clash: Clash; onSettle: (keep: 'mine' | 'theirs') => void }) {
  const first = clash.by.split(' ')[0];
  return (
    <div className={s.clash} role="alert">
      <p>
        <strong>{first} changed this to {orderFigure(clash.theirs, line)} at {formatTime(clash.at)}</strong>, after you set{' '}
        {orderFigure(clash.mine, line)}. Which should go to BFL?
      </p>
      <div className={s.clashActions}>
        <Button size="sm" onClick={() => onSettle('mine')}>Keep yours, {orderFigure(clash.mine, line)}</Button>
        <Button size="sm" onClick={() => onSettle('theirs')}>Use {first}&apos;s, {orderFigure(clash.theirs, line)}</Button>
      </div>
    </div>
  );
}

function QuickCount({ line, open, onClose, onSave }: { line: BasketLine; open: boolean; onClose: () => void; onSave: (quantity: number) => void }) {
  const [value, setValue] = useState('');
  const n = Number(value);
  const valid = value.trim() !== '' && Number.isFinite(n) && n >= 0;
  return (
    <Dialog open={open} onClose={onClose} title={`Count ${line.name}`}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          onSave(n);
          setValue('');
        }}
      >
        <p className={s.dialogBody}>
          Count what&apos;s on the shelf now, in {line.stockUnit}. Your order stays as it is and Edify works the suggestion out again.
        </p>
        <label className={s.reasonsPrompt} htmlFor={`count-${line.id}`}>{line.stockUnit[0].toUpperCase() + line.stockUnit.slice(1)} on the shelf</label>
        <input
          id={`count-${line.id}`}
          className={s.input}
          inputMode="decimal"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          style={{ maxWidth: 160, display: 'block', marginTop: 6 }}
        />
        <div className={s.dialogActions}>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={!valid}>Save count</Button>
        </div>
      </form>
    </Dialog>
  );
}

export default function BasketLineRow(props: RowProps) {
  const { line, order, quantity, removed, stopped, reasons, today, siteName } = props;
  const [open, setOpen] = useState(false);
  const [counting, setCounting] = useState(false);
  const closeCount = useCallback(() => setCounting(false), []);
  const detailId = `why-${line.id}`;

  if (props.recalled) {
    const r = props.recalled;
    return (
      <li className={s.lineItem}>
        <div className={s.removedRow}>
          <div style={{ minWidth: 0 }}>
            <div className={s.removedName}>
              <span>{line.name}</span>
              <Badge tone="bad">Recalled</Badge>
            </div>
            <p className={s.removedNote}>
              {r.raisedBy.split(' ')[0]} recalled batch {r.batch} at {formatTime(new Date(r.raisedAt))}. You can&apos;t order this until she lifts it.
            </p>
          </div>
        </div>
      </li>
    );
  }

  if (stopped) {
    return (
      <li className={s.lineItem}>
        <div className={s.removedRow}>
          <div className={s.removedName}>
            <span>{line.name}</span>
            <Badge tone="muted">Not suggested at {siteName}</Badge>
          </div>
          <Button size="sm" onClick={props.onUndo}>Undo</Button>
        </div>
      </li>
    );
  }

  if (removed) {
    const weekday = weekdayLong(today);
    return (
      <li className={s.lineItem}>
        <div className={s.removedRow}>
          <div style={{ minWidth: 0 }}>
            <div className={s.removedName}>
              <span>{line.name}</span>
              <Badge tone="muted">Removed</Badge>
            </div>
            {line.recentRemovals && (
              <p className={s.removedNote}>
                You&apos;ve also removed it {line.recentRemovals.removed} of the last {line.recentRemovals.of} {weekday}s.
              </p>
            )}
            {!line.addedByYou && (
              <EditReasonPrompt kind="removed" value={reasons} onChange={props.onReasons} inline />
            )}
            {!line.addedByYou && (
              <div className={s.removedActions}>
                <button type="button" className={s.textLink} onClick={props.onStop}>Stop suggesting at {siteName}</button>
              </div>
            )}
          </div>
          <Button size="sm" onClick={props.onUndo}>Undo</Button>
        </div>
      </li>
    );
  }

  const status = lineStatus(line, quantity, order.deliveryDate, today);
  const short = shortFrom(line, quantity, order.deliveryDate);
  const direction = editDirection(line, quantity);
  const subtotal = quantity * line.unitPrice;
  const pills: string[] = [];
  if (line.addedByYou) pills.push('Added by you');
  if (line.forMinimum && quantity === line.suggested) pills.push('For minimum');

  const moved = props.moved;
  const up = moved ? moved.to > moved.from : false;

  return (
    <li className={cx(s.lineItem, moved && s.lineMoved)}>
      <div className={s.row}>
        <div className={s.product}>
          <button
            type="button"
            className={s.productToggle}
            aria-expanded={open}
            aria-controls={detailId}
            onClick={() => setOpen((v) => !v)}
          >
            <ChevronDown size={16} aria-hidden />
            <span className={s.productName}>{line.name}</span>
          </button>
          <div className={s.subRow}>
            <span>{packContents(line)} · {formatMoney(line.unitPrice, order.currency)}</span>
            {pills.map((pill) => <Badge key={pill}>{pill}</Badge>)}
            {moved && (
              <span className={s.moved}>
                {up ? <ArrowUp size={12} aria-hidden /> : <ArrowDown size={12} aria-hidden />}
                {`Edify ${up ? '+' : '−'}${orderFigure(Math.abs(moved.to - moved.from), line)}`}
              </span>
            )}
            {props.changedBy && !props.clash && (
              <span className={s.changedBy}>{props.changedBy.by.split(' ')[0]} changed this at {formatTime(props.changedBy.at)}</span>
            )}
            {status?.kind === 'badge' && <Badge tone="warn">{status.text}</Badge>}
            {status?.kind === 'strong' && <span className={s.statusStrong}>{status.text}</span>}
            {status?.kind === 'quiet' && <span>{status.text}</span>}
            {short && (
              <Badge tone="warn">
                Short from {weekdayShort(short)} ·{' '}
                <button type="button" className={s.inlineLink} style={{ fontWeight: 700, fontSize: 11 }} onClick={() => props.onQuantity(line.suggested)}>
                  undo
                </button>
              </Badge>
            )}
          </div>
        </div>
        <div className={cx(s.cell, s.hideMobile)}>
          {line.onHand === null ? (
            <><span aria-hidden>–</span><span className={s.srOnly}>Not known</span></>
          ) : stockFigure(line.onHand, line)}
        </div>
        <div className={cx(s.cellMuted, s.hideMobile)}>{lastUseText(line)}</div>
        <div className={s.orderCell}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <QuantityStepper value={quantity} onChange={props.onQuantity} label={line.name} warn={!!short} />
              <DeleteIconButton label={`Remove ${line.name}`} onClick={props.onRemove} />
            </div>
            {!line.addedByYou && quantity !== line.suggested && (
              <div className={s.cellMuted} style={{ fontSize: 12, marginTop: 4 }}>
                Edify suggested {orderFigure(line.suggested, line)}{' '}
                <button type="button" className={s.inlineLink} onClick={() => props.onQuantity(line.suggested)}>Use it</button>
              </div>
            )}
          </div>
        </div>
        <div className={s.subtotal}>
          <span className={s.srOnly}>{line.name} subtotal: </span>
          {formatMoney(subtotal, order.currency)}
        </div>
      </div>

      {props.clash && props.onSettle && <ClashChoice line={line} clash={props.clash} onSettle={props.onSettle} />}

      {direction && (
        <div className={s.reasons}>
          <EditReasonPrompt kind={direction} value={reasons} onChange={props.onReasons} required={needsReason(line, quantity, reasons)} />
        </div>
      )}

      {open && <LineWhy id={detailId} line={line} order={order} quantity={quantity} today={today} moved={moved} onCount={() => setCounting(true)} />}
      <QuickCount
        line={line}
        open={counting}
        onClose={closeCount}
        onSave={(n) => {
          props.onCount(n);
          setCounting(false);
        }}
      />
    </li>
  );
}

export function EditReasonPrompt({
  kind,
  value,
  onChange,
  inline,
  required,
}: {
  kind: keyof typeof REASONS;
  value: LineReasons | undefined;
  onChange: (value: LineReasons) => void;
  inline?: boolean;
  required?: boolean;
}) {
  const picked = value?.picked ?? [];
  const [otherOpen, setOtherOpen] = useState(!!value?.other);
  const [draft, setDraft] = useState(value?.other ?? '');

  const toggle = (reason: string) => {
    const next = picked.includes(reason) ? picked.filter((r) => r !== reason) : [...picked, reason];
    onChange({ picked: next, other: value?.other });
  };

  return (
    <div className={inline ? cx(s.reasons, s.reasonsInline) : undefined}>
      <p className={s.reasonsPrompt}>
        {REASON_PROMPTS[kind]}
        {required && <span className={s.statusStrong}> Needed before the order closes.</span>}
      </p>
      <div className={s.chips} role="group" aria-label={REASON_PROMPTS[kind]}>
        {REASONS[kind].map((reason) => {
          const on = picked.includes(reason);
          return (
            <button key={reason} type="button" className={cx(s.chip, on && s.chipOn)} aria-pressed={on} onClick={() => toggle(reason)}>
              {reason}
            </button>
          );
        })}
        <button
          type="button"
          className={cx(s.chip, (otherOpen || !!value?.other) && s.chipOn)}
          aria-pressed={otherOpen || !!value?.other}
          onClick={() => setOtherOpen((v) => !v)}
        >
          Other
        </button>
      </div>
      {otherOpen && (
        <form
          className={s.otherRow}
          onSubmit={(e) => {
            e.preventDefault();
            onChange({ picked, other: draft.trim() || undefined });
            if (!draft.trim()) setOtherOpen(false);
          }}
        >
          <input
            className={s.input}
            value={draft}
            maxLength={200}
            placeholder="Tell us why"
            aria-label="Tell us why"
            onChange={(e) => setDraft(e.target.value)}
          />
          <Button type="submit" size="sm" variant="primary" style={{ height: 36 }}>
            {value?.other && value.other === draft.trim() ? 'Saved' : 'Save'}
          </Button>
        </form>
      )}
    </div>
  );
}

