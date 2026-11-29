'use client';

import { useParams } from 'next/navigation';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import { ESTATE_SITES } from '@/components/Stock/fixtures';
import LiveItemPage from '@/components/Stock/live/LiveItemPage';

export default function StockItemPage() {
  const { id } = useParams<{ id: string }>();
  const { activeSiteId } = useActiveSite();
  const site = ESTATE_SITES.find((s) => s.siteId === activeSiteId) ?? ESTATE_SITES[0];
  return <LiveItemPage site={site} itemId={decodeURIComponent(id)} />;
}
