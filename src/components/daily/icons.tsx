const line = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export function CheckIcon({ size = 16 }: { size?: number }) {
  return (
    <svg {...line} width={size} height={size}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

export function DashIcon({ size = 16 }: { size?: number }) {
  return (
    <svg {...line} width={size} height={size}>
      <path d="M6 12h12" />
    </svg>
  );
}

export function PlayIcon({ size = 14 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true">
      <path d="M8 5v14l11-7L8 5Z" />
    </svg>
  );
}

/** La rueda de espera del hub. */
export function Spinner({ size = 32 }: { size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block shrink-0 rounded-full border-2 border-surface-3 border-t-text"
      style={{ width: size, height: size, animation: "spin-slow 800ms linear infinite" }}
    />
  );
}
