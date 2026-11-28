/**
 * Marca propia del hub: una órbita con un punto de acento. No usa el logo de
 * Stellar ni el de ninguna tienda, sólo la paleta.
 */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="var(--text)" />
      <ellipse cx="16" cy="16" rx="11" ry="5.5" fill="none" stroke="var(--bg)" strokeWidth="2.2" transform="rotate(-28 16 16)" />
      <circle cx="16" cy="16" r="4" fill="var(--bg)" />
      <circle cx="25.2" cy="10.6" r="2.6" fill="var(--accent)" stroke="var(--text)" strokeWidth="1" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="leading-none">
        <span className="block text-[15px] font-extrabold tracking-tight">Stellar</span>
        <span className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">Game Hub</span>
      </span>
    </span>
  );
}
