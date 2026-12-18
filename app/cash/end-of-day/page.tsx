'use client';

import { Suspense } from 'react';
import CloseFlow from '@/components/Pret/cash/CloseFlow';

/** Dunkin's name for Close the day: the same steps, from Set-up. */
export default function EndOfDayPage() {
  return (
    <Suspense>
      <CloseFlow />
    </Suspense>
  );
}
