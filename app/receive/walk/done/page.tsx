'use client';

import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import WalkDone from '@/components/Receiving/walk/WalkDone';

function Done() {
  const router = useRouter();
  const params = useSearchParams();
  const id = params.get('bfl') ?? '';
  const temps = (params.get('temps') ?? '').split('|').filter(Boolean);
  return (
    <WalkDone
      deliveryId={id}
      temps={temps}
      onHome={() => router.push('/receive')}
      onOpen={() => router.push(`/receive/delivery/${encodeURIComponent(id)}`)}
    />
  );
}

export default function WalkDonePage() {
  return <Suspense><Done /></Suspense>;
}
