//! The rules on their own, compiled for this machine. The same vectors run
//! against the compiled contract in `end-to-end/tests/vectors.rs`.

extern crate std;

use crate::{game::Game, replay, Error, MAX_MOVES};
use serde_json::Value;
use soroban_sdk::{testutils::EnvTestConfig, Bytes, Env};
use std::{format, vec::Vec};
use verified_run::Outcome;

fn env() -> Env {
    let env = Env::new_with_config(EnvTestConfig {
        capture_snapshot_at_drop: false,
    });
    // Thousands of runs share one budget in these tests.
    env.cost_estimate().budget().reset_unlimited();
    env
}

fn bytes(hex: &str) -> Vec<u8> {
    (0..hex.len())
        .step_by(2)
        .map(|i| u8::from_str_radix(&hex[i..i + 2], 16).unwrap())
        .collect()
}

fn pack(moves: &[u8]) -> Vec<u8> {
    moves
        .chunks(4)
        .map(|four| {
            four.iter()
                .enumerate()
                .fold(0, |byte, (i, direction)| byte | direction << (i * 2))
        })
        .collect()
}

/// xorshift64, so that the tests always repeat.
struct Dice(u64);

impl Dice {
    fn next(&mut self) -> u64 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        self.0
    }

    fn seed(&mut self) -> [u8; 32] {
        let mut seed = [0; 32];
        for word in seed.chunks_exact_mut(8) {
            word.copy_from_slice(&self.next().to_be_bytes());
        }
        seed
    }
}

/// Plays random legal moves until the end of the game.
fn random_game(dice: &mut Dice, seed: &[u8; 32]) -> (Vec<u8>, Game) {
    let mut game = Game::new(seed);
    let mut moves = Vec::new();
    while !game.is_over() {
        let direction = (dice.next() % 4) as u8;
        if game.play(direction) {
            moves.push(direction);
        }
    }
    (moves, game)
}

#[test]
fn the_vectors_of_the_javascript_engine() {
    let env = env();
    let vectors: Value = serde_json::from_str(include_str!("../../vectors/2048.json")).unwrap();
    assert_eq!(vectors["maxMoves"], MAX_MOVES);
    let run = |vector: &Value| {
        let seed = bytes(vector["seed"].as_str().unwrap()).try_into().unwrap();
        let moves = Bytes::from_slice(&env, &bytes(vector["moves"].as_str().unwrap()));
        replay(&seed, &moves, vector["count"].as_u64().unwrap() as u32)
    };
    for vector in vectors["legal"].as_array().unwrap() {
        let expected = Outcome {
            score: vector["score"].as_u64().unwrap(),
            badges: vector["badges"].as_u64().unwrap() as u32,
            over: vector["over"].as_bool().unwrap(),
        };
        assert_eq!(run(vector), Ok(expected), "{}", vector["name"]);
    }
    for vector in vectors["illegal"].as_array().unwrap() {
        let error = run(vector).expect_err("an illegal run was accepted");
        assert_eq!(format!("{error:?}"), vector["error"], "{}", vector["name"]);
    }
}

#[test]
fn the_score_matches_the_tiles_on_the_board() {
    let env = env();
    let mut dice = Dice(2_048);
    for _ in 0..200 {
        let seed = dice.seed();
        let (moves, game) = random_game(&mut dice, &seed);
        let count = moves.len() as u32;

        // Every tile was born as a 2 or a 4. Building a tile of value `v` out of
        // twos earns `v * (log2(v) - 1)`, and each 4 that was born as such did
        // not earn its 4 points.
        let tiles = || game.board().into_iter().map(|e| (u64::from(e), 1u64 << e));
        let sum: u64 = tiles().map(|(_, value)| value).sum();
        let born = u64::from(count) + 2;
        let fours = (sum - 2 * born) / 2;
        assert!(fours <= born);
        let built: u64 = tiles().map(|(e, value)| value * (e - 1)).sum();
        assert_eq!(game.score, built - 4 * fours);

        let outcome = replay(&seed, &Bytes::from_slice(&env, &pack(&moves)), count).unwrap();
        assert_eq!(outcome.score, game.score);
        assert!(outcome.over);
    }
}

#[test]
fn one_wrong_move_anywhere_is_never_a_crash() {
    let env = env();
    let mut dice = Dice(7);
    let mut rejected = 0;
    for _ in 0..300 {
        let seed = dice.seed();
        let (mut moves, game) = random_game(&mut dice, &seed);
        let count = moves.len() as u32;

        // One more, in any direction.
        moves.push((dice.next() % 4) as u8);
        assert_eq!(
            replay(&seed, &Bytes::from_slice(&env, &pack(&moves)), count + 1),
            Err(Error::MoveAfterEnd)
        );
        moves.pop();

        // One changed. It can be legal, but then it is another game.
        let changed = (dice.next() % u64::from(count)) as usize;
        moves[changed] = (moves[changed] + 1 + (dice.next() % 3) as u8) % 4;
        match replay(&seed, &Bytes::from_slice(&env, &pack(&moves)), count) {
            Ok(outcome) => assert!(!outcome.over || outcome.score <= game.score * 2),
            Err(error) => {
                assert!(matches!(error, Error::IllegalMove | Error::MoveAfterEnd));
                rejected += 1;
            }
        }
    }
    assert!(rejected > 250);
}

#[test]
fn random_garbage_is_rejected_with_a_reason() {
    let env = env();
    let mut dice = Dice(99);
    let mut reasons = [0; 7];
    for _ in 0..5_000 {
        let seed = dice.seed();
        let length = (dice.next() % 60) as usize;
        let moves: Vec<u8> = (0..length).map(|_| dice.next() as u8).collect();
        // Most of the time the count fits, so that the moves get played.
        let count = match dice.next() % 10 {
            0 => dice.next() as u32,
            1 => 0,
            _ => (length as u32 * 4).saturating_sub((dice.next() % 4) as u32),
        };
        if let Err(error) = replay(&seed, &Bytes::from_slice(&env, &moves), count) {
            reasons[error as usize] += 1;
        }
    }
    for error in [
        Error::NoMoves,
        Error::TooManyMoves,
        Error::WrongLength,
        Error::DirtyPadding,
        Error::IllegalMove,
    ] {
        assert!(reasons[error as usize] > 0, "{error:?} never came up");
    }
}
