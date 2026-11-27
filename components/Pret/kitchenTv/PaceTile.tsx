import type { PaceNow } from './kitchenTvData';
import { C, LABEL, BIG } from './tvTheme';

const one = (v: number) => v.toFixed(1);

/** Team-level only. Who is slow on what stays on the manager's productivity page. */
export default function PaceTile({ pace, variant }: { pace: PaceNow; variant: 'steady' | 'half' }) {
  const v = pace.value;
  const t = pace.target;

  if (variant === 'half') {
    return (
      <div style={{ height: '100%', boxSizing: 'border-box', padding: '22px 26px', display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ ...LABEL, fontSize: 24 }}>Pace</div>
        <div style={BIG(72)}>{v == null ? 'Soon' : one(v)}</div>
        <div style={{ fontSize: 24, fontWeight: 600, lineHeight: 1.25 }}>
          items per labour hour.{t != null && ` Target ${one(t)}.`}
        </div>
      </div>
    );
  }

  const diff = v != null && t != null ? v - t : null;
  const max = Math.max(1, ...pace.days.map(d => d.value ?? 0));
  return (
    <div style={{ height: '100%', boxSizing: 'border-box', padding: '30px 34px', display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ ...LABEL, fontSize: 26 }}>Kitchen pace</div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 14 }}>
        <span style={BIG(130)}>{v == null ? 'Soon' : one(v)}</span>
        {v != null && (
          <span style={{ fontSize: 24, fontWeight: 600, lineHeight: 1.2 }}>
            items per
            <br />
            labour hour
          </span>
        )}
      </div>
      <div style={{ fontSize: 26, fontWeight: 600 }}>
        {v == null
          ? 'Shows once five batches are done.'
          : t == null
            ? 'No target set.'
            : `Target ${one(t)}. ${Math.abs(diff!) < 0.1 ? 'On target.' : `${diff! > 0 ? 'Ahead' : 'Behind'} by ${one(Math.abs(diff!))}.`}`}
      </div>
      <div aria-hidden style={{ marginTop: 'auto', display: 'flex', alignItems: 'flex-end', gap: 12, height: 90 }}>
        {pace.days.map(d => (
          <div key={d.label + d.today} style={{ flex: 1, height: `${Math.max(6, ((d.value ?? 0) / max) * 100)}%`, background: d.today ? C.ink : C.white, borderRadius: 8 }} />
        ))}
      </div>
      <div aria-hidden style={{ display: 'flex', gap: 12, fontSize: 24, fontWeight: 600, textAlign: 'center' }}>
        {pace.days.map(d => (
          <div key={d.label + d.today} style={{ flex: 1 }}>
            {d.label}
          </div>
        ))}
      </div>
    </div>
  );
}
