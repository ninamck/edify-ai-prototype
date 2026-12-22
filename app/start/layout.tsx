'use client';

import Sidebar from '@/components/Sidebar/Sidebar';
import { useMediaQuery } from '@/hooks/useMediaQuery';

const MOBILE_BREAKPOINT = '(max-width: 640px)';

export default function StartLayout({ children }: { children: React.ReactNode }) {
  const isMobile = useMediaQuery(MOBILE_BREAKPOINT);
  return (
    <div style={{ display: 'flex', height: '100vh', background: 'var(--color-bg-surface)', fontFamily: 'var(--font-primary)' }}>
      {!isMobile && <Sidebar />}
      <div style={{ flex: 1, minWidth: 0, minHeight: 0, overflow: 'auto' }}>{children}</div>
    </div>
  );
}
