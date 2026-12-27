//! What a whole `submit` costs, with both contracts compiled and the table full.
//! To see the numbers:
//!
//!     cargo test -p end-to-end --test budget -- --nocapture

mod common;

use common::{
    game::MAX_MOVES, pack, play_corner, play_long, Hub, TODAY, TX_INSTRUCTIONS, TX_MEMORY,
    TX_WRITE_BYTES,
};

/// The longest run may use this much of a transaction. The rest is for what a
/// test does not see: the player's signature, which in a smart account is
/// another contract, and future changes to the costs of the network.
const MAX_INSTRUCTIONS: i64 = TX_INSTRUCTIONS / 4;
const MAX_MEMORY: i64 = TX_MEMORY / 4;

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
    let (ana, marathon) = play_long(&hub, TODAY, MAX_MOVES as usize);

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
}

#[test]
fn the_contracts_are_small() {
    for (name, limit) in [("arcade", 12_000), ("rules_2048", 7_000)] {
        let size = common::wasm(name).len();
        println!("{name}: {size} bytes");
        assert!(size < limit, "{name} grew to {size} bytes");
    }
}
