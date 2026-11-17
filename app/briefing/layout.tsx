'use client';

import Sidebar from '@/components/Sidebar/Sidebar';
import AreaTopBar from '@/components/TopBar/AreaTopBar';
import { useMediaQuery } from '@/hooks/useMediaQuery';

const MOBILE_BREAKPOINT = '(max-width: 640px)';

/** A shop's day plan, reachable from the Support Centre's briefing. */
export default function BriefingLayout({ children }: { children: React.ReactNode }) {
  const isMobile = useMediaQuery(MOBILE_BREAKPOINT);
  return (
    <div style={{ display: 'flex', height: '100vh', background: 'var(--color-bg-surface)', fontFamily: 'var(--font-primary)' }}>
      {!isMobile && <Sidebar />}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0, overflow: 'hidden' }}>
        <AreaTopBar title="Day plan" backTo="/" />
        <div style={{ flex: 1, minHeight: 0, overflow: 'auto', position: 'relative' }}>{children}</div>
      </div>
    </div>
  );
}
