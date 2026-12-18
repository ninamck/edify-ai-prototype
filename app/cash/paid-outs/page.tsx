'use client';

import Link from 'next/link';
import { useState } from 'react';
import * as ui from '@/components/Pret/supportCentreUi';
import { useCashShop } from '@/components/Pret/cash/useCashShop';
import { NoShop, Stat } from '@/components/Pret/cash/CashUi';
import PaidOutRow from '@/components/Pret/cash/PaidOutRow';
import AddPaidOut from '@/components/Pret/cash/AddPaidOut';
import { cashNow } from '@/components/Pret/cashClock';
import { money, round2 } from '@/components/Pret/cashFixtures';
import { countedOf, dayOf } from '@/components/Pret/cashStore';
import { paidOutSummary, paidOutsFor, usePaidOutNotes } from '@/components/Pret/paidOuts';

export default function PaidOutsPage() {
  const cash = useCashShop();
  const [notes, setNotes] = usePaidOutNotes();
  const [show, setShow] = useState<'open' | 'all'>('open');
  const { shop } = cash;
  if (!shop) return <NoShop />;

  const now = cashNow();
  const rows = paidOutsFor(shop, notes, now);
  const summary = paidOutSummary(rows);
  const week = rows.filter(r => r.day >= -6);
  const listed = show === 'open' ? summary.open : rows;
  const typed = cash.counts.filter(c => c.siteId === shop.siteId && c.kind === 'paid-out' && dayOf(c.when, now) >= -13).reverse();
  const typedWeek = typed.filter(c => dayOf(c.when, now) >= -6);
  const weekTotal = round2(week.reduce((s, r) => s + r.value, 0) + typedWeek.reduce((s, c) => s + (countedOf(c).GBP ?? 0), 0));
  const weekSub = `${week.length} from the tills${typedWeek.length ? `, ${typedWeek.length} added by hand` : ''}. Already taken off expected cash.`;

  return (
    <div style={ui.page}>
      <div>
        <Link href="/cash/today" style={{ ...ui.muted, textDecoration: 'none' }}>← Cash today</Link>
        <h1 style={{ ...ui.h1, marginTop: 6 }}>Paid outs</h1>
      </div>

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Stat
          label="To explain"
          value={summary.open.length ? `${summary.open.length}, ${money(summary.openValue)}` : 'None'}
          sub={summary.late.length ? `${summary.late.length} older than two days.` : 'Taken from the till. Explain them any time.'}
          tone={summary.late.length ? 'warn' : 'neutral'}
        />
        <Stat
          label="Paid out, last 7 days"
          value={money(weekTotal)}
          sub={weekSub}
        />
      </div>

      <section style={ui.card} aria-labelledby="po-h">
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <h2 id="po-h" style={ui.h2}>{show === 'open' ? 'To explain' : 'All paid outs, 14 days'}</h2>
          <div role="radiogroup" aria-label="Show" style={{ display: 'flex', gap: 6 }}>
            {(['open', 'all'] as const).map(v => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={show === v}
                style={{ ...ui.ghostBtn, ...(show === v ? { background: 'var(--color-accent-active)', color: 'var(--color-text-on-active)', border: '1px solid var(--color-accent-active)' } : {}) }}
                onClick={() => setShow(v)}
              >
                {v === 'open' ? 'To explain' : 'All'}
              </button>
            ))}
          </div>
        </div>
        {listed.length === 0 ? (
          <p style={ui.muted}>{show === 'open' ? 'All paid outs explained.' : 'No paid outs in the last 14 days.'}</p>
        ) : (
          <ul className="row-list" style={ui.rowList}>
            {listed.map(p => (
              <PaidOutRow
                key={`${p.id}-${p.explained?.when ?? 'open'}`}
                p={p}
                me={cash.me.name}
                onSave={(id, note) => setNotes(prev => ({ ...prev, [id]: note }))}
              />
            ))}
          </ul>
        )}
      </section>

      <section style={ui.card} aria-labelledby="missed-h">
        <div>
          <h2 id="missed-h" style={ui.h2}>Not on the till</h2>
          <p style={ui.muted}>Cash someone took without ringing it through. Only add what isn&rsquo;t listed above. Last 14 days.</p>
        </div>
        <AddPaidOut shop={shop} me={cash.me.name} entries={typed} onAdd={c => cash.setCounts(prev => [...prev, c])} label="Add a paid out the till missed" />
      </section>
    </div>
  );
}
