//! What a run costs whoever sends it, and what the money goes to. To see the
//! numbers:
//!
//!     cargo test -p end-to-end --test fee -- --nocapture

mod common;

use common::{
    fees::{Sent, MAINNET_CEILING, TESTNET},
    pack, play_corner, play_long, Hub, LEDGERS_PER_DAY, TODAY,
};
use soroban_sdk::{testutils::Ledger as _, Address};

fn go_to(hub: &Hub, day: u32, second: u32) {
    hub.env.ledger().with_mut(|ledger| {
        ledger.timestamp = u64::from(day) * 86_400 + u64::from(second);
        ledger.sequence_number = 2_000_000 + (day - TODAY) * LEDGERS_PER_DAY + second / 5;
    });
}

fn submit(hub: &Hub, player: &Address, day: u32, moves: &[u8]) -> Sent {
    let (bytes, count) = (hub.bytes(&pack(moves)), moves.len() as u32);
    let rules = &hub.rules.address;
    // The moves travel twice, in the call and in its authorization.
    Sent::new(&hub.env, 2 * bytes.len(), || {
        hub.arcade.submit(player, rules, &day, &bytes, &count);
    })
}

/// What `scripts/deploy-testnet.sh` does: 90 days, paid by whoever deploys.
fn pay_for_the_contracts(hub: &Hub) {
    for contract in [&hub.arcade.address, &hub.rules.address] {
        let days = 90 * LEDGERS_PER_DAY;
        hub.env.as_contract(contract, || {
            hub.env.storage().instance().extend_ttl(days, days);
        });
    }
}

#[test]
fn what_a_run_costs() {
    let hub = Hub::with("rules_2048");
    hub.env.mock_all_auths();
    pay_for_the_contracts(&hub);

    let names = [
        "New player, first run of the day",
        "New player, the table already has others",
        "Known player, first run of the day",
        "Better run on the same day, twice as long",
        "Run that is not better",
    ];
    // Two days for each length, so that every table starts empty.
    let measure = |moves: usize, day: u32| {
        go_to(&hub, day, 40_000);
        hub.open_day();
        let (ana, long) = play_long(&hub, day, moves);
        let first_of_all = submit(&hub, &ana, day, &long);
        let (beto, long) = play_long(&hub, day, moves);
        let first = submit(&hub, &beto, day, &long);
        let (caro, long) = play_long(&hub, day, moves);
        submit(&hub, &caro, day, &long[..moves / 2]);
        go_to(&hub, day, 80_000);
        let better = submit(&hub, &caro, day, &long);
        let same = submit(&hub, &caro, day, &long);

        // In the first hour of the next day, yesterday's run still counts.
        go_to(&hub, day + 1, 60);
        hub.open_day();
        let (dora, long) = play_long(&hub, day + 1, moves);
        let yesterday = hub.arcade.board_seed(&hub.rules.address, &day, &dora);
        let (short, _) = play_corner(&yesterday.unwrap(), 20);
        submit(&hub, &dora, day, &short);
        let known = submit(&hub, &dora, day + 1, &long);
        [first_of_all, first, known, better, same]
    };
    let (usual, longest) = (measure(1_000, TODAY + 1), measure(8_000, TODAY + 3));

    println!("XLM | testnet, 1,000 moves | testnet, 8,000 | mainnet ceiling, 1,000 | 8,000");
    for (i, name) in names.iter().enumerate() {
        println!(
            "| {name} | {:.3} | {:.3} | {:.3} | {:.3} |",
            usual[i].total(&TESTNET),
            longest[i].total(&TESTNET),
            usual[i].total(&MAINNET_CEILING),
            longest[i].total(&MAINNET_CEILING),
        );
    }
    println!("\nWhere it goes, on testnet:\n");
    for (i, name) in names.iter().enumerate() {
        println!("{name}: {:.4?}", usual[i].parts(&TESTNET));
        println!("    longest: {:.4?}", longest[i].parts(&TESTNET));
    }

    // The limits, in XLM and at testnet prices.
    let limits = [
        (0.030, 0.070),
        (0.030, 0.070),
        (0.020, 0.060),
        (0.015, 0.035),
    ];
    for (i, (limit, limit_longest)) in limits.into_iter().chain([(0.002, 0.005)]).enumerate() {
        let (cost, cost_longest) = (usual[i].total(&TESTNET), longest[i].total(&TESTNET));
        assert!(cost < limit, "{}: {cost}", names[i]);
        assert!(cost_longest < limit_longest, "{}: {cost_longest}", names[i]);
    }
    for run in usual.iter().chain(&longest) {
        assert_eq!(
            run.part("Contracts"),
            0.0,
            "a player paid for the contracts"
        );
    }
}

/// Once the time that the deployer bought is over, each day pays for itself.
#[test]
fn what_keeping_the_contracts_alive_costs() {
    let hub = Hub::with("rules_2048");
    hub.env.mock_all_auths();
    let short_run = |player: &Address, day: u32| {
        let seed = hub.arcade.board_seed(&hub.rules.address, &day, player);
        let (moves, _) = play_corner(&seed.unwrap(), 20);
        submit(&hub, player, day, &moves)
    };
    let ana = hub.player();
    for day in TODAY + 1..TODAY + 3 {
        go_to(&hub, day, 43_200);
        hub.open_day();
        short_run(&ana, day);
    }
    let day = TODAY + 3;
    go_to(&hub, day, 43_200);
    let opening = Sent::new(&hub.env, 0, || hub.arcade.open_day());
    go_to(&hub, day, 43_300);
    let (first, second) = (short_run(&ana, day), short_run(&hub.player(), day));

    println!("Opening a day: {:.4?}", opening.parts(&TESTNET));
    println!("First run of a day: {:.4?}", first.parts(&TESTNET));
    assert!(opening.total(&TESTNET) < 0.090);
    assert!(first.part("Contracts") < 0.050);
    assert_eq!(second.part("Contracts"), 0.0);

    // A profile gets more time once a week.
    go_to(&hub, day + 5, 43_200);
    hub.open_day();
    let renewal = short_run(&ana, day + 5).part("Profile");
    println!("Renewing a profile: {renewal:.4}");
    assert!(renewal > 0.0 && renewal < 0.004);
}
