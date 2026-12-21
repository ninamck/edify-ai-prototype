'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import ConfirmationScreen from '@/components/Receiving/ConfirmationScreen';
import BflConfirmation from '@/components/Receiving/pret/BflConfirmation';
import { raiser, useDeliveryDemo } from '@/components/Receiving/pret/bflDeliveries';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';

function ConfirmedContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const supplier = searchParams.get('supplier') ?? 'Unknown';
  const poNums = (searchParams.get('pos') ?? '').split(',').filter(Boolean);
  const variances = parseInt(searchParams.get('variances') ?? '0', 10);
  const altCount = parseInt(searchParams.get('alts') ?? '0', 10);
  const masterId = searchParams.get('master') ?? undefined;
  const backOrderCount = parseInt(searchParams.get('backorders') ?? '0', 10);
  const openPoNumbers = (searchParams.get('openpos') ?? '').split(',').filter(Boolean);
  const creditRefs = (searchParams.get('credits') ?? '').split(',').filter(Boolean);
  const creditTotal = Number(searchParams.get('credit') ?? 0);
  const temperatures = (searchParams.get('temps') ?? '').split('|').filter(Boolean);

  const grnNumber = searchParams.get('grn') ?? `GRN-${1245 + Math.floor(Math.random() * 10)}`;
  const bflId = searchParams.get('bfl');
  const { activeSiteId } = useActiveSite();
  const [demo] = useDeliveryDemo();
  const openDelivery = bflId ? () => router.push(`/receive/delivery/${encodeURIComponent(bflId)}`) : undefined;

  return (
    <ConfirmationScreen
      grnNumber={grnNumber}
      supplier={supplier}
      poNumbers={poNums}
      varianceCount={variances}
      altCount={altCount}
      masterId={masterId}
      backOrderCount={backOrderCount}
      openPoNumbers={openPoNumbers}
      creditRefs={creditRefs}
      creditTotal={creditTotal}
      temperatures={temperatures}
      onViewCredits={() => router.push('/credit-notes')}
      receivedBy={raiser(activeSiteId, demo).name}
      onBackToDeliveries={() => router.push('/receive')}
      onViewAccepted={openDelivery ?? (() => router.push('/receive/accepted'))}
      bflPanel={bflId && openDelivery ? <BflConfirmation deliveryId={bflId} onOpenDelivery={openDelivery} /> : undefined}
      onViewMaster={masterId ? () => router.push(`/suppliers/master-products/${masterId}`) : undefined}
    />
  );
}

export default function ConfirmedPage() {
  return (
    <div style={{ padding: '28px 24px 48px', maxWidth: '680px', margin: '0 auto' }}>
      <Suspense>
        <ConfirmedContent />
      </Suspense>
    </div>
  );
}
