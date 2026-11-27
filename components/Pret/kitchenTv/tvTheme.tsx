import type { CSSProperties, ReactNode } from 'react';
import { Check, TriangleAlert } from 'lucide-react';

/**
 * Tokens from the kitchen screen design direction. Sizes are pixels on a
 * 1920x1080 stage that scales to the screen. Nothing is smaller than 24px.
 */
export const C = {
  ground: '#FCF6E8',
  ink: '#08205E',
  inkStrong: '#020817',
  inkSoft: '#0C318D',
  tileRun: '#C7D5FA',
  tileSales: '#6990F2',
  tilePace: '#FFCCD7',
  tileDuties: '#08205E',
  tilePlain: '#FFFFFF',
  /** Open question: navy is also the Duties colour. Change it here only. */
  heroOnDemand: '#08205E',
  /** Not in the design: the recall hero. Pale pink, because bright pink is never a ground. */
  heroRecall: '#FFE5EB',
  accentBlue: '#4374EF',
  blueLight: '#A1B9F7',
  blueLighter: '#C7D5FA',
  /** Small alert discs only. Never a tile or page ground. */
  signal: '#FF315D',
  signalTint: '#FFE5EB',
  cream: '#F9EDD2',
  white: '#FFFFFF',
} as const;

export const FONT = 'var(--font-tv), Poppins, system-ui, sans-serif';

export const RADIUS = { tile: 40, rail: 36, row: 22, strip: 28 } as const;

export const LABEL: CSSProperties = { fontSize: 26, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', lineHeight: 1.15 };

/** Numerals and headlines: 800 with slight negative letter-spacing. */
export const BIG = (size: number, tight = -0.03): CSSProperties => ({
  fontSize: size,
  fontWeight: 800,
  lineHeight: 1,
  letterSpacing: `${tight}em`,
  fontVariantNumeric: 'tabular-nums',
});

export function Pill({ children, bg, fg, size = 26, outline }: { children: ReactNode; bg?: string; fg?: string; size?: number; outline?: string }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        fontSize: size,
        fontWeight: 700,
        padding: outline ? `${Math.round(size * 0.24)}px ${Math.round(size * 0.82)}px` : `${Math.round(size * 0.3)}px ${Math.round(size * 0.85)}px`,
        borderRadius: 999,
        background: bg ?? 'transparent',
        color: fg,
        border: outline ? `3px solid ${outline}` : undefined,
        whiteSpace: 'nowrap',
        lineHeight: 1.15,
      }}
    >
      {children}
    </span>
  );
}

export function Track({ pct, height, track, fill }: { pct: number; height: number; track: string; fill: string }) {
  return (
    <div aria-hidden style={{ height, borderRadius: 999, background: track, flexShrink: 0 }}>
      <div style={{ width: `${Math.max(0, Math.min(100, pct))}%`, height: '100%', borderRadius: 999, background: fill, transition: 'width 600ms ease' }} />
    </div>
  );
}

export type DiscKind = 'overdue' | 'due-soon' | 'later' | 'done' | 'done-on-white' | 'ring-white';

/** Status discs: shape and icon carry the meaning as well as colour. */
export function Disc({ kind, size = 46 }: { kind: DiscKind; size?: number }) {
  const base: CSSProperties = { width: size, height: size, borderRadius: 999, flexShrink: 0, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center' };
  const icon = Math.round(size * 0.56);
  switch (kind) {
    case 'overdue':
      return (
        <span style={{ ...base, background: C.signal }}>
          <TriangleAlert size={icon} color={C.inkStrong} strokeWidth={2.4} aria-hidden />
        </span>
      );
    case 'done':
      return (
        <span style={{ ...base, background: C.tileSales }}>
          <Check size={icon} color={C.inkStrong} strokeWidth={3} aria-hidden />
        </span>
      );
    case 'done-on-white':
      return (
        <span style={{ ...base, background: C.blueLight }}>
          <Check size={icon} color={C.inkStrong} strokeWidth={3} aria-hidden />
        </span>
      );
    case 'later':
      return <span aria-hidden style={{ ...base, border: `5px solid ${C.blueLight}` }} />;
    default:
      return <span aria-hidden style={{ ...base, border: `5px solid ${C.white}` }} />;
  }
}

/** The 68px round icon disc at the top of a hero tile. */
export function IconDisc({ children, bg, size = 68 }: { children: ReactNode; bg: string; size?: number }) {
  return (
    <span aria-hidden style={{ width: size, height: size, borderRadius: 999, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      {children}
    </span>
  );
}

export const n = (v: number) => Math.round(v).toLocaleString('en-GB');
export const gbp = (v: number) => `£${n(v)}`;
