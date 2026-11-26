import { PackageX, TrendingUp, Wind } from 'lucide-react';
import type { SalesHour, TvScreen } from './kitchenTvData';
import type { ZoneSize } from './tvDayparts';
import { C, T, LABEL, NUM, Panel, Status, n, type Tone } from './tvTheme';

const pctText = (p: number) => `${p >= 0.5 ? '+' : p <= -0.5 ? '−' : ''}${Math.abs(Math.round(p))}%`;

function paceTone(p: number): { tone: Tone; word: string; colour: string } {
  if (p >= 1.5) return { tone: 'good', word: 'Ahead of forecast', colour: C.green };
  if (p <= -1.5) return { tone: 'watch', word: 'Behind forecast', colour: C.amber };
  return { tone: 'quiet', word: 'On forecast', colour: C.text };
}

/** Items and percentages only, never takings: the screen faces the whole team. */
export default function SalesPace({ screen, size }: { screen: TvScreen; size: ZoneSize }) {
  const s = screen.sales;
  const closing = screen.part.id === 'close';

  if (!s.open) {
    const diff = s.dayForecast - s.lastWeekDay;
    return (
      <Panel title="Today's sales" icon={<TrendingUp size={34} />} style={{ flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 20 }}>
          <span style={{ ...NUM, fontSize: size === 'hero' ? T.hero : T.big }}>{n(s.dayForecast)}</span>
          <span style={{ fontSize: T.bodyL, fontWeight: 700, color: C.text2 }}>items forecast</span>
        </div>
        <div style={{ fontSize: T.body, fontWeight: 600, color: C.text2 }}>
          {Math.abs(diff) < 20 ? 'About the same as last Thursday' : `${n(Math.abs(diff))} ${diff > 0 ? 'more' : 'fewer'} than last Thursday`}. Doors open {hmOf(screen.part.open)}.
        </div>
        {size === 'hero' && <HourChart hours={s.hours} height={220} />}
      </Panel>
    );
  }

  const pace = paceTone(s.pct);
  const results = [s.breakfast && { label: 'Breakfast', ...s.breakfast }, s.lunch && { label: 'Lunch', ...s.lunch }].filter(Boolean) as { label: string; pct: number; sold: number }[];

  const headline = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 28, minWidth: 0 }}>
      <span style={{ ...NUM, fontSize: size === 'hero' ? T.num + 20 : T.num, color: pace.colour, flexShrink: 0 }}>{pctText(s.pct)}</span>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
        <span>
          <Status tone={pace.tone}>
            {closing ? `Today ${pace.word.toLowerCase()}` : pace.word}
          </Status>
        </span>
        {size !== 'normal' && (
          <span style={{ fontSize: T.label, fontWeight: 600, color: C.text2, lineHeight: 1.2 }}>
            {n(s.soldSoFar)} sold · {n(s.forecastSoFar)} expected by now
          </span>
        )}
      </div>
    </div>
  );

  if (size === 'compact') {
    return (
      <Panel title="Sales" icon={<TrendingUp size={34} />} dense style={{ flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 22, minWidth: 0 }}>
          <span style={{ ...NUM, fontSize: T.title + 16, color: pace.colour, flexShrink: 0 }}>{pctText(s.pct)}</span>
          <Status tone={pace.tone}>{pace.word}</Status>
          {results.length > 0 && (
            <span style={{ fontSize: T.label, fontWeight: 600, color: C.text2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {results.map(r => `${r.label} ${pctText(r.pct)}`).join(' · ')}
            </span>
          )}
        </div>
      </Panel>
    );
  }

  if (closing) {
    return (
      <Panel title="Today's sales" icon={<TrendingUp size={34} />} style={{ flex: 1 }}>
        {headline}
        <div style={{ fontSize: T.body, fontWeight: 600, color: C.text2 }}>
          {results.map(r => `${r.label} ${pctText(r.pct)}`).join(' · ')} · Tomorrow {n(s.tomorrowForecast)} items forecast
        </div>
      </Panel>
    );
  }

  const lists = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, minWidth: 0 }}>
      {s.windDown.length > 0 && (
        <List title="Stop making" icon={<Wind size={28} />} colour={C.amber} items={s.windDown} />
      )}
      {s.soldOut.length > 0 && (
        <List title="Sold out" icon={<PackageX size={28} />} colour={C.red} items={s.soldOut.map(x => x.name)} />
      )}
      {s.windDown.length === 0 && (
        <List title="Selling most" icon={<TrendingUp size={28} />} colour={C.text2} items={s.topSellers.map(t => `${t.name} · ${t.sold}`)} />
      )}
    </div>
  );

  if (size === 'hero') {
    return (
      <Panel title="Sales" icon={<TrendingUp size={34} />} style={{ flex: 1, borderColor: C.green }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.35fr) minmax(0, 1fr)', gap: 36, flex: 1, minHeight: 0 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18, minHeight: 0 }}>
            {headline}
            {results.length > 0 && (
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                {results.map(r => (
                  <Status key={r.label} tone={paceTone(r.pct).tone}>
                    {r.label} {pctText(r.pct)}
                  </Status>
                ))}
              </div>
            )}
            <HourChart hours={s.hours} height={screen.alerts.length > 0 ? 64 : 140} />
          </div>
          {lists}
        </div>
      </Panel>
    );
  }

  return (
    <Panel title="Sales" icon={<TrendingUp size={34} />} aside={<ChartKey />} style={{ flex: 1 }}>
      {headline}
      <HourChart hours={s.hours} height={130} />
    </Panel>
  );
}

function ChartKey() {
  return (
    <span aria-hidden style={{ display: 'inline-flex', alignItems: 'center', gap: 18, fontSize: T.label, fontWeight: 600, color: C.muted, whiteSpace: 'nowrap' }}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
        <span style={{ width: 22, height: 22, borderRadius: 5, background: C.text2 }} /> Sold
      </span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
        <span style={{ width: 22, height: 22, borderRadius: 5, border: `3px solid ${C.forecast}`, boxSizing: 'border-box' }} /> Forecast
      </span>
    </span>
  );
}

function hmOf(m: number) {
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

function List({ title, icon, colour, items }: { title: string; icon: React.ReactNode; colour: string; items: string[] }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
      <div style={{ ...LABEL, color: colour, display: 'flex', alignItems: 'center', gap: 10 }}>
        {icon}
        {title}
      </div>
      {items.map(i => (
        <div key={i} style={{ fontSize: T.label + 2, fontWeight: 600, lineHeight: 1.25, color: C.text }}>
          {i}
        </div>
      ))}
    </div>
  );
}

/** Sold as a solid bar, forecast as an outline behind it, the current hour marked. */
function HourChart({ hours, height }: { hours: SalesHour[]; height: number }) {
  const max = Math.max(1, ...hours.map(h => Math.max(h.forecast, h.actual ?? 0)));
  return (
    <div aria-hidden style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 'auto' }}>
      <div style={{ height, display: 'flex', alignItems: 'flex-end', gap: 10 }}>
        {hours.map(h => {
          const f = (h.forecast / max) * 100;
          const a = h.actual == null ? 0 : (h.actual / max) * 100;
          return (
            <div key={h.hour} style={{ flex: 1, height: '100%', position: 'relative' }}>
              <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${f}%`, border: `3px solid ${C.forecast}`, borderBottom: 'none', borderRadius: '8px 8px 0 0', boxSizing: 'border-box' }} />
              {h.actual != null && (
                <div
                  style={{
                    position: 'absolute',
                    left: 6,
                    right: 6,
                    bottom: 0,
                    height: `${a}%`,
                    borderRadius: '6px 6px 0 0',
                    background: C.text2,
                    opacity: h.isCurrent ? 0.75 : 1,
                    transition: 'height 600ms ease',
                  }}
                />
              )}
            </div>
          );
        })}
      </div>
      <div style={{ display: 'flex', gap: 10 }}>
        {hours.map(h => (
          <div key={h.hour} style={{ flex: 1, textAlign: 'center', fontSize: T.label, fontWeight: h.isCurrent ? 700 : 600, color: h.isCurrent ? C.text : C.muted }}>
            {h.hour % 2 === 0 || h.isCurrent ? String(h.hour).padStart(2, '0') : ''}
          </div>
        ))}
      </div>
    </div>
  );
}
