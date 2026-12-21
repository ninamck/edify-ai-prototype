'use client';

import { Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import PretDeliveryPage from '@/components/Receiving/pret/PretDeliveryPage';

function Inner() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const line = params.get('line') ?? undefined;
  const claim = params.get('claim') ?? undefined;
  return <PretDeliveryPage id={decodeURIComponent(id)} openLine={line} openClaim={claim} />;
}

export default function DeliveryPage() {
  return (
    <Suspense fallback={null}>
      <Inner />
    </Suspense>
  );
}
