//! Lights Out as a contract that `arcade` can use: a complete game in one file.
//!
//! The board has 5 by 5 lights. Pressing a cell flips it and its neighbours
//! above, below, left and right. The goal is to turn everything off with as few
//! presses as possible.
//!
//! Every move is one byte, the cell that gets pressed: `row * 5 + column`.

#![no_std]

use soroban_sdk::{
    contract, contracterror, contractimpl, panic_with_error, Bytes, BytesN, Env,
};
use verified_run::{Outcome, Rules};

const SIZE: u32 = 5;
const CELLS: u32 = SIZE * SIZE;
const MAX_PRESSES: u32 = 100;
/// Every 5 by 5 board that has a solution has one of 15 presses or fewer.
const PERFECT: u32 = 15;
const BADGE_PERFECT: u32 = 1;

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    /// No presses, or more than 100.
    WrongCount = 1,
    /// `moves` does not have one byte per press.
    WrongLength = 2,
    /// There is no such cell.
    NoSuchCell = 3,
    /// There are presses after the lights went out.
    AlreadySolved = 4,
    /// Some light is still on.
    NotSolved = 5,
}

#[contract]
pub struct LightsOut;

#[contractimpl]
impl Rules for LightsOut {
    /// Replays a game of Lights Out. Fewer presses score higher.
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

fn play(seed: &[u8; 32], moves: &Bytes, count: u32) -> Result<(), Error> {
    if count == 0 || count > MAX_PRESSES {
        return Err(Error::WrongCount);
    }
    if moves.len() != count {
        return Err(Error::WrongLength);
    }
    let mut lights = first_board(seed);
    for cell in moves.iter().map(u32::from) {
        if cell >= CELLS {
            return Err(Error::NoSuchCell);
        }
        if lights == 0 {
            return Err(Error::AlreadySolved);
        }
        lights ^= press(cell);
    }
    if lights == 0 {
        Ok(())
    } else {
        Err(Error::NotSolved)
    }
}

/// The board comes from pressing random cells of a dark one, so it always has a
/// solution: pressing the same cells again.
fn first_board(seed: &[u8; 32]) -> u32 {
    let pressed = u32::from_be_bytes([seed[0], seed[1], seed[2], seed[3]]);
    let lights = (0..CELLS)
        .filter(|cell| pressed >> cell & 1 == 1)
        .fold(0, |lights, cell| lights ^ press(cell));
    // Some combinations cancel out, and a dark board has nothing to play.
    if lights == 0 {
        press(CELLS / 2)
    } else {
        lights
    }
}

/// The lights that a press flips, one bit per cell.
fn press(cell: u32) -> u32 {
    let (row, column) = (cell / SIZE, cell % SIZE);
    let mut lights = 1 << cell;
    if row > 0 {
        lights |= 1 << (cell - SIZE);
    }
    if row < SIZE - 1 {
        lights |= 1 << (cell + SIZE);
    }
    if column > 0 {
        lights |= 1 << (cell - 1);
    }
    if column < SIZE - 1 {
        lights |= 1 << (cell + 1);
    }
    lights
}

#[cfg(test)]
mod test {
    use super::{Error, LightsOut};
    use soroban_sdk::{testutils::EnvTestConfig, Bytes, BytesN, Env};
    use verified_run::RulesClient;

    /// The seed whose first bits press the cells 0, 7 and 24.
    fn seed(env: &Env) -> BytesN<32> {
        let mut seed = [0; 32];
        seed[..4].copy_from_slice(&(1u32 | 1 << 7 | 1 << 24).to_be_bytes());
        BytesN::from_array(env, &seed)
    }

    fn replay(presses: &[u8], count: u32) -> Result<(u64, u32), Error> {
        let env = Env::new_with_config(EnvTestConfig {
            capture_snapshot_at_drop: false,
        });
        let rules = RulesClient::new(&env, &env.register(LightsOut, ()));
        match rules.try_replay(&seed(&env), &Bytes::from_slice(&env, presses), &count) {
            Ok(outcome) => {
                let outcome = outcome.unwrap();
                assert!(outcome.over);
                Ok((outcome.score, outcome.badges))
            }
            Err(error) => Err(error.unwrap().try_into().unwrap()),
        }
    }

    #[test]
    fn solving_the_board_scores() {
        assert_eq!(replay(&[24, 0, 7], 3), Ok((98, 1)));
        // Pressing a cell twice wastes two presses, but it is legal.
        assert_eq!(replay(&[3, 24, 0, 3, 7], 5), Ok((96, 1)));
    }

    #[test]
    fn anything_else_is_rejected() {
        assert_eq!(replay(&[], 0), Err(Error::WrongCount));
        assert_eq!(replay(&[3; 101], 101), Err(Error::WrongCount));
        assert_eq!(replay(&[24, 0, 7], 2), Err(Error::WrongLength));
        assert_eq!(replay(&[24, 25, 7], 3), Err(Error::NoSuchCell));
        assert_eq!(replay(&[24, 0, 7, 7, 7], 5), Err(Error::AlreadySolved));
        assert_eq!(replay(&[24, 0], 2), Err(Error::NotSolved));
    }
}
