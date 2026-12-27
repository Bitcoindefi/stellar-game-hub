//! Rules contracts that break, lie or attack. The worst they can do is spoil
//! their own table.

use super::{std, Hub, StdVec, TODAY};
use crate::Error;
use soroban_sdk::{
    contract, contractimpl, contracttype,
    testutils::{Address as _, MockAuth, MockAuthInvoke},
    vec, Address, Bytes, BytesN, Env, IntoVal, Map, Symbol, Val,
};
use std::panic::{catch_unwind, AssertUnwindSafe};
use verified_run::{ArcadeClient, Outcome, Profile, Rules};

#[contracttype]
#[derive(Clone)]
enum Attack {
    /// Stops with a panic that is not a contract error.
    Crash,
    /// Works until the transaction runs out of budget.
    SpendEverything,
    /// Sends a run of its own while the arcade is still busy with this one.
    SubmitAgain(Address, Address),
    /// Only reads from the arcade, but in the middle of a submit.
    Read(Address),
    /// Asks for the player's signature, as a transfer of their tokens would.
    UseSignature(Address),
    /// Asks for the signature of the arcade.
    UseArcade(Address),
    /// The highest score and every badge.
    Lie,
}

#[contract]
struct Hostile;

#[contractimpl]
impl Hostile {
    pub fn __constructor(env: Env, attack: Attack) {
        env.storage().instance().set(&0, &attack);
    }
}

#[contractimpl]
impl Rules for Hostile {
    fn replay(env: Env, _seed: BytesN<32>, moves: Bytes, count: u32) -> Outcome {
        match env.storage().instance().get(&0).unwrap() {
            Attack::Crash => panic!("a bug"),
            Attack::SpendEverything => loop {
                env.crypto().sha256(&moves);
            },
            Attack::SubmitAgain(arcade, player) => {
                let rules = env.current_contract_address();
                ArcadeClient::new(&env, &arcade).submit(&player, &rules, &TODAY, &moves, &count);
            }
            Attack::Read(arcade) => {
                ArcadeClient::new(&env, &arcade).day();
            }
            Attack::UseSignature(victim) | Attack::UseArcade(victim) => victim.require_auth(),
            Attack::Lie => {}
        }
        Outcome {
            score: u64::MAX,
            badges: u32::MAX,
            over: true,
        }
    }
}

/// Answers with things that are not an `Outcome`.
#[contract]
struct WrongAnswer;

#[contractimpl]
impl WrongAnswer {
    pub fn replay(env: Env, _seed: BytesN<32>, _moves: Bytes, count: u32) -> Val {
        let name = |text| Symbol::new(&env, text);
        match count {
            0 => ().into_val(&env),
            1 => 700u64.into_val(&env),
            // A score that does not fit.
            2 => Map::<Symbol, Val>::from_array(
                &env,
                [
                    (name("score"), (-1i128).into_val(&env)),
                    (name("badges"), 0u32.into_val(&env)),
                    (name("over"), true.into_val(&env)),
                ],
            )
            .into_val(&env),
            // No score at all.
            3 => Map::<Symbol, Val>::from_array(&env, [(name("badges"), 0u32.into_val(&env))])
                .into_val(&env),
            _ => vec![&env, 700u64, 0, 1].into_val(&env),
        }
    }
}

fn attack(hub: &Hub, player: &Address, attack: Attack) -> (Address, Error) {
    let rules = hub.env.register(Hostile, (attack,));
    let error = hub.rejection(player, &rules, TODAY, &hub.moves(1, 0));
    assert!(hub.arcade.top(&rules, &TODAY).is_empty());
    assert_eq!(hub.arcade.profile(&rules, player), None);
    (rules, error)
}

#[test]
fn an_illegal_run_and_broken_rules_are_told_apart() {
    let hub = Hub::new();
    let ana = hub.player();
    let nothing = Bytes::new(&hub.env);
    assert_eq!(
        hub.rejection(&ana, &hub.rules, TODAY, &nothing),
        Error::RunRejected
    );
    assert_eq!(attack(&hub, &ana, Attack::Crash).1, Error::BrokenRules);
    // An address with no contract, and the arcade itself.
    for rules in [Address::generate(&hub.env), hub.arcade.address.clone()] {
        assert_eq!(
            hub.rejection(&ana, &rules, TODAY, &hub.moves(1, 0)),
            Error::BrokenRules
        );
    }
    // The account of a person can never be a contract, and the network does not
    // even let the arcade answer.
    let person = Address::from_str(
        &hub.env,
        "GA7QYNF7SOWQ3GLR2BGMZEHXAVIRZA4KVWLTJJFC7MGXUA74P7UJVSGZ",
    );
    let answer = hub
        .arcade
        .try_submit(&ana, &person, &TODAY, &hub.moves(1, 0), &1);
    assert!(answer.is_err());
}

#[test]
fn an_answer_that_is_not_an_outcome_is_not_recorded() {
    let hub = Hub::new();
    let ana = hub.player();
    let rules = hub.env.register(WrongAnswer, ());
    for count in 0..=4 {
        let answer = hub
            .arcade
            .try_submit(&ana, &rules, &TODAY, &hub.moves(1, 0), &count);
        assert_eq!(
            answer.unwrap_err().unwrap(),
            Error::BrokenRules.into(),
            "answer {count}"
        );
    }
    assert_eq!(hub.arcade.profile(&rules, &ana), None);
}

#[test]
fn the_rules_cannot_call_back_into_the_arcade() {
    let hub = Hub::new();
    let ana = hub.player();
    let arcade = hub.arcade.address.clone();
    let again = Attack::SubmitAgain(arcade.clone(), ana.clone());
    assert_eq!(attack(&hub, &ana, again).1, Error::BrokenRules);
    assert_eq!(
        attack(&hub, &ana, Attack::Read(arcade)).1,
        Error::BrokenRules
    );
}

/// `submit` signed by the player, with nothing else under the signature.
fn signed_submit(hub: &Hub, player: &Address, rules: &Address) -> Result<(), ()> {
    let moves = hub.moves(1, 0);
    let args = (player, rules, TODAY, &moves, 1u32).into_val(&hub.env);
    hub.env.mock_auths(&[MockAuth {
        address: player,
        invoke: &MockAuthInvoke {
            contract: &hub.arcade.address,
            fn_name: "submit",
            args,
            sub_invokes: &[],
        },
    }]);
    let answer = hub.arcade.try_submit(player, rules, &TODAY, &moves, &1);
    answer.map(|_| ()).map_err(|_| ())
}

#[test]
fn the_signature_of_a_run_is_good_for_nothing_else() {
    let hub = Hub::unsigned();
    let ana = hub.player();
    let thief = hub
        .env
        .register(Hostile, (Attack::UseSignature(ana.clone()),));
    assert_eq!(signed_submit(&hub, &ana, &thief), Err(()));
    assert_eq!(hub.arcade.profile(&thief, &ana), None);
    // The same signature does work with rules that do not ask for more.
    assert_eq!(signed_submit(&hub, &ana, &hub.rules), Ok(()));
}

#[test]
fn a_rules_contract_that_spends_everything_leaves_nothing_behind() {
    let hub = Hub::new();
    let ana = hub.player();
    hub.submit(&ana, TODAY, 5);
    let rules = hub.env.register(Hostile, (Attack::SpendEverything,));
    let moves = Bytes::from_slice(&hub.env, &[7; 16_000]);
    // The limits are those of testnet. The first line only tells the test
    // environment not to complain on its own when they are reached.
    let cost = hub.env.cost_estimate();
    cost.disable_resource_limits();
    cost.budget().reset_limits(400_000_000, 41_943_040);
    // Running out of budget ends the whole transaction, which in a test is a
    // panic: the arcade does not get to answer.
    let submit = || {
        hub.arcade
            .try_submit(&ana, &rules, &TODAY, &moves, &1)
            .is_ok()
    };
    assert!(catch_unwind(AssertUnwindSafe(submit)).is_err());
    cost.budget().reset_default();
    assert!(hub.arcade.top(&rules, &TODAY).is_empty());
    assert_eq!(hub.arcade.profile(&rules, &ana), None);
    assert_eq!(hub.table(TODAY), [(ana, 5)]);
}

#[test]
fn a_liar_only_spoils_its_own_table() {
    let hub = Hub::new();
    let (ana, beto) = (hub.player(), hub.player());
    hub.submit_with(&ana, TODAY, 700, 1);
    let (table, profile) = (hub.table(TODAY), hub.profile(&ana));

    let arcade = hub.arcade.address.clone();
    for lie in [Attack::Lie, Attack::UseArcade(arcade)] {
        let rules = hub.env.register(Hostile, (lie,));
        for player in [&ana, &beto, &ana] {
            hub.arcade
                .submit(player, &rules, &TODAY, &hub.moves(1, 0), &1);
        }
        let scores: StdVec<_> = hub.arcade.top(&rules, &TODAY).iter().collect();
        assert_eq!(scores.len(), 2);
        assert!(scores.iter().all(|row| row.score == u64::MAX));
        assert_eq!(
            hub.arcade.profile(&rules, &ana),
            Some(Profile {
                best: u64::MAX,
                runs: 2,
                streak: 1,
                last_day: TODAY,
                badges: u32::MAX,
            })
        );
    }

    assert_eq!(hub.table(TODAY), table);
    assert_eq!(hub.profile(&ana), profile);
    assert_eq!(hub.arcade.profile(&hub.rules, &beto), None);
    assert_eq!(hub.submit_with(&ana, TODAY, 701, 3).new_badges, 2);
}
