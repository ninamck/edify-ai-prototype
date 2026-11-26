'use client';

import Link from 'next/link';
import { Send } from 'lucide-react';
import { useShopOrders } from '@/components/Pret/orderDesk';
import s from './basket.module.css';
import { Badge } from './ui';
import { formatCutOffLabel, formatMoney, formatShortDate, formatTime } from './format';

/** The order that went at the last cut-off: BFL's answer and anything added since. Shown until it arrives. */
export default function LastSent({ siteId, today, now }: { siteId: string; today: string; now: Date }) {
  const shop = useShopOrders(now).find((o) => o.siteId === siteId);
  if (!shop || shop.last.deliveryDate <= today) return null;
  const { last } = shop;
  const status = last.status === 'acknowledged'
    ? <Badge tone="ok">BFL acknowledged it{last.ackAt ? ` at ${formatTime(last.ackAt)}` : ''}</Badge>
    : last.status === 'failed'
      ? <Badge tone="bad">Not through yet. Edify is retrying</Badge>
      : <Badge tone="warn">Waiting for BFL</Badge>;

  return (
    <section className={s.lastSent} aria-labelledby="last-sent">
      <div className={s.lastSentHead}>
        <h2 id="last-sent" className={s.lastSentTitle}>
          <Send size={15} aria-hidden /> {formatShortDate(last.deliveryDate)}&apos;s order went at {formatCutOffLabel(last.cutOffAt, now)}
        </h2>
        {status}
      </div>
      <p className={s.lastSentMeta}>
        {last.po} · {last.lines} lines · {formatMoney(last.total)} · What went: {last.went}
      </p>
      {last.reverted.map((r) => (
        <p key={r.name} className={s.lastSentMeta}>
          {r.name} went at Edify&apos;s {r.edify}, not {r.asked}: {r.approver} hadn&apos;t approved it by cut-off.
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
        Frozen lines can still go on it: frozen products in Add offer {formatShortDate(last.deliveryDate)}.{' '}
        <Link href="/order-history" className={s.textLink}>See it in Placed</Link>
      </p>
    </section>
  );
}
