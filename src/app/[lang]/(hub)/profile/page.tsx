"use client";

import { useCallback, useEffect, useState } from "react";
import { Avatar, ConnectButton } from "@/components/auth/ConnectButton";
import { useAuth } from "@/components/auth/AuthProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { PassportLink } from "@/components/profile/PassportLink";
import { games } from "@/lib/games/catalog";
import { usePlayerProgress } from "@/lib/progress";
import { explorerAccountUrl } from "@/lib/stellar/config";
import { fundWithFriendbot, getNativeBalance } from "@/lib/stellar/account";

export default function ProfilePage() {
  const { session, profile, profileId, disconnect } = useAuth();
  const t = useT();
  const progress = usePlayerProgress(profileId);

  const totalPlays = Object.values(progress).reduce((n, g) => n + g.plays, 0);
  const unlocked = games.flatMap((g) =>
    g.achievements.filter((a) => progress[g.id]?.achievements[a.id]).map((a) => ({ game: g, a })),
  );
  const totalAchievements = games.reduce((n, g) => n + g.achievements.length, 0);

  if (!session) {
    return (
      <div className="panel mx-auto mt-6 max-w-lg px-6 py-12 text-center">
        <h1 className="heading text-2xl">{t.profile.guestTitle}</h1>
        <p className="mx-auto mt-2 max-w-sm text-muted">{t.profile.guestBody}</p>
        <div className="mt-6 flex justify-center">
          <ConnectButton />
        </div>
        {totalPlays > 0 && <p className="mt-6 text-xs text-faint">{t.profile.guestPlays(totalPlays)}</p>}
      </div>
    );
  }

  const kind = { wallet: t.profile.kindWallet, cosmos: t.profile.kindCosmos, passkey: t.profile.kindPasskey }[session.kind];

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="sr-only">{t.profile.title}</h1>
      <section className="panel flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
        <Avatar seed={session.address} size={64} />
        <div className="min-w-0 flex-1">
          {/* key: si el nombre cambia desde afuera, el formulario arranca de nuevo. */}
          <NameForm key={profile.displayName} />
          <p className="mt-2 text-sm text-muted">{t.profile.onTestnet(kind)}</p>
          <a href={explorerAccountUrl(session.address)} target="_blank" rel="noreferrer" className="link mt-0.5 block truncate text-[0.8125rem] text-muted">
            {session.address}
          </a>
        </div>
        <button type="button" onClick={disconnect} className="btn btn-secondary self-start">
          {t.profile.signOut}
        </button>
      </section>

      <section className="mt-4 grid gap-4 sm:grid-cols-3">
        <Stat label={t.profile.plays} value={totalPlays.toLocaleString(t.locale)} />
        <Stat label={t.profile.achievements} value={`${unlocked.length}/${totalAchievements}`} />
        {session.address.startsWith("G") ? (
          <Balance key={session.address} address={session.address} />
        ) : (
          <Stat label={t.profile.account} value={t.profile.passkey} />
        )}
      </section>

      <div className="mt-4">
        <PassportLink address={session.address} />
      </div>

      <section className="mt-10">
        <h2 className="heading mb-3 text-xl">{t.profile.unlockedTitle}</h2>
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
