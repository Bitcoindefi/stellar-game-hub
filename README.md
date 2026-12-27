# Stellar Game Hub

**Play web games in your browser. When a score matters, a Stellar contract plays
the game again and works out the score itself.**

Live: **https://stellargame.vercel.app** · [Español](README.es.md) ·
[Verified runs spec](docs/verified-runs.md) · [Bring your own game](contracts/README.md)

![The Daily Challenge in the hub](public/screens/2048/wide-1.jpg)

Any score that a browser reports can be faked in a minute with the developer
tools. The usual fixes are a private server that everyone has to trust, or
leaving the leaderboard open to cheats. This project takes a third way: the
player sends the **list of moves**, and a Soroban contract replays the whole
game. If the run is not legal, it is rejected. Nobody has to vouch for the
score, and that includes us.

## Who it is for

- **Players** who want a daily game with a leaderboard they can believe. They
  sign in with a passkey: no extension, no seed phrase, no fees. They approve
  once, at the end of the game.
- **Web game developers** who want leaderboards that cannot be edited, without
  running a server. There is nothing to register: write one Rust function with
  the rules of your game, deploy it, and `arcade` gives it daily boards, a top
  20, replays, streaks and badges.

## How a verified run works

```mermaid
sequenceDiagram
    participant P as Player
    participant H as Hub (browser)
    participant A as arcade contract
    participant R as rules-2048 contract
    H->>A: open_day() (first visitor of the day)
    A-->>H: random seed of the day
    H->>P: a board that belongs to this player
    P->>H: plays, the game records every move
    H->>H: replays the run before asking for anything
    P->>A: submit(moves), signed with a passkey
    A->>R: replay(board seed, moves)
    R-->>A: score, badges, or "not legal"
    A-->>H: table, streak and badges of the day
```

- **Every player gets a different board**, derived from the seed of the day,
  the game and the player's address. Moves are public on the network, so with a
  shared board anyone could copy the best run.
- **Anyone can watch a run again.** The moves live in the contract for 30 days,
  and the hub plays them back in the real game.
- **It is cheap.** A run of 1,000 moves takes about 7 million instructions, and
  the longest one allowed (8,000 moves) about 52 million, 13% of what a
  transaction can use. Measured on the compiled contracts, in
  [`contracts/end-to-end/tests/budget.rs`](contracts/end-to-end/tests/budget.rs).

### What it proves, and what it does not

It proves that the score comes from a legal game played on that player's board.
It does **not** prove that a person played it: a program that plays 2048 well
also produces legal runs. There are no prizes, tokens or payments. The contracts
have not been audited.

## On Stellar testnet

**Not deployed yet.** The contracts are finished and tested, but they are not on
testnet, so the Daily Challenge is switched off on the live site. The addresses
will be in
[`src/lib/stellar/arcade.testnet.json`](src/lib/stellar/arcade.testnet.json).

To see every screen before that, run the hub against an in-memory stand-in for
the contract. It never ships in production builds:

```sh
NEXT_PUBLIC_SGH_FAKE_ARCADE=1 pnpm dev
```

Check any run without trusting this site. This downloads the transaction,
replays the game on your computer and compares the result with what the contract
stored:

```sh
pnpm verify:run <transaction hash>
```

## How to run

You need Node 22.12 or later and [pnpm](https://pnpm.io) 11.

```sh
git clone https://github.com/Bitcoindefi/stellar-game-hub && cd stellar-game-hub
pnpm install && pnpm dev
```

Open http://localhost:3000/en/desafio. No environment variables are needed: the
defaults point to testnet, and `.env.example` explains the optional ones.
Passkeys work on `localhost`.

Tests:

```sh
pnpm check                          # hub: lint, types, tests and build

cd contracts                        # contracts: Rust 1.96.0 and Stellar CLI 28.0.0
stellar contract build --locked
cargo test --locked
```

The contract tests include runs that try to cheat, thousands of random games,
and 50 shared vectors that the JavaScript engine and the compiled contract must
agree on.

## Add your game

- **With verified scores:** follow [`contracts/README.md`](contracts/README.md).
  It has the interface, a complete example game in one file
  ([Lights Out](contracts/examples/lights-out/src/lib.rs)) and what a rules
  contract has to get right.
- **To the store:** a game keeps running on its own site and needs one manifest
  file. The [Spanish README](README.es.md#cómo-sumar-un-juego) has the steps.

## What else is in the hub

- Open source games and web ports, hosted with their licenses, credits and
  exact source commit (`/en/creditos`), and games from the Stellar ecosystem,
  each one running from its own site.
- Games that touch a blockchain are in their own section, and say what they ask
  for before you play: wallet, network, spending and assets.
- Every game runs in an isolated frame. Games never see the session or the
  wallet of the hub.
- Sign in with a passkey smart account, or with any wallet supported by Stellar
  Wallets Kit.
- Spanish and English, phone and desktop, installable as an app.

## Built during Stellar Hacks: Full Orbit

The hub existed before the hackathon. Its state on December 13, 2026 is commit
[`3166c02`](https://github.com/Bitcoindefi/stellar-game-hub/tree/3166c02): a
store with games from the ecosystem, passkey sign-in and rankings reported by
the browser. It had no contract of its own.
[Everything after that](https://github.com/Bitcoindefi/stellar-game-hub/compare/3166c02...main)
was built during the hackathon:

| What | Where |
|---|---|
| `arcade` and `rules-2048` contracts, the interfaces and an example game | [`contracts/`](contracts) |
| The Daily Challenge: 2048 with a recorded run, and replays | [`public/games/2048`](public/games/2048), [`src/lib/replay`](src/lib/replay) |
| Verifying from the browser with a passkey, tables, streaks and badges | [`src/lib/stellar/arcade.ts`](src/lib/stellar/arcade.ts) |
| `pnpm verify:run` | [`scripts/verify-run.ts`](scripts/verify-run.ts) |
| 8 open source games and 3 web ports, with a reproducible importer | [`ports/`](ports) |
| Games and Web3 split into two sections, with a notice before playing | [`src/lib/games`](src/lib/games) |
| Isolation of hosted games, and removals without a new deploy | [`src/lib/games/frame-policy.ts`](src/lib/games/frame-policy.ts) |

## Not finished

- One game has verified scores: 2048. The other rankings are still reported by
  the browser, and the site says so.
- Testnet only. If the network is reset, tables and badges are lost.
- The public testnet relayer only accepts requests from its own site. Until the
  hub has a relayer, fees are paid by a throwaway account that the browser
  creates and funds with Friendbot. That only works on testnet.
- Contracts have not been audited.
- Neither the contracts nor the passkey flow have been tested on many phones.

## License

MIT for the code of this repo ([LICENSE](LICENSE)). Hosted games keep their own
licenses, listed in [credits](https://stellargame.vercel.app/en/creditos). 2048
is by [Gabriele Cirulli](https://github.com/gabrielecirulli/2048) (MIT). Some
hosted games are GPL; their exact source and build scripts are linked from each
game's page.
