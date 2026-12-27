//! A game that is not from the hub: the Lights Out of `examples/`, compiled, on
//! the same arcade. Nobody had to register it.

mod common;

use common::{pack, play_corner, Hub, TODAY};
use soroban_sdk::testutils::Deployer as _;

/// The example draws each board by pressing the cells that the first 25 bits of
/// the seed say, so pressing them again is a solution.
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
        assert_eq!(verified.score, u64::from(101 - count));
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

/// 30 days of 17,280 ledgers, for the instance and the code of both contracts.
#[test]
fn a_run_keeps_the_contracts_alive() {
    let hub = Hub::with("rules_2048");
    hub.env.mock_all_auths();
    let ana = hub.player();
    let (moves, _) = play_corner(&hub.seed(&ana), 20);
    let rules = &hub.rules.address;
    hub.arcade
        .submit(&ana, rules, &TODAY, &hub.bytes(&pack(&moves)), &20);
    for contract in [rules, &hub.arcade.address] {
        let deployer = hub.env.deployer();
        assert_eq!(deployer.get_contract_instance_ttl(contract), 518_400);
        assert_eq!(deployer.get_contract_code_ttl(contract), 518_400);
    }
}
