import { coverOf } from "@/lib/games/covers";
import { getScreens, primaryImage } from "@/lib/games/screens";
import type { GameManifest } from "@/lib/games/types";
import { FallbackImage } from "./FallbackImage";

/**
 * La imagen de un juego, para llenar una ventana. En orden: su tapa
 * (covers.ts), su captura, su arte propio, y si no hay nada, una tapa armada
 * con los dos colores y el glifo del manifiesto. Esa última también aparece si
 * una imagen de afuera no carga.
 *
 * `shape` dice para qué hueco es: "wide" para una ventana apaisada y "tall"
 * para el ícono, que recorta el centro de la tapa o la captura del celular.
 */
export function CoverArt({
  game,
  shape = "wide",
  src,
  alt,
  priority = false,
  sizes = "(min-width: 1024px) 420px, 92vw",
  className = "",
}: {
  game: GameManifest;
  shape?: "wide" | "tall" | "hero";
  /** Fuerza una imagen puntual (por ejemplo, una captura de la galería). */
  src?: string;
  /** Por defecto, el título del juego. Pasá "" si la imagen es decorativa. */
  alt?: string;
  /** true para la imagen principal de la página: se carga sin esperar. */
  priority?: boolean;
  /** Cuánto mide la ventana, para bajar el tamaño que hace falta. */
  sizes?: string;
  className?: string;
}) {
  const cover = src ? null : coverOf(game.id);
  const image = src ?? cover?.src ?? (shape === "tall" ? (getScreens(game.id).tall ?? primaryImage(game)) : primaryImage(game));
  const generated = <GeneratedCover game={game} />;

  return (
    <span className={`block h-full w-full overflow-hidden ${className}`} style={{ background: game.cover.from }}>
      {image ? (
        <FallbackImage
          src={image}
          srcSet={cover?.srcSet}
          sizes={cover?.srcSet ? (shape === "tall" ? "128px" : sizes) : undefined}
          alt={alt ?? game.title}
          priority={priority}
          fallback={generated}
          className={`h-full w-full object-cover ${cover ? "object-center" : "object-top"}`}
        />
      ) : (
        generated
      )}
    </span>
  );
}

const W = 1600;
const H = 900;

/** La tapa de un juego que no trajo ninguna: su color de fondo y su glifo, planos. */
function GeneratedCover({ game }: { game: GameManifest }) {
  const { from, to, glyph } = game.cover;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className="block h-full w-full" role="img" aria-label={game.title}>
      <rect width={W} height={H} fill={from} />
      <circle cx={W / 2} cy={H / 2} r="380" fill={to} />
      <Glyph glyph={glyph} ink={from} />
    </svg>
  );
}

function Glyph({ glyph, ink }: { glyph: GameManifest["cover"]["glyph"]; ink: string }) {
  switch (glyph) {
    case "dash":
      return (
        <g fill={ink}>
          <path d="M800 210 950 640 800 556 650 640Z" />
          <rect x="560" y="300" width="36" height="200" rx="18" />
          <rect x="1004" y="300" width="36" height="200" rx="18" />
        </g>
      );
    case "stack":
      return (
        <g fill={ink}>
          {[330, 270, 330, 230].map((w, i) => (
            <rect key={i} x={800 - w / 2 + (i % 2 ? 26 : -14)} y={600 - i * 108} width={w} height="88" rx="10" />
          ))}
        </g>
      );
    case "memory":
      return (
        <g>
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={606 + (i % 2) * 204} y={226 + Math.floor(i / 2) * 234} width="184" height="214" rx="22" fill={ink} opacity={i === 1 || i === 2 ? 1 : 0.45} />
          ))}
        </g>
      );
    case "grid":
      return (
        <g fill={ink}>
          {Array.from({ length: 9 }, (_, i) => (
            <rect key={i} x={582 + (i % 3) * 150} y={232 + Math.floor(i / 3) * 150} width="136" height="136" rx="16" opacity={i % 2 ? 0.45 : 1} />
          ))}
        </g>
      );
    case "sword":
      return (
        <g fill={ink} transform="rotate(38 800 450)">
          <path d="M800 130 850 210V560H750V210Z" />
          <rect x="650" y="560" width="300" height="52" rx="26" />
          <rect x="772" y="600" width="56" height="130" rx="20" />
        </g>
      );
    case "ship":
      return (
        <g fill={ink}>
          <path d="M800 170C900 260 920 420 890 560H710C680 420 700 260 800 170Z" />
          <path d="M700 430 590 620 706 590ZM900 430l110 190-116-30Z" />
          <rect x="750" y="590" width="100" height="110" rx="50" />
        </g>
      );
    case "cards":
      return (
        <g fill={ink}>
          <rect x="560" y="250" width="240" height="350" rx="28" opacity="0.45" transform="rotate(-14 680 600)" />
          <rect x="800" y="250" width="240" height="350" rx="28" opacity="0.45" transform="rotate(14 920 600)" />
          <rect x="680" y="230" width="240" height="370" rx="28" />
        </g>
      );
    case "shield":
      return <path fill={ink} d="M800 170 1020 250V450C1020 600 920 690 800 740C680 690 580 600 580 450V250Z" />;
  }
}
