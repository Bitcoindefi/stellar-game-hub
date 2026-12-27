"use client";

import { useCallback, useEffect, useState } from "react";
import { Avatar, ConnectButton } from "@/components/auth/ConnectButton";
import { useAuth } from "@/components/auth/AuthProvider";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { SourceTag } from "@/components/daily/SourceTag";
import { VerifiedProfile } from "@/components/daily/VerifiedProfile";
import { Link } from "@/components/i18n/Link";
import { PassportLink } from "@/components/profile/PassportLink";
import { dailyGame } from "@/lib/daily/game";
import { games } from "@/lib/games/catalog";
import { localize } from "@/lib/games/i18n";
import { usePlayerProgress } from "@/lib/progress";
import { explorerAccountUrl } from "@/lib/stellar/config";
import { fundWithFriendbot, getNativeBalance } from "@/lib/stellar/account";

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
      <div className="mx-auto mt-2 max-w-3xl">
        <section className="panel px-6 py-10 text-center sm:px-10">
          <h1 className="heading text-2xl">{t.profile.guestTitle}</h1>
          <p className="mx-auto mt-2 max-w-md text-muted">{t.profile.guestBody}</p>
          <div className="mt-6 flex justify-center">
            <ConnectButton primary />
          </div>
          {totalPlays > 0 && (
            <p className="mt-6 text-sm text-muted">
              {t.profile.guestPlays(totalPlays)}{" "}
              <Link href="/library" className="link">
                {t.profile.guestLibrary}
              </Link>
            </p>
          )}
        </section>
        <ul className="mt-4 grid gap-4 sm:grid-cols-3">
          {t.profile.perks.map((perk, i) => (
            <li key={perk.title} className="panel p-5">
              <span aria-hidden="true" className="grid h-9 w-9 place-items-center rounded-(--radius-control) bg-surface-3 text-text">
                <PerkIcon index={i} />
              </span>
              <p className="heading mt-3 text-[0.9375rem]">{perk.title}</p>
              <p className="mt-1 text-sm text-muted">{perk.body}</p>
              {i === 0 && (
                <Link href="/ranking" className="link mt-2 inline-block text-sm">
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
    <div className="mx-auto max-w-4xl">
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
          <h2 className="heading text-xl">{t.profile.unlockedTitle}</h2>
          {dailyGame && <SourceTag verified={false} />}
        </div>
        {unlocked.length === 0 ? (
          <p className="max-w-[60ch] text-muted">{t.profile.unlockedEmpty}</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {unlocked.map(({ game, a }) => (
              <li key={`${game.id}:${a.id}`} className="flex items-center gap-3 rounded-(--radius-screen) bg-surface p-3">
                <span aria-hidden="true" className="grid h-9 w-9 place-items-center rounded-(--radius-control) bg-accent text-accent-ink">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8L12 2.5Z" />
                  </svg>
                </span>
                <span>
                  <span className="block font-medium">{a.title}</span>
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

/** Íconos de lo que suma entrar: ranking, logros y otros dispositivos. */
function PerkIcon({ index }: { index: number }) {
  const props = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (index === 0)
    return (
      <svg {...props}>
        <path d="M5 21V10M12 21V4M19 21v-7" />
      </svg>
    );
  if (index === 1)
    return (
      <svg {...props}>
        <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8L12 2.5Z" />
      </svg>
    );
  return (
    <svg {...props}>
      <rect x="2" y="4" width="14" height="10" rx="1.5" />
      <path d="M6 18h6" />
      <rect x="17" y="8" width="5" height="12" rx="1" />
    </svg>
  );
}

function Stat({ label, value, children }: { label: string; value: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="panel p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="score mt-1.5 text-2xl leading-none">{value}</p>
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
