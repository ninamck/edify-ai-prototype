'use client';

import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import { MOCK_POS } from '@/components/Receiving/mockData';
import { usePretReceivePos } from '@/components/Receiving/pret/pretPos';
import { raiser, useDeliveryDemo, useDeliveryNow } from '@/components/Receiving/pret/bflDeliveries';
import DeliveryWalk from '@/components/Receiving/walk/DeliveryWalk';

function Walk() {
  const router = useRouter();
  const id = useSearchParams().get('pos') ?? '';
  const pos = usePretReceivePos();
  const now = useDeliveryNow();
  const [demo] = useDeliveryDemo();
  const { activeSiteId } = useActiveSite();
  if (!pos || !now) return null;
  const po = MOCK_POS.find((p) => p.id === id);
  if (!po || po.supplier !== 'BFL') {
    return (
      <div style={{ padding: '60px 24px', textAlign: 'center', fontFamily: 'var(--font-primary)' }}>
        <p style={{ fontSize: 16, marginBottom: 16 }}>There&apos;s no BFL delivery waiting for this shop.</p>
        <button type="button" onClick={() => router.push('/receive')} style={{ minHeight: 44, padding: '0 20px', borderRadius: 10, borderWidth: 0, background: 'var(--color-accent-active)', color: '#fff', fontWeight: 700, fontSize: 15, cursor: 'pointer' }}>Back to deliveries</button>
      </div>
    );
  }
  return (
    <DeliveryWalk
      key={po.id}
      po={po}
      siteId={activeSiteId}
      person={raiser(activeSiteId, demo).name}
      now={now}
      startClosed={demo.closed}
      onDone={(url) => router.push(url)}
      onExit={() => router.push('/receive')}
    />
  );
}

export default function ReceiveWalkPage() {
  return <Suspense><Walk /></Suspense>;
}
