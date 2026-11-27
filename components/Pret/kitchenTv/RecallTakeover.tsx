import { TriangleAlert } from 'lucide-react';
import { hm } from '@/components/Pret/dayplan/planner';
import type { RecallNow, TvScreen } from './kitchenTvData';
import { C, LABEL, BIG, IconDisc, Pill, RADIUS } from './tvTheme';

/** The recall hero: stop selling first, then the steps everyone can see from across the kitchen. */
export default function RecallTakeover({ recall, screen }: { recall: RecallNow; screen: TvScreen }) {
  const live = screen.onDemand.queue[0];
  const then = live
    ? `Make ${live.qty} ${live.name} · ${live.bench} · by ${hm(live.dueAt)}`
    : screen.benchClean.active
      ? 'Bench clean, once the stock is off the shelf'
      : "Back to work once the manager confirms it's all off";
  return (
    <div style={{ height: '100%', boxSizing: 'border-box', padding: '40px 56px', display: 'flex', flexDirection: 'column', color: C.inkStrong }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <IconDisc bg={C.signal}>
            <TriangleAlert size={36} color={C.inkStrong} strokeWidth={2.4} />
          </IconDisc>
          <span style={{ ...LABEL, fontSize: 34, fontWeight: 800 }}>Recall · everyone</span>
        </div>
        <Pill size={34} outline={C.inkStrong}>
          From Support Centre {hm(recall.sentAt)}
        </Pill>
      </div>
      <div style={{ ...BIG(116), lineHeight: 0.98, marginTop: 30 }}>Stop selling {recall.product}.</div>
      <div style={{ fontSize: 40, fontWeight: 600, lineHeight: 1.25, marginTop: 22, color: C.ink }}>{recall.why}</div>
      <ol style={{ listStyle: 'none', margin: '34px 0 0', padding: 0, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16 }}>
        {recall.steps.map((step, i) => (
          <li key={step} style={{ display: 'flex', alignItems: 'center', gap: 18, background: C.white, borderRadius: 24, padding: '16px 22px' }}>
            <span aria-hidden style={{ ...BIG(30), width: 52, height: 52, borderRadius: 999, background: C.ink, color: C.white, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              {i + 1}
            </span>
            <span style={{ fontSize: 36, fontWeight: 700, whiteSpace: 'nowrap' }}>{step}</span>
          </li>
        ))}
      </ol>
      <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 20, background: C.ink, borderRadius: RADIUS.strip, padding: '16px 30px', minWidth: 0 }}>
        <span style={{ ...LABEL, fontSize: 26, color: C.blueLighter, flexShrink: 0 }}>Then</span>
        <span style={{ fontSize: 32, fontWeight: 600, color: C.white, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{then}</span>
      </div>
    </div>
  );
}
