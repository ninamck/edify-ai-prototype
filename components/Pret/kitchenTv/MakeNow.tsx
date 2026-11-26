import { ChefHat, Flame, PackageX, ShoppingBag, Store } from 'lucide-react';
import { hm } from '@/components/Pret/dayplan/planner';
import type { MakeItem, MakeSource, TvScreen } from './kitchenTvData';
import type { ZoneSize } from './tvDayparts';
import { C, T, LABEL, NUM, Panel, Status, minsLabel } from './tvTheme';

const SOURCE: Record<Exclude<MakeSource, 'hot'>, { label: string; Icon: typeof Store }> = {
  soldout: { label: 'Sold out', Icon: PackageX },
  catering: { label: 'Catering', Icon: ShoppingBag },
  spoke: { label: 'Shop request', Icon: Store },
};

/** On-demand work first, as big tiles. Hot shelf top-ups follow as a list, since the hot line screen holds the detail. */
export default function MakeNow({ screen, size }: { screen: TvScreen; size: ZoneSize }) {
  const jobs = screen.make.filter(m => m.source !== 'hot');
  const shelf = screen.make.filter(m => m.source === 'hot').sort((a, b) => b.qty - a.qty);
  const { hot, now } = screen;
  const maxJobs = size === 'hero' ? 2 : 1;
  const shelfRows = jobs.length === 0 || (size === 'hero' && jobs.length === 1);
  const shelfTotal = shelf.reduce((t, s) => t + s.qty, 0);
  const maxShelf = size === 'hero' ? (jobs.length > 0 ? 3 : 6) : size === 'normal' ? 3 : 4;

  return (
    <Panel
      title="Make now"
      icon={<ChefHat size={34} />}
      aside={hot.open && size !== 'compact' && <span style={{ fontSize: T.label, fontWeight: 600, color: C.text2, whiteSpace: 'nowrap' }}>Hot batch {hot.nextBatchAt} · in {minsLabel(hot.minsToNextBatch)}</span>}
      style={{ flex: 1, borderColor: size === 'hero' && jobs.length > 0 ? C.hot : C.border }}
    >
      {jobs.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, flexShrink: 0 }}>
          {jobs.slice(0, maxJobs).map(j => (
            <JobTile key={j.id} job={j} now={now} large={size === 'hero' && jobs.length === 1} showReason={jobs.length === 1} />
          ))}
        </div>
      )}
      {jobs.length > maxJobs && <div style={{ fontSize: T.label, fontWeight: 600, color: C.text2 }}>+{jobs.length - maxJobs} more to make</div>}

      {hot.open && shelf.length > 0 && !shelfRows && (
        <div style={{ ...LABEL, display: 'flex', alignItems: 'center', gap: 10, marginTop: 6 }}>
          <Flame size={28} color={C.hot} aria-hidden style={{ flexShrink: 0 }} />
          Then the hot shelf for {hot.nextBatchAt}: {shelfTotal} {shelfTotal === 1 ? 'item' : 'items'}
        </div>
      )}

      {hot.open && shelf.length > 0 && shelfRows && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minHeight: 0 }}>
          <div style={{ ...LABEL, display: 'flex', alignItems: 'center', gap: 10, marginTop: jobs.length ? 6 : 0 }}>
            <Flame size={28} color={C.hot} aria-hidden style={{ flexShrink: 0 }} /> {size === 'compact' ? 'Hot shelf' : 'Top up the hot shelf'} for {hot.nextBatchAt}
          </div>
          {shelf.slice(0, maxShelf).map(s => (
            <Row key={s.id} qty={s.qty} name={s.name} note={size === 'compact' ? '' : s.reason} big={size === 'hero'} />
          ))}
          {shelf.length > maxShelf && <div style={{ fontSize: T.label, color: C.muted, fontWeight: 600 }}>+{shelf.length - maxShelf} more on the hot line screen</div>}
        </div>
      )}

      {jobs.length === 0 && (!hot.open || shelf.length === 0) && <Quiet screen={screen} size={size} />}

      {size === 'hero' && hot.cooking.length > 0 && (
        <div style={{ marginTop: 'auto', fontSize: T.label, fontWeight: 600, color: C.text2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          In the oven: {hot.cooking.slice(0, 3).map(c => `${c.count} ${c.name.toLowerCase()} (${c.readyIn} min)`).join(', ')}
        </div>
      )}
    </Panel>
  );
}

function JobTile({ job, now, large, showReason }: { job: MakeItem; now: number; large: boolean; showReason: boolean }) {
  const src = SOURCE[job.source as Exclude<MakeSource, 'hot'>];
  const late = job.lateBy > 0;
  const left = job.dueAt - now;
  const qtySize = large ? T.hero : T.big;
  return (
    <div
      style={{
        background: late ? C.redSurface : C.hotSurface,
        border: `3px solid ${late ? C.red : C.hot}`,
        borderRadius: 22,
        padding: '18px 26px',
        display: 'flex',
        alignItems: 'center',
        gap: 26,
        minWidth: 0,
      }}
    >
      <div style={{ ...NUM, fontSize: qtySize, color: C.text, flexShrink: 0 }}>{job.qty}</div>
      <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, fontSize: T.label, fontWeight: 700, color: late ? C.red : C.hot, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          <src.Icon size={30} aria-hidden /> {src.label}
        </span>
        <span style={{ fontSize: large ? T.bodyL : T.body, fontWeight: 700, lineHeight: 1.1 }}>{job.name}</span>
        {showReason && <span style={{ fontSize: T.label, fontWeight: 600, color: C.text2, lineHeight: 1.2 }}>{job.reason}</span>}
        <span>
          {late ? (
            <Status tone="bad">Late by {minsLabel(job.lateBy)}</Status>
          ) : (
            <Status tone={left <= 10 ? 'watch' : 'quiet'}>
              Ready by {hm(job.dueAt)} · {minsLabel(Math.max(0, left))}
            </Status>
          )}
        </span>
      </div>
    </div>
  );
}

function Row({ qty, name, note, big }: { qty: number; name: string; note: string; big: boolean }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `${big ? 110 : 90}px 1fr auto`, alignItems: 'baseline', gap: 18, padding: '8px 0', borderBottom: `2px solid ${C.border}` }}>
      <span style={{ ...NUM, fontSize: big ? 64 : 52, color: C.hot }}>{qty}</span>
      <span style={{ fontSize: big ? T.bodyL : T.body, fontWeight: 700, lineHeight: 1.1, minWidth: 0 }}>{name}</span>
      <span style={{ fontSize: T.label, fontWeight: 600, color: C.muted, whiteSpace: 'nowrap' }}>{note.replace('Hot shelf ', '')}</span>
    </div>
  );
}

function Quiet({ screen, size }: { screen: TvScreen; size: ZoneSize }) {
  const { hot, now } = screen;
  const before = now < 7 * 60;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minHeight: 0 }}>
      <div style={{ fontSize: size === 'compact' ? T.bodyL : T.title, fontWeight: 700, lineHeight: 1.1 }}>
        {before ? 'Hot shelf opens 07:00' : hot.open ? 'Nothing to make right now' : 'Hot shelf closed for today'}
      </div>
      {hot.open || before ? (
        <>
          <div style={{ fontSize: T.label, fontWeight: 600, color: C.text2 }}>{before ? 'First batch' : `Next batch ${hot.nextBatchAt}`}</div>
          {hot.nextBatch.slice(0, size === 'compact' ? 4 : 3).map(i => (
            <Row key={i.name} qty={i.count} name={i.name} note="" big={false} />
          ))}
        </>
      ) : (
        <div style={{ fontSize: T.body, fontWeight: 600, color: C.text2 }}>{hot.wasteSoFar} hot items binned today.</div>
      )}
    </div>
  );
}
