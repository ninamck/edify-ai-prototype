'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, Mic } from 'lucide-react';
import POSelection from '@/components/Receiving/POSelection';
import DeliveryCapture from '@/components/Receiving/capture/DeliveryCapture';
import { sampleForPo, type SampleId } from '@/components/Receiving/capture/samples';
import { usePretReceivePos } from '@/components/Receiving/pret/pretPos';
import { usePretState } from '@/components/Pret/pretStore';
import { EMPTY_DRAFT, type WalkDraft } from '@/components/Receiving/walk/saveWalk';

interface Capture {
  poId?: string;
  sample?: SampleId;
}

/** The Deliveries list, with Photo a delivery opening over it. */
export default function ReceiveHome({ initialCapture = null }: { initialCapture?: Capture | null }) {
  const router = useRouter();
  const [capture, setCapture] = useState<Capture | null>(initialCapture);
  const pretPos = usePretReceivePos();
  const bfl = pretPos?.find(p => p.supplier === 'BFL' && p.status === 'Sent');
  const photoButton = (
    <button type="button" onClick={() => setCapture({})} style={PHOTO_BTN}>
      <Camera size={18} aria-hidden /> Take a photo
    </button>
  );
  const [walk] = usePretState<WalkDraft>(`walk-${bfl?.id ?? 'none'}`, EMPTY_DRAFT);
  const started = walk.claims.length > 0 || walk.done.length > 0 || walk.ok.length > 0 || Object.values(walk.temps).some(t => t?.reading);
  const close = () => {
    setCapture(null);
    if (initialCapture) router.replace('/receive');
  };

  return (
    <div style={{ padding: '28px 24px 48px', maxWidth: '860px', margin: '0 auto' }}>
      {bfl && (
        <div style={HERO}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--color-text-primary)' }}>
              {started ? `BFL, part checked${walk.claims.length ? ` · ${walk.claims.length} claim${walk.claims.length === 1 ? '' : 's'}` : ''}` : 'BFL is here'}
            </div>
            <div style={{ fontSize: '13px', color: 'rgba(0, 28, 53, 0.75)', marginTop: '2px' }}>{bfl.lines.length} lines · {bfl.poNumber}</div>
          </div>
          <button type="button" onClick={() => router.push(`/receive/walk?pos=${bfl.id}`)} style={HERO_BTN}>
            <Mic size={18} aria-hidden /> {started ? 'Carry on' : 'Walk it with Edify'}
          </button>
        </div>
      )}
      {!pretPos ? null : (
        <POSelection
          onReceive={(poIds) => {
            router.push(`/receive/entry?pos=${poIds.join(',')}`);
          }}
          canPhoto={(poId) => sampleForPo(poId) != null}
          onPhoto={(poId) => setCapture({ poId })}
          pinned={pretPos}
          toolbar={photoButton}
        />
      )}
      {capture && (
        <DeliveryCapture
          key={capture.poId ?? 'any'}
          initialSample={capture.sample}
          poId={capture.poId}
          onClose={close}
          onViewAccepted={() => router.push('/receive/accepted')}
        />
      )}
    </div>
  );
}

const HERO: React.CSSProperties = {
  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap',
  padding: '14px 14px 14px 18px', marginBottom: '20px', borderRadius: '12px',
  background: 'var(--color-review-light)', border: '1px solid var(--color-review-border)', fontFamily: 'var(--font-primary)',
};
const HERO_BTN: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: '8px', flexShrink: 0, minHeight: '44px', padding: '0 18px',
  borderRadius: '10px', border: 'none', background: 'var(--color-accent-active)', color: '#fff',
  fontSize: '14px', fontWeight: 700, fontFamily: 'var(--font-primary)', cursor: 'pointer', whiteSpace: 'nowrap',
};
const PHOTO_BTN: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: '8px', minHeight: '44px', padding: '0 16px',
  borderRadius: '8px', border: '1px solid rgba(0, 28, 53, 0.22)', background: '#fff', color: 'var(--color-text-primary)',
  fontSize: '13px', fontWeight: 700, fontFamily: 'var(--font-primary)', cursor: 'pointer', whiteSpace: 'nowrap',
};
