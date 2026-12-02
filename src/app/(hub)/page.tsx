import Link from "next/link";
import { ContinuePlaying } from "@/components/games/ContinuePlaying";
import { GameRow } from "@/components/games/GameCard";
import { HeroCarousel } from "@/components/games/HeroCarousel";
import { allGenres, featuredGames, games, gamesByGenre, zkGamingWinners } from "@/lib/games/catalog";
import { playableWithoutWallet } from "@/lib/games/labels";
import type { GameManifest } from "@/lib/games/types";

/**
 * Arma las filas de la tienda sin repetir: en cada una van primero los juegos
 * que todavía no salieron en una fila anterior.
 */
function storeRows() {
  const seen = new Set<string>([...featuredGames, ...zkGamingWinners].map((g) => g.id));
  const fresh = (list: GameManifest[], limit = 10) => {
    const sorted = [...list].sort((a, b) => Number(seen.has(a.id)) - Number(seen.has(b.id)));
    const row = sorted.slice(0, limit);
    row.forEach((g) => seen.add(g.id));
    return row;
  };
  const noWallet = games.filter(playableWithoutWallet);
  return {
    noWallet: { total: noWallet.length, games: fresh(noWallet) },
    cards: fresh(gamesByGenre("Cartas")),
    strategy: fresh(gamesByGenre("Estrategia")),
    action: fresh(games.filter((g) => g.genres.some((x) => ["Arcade", "Peleas", "Shooter", "Plataformas"].includes(x)))),
    puzzle: fresh(gamesByGenre("Puzzle")),
  };
}

export default function StorePage() {
  const rows = storeRows();

  return (
    <div className="mx-auto max-w-7xl">
      <HeroCarousel games={featuredGames} />

      <ContinuePlaying />

      <GameRow
        title="El podio de Stellar Hacks: ZK Gaming"
        subtitle="Los cinco ganadores del hackathon de juegos con conocimiento cero."
        games={zkGamingWinners}
        ranked
      />

      <GameRow
        title="Para empezar ya"
        subtitle="Se juegan sin conectar una wallet."
        games={rows.noWallet.games}
        action={{ href: "/explorar?sin-wallet=1", label: `Ver los ${rows.noWallet.total}` }}
      />

      <section className="mt-12">
        <h2 className="heading text-2xl">Buscá por género</h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {allGenres.map((genre) => (
            <li key={genre}>
              <Link
                href={`/explorar?genero=${encodeURIComponent(genre)}`}
                className="flex items-baseline gap-2 rounded-full bg-surface-2 px-4 py-2.5 text-[0.9375rem] font-semibold hover:bg-surface-3"
              >
                {genre}
                <span className="score text-sm text-faint">{gamesByGenre(genre).length}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <GameRow title="Cartas con manos ocultas" subtitle="Póker, UNO y Seep donde nadie puede espiar tu mano." games={rows.cards} action={{ href: "/explorar?genero=Cartas", label: "Ver todos" }} />
      <GameRow title="Estrategia" games={rows.strategy} action={{ href: "/explorar?genero=Estrategia", label: "Ver todos" }} />
      <GameRow title="Arcade y peleas" games={rows.action} />
      <GameRow title="Puzzle" games={rows.puzzle} action={{ href: "/explorar?genero=Puzzle", label: "Ver todos" }} />

      <section className="mt-16 grid gap-x-10 gap-y-6 border-t border-line pt-10 md:grid-cols-3">
        <Pitch title="Sin instalar nada">
          Cada juego es un build web: se abre acá adentro, en la compu o en el celular.
        </Pitch>
        <Pitch title="Tu cuenta, tus récords">
          Entrás con una passkey o con tu wallet de Stellar y tu progreso queda atado a esa cuenta.
        </Pitch>
        <Pitch title="¿Hiciste un juego?">
          Cualquier juego HTML5 entra con un manifiesto.{" "}
          <a
            href="https://github.com/Bitcoindefi/stellar-game-hub#cómo-sumar-un-juego"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-text underline decoration-line underline-offset-4 hover:decoration-accent"
          >
            Cómo sumarlo
          </a>
        </Pitch>
      </section>
    </div>
  );
}

function Pitch({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="heading text-lg">{title}</h2>
      <p className="mt-1.5 max-w-[42ch] text-muted">{children}</p>
    </div>
  );
}
