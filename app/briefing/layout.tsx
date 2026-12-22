'use client';

import Sidebar from '@/components/Sidebar/Sidebar';
import { useMediaQuery } from '@/hooks/useMediaQuery';

const MOBILE_BREAKPOINT = '(max-width: 640px)';

/** A shop's day plan, reachable from the Support Centre's briefing. It fills the screen beside the sidebar, as it opens on the shop's tablet. */
export default function BriefingLayout({ children }: { children: React.ReactNode }) {
  const isMobile = useMediaQuery(MOBILE_BREAKPOINT);
  return (
    <div style={{ display: 'flex', height: '100vh', background: 'var(--color-bg-surface)', fontFamily: 'var(--font-primary)' }}>
      {!isMobile && <Sidebar />}
      <div style={{ flex: 1, minWidth: 0, minHeight: 0, overflow: 'auto', position: 'relative' }}>{children}</div>
    </div>
  );
}
