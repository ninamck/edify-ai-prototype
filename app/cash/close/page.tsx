'use client';

import { Suspense } from 'react';
import CloseFlow from '@/components/Pret/cash/CloseFlow';

export default function CashClosePage() {
  return (
    <Suspense>
      <CloseFlow />
    </Suspense>
  );
}
