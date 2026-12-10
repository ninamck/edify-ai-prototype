'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { SampleDataPill, SegmentedTabs } from '@/components/Pret/netsuite/NetSuiteUi';
import SendToast from '@/components/Pret/netsuite/SendToast';
import { useNetSuite } from '@/components/Pret/netsuite/nsStore';

const BASE = '/settings/integrations/netsuite';

/** NetSuite: Setup, Mappings and Journal activity, under Settings > Integrations. */
export default function NetSuiteLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '';
  const ns = useNetSuite();
  const causes = ns.allCauses.length;
  return (
    <div style={{ padding: '16px 24px 96px' }}>
      <div style={{ maxWidth: 1120, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <Link
            href="/settings/integrations"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 2, fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)', textDecoration: 'none', width: 'fit-content' }}
          >
            <ChevronLeft size={14} aria-hidden /> Integrations
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: 'var(--color-text-primary)' }}>NetSuite</h1>
            <SampleDataPill />
          </div>
        </div>

        <SegmentedTabs
          label="NetSuite views"
          tabs={[
            { href: `${BASE}/setup`, label: 'Setup', active: pathname.startsWith(`${BASE}/setup`) },
            { href: `${BASE}/mappings`, label: 'Mappings', active: pathname.startsWith(`${BASE}/mappings`), count: ns.mappingAttention, countLabel: 'need attention' },
            { href: `${BASE}/activity`, label: 'Journal activity', active: pathname.startsWith(`${BASE}/activity`), count: causes, countLabel: causes === 1 ? 'cause to fix, across all dates' : 'causes to fix, across all dates' },
          ]}
        />

        {children}
        <SendToast />
      </div>
    </div>
  );
}
