import type { CSSProperties } from 'react';

export const hairline = '1px solid var(--color-border-subtle)';
export const page: CSSProperties = { maxWidth: 820, margin: '0 auto', padding: '40px 32px 80px', display: 'flex', flexDirection: 'column', gap: 32, color: 'var(--color-text-primary)' };
export const card: CSSProperties = { background: '#fff', border: hairline, borderRadius: 14, padding: '18px 20px' };
export const h2: CSSProperties = { margin: 0, fontSize: 17, fontWeight: 700, color: 'var(--color-text-primary)' };
export const body: CSSProperties = { margin: 0, fontSize: 14, lineHeight: 1.55, color: 'var(--color-text-secondary)' };
export const kbd: CSSProperties = { display: 'inline-block', minWidth: 20, padding: '0 6px', borderRadius: 6, border: '1px solid var(--color-border)', background: 'var(--color-bg-surface)', fontFamily: 'inherit', fontSize: 12.5, fontWeight: 700, textAlign: 'center', color: 'var(--color-text-primary)' };
export const linkStyle: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 4, minHeight: 44, fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)', textDecorationLine: 'underline', textUnderlineOffset: 3 };
export const eyebrow: CSSProperties = { fontSize: 12, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase' };
