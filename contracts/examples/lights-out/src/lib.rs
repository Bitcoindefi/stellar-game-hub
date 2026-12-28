//! Lights Out as a contract that `arcade` can use: a complete game in one file.
//!
//! The board has 5 by 5 lights. Pressing a cell flips it and its neighbours
//! above, below, left and right. The goal is to turn everything off with as few
//! presses as possible.
//!
//! Every move is one byte, the cell that gets pressed: `row * 5 + column`.
//!
//! The hub plays it as Apagón (`public/games/apagon`), with the same rules in
//! JavaScript in `src/lib/replay/engine-lights-out.js`.

#![no_std]

use soroban_sdk::{contract, contracterror, contractimpl, panic_with_error, Bytes, BytesN, Env};
use verified_run::{Outcome, Rules};

const SIZE: u32 = 5;
const CELLS: u32 = SIZE * SIZE;
const ALL: u32 = (1 << CELLS) - 1;
const MAX_PRESSES: u32 = 100;
/// The shortest solution of a board is worth this. Every extra press takes one
/// away, so no board is luckier than another.
const PERFECT: u32 = 100;
const BADGE_PERFECT: u32 = 1;

/// Sets of cells that change nothing when they are all pressed. This is why
/// every board has four solutions, one for each.
const QUIET: [u32; 4] = [
    0,
    0b10101_10101_00000_10101_10101,
    0b11011_00000_11011_00000_11011,
    0b01110_10101_11011_10101_01110,
];

/// A contract that nobody uses gets archived, so every run keeps this one
/// alive for a week. In ledgers, at 5 seconds each.
const DAY: u32 = 17_280;
const CONTRACT_TTL: u32 = 7 * DAY;
const CONTRACT_RENEWAL: u32 = CONTRACT_TTL - DAY;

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
        env.storage()
            .instance()
            .extend_ttl(CONTRACT_RENEWAL, CONTRACT_TTL);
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

/// Plays the run, and returns the length of the shortest solution.
fn play(seed: &[u8; 32], moves: &Bytes, count: u32) -> Result<u32, Error> {
    if count == 0 || count > MAX_PRESSES {
        return Err(Error::WrongCount);
    }
    if moves.len() != count {
        return Err(Error::WrongLength);
    }
    let solution = first_solution(seed);
    let mut lights = after(solution);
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
        Ok(shortest(solution))
    } else {
        Err(Error::NotSolved)
    }
}

/// The board comes from pressing random cells of a dark one, so it always has a
/// solution: pressing the same cells again.
fn first_solution(seed: &[u8; 32]) -> u32 {
    let cells = u32::from_be_bytes([seed[0], seed[1], seed[2], seed[3]]) & ALL;
    // The quiet sets leave the board dark, and there would be nothing to play.
    if after(cells) == 0 {
        1 << (CELLS / 2)
    } else {
        cells
    }
}

/// The lights that are on after pressing these cells of a dark board.
fn after(cells: u32) -> u32 {
    (0..CELLS)
        .filter(|cell| cells >> cell & 1 == 1)
        .fold(0, |lights, cell| lights ^ press(cell))
}

/// How many presses the shortest of the four solutions takes.
fn shortest(solution: u32) -> u32 {
    QUIET.iter().fold(CELLS, |best, quiet| {
        best.min((solution ^ quiet).count_ones())
    })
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
    use super::{after, shortest, Error, LightsOut, ALL, CELLS, QUIET};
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
        assert_eq!(replay(&[24, 0, 7], 3), Ok((100, 1)));
        // Pressing a cell twice wastes two presses, but it is legal.
        assert_eq!(replay(&[3, 24, 0, 3, 7], 5), Ok((98, 0)));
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

    /// The four quiet sets are all there are: with them, the 2^25 sets of cells
    /// make 2^23 different boards. So `shortest` cannot miss a solution.
    #[test]
    fn a_board_has_exactly_four_solutions() {
        for quiet in QUIET {
            assert_eq!(after(quiet), 0);
        }
        // Gaussian elimination: how many presses are not a mix of the others.
        let mut rows = [0; CELLS as usize];
        for (cell, row) in rows.iter_mut().enumerate() {
            *row = after(1 << cell);
        }
        let mut rank = 0;
        for bit in 0..CELLS {
            let Some(found) = (rank..rows.len()).find(|&i| rows[i] >> bit & 1 == 1) else {
                continue;
            };
            rows.swap(rank, found);
            for i in 0..rows.len() {
                if i != rank && rows[i] >> bit & 1 == 1 {
                    rows[i] ^= rows[rank];
                }
            }
            rank += 1;
        }
        assert_eq!(rank, 23);
        assert_eq!(shortest(ALL), 9);
    }
}
