"use client";

import { useCallback, useEffect, useState } from "react";
import { Avatar, ConnectButton } from "@/components/auth/ConnectButton";
import { useAuth } from "@/components/auth/AuthProvider";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { SourceTag } from "@/components/daily/SourceTag";
import { VerifiedProfile } from "@/components/daily/VerifiedProfile";
import { Link } from "@/components/i18n/Link";
import { PassportLink } from "@/components/profile/PassportLink";
import { Fingerprint } from "@/components/shell/Fingerprint";
import { dailyGame } from "@/lib/daily/game";
import { games } from "@/lib/games/catalog";
import { localize } from "@/lib/games/i18n";
import { usePlayerProgress } from "@/lib/progress";
import { explorerAccountUrl } from "@/lib/stellar/config";
import { fundWithFriendbot, getNativeBalance } from "@/lib/stellar/account";

const HOLE = "bg-hueco shadow-[inset_0_4px_0_var(--canto)]";

/** Lo que te espera, todavía vacío: tu fila en la tabla, los logros y los aparatos donde seguís. */
const HOLES = [
  <span key="fila" className="flex h-14 w-full max-w-80 items-center gap-3 rounded-(--radius-screen) bg-accent px-4">
    <span className="h-7 w-7 rounded-full bg-bg" />
    <span className="h-5 flex-1 rounded-full bg-bg" />
    <span className="h-5 w-16 rounded-full bg-bg" />
  </span>,
  ...[
    [0, 1, 2, 3, 4].map((i) => <span key={i} className={`h-12 w-12 rounded-full ${HOLE}`} />),
    [
      <span key="compu" className={`h-16 w-28 rounded-(--radius-control) ${HOLE}`} />,
      <span key="tablet" className={`h-14 w-18 rounded-(--radius-control) ${HOLE}`} />,
      <span key="celu" className={`h-14 w-7 rounded-lg ${HOLE}`} />,
    ],
  ],
];

export default function ProfilePage() {
  const { session, profile, profileId, disconnect } = useAuth();
  const t = useT();
  const lang = useLang();
  const progress = usePlayerProgress(profileId);

  const totalPlays = Object.values(progress).reduce((n, g) => n + g.plays, 0);
  const unlocked = games.map((game) => localize(game, lang)).flatMap((g) =>
    g.achievements.filter((a) => progress[g.id]?.achievements[a.id]).map((a) => ({ game: g, a })),
  );
  const totalAchievements = games.reduce((n, g) => n + g.achievements.length, 0);

  if (!session) {
    return (
      <div className="grid items-center gap-x-16 gap-y-10 md:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] md:pt-6">
        <section>
          <h1 className="title text-[2.75rem] md:text-[4.5rem]">{t.ux.empty.profileTitle}</h1>
          <p className="mt-4 max-w-[52ch] text-[1.0625rem] text-muted">{t.profile.guestBody}</p>
          <div className="mt-6 flex">
            <ConnectButton primary />
          </div>
          {totalPlays > 0 && (
            <p className="mt-6 text-muted">
              {t.profile.guestPlays(totalPlays)}{" "}
              <Link href="/library" className="link">
                {t.profile.guestLibrary}
              </Link>
            </p>
          )}
        </section>
        <Fingerprint className="mx-auto max-w-56 md:max-w-none" />
        <ul className="grid gap-x-10 gap-y-7 md:col-span-2 md:mt-6 md:grid-cols-3">
          {t.profile.perks.map((perk, i) => (
            <li key={perk.title}>
              <div aria-hidden="true" className="mb-4 flex h-16 items-center gap-2.5">
                {HOLES[i]}
              </div>
              <h2 className="heading text-[1.25rem]">{perk.title}</h2>
              <p className="mt-1.5 max-w-[42ch] text-muted">{perk.body}</p>
              {i === 0 && (
                <Link href="/ranking" className="link mt-2 inline-flex min-h-11 items-center font-semibold">
                  {t.profile.perkRankingLink}
                </Link>
              )}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const demo = session.kind === "wallet" && session.demo;
  const kind = demo ? t.daily.demoKind : { wallet: t.profile.kindWallet, cosmos: t.profile.kindCosmos, passkey: t.profile.kindPasskey }[session.kind];

  return (
    <div className="max-w-5xl">
      <h1 className="sr-only">{t.profile.title}</h1>
      <section className="panel flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
        <Avatar seed={session.address} size={64} />
        <div className="min-w-0 flex-1">
          {/* key: si el nombre cambia desde afuera, el formulario arranca de nuevo. */}
          <NameForm key={profile.displayName} />
          <p className="mt-2 text-sm text-muted">{demo ? kind : t.profile.onTestnet(kind)}</p>
          {/* El jugador inventado no tiene cuenta: nada que buscar en la red. */}
          {demo ? (
            <p className="mt-0.5 text-[0.8125rem] text-muted">{t.daily.demoHint}</p>
          ) : (
            <a href={explorerAccountUrl(session.address)} target="_blank" rel="noreferrer" className="link mt-0.5 block truncate text-[0.8125rem] text-muted">
              {session.address}
            </a>
          )}
        </div>
        <button type="button" onClick={disconnect} className="btn btn-secondary self-start">
          {t.profile.signOut}
        </button>
      </section>

      <section className="mt-4 grid gap-4 sm:grid-cols-3">
        <Stat label={t.profile.plays} value={totalPlays.toLocaleString(t.locale)} />
        <Stat label={t.profile.achievements} value={`${unlocked.length}/${totalAchievements}`} />
        {demo ? (
          <Stat label={t.profile.account} value={t.daily.demoAccount} />
        ) : session.address.startsWith("G") ? (
          <Balance key={session.address} address={session.address} />
        ) : (
          <Stat label={t.profile.account} value={t.profile.passkey} />
        )}
      </section>

      <VerifiedProfile address={session.address} />

      {!demo && (
        <div className="mt-10">
          <PassportLink address={session.address} />
        </div>
      )}

      <section className="mt-10">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
          <h2 className="heading text-[1.625rem]">{t.profile.unlockedTitle}</h2>
          {dailyGame && <SourceTag verified={false} />}
        </div>
        {unlocked.length === 0 ? (
          <p className="max-w-[60ch] text-muted">{t.profile.unlockedEmpty}</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {unlocked.map(({ game, a }) => (
              <li key={`${game.id}:${a.id}`} className="panel flex items-center gap-3.5 p-3.5">
                <span aria-hidden="true" className="h-9 w-9 shrink-0 rounded-full bg-accent" />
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
    <div className="panel p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="cifra mt-2 text-[1.75rem]">{value}</p>
      {children}
    </div>
  );
}

function NameForm() {
  const { profile, setDisplayName } = useAuth();
  const t = useT();
  const [name, setName] = useState(profile.displayName);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setDisplayName(name);
      }}
      className="max-w-md"
    >
      <label className="field-label" htmlFor="sgh-profile-name">
        {t.profile.nameLabel}
      </label>
      <div className="flex gap-2">
      <input
        id="sgh-profile-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={32}
        autoComplete="nickname"
        className="input min-w-0 flex-1"
      />
      {name !== profile.displayName && (
        <button type="submit" className="btn btn-primary h-11 shrink-0">
          {t.profile.saveName}
        </button>
      )}
      </div>
    </form>
  );
}

/** Se monta con key={address}: cada cuenta arranca su propia carga. */
function Balance({ address }: { address: string }) {
  const t = useT();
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
    <Stat label={t.profile.balance} value={state === "loading" ? "…" : balance ? `${Number(balance).toLocaleString(t.locale, { maximumFractionDigits: 2 })} XLM` : "-"}>
      {state === "error" && <p className="mt-2 text-xs text-danger">{t.profile.balanceError}</p>}
      {balance === "0" && (
        <button type="button" onClick={fund} disabled={state === "funding"} className="btn btn-secondary btn-sm mt-3">
          {state === "funding" ? t.profile.funding : t.profile.fund}
        </button>
      )}
    </Stat>
  );
}
