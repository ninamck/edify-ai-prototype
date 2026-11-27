'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Send } from 'lucide-react';
import { useShopOrders, type LastOrder } from '@/components/Pret/orderDesk';
import s from './basket.module.css';
import { Badge } from './ui';
import { formatCutOffLabel, formatMoney, formatShortDate, formatTime, plural } from './format';

function useLastSent(siteId: string, today: string, now: Date): LastOrder | null {
  const shop = useShopOrders(now).find((o) => o.siteId === siteId);
  if (!shop || shop.last.deliveryDate <= today) return null;
  return shop.last;
}

/** Something on the sent order needs the manager: BFL hasn't taken it, or a line went at Edify's figure. */
function needsYou(last: LastOrder) {
  return last.status === 'failed' || last.reverted.length > 0;
}

function statusText(last: LastOrder) {
  if (last.status === 'acknowledged') return `BFL acknowledged it${last.ackAt ? ` at ${formatTime(last.ackAt)}` : ''}`;
  if (last.status === 'failed') return 'Not through yet. Edify is retrying';
  return 'Waiting for BFL';
}

function Detail({ last }: { last: LastOrder }) {
  return (
    <>
      <p className={s.lastSentMeta}>
        {last.po} · {last.lines} lines · {formatMoney(last.total)} · What went: {last.went}
      </p>
      {last.reverted.map((r) => (
        <p key={r.name} className={s.lastSentMeta}>
          {`${r.name} went at Edify's ${r.edify}, not ${r.asked}: ${r.approver} hadn't approved it by cut-off.`}
        </p>
      ))}
      {last.additions.length > 0 && (
        <ul className={s.lastSentAdds} aria-label="Frozen additions">
          {last.additions.map((a, i) => (
            <li key={i}>
              <span>
                <strong>Frozen addition:</strong> {a.lines.join(', ')} · {a.by.split(' ')[0]} at {formatTime(a.at)}
                {a.why ? ` · ${a.why}` : ''}
              </span>
              <Badge tone={a.status === 'acknowledged' ? 'ok' : 'warn'}>{a.status === 'acknowledged' ? 'Acknowledged' : 'Waiting for BFL'}</Badge>
            </li>
          ))}
        </ul>
      )}
      <p className={s.lastSentMeta}>
        <Link href="/order-history" className={s.textLink}>See it in Placed</Link>
      </p>
    </>
  );
}

/** One quiet line in the header while the sent order is fine; opens for the detail. */
export function LastSentLine({ siteId, today, now }: { siteId: string; today: string; now: Date }) {
  const last = useLastSent(siteId, today, now);
  const [open, setOpen] = useState(false);
  if (!last || needsYou(last)) return null;
  const adds = last.additions.length;
  return (
    <div className={s.lastSentLine}>
      <button type="button" className={s.lastSentToggle} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <Send size={12} aria-hidden />
        {`${formatShortDate(last.deliveryDate)}'s order ${last.status === 'acknowledged' ? 'acknowledged by BFL' : 'waiting for BFL'}`}
        {adds > 0 && ` · ${adds} ${plural(adds, 'frozen addition', 'frozen additions')}`}
        <ChevronDown size={13} aria-hidden />
      </button>
      {open && (
        <div className={s.lastSentOpen}>
          <p className={s.lastSentMeta}>{`Went at ${formatCutOffLabel(last.cutOffAt, now)} · ${statusText(last)}`}</p>
          <Detail last={last} />
        </div>
      )}
    </div>
  );
}

/** The full card, only when the sent order needs the manager. */
export default function LastSent({ siteId, today, now }: { siteId: string; today: string; now: Date }) {
  const last = useLastSent(siteId, today, now);
  if (!last || !needsYou(last)) return null;
  return (
    <section className={s.lastSent} aria-labelledby="last-sent">
      <div className={s.lastSentHead}>
        <h2 id="last-sent" className={s.lastSentTitle}>
          <Send size={15} aria-hidden /> {formatShortDate(last.deliveryDate)}&apos;s order went at {formatCutOffLabel(last.cutOffAt, now)}
        </h2>
        <Badge tone={last.status === 'acknowledged' ? 'ok' : last.status === 'failed' ? 'bad' : 'warn'}>{statusText(last)}</Badge>
      </div>
      <Detail last={last} />
    </section>
  );
}
