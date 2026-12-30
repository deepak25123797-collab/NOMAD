/**
 * The shop's number-plate mark, drawn the same way as on the shop (src/index.css .plate): plate red, with a thin
 * white rule inset from the edge. Used for the Studio's icon and title, and for counts that need the owner.
 */
import type { CSSProperties, ReactNode } from 'react';

export const PLATE_RED = '#b8141f';

/** The square N mark, as in the shop's favicon. Fills the space Studio gives it. */
export function PlateMark() {
  return (
    <svg viewBox="0 0 32 32" width="1em" height="1em" aria-hidden="true" style={{ display: 'block' }}>
      <rect width="32" height="32" rx="7" fill={PLATE_RED} />
      <rect x="3" y="3" width="26" height="26" rx="4.5" fill="none" stroke="#fff" strokeWidth="1.6" />
      <path d="M10 23V9h3.2l5.9 8.6V9H22v14h-3.2l-5.9-8.6V23z" fill="#fff" />
    </svg>
  );
}

const plate: CSSProperties = {
  display: 'inline-flex', padding: 2, borderRadius: 4, background: PLATE_RED, color: '#fff',
  fontFamily: "'Anek Latin Variable', 'Anek Devanagari Variable', system-ui, sans-serif",
  fontWeight: 700, lineHeight: 1, fontVariantNumeric: 'tabular-nums', flexShrink: 0,
};
const inner: CSSProperties = { border: '1.5px solid #fff', borderRadius: 3, whiteSpace: 'nowrap' };

/** The shop's name plate, NOMAD नेपाल. */
export function PlateLogo({ size = 15 }: { size?: number }) {
  return (
    <span style={{ ...plate, fontSize: size }} aria-label="NOMAD Nepal">
      <span style={{ ...inner, padding: `${size * 0.32}px ${size * 0.5}px ${size * 0.22}px` }}>
        <b style={{ fontWeight: 800 }}>NOMAD</b> नेपाल
      </span>
    </span>
  );
}

/** A count on a little number plate. Quiet (ink) when it is only for information, red when it needs the owner. */
export function PlateCount({ children, quiet = false }: { children: ReactNode; quiet?: boolean }) {
  return (
    <span style={{ ...plate, background: quiet ? 'var(--card-fg-color)' : PLATE_RED, color: quiet ? 'var(--card-bg-color)' : '#fff', fontSize: 18 }}>
      <span style={{ ...inner, borderColor: quiet ? 'var(--card-bg-color)' : '#fff', minWidth: 34, textAlign: 'center', padding: '6px 8px 4px' }}>{children}</span>
    </span>
  );
}
