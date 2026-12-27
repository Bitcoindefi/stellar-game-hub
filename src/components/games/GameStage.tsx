"use client";

import { useEffect, useState } from "react";
import { trailerFor } from "@/lib/games/trailers";
import type { GameManifest } from "@/lib/games/types";
import { CoverArt } from "./CoverArt";
import { SoundTrailer } from "./SoundTrailer";
import { Trailer } from "./Trailer";

/**
 * La ventana grande de un juego: su tapa y, apenas la página terminó de cargar,
 * el tráiler encima, mudo. `children` va en la muesca de abajo a la izquierda.
 * Con `sound`, si el juego tiene un tráiler largo con sonido, un botón lo abre.
 */
export function GameStage({ game, sizes, className = "", href, sound = false, children }: { game: GameManifest; sizes: string; className?: string; href?: React.ReactNode; sound?: boolean; children?: React.ReactNode }) {
  const trailer = trailerFor(game);
  const [started, setStarted] = useState(false);
  /** Mientras suena el largo, el corto no gasta. */
  const [resting, setResting] = useState(false);
  useEffect(() => {
    const start = () => setStarted(true);
    if (document.readyState === "complete") {
      const timer = setTimeout(start, 200);
      return () => clearTimeout(timer);
    }
    window.addEventListener("load", start, { once: true });
    return () => window.removeEventListener("load", start);
  }, []);

  return (
    <div className="relative -mx-4 md:mx-0">
      <div className={`ventana aspect-video w-full max-md:rounded-none ${children ? "ventana-izq" : ""} ${className}`}>
        <CoverArt key={game.id} game={game} priority alt="" sizes={sizes} />
        {href}
        {/* El video deja pasar el clic a lo de abajo; su botón de pausa, no. */}
        {started && trailer && !resting && (
          <div className="pointer-events-none absolute inset-0 [&_button]:pointer-events-auto">
            <Trailer key={game.id} id={game.id} files={trailer} mode="view" still={false} className="h-full w-full" />
          </div>
        )}
        {sound && trailer?.sound && <SoundTrailer sound={trailer.sound} title={game.title} onOpen={setResting} className="absolute bottom-3 right-17 z-[2]" />}
      </div>
      {children && <div className="muesca muesca-izq muesca-texto lg:max-w-[70%] lg:pr-7 lg:pt-4">{children}</div>}
    </div>
  );
}
