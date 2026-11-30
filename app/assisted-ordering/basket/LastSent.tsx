'use client';

import Link from 'next/link';
import { Send } from 'lucide-react';
import { useShopOrders, type LastOrder } from '@/components/Pret/orderDesk';
import s from './basket.module.css';
import { Badge } from './ui';
import { formatCutOffLabel, formatMoney, formatShortDate, formatTime } from './format';

function useLastSent(siteId: string, today: string, now: Date): LastOrder | null {
  const shop = useShopOrders(now).find((o) => o.siteId === siteId);
  if (!shop || shop.last.deliveryDate <= today) return null;
  return shop.last;
}

/** The day's order has closed for shops, so the basket holds the next one, which nobody needs to look at until tomorrow. */
export function useClosedToday(siteId: string, today: string, now: Date): LastOrder | null {
  const last = useLastSent(siteId, today, now);
  return last && last.cutOffAt.toDateString() === now.toDateString() ? last : null;
}

/**
 * The full card shows for the rest of the day the order closed, and after that
 * only when something on it needs the manager: BFL hasn't taken it, or a line
 * went at Edify's figure.
 */
function showCard(last: LastOrder, now: Date) {
  return last.cutOffAt.toDateString() === now.toDateString() || last.status === 'failed' || last.reverted.length > 0;
}

function title(last: LastOrder, now: Date) {
  const day = formatShortDate(last.deliveryDate);
  if (last.status === 'acknowledged' || last.status === 'waiting') return `${day}'s order went to BFL at ${formatTime(last.sentAt)}`;
  return `${day}'s order closed ${formatCutOffLabel(last.cutOffAt, now)}`;
}

function statusText(last: LastOrder) {
  if (last.status === 'closed') return `The Support Centre checks it. Edify sends it to BFL at ${formatTime(last.sentAt)}`;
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
          {`${r.name} ${last.status === 'closed' ? 'goes' : 'went'} at Edify's ${r.edify}, not ${r.asked}: ${r.approver} hadn't approved it before the order closed.`}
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

/** The sent order inside "About these orders", once it has gone and nothing on it needs the manager. */
export function LastSentPanel({ siteId, today, now }: { siteId: string; today: string; now: Date }) {
  const last = useLastSent(siteId, today, now);
  if (!last || showCard(last, now)) return null;
  return (
    <div className={s.aboutSection}>
      <h3 className={s.aboutTitle}>
        <Send size={13} aria-hidden /> {`${formatShortDate(last.deliveryDate)}'s order`}
      </h3>
      <p className={s.lastSentMeta}>{`Closed ${formatCutOffLabel(last.cutOffAt, now)} · ${statusText(last)}`}</p>
      <Detail last={last} />
    </div>
  );
}

export default function LastSent({ siteId, today, now }: { siteId: string; today: string; now: Date }) {
  const last = useLastSent(siteId, today, now);
  if (!last || !showCard(last, now)) return null;
  return (
    <section className={s.lastSent} aria-labelledby="last-sent">
      <div className={s.lastSentHead}>
        <h2 id="last-sent" className={s.lastSentTitle}>
          <Send size={15} aria-hidden /> {title(last, now)}
        </h2>
        <Badge tone={last.status === 'acknowledged' ? 'ok' : last.status === 'failed' ? 'bad' : last.status === 'closed' ? 'muted' : 'warn'}>{statusText(last)}</Badge>
      </div>
      <Detail last={last} />
    </section>
  );
}
