'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const SECTIONS = [
  { href: '/support-centre/settings', label: 'Overview', exact: true },
  { href: '/support-centre/settings/routes', label: 'Product routes' },
  { href: '/support-centre/settings/count-plan', label: 'Count plan' },
  { href: '/support-centre/settings/cash-rules', label: 'Cash rules' },
];

/** The rules every shop works to, grouped so each one reads the same way: today's value, what's coming, who changed it. */
export default function SupportCentreSettingsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '';
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', minHeight: '100%' }}>
      <nav
        aria-label="Settings"
        style={{
          position: 'sticky',
          top: 0,
          flexShrink: 0,
          width: 200,
          padding: '24px 0 24px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
          fontFamily: 'var(--font-primary)',
        }}
      >
        <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--color-text-secondary)', padding: '0 12px 8px' }}>
          Settings
        </span>
        {SECTIONS.map(s => {
          const active = pathname === s.href || (!s.exact && pathname.startsWith(s.href + '/'));
          return (
            <Link
              key={s.href}
              href={s.href}
              aria-current={active ? 'page' : undefined}
              style={{
                padding: '8px 12px',
                borderLeft: `3px solid ${active ? 'var(--color-accent-active)' : 'transparent'}`,
                fontSize: 13.5,
                fontWeight: active ? 700 : 500,
                color: active ? 'var(--color-accent-active)' : 'var(--color-text-secondary)',
                textDecoration: 'none',
              }}
            >
              {s.label}
            </Link>
          );
        })}
      </nav>
      <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
    </div>
  );
}
