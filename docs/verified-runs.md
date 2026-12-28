# Verified runs

A verified run is a game score that no one has to vouch for. The player sends
the list of moves, and a Soroban contract plays the game again from the start
and works out the score itself. A run that is not legal is rejected.

The hub's Daily Challenge has two games: 2048 and Apagón.

## What it proves, and what it does not

- It proves that the score comes from a legal game, played on the board that
  belongs to that player on that day.
- It does not prove that a person played it. A program that plays well also
  produces legal runs.
- There are no prizes, tokens or payments. Results are for prestige only.

## Contracts

| Contract | State | Job |
|---|---|---|
| `rules-2048` | none | Replays one run of 2048 and returns its result. |
| `rules-lights-out` | none | The same, for Apagón. |
| `arcade` | seeds, tables, replays, profiles | Hands out boards, calls the rules contract and records the result. |

A table is identified by the address of its rules contract. There is no
registry and no administrator: any developer can deploy a rules contract and
use `arcade` with it. The hub only shows the games it knows.

### Rules interface

```rust
fn replay(env: Env, seed: BytesN<32>, moves: Bytes, count: u32) -> Outcome;

pub struct Outcome {
    pub score: u64,
    pub badges: u32, // bit mask, meaning defined by the game
    pub over: bool,  // the game reached its end
}
```

A rules contract panics with a contract error when the run is not legal. It
must depend only on its arguments.

### Arcade interface

```rust
fn open_day(env: Env);
fn day(env: Env) -> u32;
fn board_seed(env: Env, rules: Address, day: u32, player: Address) -> Option<BytesN<32>>;
fn submit(env: Env, player: Address, rules: Address, day: u32, moves: Bytes, count: u32) -> Verified;
fn top(env: Env, rules: Address, day: u32) -> Vec<Row>;
fn run(env: Env, rules: Address, day: u32, player: Address) -> Option<Run>;
fn profile(env: Env, rules: Address, player: Address) -> Option<Profile>;

pub struct Verified { pub score: u64, pub best_today: bool, pub streak: u32, pub new_badges: u32 }
pub struct Row { pub player: Address, pub score: u64, pub count: u32 }
pub struct Run { pub score: u64, pub count: u32, pub moves: Bytes, pub over: bool }
pub struct Profile { pub best: u64, pub runs: u32, pub streak: u32, pub last_day: u32, pub badges: u32 }
```

- `day` is the ledger time in seconds divided by 86,400 (UTC).
- `open_day` draws the seed of the day with the network's randomness the first
  time anyone calls it, and does nothing after that. It needs no signature and
  returns nothing.
- The seed cannot be known in the ledger that draws it: until the next one,
  about 5 seconds later, `board_seed` returns `None` and `submit` fails with
  `DayNotOpen`. Otherwise a contract could open the day, look at the seed, fail
  if it did not like it, and try again.
- `submit` needs the player's authorization and nothing else. It accepts the
  current day, and the previous day during the first hour of the new one, so a
  game that started before midnight can finish.
- `run` returns the player's best run of that day, moves included, so anyone
  can watch it again.
- `top` holds the 20 best players of the day, highest score first. On a tie,
  whoever got there first stays above.
- The streak counts consecutive days with at least one verified run.
- Badges belong to a player and cannot be transferred.
- `submit` publishes a `verified` event with rules, player, day and score.

### Every player gets a different board

```text
board seed = sha256(day seed || XDR(rules address) || XDR(player address))
```

Each address is encoded as the XDR of its `ScVal`. Moves are public once they
are on the network. With one shared board, anyone could copy the best run of
the day and submit it. With a board per player, a copied run breaks within a few
dozen moves on any other board, and the contract rejects it whole. A copy of only
the first moves can happen to be legal, and then it earns what those moves are
worth on the board of whoever sends it.

## 2048 rules

The rules are those of [Gabriele Cirulli's 2048](https://github.com/gabrielecirulli/2048).
The JavaScript version is [`src/lib/replay/engine-2048.js`](../src/lib/replay/engine-2048.js).

- **Cells.** Cell `x * 4 + y`, where `x` is the column from the left and `y`
  the row from the top.
- **Random numbers.** xoshiro128\*\*. Its four 32 bit words are the first 16
  bytes of the seed, big endian. If all four are zero, the first one becomes 1.
- **New tile.** Two draws, always in this order. The tile is a 4 if
  `draw % 10 == 0`, and a 2 otherwise. It goes to the free cell number
  `draw % free cells`, counting free cells by cell number.
- **Start.** Two new tiles.
- **Move.** Tiles slide as far as they can. Two equal tiles merge, once per
  move, starting from the edge they are pushed to. Each merge adds the value of
  the new tile to the score. A new tile then appears.
- **End.** No free cells and no equal neighbours. Reaching 2048 does not end
  the game. A player can stop and submit at any point.
- **Moves.** 0 up, 1 right, 2 down, 3 left, two bits each. Move `i` is in byte
  `i / 4`, shifted left by `(i % 4) * 2` bits. Unused bits must be zero, and
  the length must be exactly `ceil(count / 4)` bytes.
- **Illegal runs.** No moves, more than 8,000 moves, a move that does not
  change the board, a move after the end, or a wrong encoding.
- **Badges.** Bits 0 to 4: reached 512, 1024, 2048, 4096 and 8192.

## Apagón rules

A building of 5 by 5 windows. Pressing one flips it and the ones above, below, left
and right of it. The goal is to turn every window off with the fewest presses. The
JavaScript version is [`public/games/apagon/rules.js`](../public/games/apagon/rules.js)
and the contract is
[`contracts/examples/lights-out`](../contracts/examples/lights-out/src/lib.rs).

- **Cells.** Cell `row * 5 + column`, from the top left.
- **Start.** The low 25 bits of the first 4 bytes of the seed, big endian: one bit per
  cell. The building starts dark and the cells whose bit is 1 are pressed. If that
  leaves it dark, only the one in the middle is pressed.
- **Goal.** Every board has four solutions. The goal is the number of presses of the
  shortest one.
- **End.** Every window is off. The run has to reach the end: one that leaves a window
  on is not legal.
- **Score.** 100, minus one for each press over the goal.
- **Moves.** One byte per press, the number of the cell.
- **Illegal runs.** No presses, more than 100, a cell that does not exist, a press after
  the end, a building that is not dark at the end, or a wrong length.
- **Badges.** Bit 0: solved with the fewest presses possible.

## Messages between a game and the hub

Two additions to the hub protocol, for hosted games that enable it:

```ts
// Hub to game, inside sgh:init. Null when there is nothing to verify against.
daily: { day: number; seed: string; closesAt: number } | null
// seed: board seed of this player, 64 hexadecimal characters
// closesAt: end of the day, in milliseconds since 1970

// If it was null, the hub may send one more sgh:init as soon as it has the
// board. Any other repeated sgh:init is ignored.

// Hub to game, inside sgh:init, when the player opened a replay.
replay: { seed: string; moves: string; count: number; player: string } | null

// Game to hub, when a daily game ends or the player stops.
{ type: "sgh:run", day: number, moves: string, count: number, score: number }
// moves: the packed bytes in base64url, without padding

// Hub to game, once the contract confirmed that run. Only for showing it.
{ type: "sgh:verified", day: number, count: number, score: number, simulated?: true }
// simulated: only in development, with the fake arcade. No contract confirmed it.
```

The hub never trusts the score in `sgh:run`. It replays the run before asking
for a signature, and the contract replays it again.
