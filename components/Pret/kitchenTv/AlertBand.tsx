import { AlertOctagon, ChefHat, SprayCan } from 'lucide-react';
import type { TvAlert } from './kitchenTvData';
import { C, T } from './tvTheme';

const ICON = { recall: AlertOctagon, make: ChefHat, cleaning: SprayCan };

/** One alert at a time, the most urgent first. It slides in once, then holds still. */
export default function AlertBand({ alerts, height }: { alerts: TvAlert[]; height: number }) {
  const top = alerts[0];
  if (!top) return null;
  const red = top.tone === 'red';
  const fg = red ? '#ffffff' : C.onAmber;
  const Icon = ICON[top.kind];
  return (
    <div
      key={top.id}
      role="alert"
      style={{
        height,
        boxSizing: 'border-box',
        borderRadius: 28,
        background: red ? C.alertRed : C.alertAmber,
        color: fg,
        display: 'flex',
        alignItems: 'center',
        gap: 28,
        padding: '0 36px',
        animation: 'ktv-slide 500ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      <style>{'@keyframes ktv-slide { from { transform: translateY(-24px); opacity: 0 } to { transform: none; opacity: 1 } } @media (prefers-reduced-motion: reduce) { [role="alert"] { animation: none !important } }'}</style>
      <Icon size={72} strokeWidth={2.4} aria-hidden style={{ flexShrink: 0 }} />
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontSize: T.title, fontWeight: 700, lineHeight: 1.05, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{top.title}</div>
        <div style={{ fontSize: T.label + 2, fontWeight: 600, marginTop: 8, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{top.detail}</div>
      </div>
      {alerts.length > 1 && (
        <div
          style={{
            flexShrink: 0,
            fontSize: T.body,
            fontWeight: 700,
            padding: '10px 22px',
            borderRadius: 999,
            border: `3px solid ${fg}`,
            whiteSpace: 'nowrap',
          }}
        >
          +{alerts.length - 1} more
        </div>
      )}
    </div>
  );
}
