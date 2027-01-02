/** Una huella hecha con ranuras. */
export function Fingerprint({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 144 144" className={`block w-full ${className}`} aria-hidden="true">
      <circle cx="72" cy="72" r="72" fill="var(--on)" />
      <g fill="none" stroke="var(--on-ink)" strokeWidth="7.5" strokeLinecap="round">
        <path d="M33 98C27 60 44 31 72 31c27 0 43 24 40 60" />
        <path d="M46 108c-6-34 2-62 26-62 21 0 28 22 26 48-.6 8-2 14-3 19" />
        <path d="M60 116c-7-30-6-55 12-55 14 0 13 18 12 34-.8 11-3 20-5 26" />
        <path d="M72 77c1 18 0 31-2 42" />
      </g>
    </svg>
  );
}
