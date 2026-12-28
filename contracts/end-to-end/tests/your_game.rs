//! A game that is not from the hub: the Lights Out of `examples/`, compiled, on
//! the same arcade. Nobody had to register it.

mod common;

use common::{pack, play_corner, Hub, TODAY};
use soroban_sdk::testutils::{Deployer as _, Ledger as _};

/// The example draws each board by pressing the cells that the first 25 bits of
/// the seed say, so pressing them again is a solution. It may not be the shortest.
fn solution(seed: [u8; 32]) -> Vec<u8> {
    let pressed = u32::from_be_bytes(seed[..4].try_into().unwrap());
    (0..25).filter(|cell| pressed >> cell & 1 == 1).collect()
}

#[test]
fn a_new_game_gets_its_own_table() {
    let hub = Hub::with("rules_lights_out");
    hub.env.mock_all_auths();
    let game = &hub.rules.address;
    let (ana, beto) = (hub.player(), hub.player());
    for player in [&ana, &beto] {
        let presses = solution(hub.seed(player).to_array());
        let count = presses.len() as u32;
        let verified = hub
            .arcade
            .submit(player, game, &TODAY, &hub.bytes(&presses), &count);
        // 100 points for the shortest solution, and one less for each extra press.
        assert!(verified.score <= 100 && verified.score > u64::from(100 - count));
        assert!(verified.best_today);
    }
    let table = hub.arcade.top(game, &TODAY);
    assert_eq!(table.len(), 2);
    assert!(table.get_unchecked(0).score >= table.get_unchecked(1).score);

    // The solution of one board does not solve the other.
    let presses = solution(hub.seed(&ana).to_array());
    let copied = hub.arcade.try_submit(
        &beto,
        game,
        &TODAY,
        &hub.bytes(&presses),
        &(presses.len() as u32),
    );
    assert!(copied.is_err());
}

/// 7 days of 17,280 ledgers, for the instance and the code of both contracts:
/// the arcade when a day is opened, and the rules when they are used.
#[test]
fn playing_keeps_the_contracts_alive() {
    let hub = Hub::with("rules_2048");
    hub.env.mock_all_auths();
    let ana = hub.player();
    let rules = &hub.rules.address;
    let left = |contract| {
        let deployer = hub.env.deployer();
        let left = deployer.get_contract_instance_ttl(contract);
        assert_eq!(deployer.get_contract_code_ttl(contract), left);
        left
    };
    // Five days later. A new contract starts with 7 days on testnet.
    hub.env.ledger().with_mut(|ledger| {
        ledger.timestamp += 5 * 86_400;
        ledger.sequence_number += 5 * 17_280;
    });
    assert!(left(rules) < 2 * 17_280 && left(&hub.arcade.address) < 2 * 17_280);

    hub.open_day();
    assert_eq!(left(&hub.arcade.address), 7 * 17_280 - 1);
    let seed = hub.arcade.board_seed(rules, &(TODAY + 5), &ana).unwrap();
    let (moves, _) = play_corner(&seed, 20);
    hub.arcade
        .submit(&ana, rules, &(TODAY + 5), &hub.bytes(&pack(&moves)), &20);
    assert_eq!(left(rules), 7 * 17_280);
}
