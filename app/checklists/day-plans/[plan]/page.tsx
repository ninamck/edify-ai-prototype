'use client';

import { useParams } from 'next/navigation';
import WorkflowView from '@/components/Pret/dayplan/plans/WorkflowView';

export default function DayPlanWorkflowPage() {
  const params = useParams<{ plan: string }>();
  return <WorkflowView workflowId={params?.plan ?? ''} />;
}
