//! What a whole `submit` costs, with both contracts compiled and the table full.
//! To see the numbers:
//!
//!     cargo test -p end-to-end --test budget -- --nocapture

mod common;

use common::{
    game::{Game, MAX_MOVES},
    pack, play_corner, Hub, TODAY, TX_INSTRUCTIONS, TX_MEMORY, TX_WRITE_BYTES,
};
use soroban_sdk::BytesN;

/// The longest run may use this much of a transaction. The rest is for what a
/// test does not see: the player's signature, which in a smart account is
/// another contract, and future changes to the costs of the network.
const MAX_INSTRUCTIONS: i64 = TX_INSTRUCTIONS / 4;
const MAX_MEMORY: i64 = TX_MEMORY / 4;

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

/// A game as long as a run can be, or shorter if it is lost before.
fn play_marathon(seed: &BytesN<32>) -> Vec<u8> {
    let mut game = Game::new(&seed.to_array());
    let mut moves = Vec::new();
    while moves.len() < MAX_MOVES as usize && !game.is_over() {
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

#[test]
fn the_longest_run_fits_in_a_transaction() {
    let hub = Hub::with("rules_2048");
    hub.env.mock_all_auths();
    let rules = &hub.rules.address;
    for _ in 0..20 {
        let player = hub.player();
        let (moves, _) = play_corner(&hub.seed(&player), 40);
        let (bytes, count) = (hub.bytes(&pack(&moves)), moves.len() as u32);
        hub.arcade.submit(&player, rules, &TODAY, &bytes, &count);
    }
    let (ana, marathon) = (0..20)
        .map(|_| hub.player())
        .map(|player| (player.clone(), play_marathon(&hub.seed(&player))))
        .find(|(_, moves)| moves.len() == MAX_MOVES as usize)
        .expect("no board of 20 lasted long enough");

    println!("| moves | instructions | memory (bytes) | written (bytes) | entries written |");
    println!("|---|---|---|---|---|");
    for count in [200, 1_000, 2_000, 5_000, MAX_MOVES] {
        let bytes = hub.bytes(&pack(&marathon[..count as usize]));
        hub.env
            .cost_estimate()
            .budget()
            .reset_limits(TX_INSTRUCTIONS as u64, TX_MEMORY as u64);
        let verified = hub.arcade.submit(&ana, rules, &TODAY, &bytes, &count);
        let used = hub.env.cost_estimate().resources();
        assert!(verified.best_today);
        println!(
            "| {count} | {} | {} | {} | {} |",
            used.instructions, used.mem_bytes, used.write_bytes, used.write_entries
        );
        assert!(used.instructions < MAX_INSTRUCTIONS);
        assert!(used.mem_bytes < MAX_MEMORY);
        assert!(used.write_bytes < TX_WRITE_BYTES / 10);
    }
    println!("fee of the last one, at mainnet prices and in stroops:");
    println!("{:?}", hub.env.cost_estimate().fee());
}

#[test]
fn the_contracts_are_small() {
    for (name, limit) in [("arcade", 12_000), ("rules_2048", 7_000)] {
        let size = common::wasm(name).len();
        println!("{name}: {size} bytes");
        assert!(size < limit, "{name} grew to {size} bytes");
    }
}
