'use client';

/**
 * /settings/integrations — recreates the production Integrations landing
 * (edify/web routes/integrations/landing.tsx): one section per integration,
 * each a card with an icon, a one-line description and a Configure action.
 * NetSuite is built for the Pret walkthrough; Micros, Xero and rota
 * configuration aren't recreated. The POS connection page is a Square demo,
 * so Micros doesn't link to it.
 */

import { useState, type ComponentType, type CSSProperties, type ReactNode } from 'react';
import Link from 'next/link';
import { BookOpenCheck, CalendarClock, ChevronRight, CreditCard, Plug } from 'lucide-react';
import { BUSINESS_DATE } from '@/components/Pret/netsuite/nsFixtures';
import { useNetSuite } from '@/components/Pret/netsuite/nsStore';
import { Badge } from '@/components/Pret/netsuite/NetSuiteUi';

const NOT_RECREATED = 'Not recreated in the prototype.';

const sectionHeading: CSSProperties = {
  margin: 0, fontSize: 14, fontWeight: 600, color: 'var(--color-text-primary)',
};

const outlineBtn: CSSProperties = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: 44, padding: '0 20px',
  borderRadius: 8, border: '1px solid var(--color-border)', background: '#ffffff', color: 'var(--color-text-primary)',
  fontSize: 14, fontWeight: 600, fontFamily: 'var(--font-primary)', cursor: 'pointer', textDecoration: 'none',
};

type IconType = ComponentType<{ size?: number; 'aria-hidden'?: boolean }>;

export default function IntegrationsSettingsPage() {
  return (
    <div style={{ padding: '20px 24px 96px' }}>
      <div style={{ maxWidth: 880, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: 'var(--color-text-primary)', fontFamily: 'var(--font-primary)' }}>
          Integrations
        </h1>

        <PosSection />
        <NetSuiteSection />
        <XeroSection />
        <RotaSection />
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h2 style={sectionHeading}>{title}</h2>
      {children}
    </section>
  );
}

function IntegrationCard({ icon: Icon, title, description, status, action }: {
  icon: IconType;
  title: string;
  description: string;
  status?: ReactNode;
  action: ReactNode;
}) {
  return (
    <div
      style={{
        display: 'flex', flexDirection: 'column', gap: 16, padding: 20, borderRadius: 8,
        border: '1px solid var(--color-border-subtle)', background: '#ffffff', boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span
          style={{
            flexShrink: 0, width: 40, height: 40, borderRadius: '50%', display: 'inline-flex', alignItems: 'center',
            justifyContent: 'center', background: 'var(--color-bg-hover)', color: 'var(--color-text-secondary)',
          }}
        >
          <Icon size={20} aria-hidden />
        </span>
        <div style={{ minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: 'var(--color-text-primary)' }}>{title}</p>
          <p style={{ margin: 0, fontSize: 12, color: 'var(--color-text-secondary)' }}>{description}</p>
          {status && <div style={{ marginTop: 6, display: 'flex', gap: 6, flexWrap: 'wrap' }}>{status}</div>}
        </div>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>{action}</div>
    </div>
  );
}

/** A button for a screen the prototype doesn't have: says so instead of navigating. */
function NotRecreatedButton({ label }: { label: string }) {
  const [shown, setShown] = useState(false);
  return (
    <>
      <button type="button" style={outlineBtn} onClick={() => setShown(true)}>{label}</button>
      <span role="status" style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
        {shown ? NOT_RECREATED : ''}
      </span>
    </>
  );
}

function PosSection() {
  return (
    <Section title="POS">
      <IntegrationCard
        icon={CreditCard}
        title="Micros"
        description="Sync sales and menu items from your till, and link each site to its POS location."
        action={<NotRecreatedButton label="Configure" />}
      />
    </Section>
  );
}

function NetSuiteSection() {
  const ns = useNetSuite();
  const causes = ns.allCauses.length;
  const held = ns.allCauses.reduce((s, c) => s + c.journals.length, 0);
  const live = [...ns.posting.values()].some(p => !!p && p <= BUSINESS_DATE);
  const base = '/settings/integrations/netsuite';
  return (
    <Section title="NetSuite">
      <IntegrationCard
        icon={BookOpenCheck}
        title="NetSuite"
        description="Post each shop's waste, transfers and stock values as journals when the shop closes its day."
        status={causes > 0 && (
          <Link href={`${base}/activity#causes`} style={{ textDecoration: 'none', borderRadius: 999 }}>
            <Badge tone="warning">
              {causes} {causes === 1 ? 'cause' : 'causes'} holding {held} {held === 1 ? 'journal' : 'journals'}
              <ChevronRight size={14} aria-hidden />
            </Badge>
          </Link>
        )}
        action={<Link href={live ? `${base}/activity` : `${base}/setup`} style={outlineBtn}>Configure</Link>}
      />
    </Section>
  );
}

function XeroSection() {
  return (
    <Section title="Xero">
      <IntegrationCard
        icon={Plug}
        title="Connect to Xero"
        description="Link a Xero organisation to sync purchase orders, suppliers, tracking categories and nominal codes."
        action={<NotRecreatedButton label="Connect Xero" />}
      />
      <div
        style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '28px 20px', textAlign: 'center',
          borderRadius: 8, border: '1px dashed var(--color-border)', background: '#ffffff',
        }}
      >
        <Plug size={20} aria-hidden style={{ color: 'var(--color-text-secondary)' }} />
        <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: 'var(--color-text-primary)' }}>No Xero organisations connected</p>
        <p style={{ margin: 0, fontSize: 12, color: 'var(--color-text-secondary)' }}>
          Connect a Xero organisation to start syncing your purchase data.
        </p>
      </div>
    </Section>
  );
}

function RotaSection() {
  return (
    <Section title="Rota">
      <IntegrationCard
        icon={CalendarClock}
        title="[PRET ROTA PROVIDER]"
        description="Map each site to the rota location whose shifts and labour cost belong to it."
        action={<NotRecreatedButton label="Configure" />}
      />
    </Section>
  );
}
