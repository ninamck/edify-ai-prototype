import { hm } from '@/components/Pret/dayplan/planner';
import type { SalesHour, SalesNow } from './kitchenTvData';
import { C, LABEL, BIG, Pill, gbp } from './tvTheme';

function pctText(pct: number, short: boolean) {
  const p = Math.round(Math.abs(pct));
  if (p < 1) return 'On forecast';
  return `${p}% ${pct > 0 ? 'ahead' : 'behind'}${short ? '' : ' of forecast'}`;
}

const hourLabel = (h: number) => (h === 12 ? '12pm' : h < 12 ? `${h}am` : `${h - 12}pm`);

/** Past hours solid white, the current hour navy, future hours dashed at forecast height. No legend. */
export function Bars({ hours, gap, radius }: { hours: SalesHour[]; gap: number; radius: string }) {
  const max = Math.max(1, ...hours.map(h => Math.max(h.forecast, h.actual ?? 0)));
  return (
    <div aria-hidden style={{ flexGrow: 1, minHeight: 0, display: 'flex', alignItems: 'flex-end', gap }}>
      {hours.map(h => {
        const future = h.actual == null && !h.isCurrent;
        const height = `${Math.max(4, ((future ? h.forecast : (h.actual ?? 0)) / max) * 100)}%`;
        return future ? (
          <div key={h.hour} style={{ flex: 1, height, boxSizing: 'border-box', border: `3px dashed ${C.ink}`, borderRadius: radius }} />
        ) : (
          <div key={h.hour} style={{ flex: 1, height, background: h.isCurrent ? C.ink : C.white, borderRadius: radius, transition: 'height 600ms ease' }} />
        );
      })}
    </div>
  );
}

export function HourLabels({ hours }: { hours: SalesHour[] }) {
  const current = hours.findIndex(h => h.isCurrent);
  return (
    <div aria-hidden style={{ display: 'flex', gap: 12, fontSize: 24, fontWeight: 600 }}>
      {hours.map((h, i) => {
        const crowded = current >= 0 && Math.abs(i - current) === 1;
        const text = i === current ? 'Now' : crowded ? '' : i === 0 ? hourLabel(h.hour) : i === hours.length - 1 ? hourLabel(h.hour + 1) : '';
        const align = i === 0 ? 'flex-start' : i === hours.length - 1 ? 'flex-end' : 'center';
        return (
          <div key={h.hour} style={{ flex: 1, display: 'flex', justifyContent: align, whiteSpace: 'nowrap', minWidth: 0, overflow: 'visible' }}>
            {text}
          </div>
        );
      })}
    </div>
  );
}

/** Sales so far today against the forecast for this time of day. */
export default function SalesTile({ sales, opens, variant }: { sales: SalesNow; opens: number; variant: 'steady' | 'rail' }) {
  const rail = variant === 'rail';
  const pill = sales.open ? pctText(sales.pct, rail) : `Opens ${hm(opens)}`;
  return (
    <div style={{ height: '100%', boxSizing: 'border-box', padding: rail ? '24px 30px' : '30px 36px', display: 'flex', flexDirection: 'column', gap: rail ? 4 : 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
        <div style={{ ...LABEL, fontSize: rail ? 24 : 26 }}>Sales today</div>
        <Pill bg={C.ink} fg={C.white} size={rail ? 24 : 26}>
          {pill}
        </Pill>
      </div>
      {rail ? (
        <div style={BIG(84)}>{gbp(sales.sold)}</div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 18 }}>
          <span style={BIG(110)}>{gbp(sales.sold)}</span>
          <span style={{ fontSize: 26, fontWeight: 500 }}>{sales.open ? `forecast ${gbp(sales.forecastSoFar)} by now` : `forecast ${gbp(sales.dayForecast)} today`}</span>
        </div>
      )}
      <div style={{ flexGrow: 1, minHeight: 0, display: 'flex', marginTop: rail ? 6 : 0 }}>
        <Bars hours={sales.hours} gap={rail ? 8 : 12} radius={rail ? '8px 8px 4px 4px' : '10px 10px 4px 4px'} />
      </div>
      {!rail && <HourLabels hours={sales.hours} />}
    </div>
  );
}
