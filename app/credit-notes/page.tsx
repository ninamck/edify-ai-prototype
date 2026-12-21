'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence } from 'framer-motion';
import CreditNoteList from '@/components/CreditNotes/CreditNoteList';
import CreditNoteDetail from '@/components/CreditNotes/CreditNoteDetail';
import { useActiveSite } from '@/components/ActiveSite/ActiveSiteContext';
import ClaimDrawer from '@/components/Receiving/pret/ClaimDrawer';
import { shopNameOf, useAllClaims } from '@/components/Receiving/pret/bflClaims';
import { syncCreditNotes } from '@/components/Receiving/pret/bflDeliveries';

const BFL_NOTE = 'cn-pret-';

export default function CreditNotesPage() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [claimId, setClaimId] = useState<string | null>(null);
  const allCredits = useAllClaims() ?? [];
  const { activeSiteId, activeSite, isSpoke } = useActiveSite();
  const everyShop = activeSiteId === 'all-sites';
  const credits = everyShop ? allCredits : allCredits.filter((c) => c.siteId === activeSiteId);
  syncCreditNotes(credits, everyShop ? shopNameOf : undefined);
  const sent = `${activeSiteId}-${credits.filter((c) => c.cnRef).map((c) => `${c.id}:${c.status}:${c.override?.outcome ?? ''}`).join(',')}`;

  if (isSpoke) {
    return (
      <div style={{ padding: '28px 24px 48px', maxWidth: '640px', margin: '0 auto', fontFamily: 'var(--font-primary)', color: 'var(--color-text-primary)' }}>
        <h1 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{activeSite.name} doesn&apos;t handle credit notes</h1>
        <p style={{ margin: '8px 0 0', fontSize: 14, lineHeight: 1.5 }}>
          The Support Centre reconciles them. Follow each claim from the delivery it was raised on.
        </p>
        <Link href="/receive/accepted" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, marginTop: 8, fontSize: 14, fontWeight: 700, color: 'var(--color-accent-active)' }}>
          Accepted deliveries
        </Link>
      </div>
    );
  }

  return (
    <>
      {/* Backdrop */}
      <AnimatePresence>
        {selectedId && (
          <div
            onClick={() => setSelectedId(null)}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(34,68,68,0.18)',
              backdropFilter: 'blur(2px)',
              zIndex: 199,
            }}
          />
        )}
      </AnimatePresence>

      <div style={{ padding: '28px 24px 48px', maxWidth: everyShop ? '1180px' : '1040px', margin: '0 auto' }}>
        <CreditNoteList
          key={sent}
          showSite={everyShop}
          onView={(id) => (id.startsWith(BFL_NOTE) ? setClaimId(id.slice(BFL_NOTE.length)) : setSelectedId(id))}
        />
      </div>

      {/* Detail slide-in panel */}
      <AnimatePresence>
        {selectedId && (
          <CreditNoteDetail
            key={selectedId}
            creditNoteId={selectedId}
            onClose={() => setSelectedId(null)}
          />
        )}
      </AnimatePresence>

      {claimId && <ClaimDrawer id={claimId} view={everyShop ? 'pret' : 'shop'} onClose={() => setClaimId(null)} />}
    </>
  );
}
