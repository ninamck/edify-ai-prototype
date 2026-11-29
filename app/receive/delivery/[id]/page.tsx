'use client';

import { Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import PretDeliveryPage from '@/components/Receiving/pret/PretDeliveryPage';

function Inner() {
  const { id } = useParams<{ id: string }>();
  const line = useSearchParams().get('line') ?? undefined;
  return <PretDeliveryPage id={decodeURIComponent(id)} openLine={line} />;
}

export default function DeliveryPage() {
  return (
    <Suspense fallback={null}>
      <Inner />
    </Suspense>
  );
}
