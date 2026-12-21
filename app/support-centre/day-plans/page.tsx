'use client';

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

/** Day plans moved to Day setup; old links still land there. */
function Forward() {
  const router = useRouter();
  const tab = useSearchParams()?.get('tab');
  useEffect(() => { router.replace(tab ? `/checklists/day-plans?tab=${tab}` : '/checklists/day-plans'); }, [router, tab]);
  return null;
}

export default function OldDayPlansPage() {
  return (
    <Suspense>
      <Forward />
    </Suspense>
  );
}
