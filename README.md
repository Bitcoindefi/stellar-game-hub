# Stellar Game Hub

**Play web games in your browser. When a score matters, a Stellar contract plays
the game again and works out the score itself.**

Live: **https://stellargame.vercel.app** · [Español](README.es.md) ·
[Verified runs spec](docs/verified-runs.md) · [Bring your own game](contracts/README.md) ·
[Make one with an agent](#make-a-game-with-an-agent)

![A Daily Challenge game with the contract's stamp: verified, 1,744 points](docs/images/daily-challenge.jpg)

*The Daily Challenge on the live site, right after the contract replayed the game. It is
one of our test runs:
[`d59092f9…f0bec250`](https://stellar.expert/explorer/testnet/tx/d59092f9f65391bfcc0e88214341109cc25ebfb6e785724c80b57e44f0bec250).*

**[Watch the 87-second demo](https://stellargame.vercel.app/demo.mp4)** ([file](public/demo.mp4)).
It has captions and an AI voice (ElevenLabs) that reads them. It was recorded on
the live site: a script plays, with a simulated passkey, and the long waits are
shortened.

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
  the rules of your game, deploy it, and the `arcade` contract gives it daily
  boards, a top 20, stored runs, streaks and badges.

## How a verified run works

```mermaid
sequenceDiagram
    participant P as Player
    participant H as Hub (browser)
    participant A as arcade contract
    participant R as rules contract of the game
    H->>A: open_day() (first signed-in player of the day)
    H->>A: board_seed(player), one ledger later
    A-->>H: the board that belongs to this player
    P->>H: plays, the game records every move
    H->>H: replays the run before asking for anything
    P->>A: submit(moves), signed with a passkey
    A->>R: replay(board seed, moves)
    R-->>A: score, badges, or "not legal"
    A-->>H: leaderboard, streak and badges
```

- **Every player gets a different board**, derived from the seed of the day,
  the game and the player's address. Moves are public on the network, so with a
  shared board anyone could copy the best run.
- **Anyone can watch a run again.** The moves live in the contract for 30 days,
  and the hub plays them back in the real game.
- **It is cheap.** The contracts' part of a run of 1,000 moves costs an estimated
  0.03 XLM or less at testnet prices, nearly all of it storage rent. The longest
  run allowed, 8,000 moves, costs about 0.07 XLM and uses 14% of the instructions
  of a transaction. The method is in [`contracts/README.md`](contracts/README.md).
  The first run on the live site, by a new player with a passkey account, was
  charged 0.040 XLM in total.

### What it proves, and what it does not

It proves that the score comes from a legal game played on that player's board.
It does **not** prove that a person played it: a program that plays 2048 well
also produces legal runs. There are no prizes, tokens or payments. The contracts
have not been audited.

## How to run

You need Node 22.12 or later and [pnpm](https://pnpm.io) 11.

```sh
git clone https://github.com/Bitcoindefi/stellar-game-hub && cd stellar-game-hub
pnpm install && pnpm dev
```

Open http://localhost:3000/en/desafio. No environment variables are needed: the
defaults point to testnet, and [`.env.example`](.env.example) explains the
optional ones. Passkeys work on `localhost`.

To try the Daily Challenge without an account or a network, start it against an
in-memory stand-in for the contract. Every screen says that it is simulated,
reloading forgets everything, and it never ships in production builds:

```sh
NEXT_PUBLIC_SGH_FAKE_ARCADE=1 pnpm dev
```

Tests:

```sh
pnpm check                          # hub: lint, types, tests and build

cd contracts                        # contracts: Rust 1.96.0 and Stellar CLI 28.0.0
stellar contract build --locked
cargo test --locked
```

The contract tests run the compiled contracts. They try to cheat with copied,
altered and garbage runs, replay hundreds of random games, and check 50 vectors
that the JavaScript engine must agree on too.

## On Stellar testnet

Deployed on December 27 and 28, 2026:

| Contract | Address |
|---|---|
| `arcade` | [`CATUVE3YRHNKJBNVC33XHV27YNDL7RXV2GQ6UTKS47BRJUXR7TAVBHHM`](https://stellar.expert/explorer/testnet/contract/CATUVE3YRHNKJBNVC33XHV27YNDL7RXV2GQ6UTKS47BRJUXR7TAVBHHM) |
| `rules-2048` | [`CDBZKXQ65436C5GSD2P554QAWFV5GGTJB55WQH4XO7M57SNP4VN3WB5P`](https://stellar.expert/explorer/testnet/contract/CDBZKXQ65436C5GSD2P554QAWFV5GGTJB55WQH4XO7M57SNP4VN3WB5P) |
| `rules-lights-out`, the rules of Apagón | [`CD42MVFMVXT5WVF7LEFFARYM35ILQRG7MEQL22REJ76FEEJB2KA2VFCC`](https://stellar.expert/explorer/testnet/contract/CD42MVFMVXT5WVF7LEFFARYM35ILQRG7MEQL22REJ76FEEJB2KA2VFCC) |
| `studio` ([spec](docs/studio.md)) | [`CAWXZTXEW5OCOEHNC44OLWMPZAAIWLVKNR5FQ76ZPKYC5SOJ5SLL3M7J`](https://stellar.expert/explorer/testnet/contract/CAWXZTXEW5OCOEHNC44OLWMPZAAIWLVKNR5FQ76ZPKYC5SOJ5SLL3M7J) |

The addresses and the SHA-256 of each wasm are in
[`src/lib/stellar/arcade.testnet.json`](src/lib/stellar/arcade.testnet.json).
[`contracts/README.md`](contracts/README.md#check-that-a-deployed-contract-is-this-code)
explains how to check that they were built from this code.

The first run verified on the live site is
[`954b5db8…dc5b49b8`](https://stellar.expert/explorer/testnet/tx/954b5db821905c95714b114351d8e8e03bc027a41d00aab2d102a50adc5b49b8):
102 moves, 760 points. It is a test run of ours: a script played it in the hub,
with a simulated fingerprint reader. The first one of Apagón is
[`093a27cc…107103f1`](https://stellar.expert/explorer/testnet/tx/093a27cc8432e61a6609c05768813a1616bf0d8e798ec72407d766b6107103f1):
9 presses, 100 points. It is ours too, signed like a browser wallet does, with the
account that deployed the contracts.

Check those runs, or any other, without trusting this site. This downloads the
transaction, replays the game on your computer and compares the result with what
the contract stored:

```sh
pnpm verify:run 954b5db821905c95714b114351d8e8e03bc027a41d00aab2d102a50adc5b49b8
```

Then try to cheat. With `--tamper`, the same command changes one move of that run
and asks the rules contract on testnet, which rejects it. Nothing is signed.

```sh
pnpm verify:run 954b5db821905c95714b114351d8e8e03bc027a41d00aab2d102a50adc5b49b8 --tamper
# Same run, with move 52 changed from right to left. Asking the rules contract on testnet...
# REJECTED by the contract, error 5: a move does not change the board.
```

## Add your game

**With verified scores.** [`contracts/README.md`](contracts/README.md) has the
interface, a complete example game in one file
([Lights Out](contracts/examples/lights-out/src/lib.rs)) and what a rules
contract has to get right. That example is live: it is the contract that checks
[Apagón](https://stellargame.vercel.app/en/desafio/apagon), the second game of the
Daily Challenge, and `arcade` did not change to take it. The contracts work for any
game. The hub's own screens show the games listed in
[`src/lib/replay/games.ts`](src/lib/replay/games.ts).

**To the store, from your browser.** Drop your game's folder in `/publicar`, fill
in its page and sign it with your hub account. The signature goes to the
[`studio` contract](docs/studio.md), someone at the hub plays the game, and then it
is published. It runs with an opaque origin and can't reach your session, your
wallet or other games. What is signed, how the code is contained and what can still
go wrong are in [`docs/community-games.md`](docs/community-games.md). Check that a
game is the one its author signed, without trusting this site:

```sh
pnpm verify:game <name>
```

The contract is on testnet. The owner opens and closes uploads with one command,
and while they are closed `/publicar` says so. Nothing appears in the store until the
owner approves it. Try all of it on your machine, review included, with the simulated
mode:

```sh
NEXT_PUBLIC_SGH_FAKE_ARCADE=1 NEXT_PUBLIC_GAMES_ORIGIN=http://juegos.localhost:3000 pnpm dev
# then open http://localhost:3000/en/publicar
```

**To the store, with a pull request.** A game keeps running on its own site and
needs one entry:

1. Add its manifest to
   [`src/lib/games/ecosystem.ts`](src/lib/games/ecosystem.ts): URL, title,
   genres, cover, author, license and, if it touches a blockchain, what it asks
   for (`chain`).
2. Add its English texts to [`src/lib/games/i18n.ts`](src/lib/games/i18n.ts). A
   test fails if they are missing.
3. Run `pnpm capture:screens <id>` to take its screenshots, then `pnpm check`.

To report scores to the hub, a game includes one script and calls
`StellarHub.gameOver(score)`:

```html
<script src="https://stellargame.vercel.app/sdk/hub-sdk.js"></script>
```

## Make a game with an agent

The hub is also an MCP server, so a coding agent can help someone make a web game for
it. It is public and read-only: no account, no key, nothing to install.

```sh
claude mcp add --transport http stellar-game-hub https://stellargame.vercel.app/mcp
```

[stellargame.vercel.app/en/crear](https://stellargame.vercel.app/en/crear) has the prompt
to copy, and how to connect Claude, Codex, Gemini CLI and VS Code. An agent that can't
connect can start from [llms.txt](https://stellargame.vercel.app/llms.txt).

| Tool | What it gives |
|---|---|
| `get_game_guide` | Order of work, size limits, what the sandbox allows, licenses |
| `get_craft_guide` | Directing the model, playtests and a toolbox by game type |
| `search_resources` | 73 tools and catalogs, each with its use and its license |
| `get_web_libraries` | Engines, physics, camera, effects, sound and a joystick: the files to copy, and an example that runs in the hub |
| `get_mcp_servers` | Other servers an agent can add (OpenGame, Bob, Blender, Godot), with the setup for each |
| `list_jams` | Game jams and hackathons, open and coming up: dates, prizes and what their rules say about AI |
| `search_3d_models` | Free low poly models from Polyfork |
| `get_3d_characters` | How to connect [OpenGame's character database](https://opengame.io/gcd), which files fit in the hub and what the license allows |
| `generate_sound` | Retro sound effects as WAV files, made on the hub with [jsfxr](https://github.com/chr15m/jsfxr) |
| `get_starter_game` | The source of Apagón, a small finished game with verified scores |
| `check_game` | What would break in the hub: size, paths, missing files, outside links |
| `get_sdk`, `get_stellar_guide` | Player's name and scores, and how to have a contract check them |
| `list_games` | What is already in the hub |
| `get_leaderboard`, `verify_run` | The scores table, read from the contract, and a run played again |

It also has two prompts: `create_game` and `add_verified_scores`. The code is in
[`src/lib/agents`](src/lib/agents): the protocol is written by hand, with no SDK, and
speaks the current version of MCP and the three before it. To try it on your computer,
run the hub and use `http://localhost:3000/mcp`.

## What else is in the hub

- Open source games and web ports, hosted with their licenses, credits and
  exact source commit, and games from the Stellar ecosystem, each one running
  from its own site.
- Games that touch a blockchain are in their own section, and say what they ask
  for before you play: wallet, network, spending and assets.
- Every game runs in an isolated frame. Games that report scores get your player
  name and public address, never your session or your keys.
- Sign in with a passkey smart account, or with any wallet supported by Stellar
  Wallets Kit.
- The trailers of our own games and of the hosted ones are recorded from real
  play by a script (`pnpm trailers`), not rendered or drawn.
- A game gets the camera only if its page in the store says so, and the hub warns
  you before you play. Today that is one game, Martiall, a fighting game that you
  play with your body.
- Spanish and English, phone and desktop, installable as an app.

## Built during Stellar Hacks: Full Orbit

The hub existed before the hackathon. Its state on December 13, 2026 is commit
[`3166c02`](https://github.com/Bitcoindefi/stellar-game-hub/tree/3166c02): a
store with games from the ecosystem, passkey sign-in and rankings reported by
the browser. It had no contract of its own. This was built during the hackathon:

| What | Where |
|---|---|
| `arcade`, `rules-2048` and `rules-lights-out` contracts, and the interfaces | [`contracts/`](contracts) |
| The Daily Challenge: 2048 with a recorded run, and replays | [`ports/web-imports/extra/2048`](ports/web-imports/extra/2048), [`src/lib/replay`](src/lib/replay) |
| Apagón, a game of our own: four files, no dependencies | [`public/games/apagon`](public/games/apagon) |
| Verifying from the browser with a passkey, leaderboards, streaks and badges | [`src/lib/stellar`](src/lib/stellar), [`src/components/daily`](src/components/daily) |
| `pnpm verify:run` | [`scripts/verify-run.ts`](scripts/verify-run.ts) |
| 8 open source games and 3 web ports, with a reproducible importer | [`ports/`](ports) |
| Games and Web3 split into two sections, with a notice before playing | [`src/lib/games`](src/lib/games) |
| Community games: publishing, review, isolation and `pnpm verify:game` | [`src/lib/studio`](src/lib/studio), [`src/components/studio`](src/components/studio) |
| The interface: home, store, game pages and trailers | [`src/components`](src/components), [`scripts/trailers`](scripts/trailers) |
| Isolation of hosted games, and removals without a new deploy | [`src/lib/games/frame-policy.ts`](src/lib/games/frame-policy.ts) |

## Not finished

- Two games have verified scores: 2048 and Apagón. The other rankings are still reported by
  the browser, and the site says so.
- Testnet only. If the network is reset, leaderboards and badges are lost.
- The public testnet relayer only accepts requests from its own site. Until the
  hub has a relayer, fees are paid by a throwaway account that the browser
  creates and funds with Friendbot. That only works on testnet.
- Whoever has many accounts gets many boards, and can keep the luckiest one.
- Community games are built, but uploads are closed on the live site: nobody has
  uploaded one there, that part has run only in the simulated mode, and its rules
  are a draft.
- The contracts have not been audited. Nothing here has been tested on many
  phones, or in Safari or Firefox.

## License

MIT for the code of this repo ([LICENSE](LICENSE)). Hosted games keep their own
licenses, listed in [credits](https://stellargame.vercel.app/en/creditos). 2048
is by [Gabriele Cirulli](https://github.com/gabrielecirulli/2048) (MIT). Some
hosted games are GPL; their exact source and build scripts are linked from each
game's page.
