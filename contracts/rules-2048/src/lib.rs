//! The rules of 2048 as a contract: it plays a run again from its seed and its
//! moves, and works out the score. It keeps no state and nobody controls it.

#![no_std]

mod game;
#[cfg(test)]
mod test;

use game::{Game, MAX_MOVES};
use soroban_sdk::{
    contract, contracterror, contractimpl, contractmeta, panic_with_error, Bytes, BytesN, Env,
};
use verified_run::{Outcome, Rules};

contractmeta!(
    key = "Description",
    val = "Rules of 2048: replays a run and works out its score"
);

/// Each byte carries four moves of two bits.
const MOVES_PER_BYTE: u32 = 4;
const MAX_BYTES: usize = MAX_MOVES.div_ceil(MOVES_PER_BYTE) as usize;

/// The contract, instance and code, is kept 7 days ahead. While the time bought
/// at deployment lasts nobody pays for it. After that, the first run of each day
/// pays for the days that went by. At about 5 seconds a ledger, a day has 17,280.
const LEDGERS_PER_DAY: u32 = 17_280;
const CONTRACT_TTL: u32 = 7 * LEDGERS_PER_DAY;
const CONTRACT_RENEWAL: u32 = CONTRACT_TTL - LEDGERS_PER_DAY;

/// Why a run was rejected.
#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    /// The run has no moves.
    NoMoves = 1,
    /// The run has more than 8,000 moves.
    TooManyMoves = 2,
    /// `moves` is not exactly `ceil(count / 4)` bytes long.
    WrongLength = 3,
    /// The unused bits of the last byte are not zero.
    DirtyPadding = 4,
    /// A move does not change the board.
    IllegalMove = 5,
    /// There are moves after the end of the game.
    MoveAfterEnd = 6,
}

#[contract]
pub struct Rules2048;

#[contractimpl]
impl Rules for Rules2048 {
    /// Replays a run of 2048. Move `i` is in byte `i / 4`, shifted left by
    /// `(i % 4) * 2` bits: 0 up, 1 right, 2 down, 3 left.
    fn replay(env: Env, seed: BytesN<32>, moves: Bytes, count: u32) -> Outcome {
        env.storage()
            .instance()
            .extend_ttl(CONTRACT_RENEWAL, CONTRACT_TTL);
        match replay(&seed.to_array(), &moves, count) {
            Ok(outcome) => outcome,
            Err(error) => panic_with_error!(&env, error),
        }
    }
}

fn replay(seed: &[u8; 32], moves: &Bytes, count: u32) -> Result<Outcome, Error> {
    if count > MAX_MOVES {
        return Err(Error::TooManyMoves);
    }
    if moves.len() != count.div_ceil(MOVES_PER_BYTE) {
        return Err(Error::WrongLength);
    }
    if count == 0 {
        return Err(Error::NoMoves);
    }
    // One copy out of the host, instead of one host call per byte.
    let mut buffer = [0u8; MAX_BYTES];
    let packed = &mut buffer[..moves.len() as usize];
    moves.copy_into_slice(packed);

    let used_bits = count % MOVES_PER_BYTE * 2;
    if used_bits != 0 && packed[packed.len() - 1] >> used_bits != 0 {
        return Err(Error::DirtyPadding);
    }

    let mut game = Game::new(seed);
    for i in 0..count {
        let direction = packed[(i / MOVES_PER_BYTE) as usize] >> (i % MOVES_PER_BYTE * 2) & 3;
        if !game.play(direction) {
            // Nothing moves on a board that reached its end either, so the end
            // needs no check of its own on every move.
            return Err(if game.is_over() {
                Error::MoveAfterEnd
            } else {
                Error::IllegalMove
            });
        }
    }
    Ok(Outcome {
        score: game.score,
        badges: game.badges(),
        over: game.is_over(),
    })
}
