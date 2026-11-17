'use client';

import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import DayPlan from '@/components/Pret/dayplan/DayPlan';
import { shopOf } from '@/components/Pret/tasks/teams';

/** A shop's day plan. The Support Centre has no shop of its own, so it previews King's Cross. */
export default function BriefingPage() {
  const { activeSiteId } = useActiveSite();
  const siteId = shopOf(activeSiteId) ? activeSiteId : 'fitzroy-kings-cross';
  return <DayPlan key={siteId} siteId={siteId} />;
}
