# Scores checked by a Stellar contract

The player sends the list of moves. A contract plays the game again from the start and
works out the score itself. Nobody has to be trusted with the result: not the player,
not the game, not the hub. This runs on Stellar's test network.

It is optional. Most games don't need it.

## Does your game fit?

Yes, if the same seed and the same moves always give the same result, and a whole game
fits in 16,384 bytes of moves: puzzles, cards, board games, turn-based tactics.

It doesn't fit as it is if the result depends on time, on physics with decimals, or on
the opponent's connection. A real-time game can fit if it advances in fixed steps with
integers and the moves say in which step each key was pressed.

## How it works

`arcade` is a contract that works with any game. There is nothing to register and
nobody to ask.

```text
open_day()                                    once a day, by anyone
board_seed(rules, day, player)                the seed of this player's board
    ... the player plays ...
submit(player, rules, day, moves, count)      signed by the player
top(rules, day)                               the 20 best of the day
run(rules, day, player)                       a run with its moves, to replay it
```

Every player gets a different board each day, so copying somebody's moves is useless.

You write one more contract, with the rules of your game and a single function:

```rust
fn replay(env: Env, seed: BytesN<32>, moves: Bytes, count: u32) -> Outcome;

pub struct Outcome {
    pub score: u64,
    pub badges: u32, // bit mask, meaning defined by the game
    pub over: bool,  // the game reached its end
}
```

## What the rules contract has to get right

- **Only the arguments count.** No storage, no clock, no `env.prng()`, no calls to other
  contracts. All the luck comes from `seed`.
- **Reject what isn't legal** with `panic_with_error!`: moves that change nothing, moves
  after the end, a wrong `count`.
- **One run, one encoding.** Check the exact length of `moves` and that unused bits are
  zero.
- **Limit the number of moves**, and measure the longest run. A transaction has 400
  million instructions.
- **Integers only.** Contracts have no floating point. Use fixed point in both versions.
- **Write the rules twice**, in JavaScript for the game and in Rust for the contract.
  Generate runs with the first and check that the second gives the same score for all of
  them, and that it rejects the illegal ones.
- **Extend the contract's life** in `replay`, or the network archives it when nobody
  uses it.

## Files to copy from

- The guide, with costs and limits:
  https://github.com/Bitcoindefi/stellar-game-hub/blob/main/contracts/README.md
- A whole rules contract in one file, with tests (the rules of Apagón):
  https://github.com/Bitcoindefi/stellar-game-hub/blob/main/contracts/examples/lights-out/src/lib.rs
- The same rules in JavaScript: https://stellargame.vercel.app/games/apagon/rules.js
- The script that generates runs for both:
  https://github.com/Bitcoindefi/stellar-game-hub/blob/main/contracts/vectors/generate-lights-out.mjs
- The addresses on testnet:
  https://github.com/Bitcoindefi/stellar-game-hub/blob/main/src/lib/stellar/arcade.testnet.json

`verify_run` checks a transaction of the games the hub knows, without trusting the hub.

## What it does not prove

- That a person played: a program that plays well also makes legal runs.
- That one person is one player: accounts are free.
- That a rules contract is honest: look at the code behind its address.

That is why there are no prizes, and nobody should add any on top.

## Care with keys

Work on testnet. Deploying needs a funded testnet identity in the Stellar CLI: ask the
person before creating or using one. Never ask for a secret key or a recovery phrase,
never write one in a file of the game, and make sure that the player only signs a call
to `submit`.
