//! Choosing the seed of the day. A contract could open the day, look at the seed
//! and fail if it is not a good one: the network undoes the draw, and it can try
//! again, hundreds of times in one transaction. It does not work because the
//! seed cannot be known, in any way, in the ledger that drew it.

mod common;

use common::{pack, play_corner, Hub, TODAY};
use soroban_sdk::{
    contract, contracterror, contractimpl, panic_with_error, testutils::Ledger as _, Address,
    Bytes, BytesN, Env,
};
use verified_run::{ArcadeClient, Outcome, Rules};

const TOMORROW: u32 = TODAY + 1;
const DAY_NOT_OPEN: u32 = 1;

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
enum Undo {
    BadSeed = 77,
}

/// Opens the day, tries every function that could give the seed away, and undoes
/// it all unless the seed is among the best quarter.
#[contract]
struct Attempt;

#[contractimpl]
impl Attempt {
    pub fn open(env: Env, arcade: Address, rules: Address, spy: Address) -> Option<BytesN<32>> {
        let arcade = ArcadeClient::new(&env, &arcade);
        let me = env.current_contract_address();
        arcade.open_day();
        let seed = arcade.board_seed(&rules, &TOMORROW, &me);
        // A rules contract gets the seed of the board as an argument. This one
        // would accept anything and tell what it got.
        let moves = Bytes::from_array(&env, &[0]);
        let answer = arcade.try_submit(&me, &spy, &TOMORROW, &moves, &1);
        let error = answer.err().and_then(|error| error.ok());
        if error.is_none_or(|error| error.get_code() != DAY_NOT_OPEN) {
            // The spy got to see a seed: that is a leak, whatever its value.
            return Some(BytesN::from_array(&env, &[0; 32]));
        }
        if seed.as_ref().is_some_and(|seed| seed.get_unchecked(0) < 64) {
            return seed;
        }
        panic_with_error!(&env, Undo::BadSeed)
    }
}

#[contract]
struct Spy;

#[contractimpl]
impl Rules for Spy {
    fn replay(_env: Env, seed: BytesN<32>, _moves: Bytes, _count: u32) -> Outcome {
        Outcome {
            score: u64::from(seed.get_unchecked(0)),
            badges: 0,
            over: true,
        }
    }
}

/// The whole attack, in one transaction.
#[contract]
struct Attacker;

#[contractimpl]
impl Attacker {
    pub fn choose(
        env: Env,
        attempt: Address,
        arcade: Address,
        rules: Address,
        spy: Address,
        tries: u32,
    ) -> Option<BytesN<32>> {
        let attempt = AttemptClient::new(&env, &attempt);
        (0..tries).find_map(|_| {
            let found = attempt.try_open(&arcade, &rules, &spy);
            found.ok().and_then(|seed| seed.unwrap())
        })
    }

    /// Opens the day and does not undo it, to look at it from the same
    /// transaction.
    pub fn open_and_look(env: Env, arcade: Address, rules: Address) -> Option<BytesN<32>> {
        let arcade = ArcadeClient::new(&env, &arcade);
        arcade.open_day();
        arcade.board_seed(&rules, &TOMORROW, &env.current_contract_address())
    }
}

#[test]
fn the_seed_of_the_day_cannot_be_chosen() {
    let hub = Hub::with("rules_2048");
    let (env, arcade, rules) = (&hub.env, &hub.arcade.address, &hub.rules.address);
    env.ledger().set_timestamp(u64::from(TOMORROW) * 86_400);
    env.cost_estimate().disable_resource_limits();
    let attempt = env.register(Attempt, ());
    let spy = env.register(Spy, ());
    let attacker = AttackerClient::new(env, &env.register(Attacker, ()));

    // One of every four seeds will do, so if they could be seen, 40 tries would
    // be plenty.
    let chosen = attacker.choose(&attempt, arcade, rules, &spy, &40);
    assert_eq!(chosen, None);
    assert_eq!(attacker.open_and_look(arcade, rules), None);

    // The day did open with the last call, and it works from the next ledger on.
    let ledger = env.ledger();
    ledger.set_sequence_number(ledger.sequence() + 1);
    env.mock_all_auths();
    let ana = hub.player();
    let seed = hub.arcade.board_seed(rules, &TOMORROW, &ana).unwrap();
    let (moves, game) = play_corner(&seed, 30);
    let verified = hub
        .arcade
        .submit(&ana, rules, &TOMORROW, &hub.bytes(&pack(&moves)), &30);
    assert_eq!(verified.score, game.score);
}
