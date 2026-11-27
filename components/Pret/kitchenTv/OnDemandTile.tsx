import { Check, Eye, Zap } from 'lucide-react';
import { hm } from '@/components/Pret/dayplan/planner';
import type { TvScreen } from './kitchenTvData';
import { C, LABEL, BIG, IconDisc, Pill } from './tvTheme';
import { Then } from './DutiesTile';

/** Unplanned production. In steady it reassures; when a job lands it takes the screen. */
export default function OnDemandTile({ screen, variant }: { screen: TvScreen; variant: 'steady' | 'rail' | 'hero' }) {
  const { onDemand, now } = screen;
  const job = onDemand.queue[0];

  if (variant === 'hero' && job) {
    const left = Math.ceil(job.dueAt - now);
    const next = onDemand.queue[1];
    return (
      <div style={{ height: '100%', boxSizing: 'border-box', padding: '40px 56px', display: 'flex', flexDirection: 'column', color: C.white }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <IconDisc bg={C.signal}>
              <Zap size={36} color={C.inkStrong} strokeWidth={2.2} />
            </IconDisc>
            <span style={{ ...LABEL, fontSize: 34, fontWeight: 800 }}>On demand · make now</span>
          </div>
          <Pill size={34} outline={C.white}>
            {left >= 0 ? `${left} min left` : `${-left} min late`}
          </Pill>
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 40, marginTop: 12 }}>
          <span style={{ ...BIG(380, -0.05), lineHeight: 0.88 }}>{job.qty}</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, paddingBottom: 32 }}>
            <span style={{ alignSelf: 'flex-start' }}>
              <Pill size={40} bg={C.white} fg={C.ink}>
                <span style={{ fontWeight: 800 }}>{job.bench}</span>
              </Pill>
            </span>
            <span style={{ alignSelf: 'flex-start' }}>
              <Pill size={40} bg={C.tileSales} fg={C.inkStrong}>
                <span style={{ fontWeight: 800 }}>Needed by {hm(job.dueAt)}</span>
              </Pill>
            </span>
          </div>
        </div>
        <div style={{ ...BIG(80, -0.02), lineHeight: 1.02, marginTop: 8 }}>{job.name}</div>
        <div style={{ fontSize: 34, fontWeight: 500, lineHeight: 1.3, marginTop: 16, color: C.blueLighter }}>{job.reason}</div>
        <Then>{next ? `${next.qty} ${next.name} · ${next.bench} · by ${hm(next.dueAt)}` : 'Nothing else in the queue'}</Then>
      </div>
    );
  }

  const rail = variant === 'rail';

  if (rail && job) {
    return (
      <div style={{ height: '100%', boxSizing: 'border-box', padding: '22px 30px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ ...LABEL, fontSize: 24 }}>On demand</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, minWidth: 0 }}>
          <IconDisc bg={C.signal} size={60}>
            <Zap size={32} color={C.inkStrong} strokeWidth={2.4} />
          </IconDisc>
          <span style={{ ...BIG(38, -0.02), lineHeight: 1.05, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {job.qty} {job.name}
          </span>
        </div>
        <div style={{ fontSize: 26, fontWeight: 500, lineHeight: 1.3 }}>
          {job.bench}, needed by {hm(job.dueAt)}. Starts after the {screen.mode === 'recall' ? 'recall' : 'bench clean'}.
        </div>
      </div>
    );
  }

  const made = onDemand.lastMade;
  const sub = made ? `${made.qty} ${made.name} made at ${hm(made.doneAt)}.` : 'Shelves are covered.';
  return (
    <div style={{ height: '100%', boxSizing: 'border-box', padding: rail ? '22px 30px' : '30px 34px', display: 'flex', flexDirection: 'column', gap: rail ? 8 : 10 }}>
      <div style={{ ...LABEL, fontSize: rail ? 24 : 26 }}>On demand</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: rail ? 16 : 18, marginTop: rail ? 0 : 6 }}>
        <IconDisc bg={C.blueLight} size={rail ? 60 : 76}>
          <Check size={rail ? 32 : 42} color={C.inkStrong} strokeWidth={3} />
        </IconDisc>
        <span style={{ ...BIG(rail ? 38 : 44, -0.01), lineHeight: 1.05 }}>Nothing to make</span>
      </div>
      <div style={{ fontSize: 26, fontWeight: 500, lineHeight: 1.3 }}>{sub}</div>
      {!rail && onDemand.watching && (
        <div style={{ marginTop: 'auto', background: C.cream, borderRadius: 22, padding: '14px 18px', display: 'flex', gap: 14, alignItems: 'flex-start' }}>
          <IconDisc bg={C.blueLight} size={46}>
            <Eye size={28} color={C.inkStrong} strokeWidth={2.2} />
          </IconDisc>
          <div>
            <div style={{ ...LABEL, fontSize: 24 }}>Watching</div>
            <div style={{ fontSize: 26, fontWeight: 600, lineHeight: 1.25 }}>{onDemand.watching}</div>
          </div>
        </div>
      )}
    </div>
  );
}
