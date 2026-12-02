import { useId } from "react";
import type { GameManifest } from "@/lib/games/types";
import { getScreens, primaryImage } from "@/lib/games/screens";
import { FallbackImage } from "./FallbackImage";

/**
 * Imagen de un juego. Usa una captura real si hay (`public/screens/<id>/`), si
 * no el arte propio del juego, y si no una portada generada desde el manifiesto
 * (dos colores y un glifo), así un juego nuevo tiene arte desde el primer
 * minuto.
 *
 * `shape` elige la captura: "wide" la apaisada (16:9), "tall" la vertical (la
 * vista de celular, para las cards 3:4) y "hero" la apaisada en escritorio y
 * la vertical en pantallas angostas.
 */
export function CoverArt({
  game,
  shape = "wide",
  src,
  alt,
  priority = false,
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
  className?: string;
}) {
  const { tall } = getScreens(game.id);
  const wide = primaryImage(game);
  const image = src ?? (shape === "tall" ? (tall ?? wide) : wide);
  const generated = <GeneratedCover game={game} portrait={shape === "tall"} />;
  if (!image) return <span className={`block h-full w-full ${className}`}>{generated}</span>;

  // La portada generada queda abajo como fondo mientras la imagen carga (o si
  // una imagen externa falla).
  return (
    <span className={`relative block h-full w-full overflow-hidden ${className}`}>
      {generated}
      <picture>
        {shape === "hero" && !src && tall && <source media="(max-width: 639px)" srcSet={tall} />}
        <FallbackImage
          src={image}
          alt={alt ?? game.title}
          priority={priority}
          className="absolute inset-0 h-full w-full object-cover object-top"
        />
      </picture>
    </span>
  );
}

function GeneratedCover({ game, portrait }: { game: GameManifest; portrait: boolean }) {
  const { from, to, glyph } = game.cover;
  // Id único por instancia: el mismo juego puede salir dos veces en la página
  // (lista de celular y card de escritorio), y un degradado que apunta a un
  // SVG oculto no se pinta.
  const id = `cv${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [w, h] = portrait ? [600, 800] : [1600, 900];
  const viewBox = `0 0 ${w} ${h}`;

  return (
    <svg
      viewBox={viewBox}
      preserveAspectRatio="xMidYMid slice"
      className="block h-full w-full"
      role="img"
      aria-label={game.title}
    >
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
        <radialGradient id={`${id}-v`} cx="0.5" cy="0.35" r="0.8">
          <stop offset="0.55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.55" />
        </radialGradient>
      </defs>
      <rect width={w} height={h} fill={`url(#${id}-g)`} />
      <Stars w={w} h={h} seed={game.id.length * 7919} />
      <Glyph glyph={glyph} w={w} h={h} cx={w / 2} />
      <rect width={w} height={h} fill={`url(#${id}-v)`} />
    </svg>
  );
}

/** Pseudoaleatorio determinístico: el mismo cielo en servidor y cliente. */
function starField(seed: number, w: number, h: number) {
  let s = seed;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  return Array.from({ length: 60 }, () => ({
    cx: rnd() * w,
    cy: rnd() * h,
    r: rnd() * 2.2 + 0.4,
    opacity: rnd() * 0.6 + 0.2,
  }));
}

function Stars({ w, h, seed }: { w: number; h: number; seed: number }) {
  return (
    <g fill="#fff">
      {starField(seed, w, h).map((star, i) => (
        <circle key={i} {...star} />
      ))}
    </g>
  );
}

function Glyph({ glyph, w, h, cx }: { glyph: GameManifest["cover"]["glyph"]; w: number; h: number; cx: number }) {
  const cy = h / 2;
  const u = Math.min(w, h) / 10;
  const stroke = { stroke: "#fff", strokeWidth: u * 0.18, fill: "none", strokeLinecap: "round" as const };

  switch (glyph) {
    case "dash":
      return (
        <g>
          {[-1, 0, 1].map((k) => (
            <line key={k} x1={cx + k * u * 1.6} y1={cy - u * 4} x2={cx + k * u * 1.6} y2={cy + u * 4} stroke="#fff" strokeOpacity="0.25" strokeWidth={u * 0.08} strokeDasharray={`${u * 0.5} ${u * 0.4}`} />
          ))}
          <path d={`M ${cx} ${cy - u * 1.4} L ${cx + u * 0.9} ${cy + u * 1.1} L ${cx} ${cy + u * 0.6} L ${cx - u * 0.9} ${cy + u * 1.1} Z`} fill="#fff" />
          <circle cx={cx + u * 1.6} cy={cy - u * 2.4} r={u * 0.7} fill="#0b0b0d" opacity="0.65" />
          <circle cx={cx - u * 1.6} cy={cy - u * 3.6} r={u * 0.45} fill="#0b0b0d" opacity="0.65" />
        </g>
      );
    case "stack":
      return (
        <g>
          {[0, 1, 2, 3, 4].map((i) => {
            const bw = u * (5 - i * 0.55);
            const off = (i % 2 ? 1 : -1) * u * 0.25 * (i ? 1 : 0);
            return <rect key={i} x={cx - bw / 2 + off} y={cy + u * 2 - i * u * 0.95} width={bw} height={u * 0.8} rx={u * 0.1} fill="#fff" opacity={1 - i * 0.12} />;
          })}
          <line x1={cx} y1={cy - u * 3.6} x2={cx} y2={cy - u * 2.4} {...stroke} />
        </g>
      );
    case "memory":
      return (
        <g>
          {[0, 1, 2, 3].map((i) => {
            const col = i % 2;
            const row = Math.floor(i / 2);
            const x = cx - u * 1.9 + col * u * 2.1;
            const y = cy - u * 2.4 + row * u * 2.7;
            return (
              <g key={i}>
                <rect x={x} y={y} width={u * 1.7} height={u * 2.3} rx={u * 0.22} fill={i === 1 || i === 2 ? "#fff" : "#0b0b0d"} opacity={i === 1 || i === 2 ? 1 : 0.5} />
                {(i === 1 || i === 2) && <circle cx={x + u * 0.85} cy={y + u * 1.15} r={u * 0.45} fill="#0b0b0d" />}
              </g>
            );
          })}
        </g>
      );
    case "grid":
      return (
        <g>
          {Array.from({ length: 9 }, (_, i) => {
            const col = i % 3;
            const row = Math.floor(i / 3);
            const big = i === 4;
            return <rect key={i} x={cx - u * 2.4 + col * u * 1.65} y={cy - u * 2.4 + row * u * 1.65} width={u * 1.45} height={u * 1.45} rx={u * 0.16} fill="#fff" opacity={big ? 1 : 0.3 + (i % 3) * 0.15} />;
          })}
        </g>
      );
    case "sword":
      return (
        <g transform={`rotate(-35 ${cx} ${cy})`}>
          <path d={`M ${cx} ${cy - u * 3.8} L ${cx + u * 0.45} ${cy - u * 3.1} L ${cx + u * 0.45} ${cy + u * 1.2} L ${cx - u * 0.45} ${cy + u * 1.2} L ${cx - u * 0.45} ${cy - u * 3.1} Z`} fill="#fff" />
          <rect x={cx - u * 1.6} y={cy + u * 1.2} width={u * 3.2} height={u * 0.5} rx={u * 0.15} fill="#fff" />
          <rect x={cx - u * 0.3} y={cy + u * 1.7} width={u * 0.6} height={u * 1.6} fill="#fff" opacity="0.8" />
          <circle cx={cx} cy={cy + u * 3.6} r={u * 0.45} fill="#fff" />
        </g>
      );
    case "ship":
      return (
        <g>
          <path d={`M ${cx - u * 3} ${cy + u * 0.6} L ${cx + u * 3} ${cy + u * 0.6} L ${cx + u * 2.2} ${cy + u * 1.8} L ${cx - u * 2.2} ${cy + u * 1.8} Z`} fill="#fff" />
          <rect x={cx - u * 1.4} y={cy - u * 0.4} width={u * 2.4} height={u * 1} rx={u * 0.1} fill="#fff" opacity="0.85" />
          <rect x={cx - u * 0.15} y={cy - u * 2.2} width={u * 0.3} height={u * 1.8} fill="#fff" />
          {[0, 1, 2].map((k) => (
            <path key={k} d={`M ${cx - u * 4} ${cy + u * (2.6 + k * 0.7)} q ${u} ${-u * 0.4} ${u * 2} 0 t ${u * 2} 0 t ${u * 2} 0 t ${u * 2} 0`} fill="none" stroke="#fff" strokeOpacity={0.5 - k * 0.12} strokeWidth={u * 0.12} />
          ))}
        </g>
      );
    case "cards":
      return (
        <g>
          {[-1, 0, 1].map((k) => (
            <g key={k} transform={`rotate(${k * 14} ${cx} ${cy + u * 3})`}>
              <rect x={cx - u * 1.1} y={cy - u * 1.9} width={u * 2.2} height={u * 3.1} rx={u * 0.25} fill={k === 0 ? "#fff" : "#0b0b0d"} stroke="#fff" strokeWidth={u * 0.08} opacity={k === 0 ? 1 : 0.75} />
            </g>
          ))}
          <path d={`M ${cx} ${cy - u * 0.9} l ${u * 0.55} ${u * 0.75} l ${-u * 0.55} ${u * 0.75} l ${-u * 0.55} ${-u * 0.75} Z`} fill="#0b0b0d" />
        </g>
      );
    case "shield":
      return (
        <g>
          <path d={`M ${cx} ${cy - u * 3} L ${cx + u * 2.4} ${cy - u * 2.1} L ${cx + u * 2.1} ${cy + u * 1} Q ${cx + u * 1.6} ${cy + u * 2.6} ${cx} ${cy + u * 3.3} Q ${cx - u * 1.6} ${cy + u * 2.6} ${cx - u * 2.1} ${cy + u * 1} L ${cx - u * 2.4} ${cy - u * 2.1} Z`} fill="#fff" />
          <path d={`M ${cx - u} ${cy + u * 0.1} l ${u * 0.7} ${u * 0.7} l ${u * 1.4} ${-u * 1.5}`} fill="none" stroke="#0b0b0d" strokeWidth={u * 0.35} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
  }
}
