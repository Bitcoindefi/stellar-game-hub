# Verified runs: the contracts

A player sends the list of moves of a game. A Soroban contract plays the game
again from the start and works out the score itself. Nobody has to be trusted
with the result: not the player, not the game, not the hub.

This is the developer guide. The full specification is in
[`docs/verified-runs.md`](../docs/verified-runs.md).

| Folder | What it is |
|---|---|
| [`arcade`](arcade/src/lib.rs) | Hands out one board per player and day, calls the rules of the game, and keeps tables, replays, streaks and badges. |
| [`rules-2048`](rules-2048/src/lib.rs) | The rules of 2048. No state. |
| [`verified-run`](verified-run/src/lib.rs) | The interfaces. The only thing your game depends on. |
| [`examples/lights-out`](examples/lights-out/src/lib.rs) | A complete game in one file, to copy from. |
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
            Ok(()) => Outcome {
                score: u64::from(MAX_PRESSES + 1 - count),
                badges: if count <= PERFECT { BADGE_PERFECT } else { 0 },
                over: true,
            },
            Err(error) => panic_with_error!(&env, error),
        }
    }
}
```

The [whole file](examples/lights-out/src/lib.rs), with its tests, is about 160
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
- **Keep it alive.** A contract that nobody uses gets archived. `rules-2048`
  extends its own life in `replay`, and the first run of each day pays for it.
- **Write the same rules twice.** The game that people play is usually not in
  Rust. Generate runs with it and replay them in the contract, as
  [`vectors/generate.mjs`](vectors/generate.mjs) does. Watch out for floating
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
this with Lights Out. Read `board_seed` once `open_day` is confirmed: the seed
that its simulation shows is not the final one.

## Reference

`arcade` fails with one of these:

| Code | Name | Meaning |
|---|---|---|
| 1 | `DayNotOpen` | Nobody called `open_day` that day. |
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
| Tables and runs of a day | temporary | 30 days after the last change, then deleted for good |
| Seed of a day | temporary | 32 days |
| Profiles | persistent | 120 days after the last run, then archived until the next one |
| The contracts | persistent | 30 days after the last use, then archived until the next one |

Lifetimes are counted in ledgers, at 5 seconds each.

### What it costs

A whole `submit`, with both contracts compiled and the table full:

| Moves | Instructions | Memory (bytes) | Written (bytes) |
|---|---|---|---|
| 200 | 2,532,117 | 2,437,993 | 3,296 |
| 1,000 | 7,296,437 | 2,439,081 | 3,496 |
| 2,000 | 13,561,455 | 2,439,353 | 3,744 |
| 5,000 | 32,666,209 | 2,439,625 | 4,496 |
| 8,000 | 52,069,876 | 2,439,897 | 5,244 |

The limits of a testnet transaction, for comparison: 400,000,000 instructions,
41,943,040 bytes of memory and 132,096 bytes written. A test fails if the
longest run goes over a quarter of the first two. The costs come from the test
environment, which leaves out the check of the player's signature. To see them
again: `cargo test -p end-to-end --test budget -- --nocapture`.

`arcade` is 8,815 bytes of wasm, and `rules-2048` 5,455.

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
  randomness, which a validator can bias. A contract can also call `open_day`,
  look at the seed and make the transaction fail until it likes the result, if
  nobody else opens the day first. None of this gives more than playing with
  many accounts already does.
- **That a rules contract is honest.** Its author decides what a run is worth,
  and may have kept the power to upgrade it. Look at the code behind the address.
  The one in `rules-2048` cannot be upgraded.
- **That signing for an unknown game is safe.** A hostile rules contract can ask
  for the player's signature for something else, such as moving tokens. It gets
  nothing unless the player signs it: the authorization of an honest run is a
  single call to `submit` with no calls under it. A client should refuse to sign
  anything else.

For these reasons there are no prizes, and nobody should add any on top.

These contracts have tests, but no external audit.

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

The two hashes must be the same. Repeat with `rules_2048.wasm` and the address of
the rules. The hash depends on the compiler, so use the versions above:
`stellar contract info meta --id <address> --network testnet` shows the ones that
a deployed contract was built with.

## Deploy

```sh
scripts/deploy-testnet.sh <identity>
```

`<identity>` is the name of a funded testnet key in the Stellar CLI. The script
builds and deploys both contracts, checks their hashes on the network, writes the
addresses to `arcade.testnet.json` and opens the day. It stops before doing
anything if that file already has addresses, or if there are uncommitted changes
in `contracts/`.
