# Verified runs: the contracts

A player sends the list of moves of a game. A Soroban contract plays the game
again from the start and works out the score itself. Nobody has to be trusted
with the result: not the player, not the game, not the hub.

This is the developer guide. The full specification is in
[`docs/verified-runs.md`](../docs/verified-runs.md). There is also a contract that
has nothing to do with scores, [`studio`](#publishing-games-studio): it records
who published each game that people upload to the hub.

| Folder | What it is |
|---|---|
| [`arcade`](arcade/src/lib.rs) | Hands out one board per player and day, calls the rules of the game, and keeps tables, replays, streaks and badges. |
| [`rules-2048`](rules-2048/src/lib.rs) | The rules of 2048. No state. |
| [`studio`](studio/src/lib.rs) | Who published which build of a game, signed by its author. |
| [`verified-run`](verified-run/src/lib.rs) | The interfaces. The only thing your game depends on. |
| [`examples/lights-out`](examples/lights-out/src/lib.rs) | The rules of Apagón, the second game of the Daily Challenge: complete, in one file, to copy from. |
| [`vectors`](vectors) | Runs that both the JavaScript engine and the compiled contract must agree on. |
| [`end-to-end`](end-to-end/tests) | Tests of the compiled contracts together: cheating, vectors and budget. |

## Build and test

You need Rust 1.96.0 with the `wasm32v1-none` target, and the
[Stellar CLI](https://developers.stellar.org/docs/tools/cli) 28.0.0.

```sh
rustup toolchain install 1.96.0 --target wasm32v1-none
cd contracts
stellar contract build --locked   # first: the tests run the compiled contracts
cargo test --locked
```

No account and no network connection are needed to run the tests.

## Bring your own game

`arcade` works with any game. There is nothing to register and nobody to ask:
a table belongs to the address of a rules contract, and it exists from the first
run on. (The hub's own pages only show the games it knows.)

### 1. Write the rules

A rules contract has one function:

```rust
fn replay(env: Env, seed: BytesN<32>, moves: Bytes, count: u32) -> Outcome;
```

It gets the seed of the board and the moves, plays the game again, and returns
the score, the badges and whether the game reached its end. This is all that
Lights Out needs besides its own logic:

```rust
#[contract]
pub struct LightsOut;

#[contractimpl]
impl Rules for LightsOut {
    fn replay(env: Env, seed: BytesN<32>, moves: Bytes, count: u32) -> Outcome {
        match play(&seed.to_array(), &moves, count) {
            Ok(shortest) => Outcome {
                score: u64::from(PERFECT + shortest - count),
                badges: if count == shortest { BADGE_PERFECT } else { 0 },
                over: true,
            },
            Err(error) => panic_with_error!(&env, error),
        }
    }
}
```

The [whole file](examples/lights-out/src/lib.rs), with its tests, is about 220
lines. For a contract outside this repo, depend on the interface like this:

```toml
[lib]
crate-type = ["cdylib"]

[dependencies]
soroban-sdk = "28.0.0"
verified-run = { git = "https://github.com/Bitcoindefi/stellar-game-hub" }
```

What a rules contract has to get right:

- **Only the arguments count.** No storage, no clock, no `env.prng()`, no calls
  to other contracts. All the luck in the game comes from `seed`. If the same
  run can give two results, nobody can check it.
- **Reject with a contract error**, using `panic_with_error!`. `arcade` answers
  `RunRejected` to that, and `BrokenRules` to any other failure.
- **One run, one encoding.** Check `count`, the exact length of `moves` and the
  unused bits. `arcade` does not understand your moves: it stores what you accept.
- **Reject moves that change nothing**, and moves after the end of the game.
- **Put a limit on the moves**, and measure the longest run. A transaction has
  400 million instructions. `arcade` takes 16,384 bytes of moves at most.
- **Keep it alive, and small.** A contract that nobody uses gets archived, so
  `rules-2048` extends its own life in `replay`. The rent of the code grows with
  its number of instructions, so look at the size of the wasm. In `rules-2048`,
  `opt-level = "s"` and one `#[inline(never)]` cut it by 40 %.
- **Write the same rules twice.** The game that people play is usually not in
  Rust. Generate runs with it and replay them in the contract, as
  [`vectors/generate-lights-out.mjs`](vectors/generate-lights-out.mjs) does. Watch out for floating
  point: contracts do not have it.

### 2. Play it on the arcade

```text
open_day()                                    once a day, by anyone
board_seed(rules, day, player)                the seed of this player's board
    ... the player plays ...
submit(player, rules, day, moves, count)      signed by the player
top(rules, day)                               the 20 best of the day
```

[`end-to-end/tests/your_game.rs`](end-to-end/tests/your_game.rs) does exactly
this with Lights Out. `board_seed` returns nothing until the ledger after the one
that opened the day, about 5 seconds later.

### 3. Show it in the hub

Optional: your own site can call `arcade` too. The hub shows the games it knows, and
Apagón is the one to copy from:

1. The game receives its board in `onInit` and sends the run with `submitRun`, from the
   [SDK](https://stellargame.vercel.app/agents/sdk.md).
2. [`replay/games.ts`](../src/lib/replay/games.ts): how to replay a run with the game's
   own rules, before asking for a signature.
3. [`arcade.testnet.json`](../src/lib/stellar/arcade.testnet.json): the address of the
   rules contract.
4. [`daily/game.ts`](../src/lib/daily/game.ts) and two short pages, like the ones in
   [`desafio/apagon`](<../src/app/[lang]/desafio/apagon>).
5. Its texts, in [`dictionaries`](../src/lib/i18n/dictionaries), and what its badges are
   called, in [`daily/badges.ts`](../src/lib/daily/badges.ts).

The leaderboard, the replays, the streaks, the profile and `pnpm verify:run` come with that.

## Reference

`arcade` fails with one of these:

| Code | Name | Meaning |
|---|---|---|
| 1 | `DayNotOpen` | The day has no seed: nobody called `open_day`, or it was in this same ledger. |
| 2 | `DayClosed` | The day is over, and so is the first hour of the next one. |
| 3 | `DayInFuture` | The day has not started. |
| 4 | `RunTooLong` | More than 16,384 bytes of moves. |
| 5 | `RunRejected` | The rules contract says the run is not legal. Its own error is in the diagnostic events. |
| 6 | `BrokenRules` | The rules contract does not exist, crashed or answered something else. |

`rules-2048` fails with 1 `NoMoves`, 2 `TooManyMoves`, 3 `WrongLength`, 4
`DirtyPadding`, 5 `IllegalMove` or 6 `MoveAfterEnd`.

Every accepted run publishes one event, with the topics `"verified"`, the rules
address and the player address, and the data `{ day: u32, score: u64 }`. Anyone
can use `arcade` with rules of their own, so filter by the rules address.

In a profile, `streak` is the streak as it stood on `last_day`. If `last_day` is
older than yesterday, that streak is over.

### How long things last

| Data | Kind | Life |
|---|---|---|
| Tables and runs of a day | temporary | 30 days after the first run, then deleted for good |
| Seed of a day | temporary | 32 days |
| Profiles | persistent | 23 to 30 days after the last run, then archived |
| The contracts | persistent | 90 days after `deploy-testnet.sh`, and never less than 6 after a day of use, then archived |

Archived is not deleted. The next transaction that needs the entry brings it back
as it was, and pays for it: no badge is ever lost.

Lifetimes are counted in ledgers, at 5 seconds each.

### What it costs to run

A whole `submit`, with both contracts compiled and the table full:

| Moves | Instructions | Memory (bytes) | Written (bytes) |
|---|---|---|---|
| 200 | 2,678,108 | 2,440,039 | 3,168 |
| 1,000 | 7,953,918 | 2,441,127 | 3,368 |
| 2,000 | 14,882,028 | 2,441,399 | 3,616 |
| 5,000 | 35,995,790 | 2,441,671 | 4,368 |
| 8,000 | 57,434,161 | 2,441,943 | 5,116 |

The limits of a testnet transaction, for comparison: 400,000,000 instructions,
41,943,040 bytes of memory and 132,096 bytes written. A test fails if the
longest run goes over a quarter of the first two.

`arcade` is 8,701 bytes of wasm, `rules-2048` 3,820 and `rules-lights-out` 2,243.

### What it costs in XLM

Instructions are almost free. What costs is storage: the network charges rent for
the size of what is stored and for how long.

| Run | Testnet, 1,000 moves | Testnet, 8,000 | Mainnet ceiling, 1,000 | Mainnet ceiling, 8,000 |
|---|---|---|---|---|
| New player, first run of the day | 0.028 | 0.066 | 0.315 | 0.757 |
| New player, the table already has others | 0.025 | 0.063 | 0.279 | 0.722 |
| Known player, first run of the day | 0.018 | 0.057 | 0.200 | 0.643 |
| Better run on the same day, twice as long | 0.004 | 0.024 | 0.033 | 0.254 |
| Run that is not better | 0.001 | 0.003 | 0.002 | 0.007 |

For the first case, with 1,000 moves on testnet, that is 0.0111 XLM for the run,
0.0096 for the profile, 0.0055 for the table and 0.0014 for everything else,
instructions included.

Not in that table:

- Opening a day costs 0.005 XLM.
- Keeping the contracts alive costs 0.12 XLM a day: 0.08 for `arcade` and 0.04 for
  `rules-2048`. Each rules contract adds its own. `deploy-testnet.sh` pays for the first 90 days. If nobody buys more
  time, from then on whoever opens the day and the first run of that day pay it.

These are estimates. The tests send the transactions to the compiled contracts,
look at how every ledger entry changed, and apply the formulas of the network
(`soroban-env-host`) to those changes. The testnet prices were read from the
network on December 27, 2026, when rent was at its minimum. The mainnet ones are
the ones `soroban-sdk` 28.0.0 uses for its own estimates, with rent deliberately
above the real price, so they are a ceiling. The size of the transaction is an
estimate too, and what a passkey account does to check a signature is left out.
A test fails if a run costs more than it should.

To see all the numbers again:

```sh
cargo test -p end-to-end --test budget --test fee -- --nocapture
```

## What it guarantees

- The score is the one that the rules contract works out from the moves. There
  is no way to send a score.
- The run was played on the board of that player, in that game, on that day. A
  copied run breaks on any other board.
- Only the player can add runs to their name, and a player has one row per table.
- Whatever is in a table can be replayed by anyone, with `board_seed`, `run` and
  `replay`, for as long as it is stored.
- Nobody can change or delete a result, or upgrade these contracts. They have no
  administrator, not even whoever deployed them.
- A broken or hostile rules contract only reaches its own table. It cannot call
  back into `arcade`, and a failed run leaves nothing behind.

## What it does not guarantee

- **That a person played.** The seed is public, so a program can even see which
  tiles are coming. That is how the longest vector here was made.
- **That one person is one player.** Accounts are free: someone can create many
  and use the one with the best board.
- **That the seed of the day is beyond influence.** It comes from the network's
  randomness, which depends on the set of transactions of a ledger. A validator
  that puts that set together can bias it, and so could someone who guessed the
  whole set in time, which takes a nearly empty network. What does not work is
  drawing again until the seed is a good one: `open_day` returns nothing, and no
  function gives the seed away in the ledger that drew it, when a contract could
  still undo the draw. [`end-to-end/tests/seed.rs`](end-to-end/tests/seed.rs)
  tries it.
- **That a rules contract is honest.** Its author decides what a run is worth,
  and may have kept the power to upgrade it. Look at the code behind the address.
  The ones in `rules-2048` and `rules-lights-out` cannot be upgraded.
- **That signing for an unknown game is safe.** A hostile rules contract can ask
  for the player's signature for something else, such as moving tokens. It gets
  nothing unless the player signs it: the authorization of an honest run is a
  single call to `submit` with no calls under it. A client should refuse to sign
  anything else.

For these reasons there are no prizes, and nobody should add any on top.

These contracts have tests, but no external audit.

## Publishing games: `studio`

```text
publish(author, slug, build, meta)    signed by the author
retire(author, slug)                  signed by the author
release(slug)                         the last version of a game
releases_of(author, from, count)      the games of an author, 20 at most
```

`build` and `meta` are SHA-256 hashes. The first author who uses a slug owns it,
and only they can publish new versions of it or retire it. There is no
administrator, no fee and no transfer, and the contract holds nothing.
[`docs/studio.md`](../docs/studio.md) has the specification.

- **Hoarded names.** Nobody can stop somebody from taking names to sell them, not
  without an administrator. The contract has no transfer, so what they can sell is
  the account. A name here does not give the right to be in the hub, which decides
  what it shows. [More about this](../docs/studio.md#what-a-name-is-worth).
- **Expiry.** An owner is never lost. Entries are persistent: a month after the
  last publication they are archived, not deleted, and an archived slug cannot be
  taken. The next transaction that needs it brings it back with its owner.
- **Growth.** The contract keeps the last version of each game, so a hundred
  versions take the same room as one. Each game is one entry of its own, plus
  one that puts it in the list of its author.

What it costs, in XLM, worked out like [the runs](#what-it-costs-in-xlm):

| Publication | Testnet | Mainnet ceiling |
|---|---|---|
| First game of an author | 0.016 | 0.181 |
| Another game of the same author | 0.015 | 0.165 |
| New version, or retiring a game | 0.001 | 0.002 |
| New version of a game that was archived | 0.013 | 0.144 |

This is for the longest slug there can be. Keeping the contract alive costs 0.05
XLM a day: `deploy-testnet.sh` pays for the first 90, and after that whoever
publishes pays for the days that went by, 7 at most. `studio` is 5,392 bytes of
wasm, and `cargo test -p end-to-end --test studio -- --nocapture` shows the
numbers again.

## Check that a deployed contract is this code

The addresses are in
[`src/lib/stellar/arcade.testnet.json`](../src/lib/stellar/arcade.testnet.json),
with the SHA-256 of each wasm. While they are `null`, nothing is deployed.

```sh
cd contracts
stellar contract build --locked
stellar contract info hash --wasm target/wasm32v1-none/release/arcade.wasm
stellar contract info hash --id <address of arcade> --network testnet
```

The two hashes must be the same. Repeat with `rules_2048.wasm` and
`rules_lights_out.wasm` and the addresses of the rules, and with `studio.wasm` and the
address of `studio`. The hash depends on the compiler, so use the versions above:
`stellar contract info meta --id <address> --network testnet` shows the ones that
a deployed contract was built with.

## Deploy

```sh
scripts/deploy-testnet.sh <identity>
```

`<identity>` is the name of a funded testnet key in the Stellar CLI. The script
makes sure that it is talking to testnet, whatever the environment says. It
builds and deploys the contracts that have no address in `arcade.testnet.json`,
checks their hashes on the network and writes down the new addresses. If it
deployed `arcade`, it opens the day. It stops before doing anything if there are
uncommitted changes in `contracts/`.

A contract that has an address is left alone. To deploy it again there are
`--reemplazar-arcade`, which also replaces the rules of 2048, and
`--reemplazar-studio`. The new one starts empty: with `studio`, that means that
every author loses their names.

After a deployment:

1. Commit `src/lib/stellar/arcade.testnet.json`.
2. Publish the site. A push to `main` does it, and until then the live hub does
   not know about the new contracts.
3. If `arcade` is new, play and verify the first run in the Daily Challenge, and
   copy the hash of its transaction.
4. Run `pnpm verify:run <hash>`, which replays it on your computer and compares it
   with what the contract stored.
