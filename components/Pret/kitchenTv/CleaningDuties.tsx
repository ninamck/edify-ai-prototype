import { ShieldCheck, SprayCan } from 'lucide-react';
import { hm } from '@/components/Pret/dayplan/planner';
import type { Duty, TvScreen } from './kitchenTvData';
import type { ZoneSize } from './tvDayparts';
import { C, T, LABEL, NUM, Panel, Status, minsLabel } from './tvTheme';

function DutyStatus({ d, size = T.label }: { d: Duty; size?: number }) {
  switch (d.state) {
    case 'done':
      return <Status tone="good" size={size}>Done {d.doneAt}{d.doneBy ? ` · ${d.doneBy}` : ''}</Status>;
    case 'late':
      return <Status tone="bad" size={size}>Late by {minsLabel(d.lateBy)}</Status>;
    case 'due':
      return <Status tone="watch" size={size}>Due now</Status>;
    case 'due-soon':
      return <Status tone="watch" size={size}>Due {hm(d.at)}</Status>;
    case 'held':
      return <Status tone="quiet" size={size}>Waits for the rush to end</Status>;
    default:
      return null;
  }
}

const URGENCY: Record<Duty['state'], number> = { late: 0, due: 1, 'due-soon': 2, held: 3, later: 4, done: 5 };

export default function CleaningDuties({ screen, size }: { screen: TvScreen; size: ZoneSize }) {
  const { duties, part } = screen;
  const open = duties.filter(d => d.state !== 'done').sort((a, b) => URGENCY[a.state] - URGENCY[b.state] || a.at - b.at);
  const late = duties.filter(d => d.state === 'late').length;
  const done = duties.filter(d => d.state === 'done').length;
  const summary = `${done} of ${duties.length} done today${late ? ` · ${late} late` : ''}`;

  if (size === 'hero') {
    const closing = part.id === 'close';
    const inWindow = duties.filter(d => (closing ? d.at >= part.from - 60 : d.at >= part.from - 60 && d.at <= part.to + 60));
    const list = [...inWindow.filter(d => d.state !== 'done'), ...inWindow.filter(d => d.state === 'done').reverse()].slice(0, closing ? 6 : 4).sort((a, b) => a.at - b.at);
    return (
      <Panel title={closing ? 'Closing down' : 'Cleaning and prep for lunch'} icon={<SprayCan size={34} />} aside={<span style={{ fontSize: T.label, fontWeight: 600, color: C.text2 }}>{summary}</span>} style={{ flex: 1, borderColor: C.amber }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 40, rowGap: 4, alignContent: 'start' }}>
          {list.map(d => (
            <div key={d.id} style={{ display: 'grid', gridTemplateColumns: '110px 1fr auto', alignItems: 'center', gap: 18, padding: '10px 0', borderBottom: `2px solid ${C.border}`, opacity: d.state === 'done' ? 0.8 : 1 }}>
              <span style={{ ...NUM, fontSize: T.bodyL, color: d.state === 'late' ? C.red : C.text }}>{hm(d.at)}</span>
              <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ fontSize: T.body, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.title}</span>
                {d.foodSafety && <FoodSafety />}
              </span>
              <DutyStatus d={d} />
            </div>
          ))}
        </div>
        {closing && (
          <div style={{ marginTop: 'auto', fontSize: T.label, fontWeight: 600, color: C.text2 }}>
            Log today&apos;s waste before closing checks: {screen.hot.wasteSoFar} hot items binned so far.
          </div>
        )}
      </Panel>
    );
  }

  if (size === 'normal') {
    return (
      <Panel title="Cleaning" icon={<SprayCan size={34} />} aside={<span style={{ fontSize: T.label, fontWeight: 600, color: C.text2 }}>{summary}</span>} style={{ flex: 1 }}>
        <div style={{ display: 'flex', gap: 18, minWidth: 0 }}>
          {open.slice(0, 3).map(d => (
            <div key={d.id} style={{ flex: d.state === 'later' ? 1 : 1.6, minWidth: 0, display: 'flex', alignItems: 'center', gap: 16, background: C.raised, borderRadius: 18, padding: '10px 18px' }}>
              <span style={{ ...NUM, fontSize: T.body, color: d.state === 'late' ? C.red : C.text }}>{hm(d.at)}</span>
              <span style={{ fontSize: T.label, fontWeight: 700, flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.title}</span>
              {d.state !== 'later' && <DutyStatus d={d} />}
            </div>
          ))}
          {open.length === 0 && <AllDone />}
        </div>
      </Panel>
    );
  }

  const next = open[0];
  return (
    <section
      aria-label="Cleaning"
      style={{ flex: 1, background: C.panel, border: `2px solid ${C.border}`, borderRadius: 28, padding: '0 30px', display: 'flex', alignItems: 'center', gap: 22, minWidth: 0 }}
    >
      <SprayCan size={34} color={C.muted} aria-hidden style={{ flexShrink: 0 }} />
      <span style={{ ...LABEL, color: C.text2, flexShrink: 0 }}>Cleaning</span>
      {next ? (
        <>
          <span style={{ fontSize: T.label, fontWeight: 600, color: C.muted, flexShrink: 0 }}>Next</span>
          <span style={{ ...NUM, fontSize: T.body, flexShrink: 0 }}>{hm(next.at)}</span>
          <span style={{ fontSize: T.body, fontWeight: 700, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{next.title}</span>
          <span style={{ flexShrink: 0 }}>
            <DutyStatus d={next} />
          </span>
          {part.rush && next.state === 'later' && <span style={{ fontSize: T.label, fontWeight: 600, color: C.muted, whiteSpace: 'nowrap' }}>Only food safety in the rush</span>}
        </>
      ) : (
        <AllDone />
      )}
      <span style={{ marginLeft: 'auto', fontSize: T.label, fontWeight: 600, color: C.text2, whiteSpace: 'nowrap' }}>{summary}</span>
    </section>
  );
}

function FoodSafety() {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: T.label, fontWeight: 600, color: C.amber }}>
      <ShieldCheck size={26} aria-hidden /> Food safety
    </span>
  );
}

function AllDone() {
  return <Status tone="good">All cleaning done for today</Status>;
}
