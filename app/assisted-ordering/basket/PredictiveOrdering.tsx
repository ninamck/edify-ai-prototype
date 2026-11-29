'use client';

import { useEffect, useMemo, useState } from 'react';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import { demoNow, useOrderingDemo } from '@/components/Pret/orderingDemo';
import { useLiveDemo } from '@/components/Stock/live/liveStock';
import s from './basket.module.css';
import { useBasket } from './useBasket';
import BasketView from './BasketView';
import Checkout from './Checkout';
import OrdersSent from './OrdersSent';

function Flow({ now }: { now: Date }) {
  const { activeSite, isSpoke } = useActiveSite();
  const site = useMemo(
    () => ({ id: activeSite.id, name: activeSite.name, spoke: isSpoke }),
    [activeSite.id, activeSite.name, isSpoke],
  );
  const basket = useBasket(now, site);

  useEffect(() => {
    document.querySelector(`.${s.scroll}`)?.scrollTo({ top: 0 });
  }, [basket.step]);

  return (
    <div className={s.root}>
      {basket.step === 'basket' && <BasketView basket={basket} now={now} />}
      {basket.step === 'checkout' && <Checkout basket={basket} now={now} />}
      {basket.step === 'sent' && basket.sent && <OrdersSent summary={basket.sent} onAgain={basket.startAgain} />}
      {basket.toast && (
        <div className={s.toast} role="status" aria-live="polite">{basket.toast}</div>
      )}
    </div>
  );
}

/** Dates and cut-offs come from the clock, so render only in the browser. */
export default function PredictiveOrdering() {
  const [real, setReal] = useState<Date | null>(null);
  const [demo] = useOrderingDemo();
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReal(new Date());
  }, []);
  const now = useMemo(() => (real ? demoNow(real, demo.clock) : null), [real, demo.clock]);
  if (!now) return <div className={s.root} />;
  return <FlowForSite now={now} />;
}

/** A different shop, or a different demo set-up, is a different basket, so switching resets the order in progress. */
function FlowForSite({ now }: { now: Date }) {
  const { activeSiteId } = useActiveSite();
  const [demo] = useOrderingDemo();
  const [live] = useLiveDemo();
  return <Flow key={`${activeSiteId}.${demo.clock}.${demo.coEditor}.${demo.orderAs}.${live.tills}.${live.ranUpdateAt}.${demo.rebuild}`} now={now} />;
}
