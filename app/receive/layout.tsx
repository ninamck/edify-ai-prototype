'use client';

import { usePathname, useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar/Sidebar';
import AreaTopBar from '@/components/TopBar/AreaTopBar';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import DeliveryDemoPanel from '@/components/Receiving/pret/DeliveryDemoPanel';

const MOBILE_BREAKPOINT = '(max-width: 640px)';

// Deliveries area tabs — receiving on one side, the accepted-deliveries
// record (GRNs) on the other. Controlled (stateTabs) rather than
// route-based so the GRN detail route (/receive/grn/…) highlights
// "Accepted deliveries" instead of prefix-matching both tabs.
// Credit notes keeps its /credit-notes route but sits here, as in edify main.
const DELIVERIES_TABS = [
  { id: 'receive', label: 'Receive' },
  { id: 'credit-notes', label: 'Credit notes' },
  { id: 'accepted', label: 'Accepted' },
];
const TAB_ROUTES: Record<string, string> = { receive: '/receive', 'credit-notes': '/credit-notes', accepted: '/receive/accepted' };

export default function ReceiveLayout({ children }: { children: React.ReactNode }) {
  const isMobile = useMediaQuery(MOBILE_BREAKPOINT);
  const router = useRouter();
  const pathname = usePathname() ?? '';

  const acceptedActive =
    pathname.startsWith('/receive/accepted') ||
    pathname.startsWith('/receive/grn') ||
    pathname.startsWith('/receive/delivery');

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'row',
        height: '100vh',
        background: 'var(--color-bg-surface)',
        fontFamily: 'var(--font-primary)',
      }}
    >
      {!isMobile && <Sidebar />}

      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
          minHeight: 0,
          overflow: 'hidden',
        }}
      >
        <AreaTopBar
          title="Deliveries"
          stateTabs={{
            items: DELIVERIES_TABS,
            value: pathname.startsWith('/credit-notes') ? 'credit-notes' : acceptedActive ? 'accepted' : 'receive',
            onChange: id => router.push(TAB_ROUTES[id] ?? '/receive'),
          }}
          siteName="Pret Victoria Hub"
          backTo="/"
        />

        <div
          style={{
            flex: 1,
            minWidth: 0,
            minHeight: 0,
            overflow: 'auto',
            background: 'var(--color-bg-surface)',
            position: 'relative',
            zIndex: 1,
          }}
        >
          {children}
        </div>
      </div>
      <DeliveryDemoPanel />
    </div>
  );
}
