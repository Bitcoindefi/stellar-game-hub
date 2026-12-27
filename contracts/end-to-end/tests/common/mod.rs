//! What every test here needs: the compiled contracts, on a ledger with the
//! limits of testnet.

// Each test file uses only a part of this.
#![allow(dead_code)]

pub mod fees;
#[path = "../../../rules-2048/src/game.rs"]
pub mod game;

use game::Game;
use soroban_sdk::{
    testutils::{Address as _, EnvTestConfig, Ledger as _},
    Address, Bytes, BytesN, Env,
};
use verified_run::{ArcadeClient, RulesClient};

/// 27 December 2026.
pub const TODAY: u32 = 20_814;

/// At about 5 seconds a ledger.
pub const LEDGERS_PER_DAY: u32 = 17_280;

/// Limits of a testnet transaction, read from the network on 27 December 2026.
pub const TX_INSTRUCTIONS: i64 = 400_000_000;
pub const TX_MEMORY: i64 = 41_943_040;
pub const TX_WRITE_BYTES: u32 = 132_096;

/// A contract as `stellar contract build` left it.
pub fn wasm(name: &str) -> Vec<u8> {
    let target = std::env::var("CARGO_TARGET_DIR")
        .unwrap_or_else(|_| concat!(env!("CARGO_MANIFEST_DIR"), "/../target").into());
    let path = format!("{target}/wasm32v1-none/release/{name}.wasm");
    std::fs::read(&path).unwrap_or_else(|error| {
        panic!("{path}: {error}. Run `stellar contract build` in contracts/ first")
    })
}

pub fn ledger() -> Env {
    let env = Env::new_with_config(EnvTestConfig {
        capture_snapshot_at_drop: false,
    });
    env.ledger().with_mut(|ledger| {
        ledger.min_temp_entry_ttl = 720;
        ledger.min_persistent_entry_ttl = 120_960;
        ledger.max_entry_ttl = 3_110_400;
        ledger.sequence_number = 1_000_000;
        ledger.timestamp = u64::from(TODAY) * 86_400 + 43_200;
    });
    env
}

/// The arcade and one game, both compiled, with the day open.
pub struct Hub {
    pub env: Env,
    pub arcade: ArcadeClient<'static>,
    pub rules: RulesClient<'static>,
}

impl Hub {
    pub fn with(game: &str) -> Self {
        let env = ledger();
        let arcade = env.register(wasm("arcade").as_slice(), ());
        let rules = env.register(wasm(game).as_slice(), ());
        let hub = Hub {
            arcade: ArcadeClient::new(&env, &arcade),
            rules: RulesClient::new(&env, &rules),
            env,
        };
        hub.open_day();
        hub
    }

    /// Opens the day and waits for the next ledger, when the boards can be read.
    pub fn open_day(&self) {
        self.arcade.open_day();
        let ledger = self.env.ledger();
        ledger.set_sequence_number(ledger.sequence() + 1);
    }

    pub fn player(&self) -> Address {
        Address::generate(&self.env)
    }

    pub fn seed(&self, player: &Address) -> BytesN<32> {
        self.arcade
            .board_seed(&self.rules.address, &TODAY, player)
            .unwrap()
    }

    pub fn bytes(&self, moves: &[u8]) -> Bytes {
        Bytes::from_slice(&self.env, moves)
    }
}

/// Four moves of 2048 per byte.
pub fn pack(moves: &[u8]) -> Vec<u8> {
    let mut packed = vec![0; moves.len().div_ceil(4)];
    for (i, direction) in moves.iter().enumerate() {
        packed[i / 4] |= direction << (i % 4 * 2);
    }
    packed
}

/// Plays 2048 pushing to a corner, until the end or until `limit` moves.
pub fn play_corner(seed: &BytesN<32>, limit: usize) -> (Vec<u8>, Game) {
    let mut game = Game::new(&seed.to_array());
    let mut moves = Vec::new();
    while moves.len() < limit {
        let Some(direction) = [3, 2, 0, 1].into_iter().find(|d| game.play(*d)) else {
            break;
        };
        moves.push(direction);
    }
    (moves, game)
}

/// The bigger the tile, the closer it should be to the corner, along a snake.
const SNAKE: [usize; 16] = [0, 1, 2, 3, 7, 6, 5, 4, 8, 9, 10, 11, 15, 14, 13, 12];

fn worth(game: &Game) -> f64 {
    let board = game.board();
    let free = board.iter().filter(|exponent| **exponent == 0).count();
    let mut weight = 1.0;
    let mut total = free as f64 * 32.0;
    for cell in SNAKE {
        if board[cell] != 0 {
            total += (1u32 << board[cell]) as f64 * weight;
        }
        weight *= 0.5;
    }
    total
}

/// The best direction looking `depth` moves ahead, and what it leads to. It
/// knows which tiles are coming, because the seed is public.
fn best(game: &Game, depth: u32) -> (f64, Option<u8>) {
    if depth == 0 {
        return (worth(game), None);
    }
    let mut chosen = (-1.0, None);
    for direction in 0..4 {
        let mut next = game.clone();
        if next.play(direction) {
            let (value, _) = best(&next, depth - 1);
            if value > chosen.0 {
                chosen = (value, Some(direction));
            }
        }
    }
    chosen
}

/// A game of `limit` moves, or shorter if it is lost before.
fn look_ahead(seed: &BytesN<32>, limit: usize) -> Vec<u8> {
    let mut game = Game::new(&seed.to_array());
    let mut moves = Vec::new();
    while moves.len() < limit && !game.is_over() {
        let free = game.board().iter().filter(|cell| **cell == 0).count();
        let depth = match free {
            0..=2 => 8,
            3..=5 => 6,
            _ => 4,
        };
        // Close to the end every path may be a dead end: any move will do.
        let direction = best(&game, depth).1.or_else(|| best(&game, 1).1).unwrap();
        assert!(game.play(direction));
        moves.push(direction);
    }
    moves
}

/// A new player with a game of exactly `limit` moves on their board of that day.
pub fn play_long(hub: &Hub, day: u32, limit: usize) -> (Address, Vec<u8>) {
    (0..20)
        .map(|_| hub.player())
        .map(|player| {
            let seed = hub.arcade.board_seed(&hub.rules.address, &day, &player);
            let moves = look_ahead(&seed.unwrap(), limit);
            (player, moves)
        })
        .find(|(_, moves)| moves.len() == limit)
        .expect("no board of 20 lasted long enough")
}
