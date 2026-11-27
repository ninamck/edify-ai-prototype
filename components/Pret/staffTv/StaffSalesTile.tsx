import { TrendingDown, TrendingUp, Trophy } from 'lucide-react';
import { hm } from '@/components/Pret/dayplan/planner';
import { Bars, HourLabels } from '@/components/Pret/kitchenTv/SalesTile';
import { C, LABEL, BIG, Pill, n } from '@/components/Pret/kitchenTv/tvTheme';
import type { ItemSales } from './staffTvData';

const pctText = (pct: number) => {
  const p = Math.round(Math.abs(pct));
  return p < 1 ? 'On forecast' : `${p}% ${pct > 0 ? 'ahead' : 'behind'}`;
};

const hourLabel = (h: number) => (h === 12 ? '12pm' : h < 12 ? `${h}am` : `${h - 12}pm`);

function Fact({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 24, fontWeight: 600, lineHeight: 1.2, minWidth: 0 }}>
      <span aria-hidden style={{ width: 40, height: 40, borderRadius: 999, background: C.white, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        {icon}
      </span>
      <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{children}</span>
    </div>
  );
}

/** Today in items and percent against forecast, with how the last hour went. No pounds in the staff room. */
export default function StaffSalesTile({ sales }: { sales: ItemSales }) {
  const up = (sales.lastHour?.pct ?? 0) >= 0;
  return (
    <div style={{ height: '100%', boxSizing: 'border-box', padding: '28px 32px', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
        <div style={LABEL}>Sales today</div>
        <Pill bg={C.ink} fg={C.white} size={24}>
          {sales.open ? `${pctText(sales.pct)}${Math.round(Math.abs(sales.pct)) >= 1 ? ' of forecast' : ''}` : `Opens ${hm(sales.opensAt)}`}
        </Pill>
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 14 }}>
        <span style={BIG(84)}>{n(sales.open ? sales.sold : sales.dayForecast)}</span>
        <span style={{ fontSize: 24, fontWeight: 600, lineHeight: 1.2 }}>
          {sales.open ? (
            <>
              items sold
              <br />
              forecast {n(sales.forecastSoFar)} by now
            </>
          ) : (
            'items forecast today'
          )}
        </span>
      </div>
      <div style={{ flexGrow: 1, minHeight: 0, display: 'flex', marginTop: 4 }}>
        <Bars hours={sales.hours} gap={8} radius="8px 8px 4px 4px" />
      </div>
      <HourLabels hours={sales.hours} />
      {sales.open && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 6 }}>
          {sales.lastHour && (
            <Fact icon={up ? <TrendingUp size={24} color={C.inkStrong} strokeWidth={2.4} /> : <TrendingDown size={24} color={C.inkStrong} strokeWidth={2.4} />}>
              {hourLabel(sales.lastHour.hour)} to {hourLabel(sales.lastHour.hour + 1)}: {pctText(sales.lastHour.pct).toLowerCase()}
            </Fact>
          )}
          {sales.bestSeller && (
            <Fact icon={<Trophy size={22} color={C.inkStrong} strokeWidth={2.4} />}>
              Best seller: {sales.bestSeller.name}, {n(sales.bestSeller.sold)}
            </Fact>
          )}
        </div>
      )}
    </div>
  );
}
