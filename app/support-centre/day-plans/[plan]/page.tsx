'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';

/** Day plans moved to Day setup; old links still land there. */
export default function OldDayPlanWorkflowPage() {
  const router = useRouter();
  const plan = useParams<{ plan: string }>()?.plan ?? '';
  useEffect(() => { router.replace(`/checklists/day-plans/${plan}`); }, [router, plan]);
  return null;
}
