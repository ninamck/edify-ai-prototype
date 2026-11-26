import type { CSSProperties, ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Clock, PauseCircle } from 'lucide-react';

/**
 * Sizes are pixels on a 1920x1080 stage that scales to the screen. The
 * smallest text is 30px, 2.8% of the height: about 4cm on a 120-inch TV.
 * Every text colour clears AA (4.5:1) on `panel` and on its own tinted surface.
 */
export const C = {
  bg: '#ffffff',
  panel: '#f6f4f1',
  raised: '#e9e5e0',
  border: '#e2ddd6',
  text: '#1a1714',
  text2: '#3d3731',
  muted: '#655b52',
  track: '#e2ddd6',
  green: '#157a3e',
  greenSurface: '#e1f3e7',
  amber: '#8a5300',
  amberSurface: '#fcefd2',
  red: '#b42318',
  redSurface: '#fde7e4',
  hot: '#b23c0a',
  hotSurface: '#fff0e5',
  forecast: '#8d8781',
  alertRed: '#b42318',
  alertAmber: '#fbbf24',
  onAmber: '#1c1306',
} as const;

export const T = {
  label: 30,
  body: 36,
  bodyL: 44,
  title: 56,
  num: 96,
  big: 132,
  hero: 180,
} as const;

export const LABEL: CSSProperties = {
  fontSize: T.label,
  fontWeight: 700,
  letterSpacing: '0.06em',
  textTransform: 'uppercase',
  color: C.muted,
  lineHeight: 1.1,
};

export const NUM: CSSProperties = { fontVariantNumeric: 'tabular-nums', fontWeight: 700, lineHeight: 0.95, letterSpacing: '-0.02em' };

export function Panel({ title, icon, aside, children, style, dense }: { title: string; icon: ReactNode; aside?: ReactNode; children: ReactNode; style?: CSSProperties; dense?: boolean }) {
  return (
    <section
      aria-label={title}
      style={{
        background: C.panel,
        border: `2px solid ${C.border}`,
        borderRadius: 28,
        padding: dense ? '16px 28px' : '22px 30px',
        display: 'flex',
        flexDirection: 'column',
        gap: dense ? 8 : 16,
        minWidth: 0,
        minHeight: 0,
        overflow: 'hidden',
        ...style,
      }}
    >
      <header style={{ display: 'flex', alignItems: 'center', gap: 14, flexShrink: 0, minWidth: 0 }}>
        <span style={{ display: 'flex', color: C.muted, flexShrink: 0 }}>{icon}</span>
        <h2 style={{ ...LABEL, margin: 0, color: C.text2, whiteSpace: 'nowrap', flexShrink: 0 }}>{title}</h2>
        {aside && <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>{aside}</div>}
      </header>
      {children}
    </section>
  );
}

export type Tone = 'good' | 'watch' | 'bad' | 'quiet';

const TONE: Record<Tone, { fg: string; bg: string; Icon: typeof Clock }> = {
  good: { fg: C.green, bg: C.greenSurface, Icon: CheckCircle2 },
  watch: { fg: C.amber, bg: C.amberSurface, Icon: Clock },
  bad: { fg: C.red, bg: C.redSurface, Icon: AlertTriangle },
  quiet: { fg: C.text2, bg: C.raised, Icon: PauseCircle },
};

/** Status is never colour alone: always an icon and a word. */
export function Status({ tone, children, size = T.label }: { tone: Tone; children: ReactNode; size?: number }) {
  const { fg, bg, Icon } = TONE[tone];
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 10,
        padding: `${Math.round(size * 0.2)}px ${Math.round(size * 0.5)}px`,
        borderRadius: 999,
        background: bg,
        color: fg,
        fontSize: size,
        fontWeight: 700,
        whiteSpace: 'nowrap',
        lineHeight: 1.1,
      }}
    >
      <Icon size={Math.round(size * 0.95)} strokeWidth={2.5} aria-hidden />
      {children}
    </span>
  );
}

export function Bar({ value, total, colour = C.green, height = 18 }: { value: number; total: number; colour?: string; height?: number }) {
  const pct = total > 0 ? Math.min(100, (value / total) * 100) : 0;
  return (
    <div aria-hidden style={{ height, borderRadius: height, background: C.track, overflow: 'hidden' }}>
      <div style={{ width: `${pct}%`, height: '100%', borderRadius: height, background: colour, transition: 'width 600ms ease' }} />
    </div>
  );
}

export const n = (v: number) => Math.round(v).toLocaleString('en-GB');

export function minsLabel(m: number): string {
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r === 0 ? `${h}h` : `${h}h ${r}m`;
}
