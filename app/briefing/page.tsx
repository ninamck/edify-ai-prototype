'use client';

import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import ShopMorningBriefing from '@/components/Pret/briefing/ShopMorningBriefing';
import { shopOf } from '@/components/Pret/tasks/teams';

/** The Support Centre has no shop of its own, so it previews King's Cross. */
export default function BriefingPage() {
  const { activeSiteId } = useActiveSite();
  const siteId = shopOf(activeSiteId) ? activeSiteId : 'fitzroy-kings-cross';
  return <ShopMorningBriefing key={siteId} siteId={siteId} />;
}
