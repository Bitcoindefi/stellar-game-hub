"use client";

import { useCallback, useEffect, useState } from "react";
import { Avatar, ConnectButton } from "@/components/auth/ConnectButton";
import { SESSION_LABEL, useAuth } from "@/components/auth/AuthProvider";
import { PassportLink } from "@/components/profile/PassportLink";
import { games } from "@/lib/games/catalog";
import { usePlayerProgress } from "@/lib/progress";
import { explorerAccountUrl } from "@/lib/stellar/config";
import { fundWithFriendbot, getNativeBalance } from "@/lib/stellar/account";

export default function ProfilePage() {
  const { session, profile, profileId, disconnect } = useAuth();
  const progress = usePlayerProgress(profileId);

  const totalPlays = Object.values(progress).reduce((n, g) => n + g.plays, 0);
  const unlocked = games.flatMap((g) =>
    g.achievements.filter((a) => progress[g.id]?.achievements[a.id]).map((a) => ({ game: g, a })),
  );
  const totalAchievements = games.reduce((n, g) => n + g.achievements.length, 0);

  if (!session) {
    return (
      <div className="mx-auto max-w-xl rounded-(--radius-panel) border border-line bg-surface p-8 text-center">
        <h1 className="marquee text-4xl">Tu perfil de jugador</h1>
        <p className="mx-auto mt-3 max-w-sm text-muted">
          Entrá con una passkey o con tu wallet de Stellar para que tus récords y logros queden atados a tu cuenta.
        </p>
        <div className="mt-6 flex justify-center">
          <ConnectButton />
        </div>
        {totalPlays > 0 && (
          <p className="mt-6 text-sm text-faint">
            Como invitado llevás {totalPlays} {totalPlays === 1 ? "partida" : "partidas"} en este navegador.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl">
      <section className="flex flex-col gap-5 rounded-(--radius-panel) border border-line bg-surface p-5 sm:flex-row sm:items-center sm:p-6">
        <Avatar seed={session.address} size={72} />
        <div className="min-w-0 flex-1">
          {/* key: si el nombre cambia desde afuera, el formulario arranca de nuevo. */}
          <NameForm key={profile.displayName} />

          <p className="mt-1 px-2 text-sm text-muted">{SESSION_LABEL[session.kind]}, en testnet</p>
          <a
            href={explorerAccountUrl(session.address)}
            target="_blank"
            rel="noreferrer"
            className="mt-1 block truncate px-2 text-[0.8125rem] text-faint underline decoration-line underline-offset-4 hover:text-accent"
          >
            {session.address}
          </a>
        </div>
        <button
          type="button"
          onClick={disconnect}
          className="self-start rounded-lg border border-line px-4 py-2 text-sm font-semibold text-muted hover:bg-surface-2 hover:text-text"
        >
          Salir
        </button>
      </section>

      <section className="mt-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Partidas" value={totalPlays} />
        <Stat label="Logros" value={`${unlocked.length} / ${totalAchievements}`} />
        {session.address.startsWith("G") ? (
          <Balance key={session.address} address={session.address} />
        ) : (
          <Stat label="Cuenta" value="Passkey" />
        )}
      </section>

      <div className="mt-6">
        <PassportLink address={session.address} />
      </div>

      <section className="mt-10">
        <h2 className="heading mb-3 text-2xl">Logros desbloqueados</h2>
        {unlocked.length === 0 ? (
          <p className="max-w-[60ch] text-muted">
            Todavía ninguno. Aparecen solos cuando un juego conectado al hub te da uno.
          </p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {unlocked.map(({ game, a }) => (
              <li key={`${game.id}:${a.id}`} className="flex items-center gap-3 rounded-(--radius-panel) border border-accent/30 bg-accent/5 p-3">
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-accent text-accent-ink">★</span>
                <span>
                  <span className="block font-semibold">{a.title}</span>
                  <span className="block text-sm text-muted">{game.title}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value, children }: { label: string; value: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="rounded-(--radius-panel) border border-line bg-surface p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="score mt-1 text-3xl leading-none">{value}</p>
      {children}
    </div>
  );
}

function NameForm() {
  const { profile, setDisplayName } = useAuth();
  const [name, setName] = useState(profile.displayName);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setDisplayName(name);
      }}
      className="flex gap-2"
    >
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={32}
        aria-label="Nombre de jugador"
        className="heading min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 text-3xl outline-none hover:border-line focus:border-accent"
      />
      {name !== profile.displayName && (
        <button type="submit" className="rounded-lg bg-accent px-4 text-sm font-bold text-accent-ink">
          Guardar nombre
        </button>
      )}
    </form>
  );
}

/** Se monta con key={address}: cada cuenta arranca su propia carga. */
function Balance({ address }: { address: string }) {
  const [balance, setBalance] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "funding" | "error">("loading");

  const fetchBalance = useCallback(
    () =>
      getNativeBalance(address)
        .then((b) => {
          setBalance(b);
          setState("idle");
        })
        .catch(() => setState("error")),
    [address],
  );

  useEffect(() => {
    fetchBalance();
  }, [fetchBalance]);

  const fund = async () => {
    setState("funding");
    try {
      await fundWithFriendbot(address);
      await fetchBalance();
    } catch {
      setState("error");
    }
  };

  return (
    <Stat label="Saldo testnet" value={state === "loading" ? "…" : balance ? `${Number(balance).toFixed(2)} XLM` : "-"}>
      {state === "error" && <p className="mt-1 text-xs text-danger">No se pudo leer el saldo.</p>}
      {balance === "0" && (
        <button
          type="button"
          onClick={fund}
          disabled={state === "funding"}
          className="mt-2 text-xs font-bold text-accent hover:underline disabled:opacity-50"
        >
          {state === "funding" ? "Fondeando…" : "Fondear con Friendbot"}
        </button>
      )}
    </Stat>
  );
}
