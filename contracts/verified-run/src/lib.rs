//! The interfaces of a verified run: what a game has to implement (`Rules`) and
//! what the hub's table offers (`ArcadeInterface`).
//!
//! A game only needs [`Outcome`] and [`Rules`]. The rest is here so that other
//! contracts, and the tests, can call `arcade` with typed arguments.

#![no_std]

use soroban_sdk::{contractclient, contracttype, Address, Bytes, BytesN, Env, Vec};

/// What a run was worth, as worked out by the rules of the game.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Outcome {
    pub score: u64,
    /// Bit mask. The game decides what each bit means.
    pub badges: u32,
    /// The game reached its end, so no move was left.
    pub over: bool,
}

/// The rules of one game, as a contract.
///
/// The result must depend only on the arguments. A run that is not legal must
/// panic with a contract error, never return a score.
#[contractclient(name = "RulesClient")]
pub trait Rules {
    /// Plays the run again from the start and returns what it was worth.
    ///
    /// `moves` is the encoding the game chose, and `count` the number of moves
    /// in it. The rules contract is the only one that understands either, so it
    /// has to reject a `count` that does not match `moves`.
    fn replay(env: Env, seed: BytesN<32>, moves: Bytes, count: u32) -> Outcome;
}

/// The answer to an accepted run.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Verified {
    pub score: u64,
    /// The run is the player's best of that day.
    pub best_today: bool,
    /// Consecutive days with at least one verified run, up to the last one.
    pub streak: u32,
    /// Badges the player did not have before this run.
    pub new_badges: u32,
}

/// One line of the table of a day.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Row {
    pub player: Address,
    pub score: u64,
    pub count: u32,
}

/// The best run of a player on a day, with everything needed to watch it again.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Run {
    pub score: u64,
    pub count: u32,
    pub moves: Bytes,
    pub over: bool,
}

/// The history of a player in one game.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Profile {
    pub best: u64,
    /// Accepted runs, repeated ones included.
    pub runs: u32,
    /// The streak as it stood on `last_day`. It is broken, although the number
    /// stays, once `last_day` is older than yesterday.
    pub streak: u32,
    pub last_day: u32,
    pub badges: u32,
}

/// The public functions of `arcade`.
#[contractclient(name = "ArcadeClient")]
pub trait ArcadeInterface {
    fn open_day(env: Env) -> BytesN<32>;
    fn day(env: Env) -> u32;
    fn board_seed(env: Env, rules: Address, day: u32, player: Address) -> Option<BytesN<32>>;
    fn submit(
        env: Env,
        player: Address,
        rules: Address,
        day: u32,
        moves: Bytes,
        count: u32,
    ) -> Verified;
    fn top(env: Env, rules: Address, day: u32) -> Vec<Row>;
    fn run(env: Env, rules: Address, day: u32, player: Address) -> Option<Run>;
    fn profile(env: Env, rules: Address, player: Address) -> Option<Profile>;
}
