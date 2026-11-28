import { HeroCarousel } from "@/components/games/HeroCarousel";
import { GameCard, GameRow } from "@/components/games/GameCard";
import { featuredGames, games, gamesByGenre, newestGames, stellarGames, zkGamingWinners } from "@/lib/games/catalog";

export default function StorePage() {
  return (
    <div className="mx-auto max-w-7xl">
      <HeroCarousel games={featuredGames} />

      <GameRow
        title="Ganadores de Stellar Hacks: ZK Gaming"
        subtitle="El podio del hackathon de juegos con conocimiento cero."
        games={zkGamingWinners}
        ranked
      />
      <GameRow title="Hecho en Stellar" games={stellarGames} />
      <GameRow title="Nuevos en el hub" games={newestGames} />
      <GameRow title="Cartas" games={gamesByGenre("Cartas")} />
      <GameRow title="Estrategia" games={gamesByGenre("Estrategia")} />
      <GameRow title="Arcade" games={gamesByGenre("Arcade")} />
      <GameRow title="Peleas" games={gamesByGenre("Peleas")} />
      <GameRow title="Puzzle" games={gamesByGenre("Puzzle")} />

      <section className="mt-14 grid gap-4 md:grid-cols-3">
        <Pitch
          title="Sin instalar nada"
          body="Cada juego es un build web que corre en el navegador, en la compu o en el celular."
        />
        <Pitch
          title="Tu cuenta, tus logros"
          body="Entrás con una passkey o con tu wallet de Stellar y tu progreso te sigue."
        />
        <Pitch
          title="Abierto a creadores"
          body="Cualquier juego HTML5 entra con un manifiesto. El SDK del hub suma récords y logros."
        />
      </section>

      <section className="mt-14">
        <h2 className="mb-4 text-lg font-extrabold tracking-tight">Todos los juegos</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {games.map((g) => (
            <GameCard key={g.id} game={g} />
          ))}
        </div>
      </section>
    </div>
  );
}

function Pitch({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <p className="font-extrabold">{title}</p>
      <p className="mt-1 text-sm text-muted">{body}</p>
    </div>
  );
}
