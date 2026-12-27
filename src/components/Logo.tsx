/**
 * La marca del hub: una ficha con su ranura y, al lado, el redondelito que
 * salió del sacabocado, que le queda dando vueltas. Con `currentColor`, sirve
 * sobre la cartulina y en la sala a oscuras.
 */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <circle cx="14.5" cy="17.5" r="12.5" fill="currentColor" />
      <path d="M8 21.2 21 13.8" stroke="var(--bg)" strokeWidth="4.6" strokeLinecap="round" />
      <circle cx="28" cy="5" r="3.4" fill="var(--accent)" />
    </svg>
  );
}

export function Logo({ compact }: { /** En pantallas angostas, el nombre en dos renglones. */ compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5 text-text">
      <LogoMark size={34} />
      <span className={`heading leading-[0.95] ${compact ? "text-[0.9375rem]" : "text-[1.0625rem]"}`}>
        {compact ? (
          <>
            Stellar
            <br />
            Game Hub
          </>
        ) : (
          "Stellar Game Hub"
        )}
      </span>
    </span>
  );
}
