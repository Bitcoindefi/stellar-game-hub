//! `arcade` on its own, with rules contracts made for the tests. What happens
//! with the real, compiled contracts is in `end-to-end/tests`.

extern crate std;

mod hostile;
mod model;

use crate::{
    day_seed, Arcade, DataKey, Error, RunVerified, LEDGERS_PER_DAY, PROFILE_TTL, RUN_TTL, SEED_TTL,
};
use soroban_sdk::{
    contract, contracterror, contractimpl, panic_with_error,
    testutils::{
        storage::{Persistent as _, Temporary as _},
        Address as _, AuthorizedFunction, AuthorizedInvocation, EnvTestConfig, Events as _,
        Ledger as _, MockAuth, MockAuthInvoke,
    },
    Address, Bytes, BytesN, Env, Event as _, IntoVal, Symbol,
};
use std::vec::Vec as StdVec;
use verified_run::{ArcadeClient, Outcome, Profile, Rules, Run, Verified};

/// 27 December 2026.
const TODAY: u32 = 20_814;

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
enum ScriptedError {
    Illegal = 1,
}

/// A game that does as it is told: the score and the badges come in `moves`.
/// An empty run is not legal.
#[contract]
struct Scripted;

#[contractimpl]
impl Rules for Scripted {
    fn replay(env: Env, _seed: BytesN<32>, moves: Bytes, count: u32) -> Outcome {
        if moves.is_empty() {
            panic_with_error!(&env, ScriptedError::Illegal);
        }
        let mut bytes = [0; 12];
        moves.copy_into_slice(&mut bytes);
        let [a, b, c, d, e, f, g, h, rest @ ..] = bytes;
        Outcome {
            score: u64::from_be_bytes([a, b, c, d, e, f, g, h]),
            badges: u32::from_be_bytes(rest),
            over: count.is_multiple_of(2),
        }
    }
}

struct Hub {
    env: Env,
    arcade: ArcadeClient<'static>,
    rules: Address,
}

impl Hub {
    /// The day is open and every signature is valid.
    fn new() -> Self {
        let hub = Self::unsigned();
        hub.env.mock_all_auths();
        hub
    }

    /// The day is open and nobody has signed anything.
    fn unsigned() -> Self {
        let env = Env::new_with_config(EnvTestConfig {
            capture_snapshot_at_drop: false,
        });
        // What testnet had in December 2026.
        env.ledger().with_mut(|ledger| {
            ledger.min_temp_entry_ttl = 720;
            ledger.min_persistent_entry_ttl = 120_960;
            ledger.max_entry_ttl = 3_110_400;
        });
        let hub = Self::at_genesis(env);
        hub.open_day();
        hub
    }

    fn at_genesis(env: Env) -> Self {
        go_to(&env, TODAY, 43_200);
        let arcade = ArcadeClient::new(&env, &env.register(Arcade, ()));
        let rules = env.register(Scripted, ());
        Hub { env, arcade, rules }
    }

    /// Moves the clock, and opens the day if it is a new one.
    fn go_to(&self, day: u32, second: u32) {
        go_to(&self.env, day, second);
        self.open_day();
    }

    /// Opens the day and waits for the ledger to close, which is when the boards
    /// can be read.
    fn open_day(&self) {
        self.arcade.open_day();
        let ledger = self.env.ledger();
        ledger.set_sequence_number(ledger.sequence() + 1);
    }

    fn day_seed(&self, day: u32) -> Option<[u8; 32]> {
        self.env.as_contract(&self.arcade.address, || {
            day_seed(&self.env, day).map(|seed| seed.to_array())
        })
    }

    fn player(&self) -> Address {
        Address::generate(&self.env)
    }

    fn moves(&self, score: u64, badges: u32) -> Bytes {
        let mut moves = Bytes::from_array(&self.env, &score.to_be_bytes());
        moves.extend_from_array(&badges.to_be_bytes());
        moves
    }

    fn submit(&self, player: &Address, day: u32, score: u64) -> Verified {
        self.submit_with(player, day, score, 0)
    }

    fn submit_with(&self, player: &Address, day: u32, score: u64, badges: u32) -> Verified {
        let moves = self.moves(score, badges);
        self.arcade.submit(player, &self.rules, &day, &moves, &1)
    }

    fn rejection(&self, player: &Address, rules: &Address, day: u32, moves: &Bytes) -> Error {
        self.arcade
            .try_submit(player, rules, &day, moves, &1)
            .expect_err("the run was accepted")
            .expect("not an error of this contract")
            .try_into()
            .expect("not an error of this contract")
    }

    fn table(&self, day: u32) -> StdVec<(Address, u64)> {
        self.arcade
            .top(&self.rules, &day)
            .iter()
            .map(|row| (row.player, row.score))
            .collect()
    }

    fn profile(&self, player: &Address) -> Profile {
        self.arcade.profile(&self.rules, player).unwrap()
    }
}

fn go_to(env: &Env, day: u32, second: u32) {
    env.ledger()
        .set_timestamp(u64::from(day) * 86_400 + u64::from(second));
    env.ledger()
        .set_sequence_number(1_000_000 + (day - TODAY) * 17_280 + second / 5);
}

#[test]
fn the_first_call_draws_the_seed_of_the_day() {
    let hub = Hub::unsigned();
    assert_eq!(hub.arcade.day(), TODAY);
    let seed = hub.day_seed(TODAY).unwrap();
    assert_ne!(seed, [0; 32]);
    hub.open_day();
    assert_eq!(hub.day_seed(TODAY), Some(seed));

    hub.go_to(TODAY + 1, 0);
    assert_eq!(hub.arcade.day(), TODAY + 1);
    assert_ne!(hub.day_seed(TODAY + 1), Some(seed));
    assert_eq!(hub.day_seed(TODAY), Some(seed));
    assert!(hub.env.auths().is_empty());
}

#[test]
fn nobody_sees_the_seed_in_the_ledger_that_drew_it() {
    let hub = Hub::new();
    let ana = hub.player();
    let moves = hub.moves(10, 0);
    let tomorrow = TODAY + 1;
    go_to(&hub.env, tomorrow, 0);
    hub.arcade.open_day();
    // Opening it again, in the same ledger, changes nothing.
    for _ in 0..2 {
        assert_eq!(hub.arcade.board_seed(&hub.rules, &tomorrow, &ana), None);
        assert_eq!(
            hub.rejection(&ana, &hub.rules, tomorrow, &moves),
            Error::DayNotOpen
        );
        hub.arcade.open_day();
    }
    // The day before is not affected.
    hub.submit(&ana, TODAY, 10);

    // The next ledger, with nothing else to do.
    let ledger = hub.env.ledger();
    ledger.set_sequence_number(ledger.sequence() + 1);
    let seed = hub.arcade.board_seed(&hub.rules, &tomorrow, &ana);
    assert!(seed.is_some());
    hub.submit(&ana, tomorrow, 10);
    hub.arcade.open_day();
    assert_eq!(hub.arcade.board_seed(&hub.rules, &tomorrow, &ana), seed);
}

#[test]
fn a_board_seed_can_be_worked_out_off_chain() {
    let hub = Hub::unsigned();
    let env = &hub.env;
    let day_seed = hub.day_seed(TODAY).unwrap();
    // The XDR of an address, by hand: 18 is the type of an address in a `ScVal`.
    // Then comes a 1 and 32 bytes for a contract; or, for an account, a 0,
    // another 0 for the type of its key, and 32 bytes.
    let contract = |byte| [&[0, 0, 0, 18, 0, 0, 0, 1][..], &[byte; 32]].concat();
    let account = |byte| [&[0, 0, 0, 18, 0, 0, 0, 0, 0, 0, 0, 0][..], &[byte; 32]].concat();
    let rules = "CAAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQC526";
    for (player, xdr) in [
        (
            "GABAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEJXA",
            account(2),
        ),
        (
            "CABQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGCK3",
            contract(3),
        ),
    ] {
        let preimage = [day_seed.to_vec(), contract(1), xdr].concat();
        let expected = env.crypto().sha256(&Bytes::from_slice(env, &preimage));
        assert_eq!(
            hub.arcade.board_seed(
                &Address::from_str(env, rules),
                &TODAY,
                &Address::from_str(env, player)
            ),
            Some(expected.to_bytes())
        );
    }
}

#[test]
fn every_player_game_and_day_has_its_own_board() {
    let hub = Hub::unsigned();
    let (ana, beto) = (hub.player(), hub.player());
    let other_game = hub.env.register(Scripted, ());
    hub.go_to(TODAY + 1, 0);
    let seeds = [
        hub.arcade.board_seed(&hub.rules, &TODAY, &ana),
        hub.arcade.board_seed(&hub.rules, &TODAY, &beto),
        hub.arcade.board_seed(&other_game, &TODAY, &ana),
        hub.arcade.board_seed(&hub.rules, &(TODAY + 1), &ana),
    ];
    for (i, seed) in seeds.iter().enumerate() {
        assert!(seed.is_some());
        assert!(!seeds[..i].contains(seed));
    }
    for day in [0, TODAY - 1, TODAY + 2, u32::MAX] {
        assert_eq!(hub.arcade.board_seed(&hub.rules, &day, &ana), None);
    }
}

#[test]
fn an_accepted_run_is_recorded_and_announced() {
    let hub = Hub::new();
    let ana = hub.player();
    let moves = hub.moves(700, 0b101);
    let verified = hub.arcade.submit(&ana, &hub.rules, &TODAY, &moves, &4);
    let event = RunVerified {
        rules: hub.rules.clone(),
        player: ana.clone(),
        day: TODAY,
        score: 700,
    };
    assert_eq!(
        hub.env.events().all(),
        [event.to_xdr(&hub.env, &hub.arcade.address)]
    );
    assert_eq!(
        verified,
        Verified {
            score: 700,
            best_today: true,
            streak: 1,
            new_badges: 0b101,
        }
    );
    assert_eq!(
        hub.arcade.run(&hub.rules, &TODAY, &ana),
        Some(Run {
            score: 700,
            count: 4,
            moves,
            over: true,
        })
    );
    assert_eq!(
        hub.profile(&ana),
        Profile {
            best: 700,
            runs: 1,
            streak: 1,
            last_day: TODAY,
            badges: 0b101,
        }
    );
    let row = hub.arcade.top(&hub.rules, &TODAY).get_unchecked(0);
    assert_eq!((row.player, row.score, row.count), (ana, 700, 4));
}

#[test]
fn nothing_recorded_reads_as_empty() {
    let hub = Hub::unsigned();
    let ana = hub.player();
    assert!(hub.arcade.top(&hub.rules, &TODAY).is_empty());
    assert_eq!(hub.arcade.run(&hub.rules, &TODAY, &ana), None);
    assert_eq!(hub.arcade.profile(&hub.rules, &ana), None);
}

#[test]
fn a_run_needs_the_signature_of_its_player_and_only_that() {
    let hub = Hub::unsigned();
    let (ana, beto) = (hub.player(), hub.player());
    let moves = hub.moves(700, 0);
    let sign = |signer: &Address, day: u32, moves: &Bytes| {
        let args = (&ana, &hub.rules, day, moves, 1u32).into_val(&hub.env);
        hub.env.mock_auths(&[MockAuth {
            address: signer,
            invoke: &MockAuthInvoke {
                contract: &hub.arcade.address,
                fn_name: "submit",
                args,
                sub_invokes: &[],
            },
        }]);
        hub.arcade
            .try_submit(&ana, &hub.rules, &TODAY, &hub.moves(700, 0), &1)
            .is_ok()
    };

    // Nobody signed.
    assert!(hub
        .arcade
        .try_submit(&ana, &hub.rules, &TODAY, &moves, &1)
        .is_err());
    // Somebody else signed.
    assert!(!sign(&beto, TODAY, &moves));
    // The player signed another run, or another day.
    assert!(!sign(&ana, TODAY, &hub.moves(701, 0)));
    assert!(!sign(&ana, TODAY - 1, &moves));
    assert!(hub.table(TODAY).is_empty());
    assert_eq!(hub.arcade.profile(&hub.rules, &ana), None);

    assert!(sign(&ana, TODAY, &moves));
    let submit = AuthorizedInvocation {
        function: AuthorizedFunction::Contract((
            hub.arcade.address.clone(),
            Symbol::new(&hub.env, "submit"),
            (&ana, &hub.rules, TODAY, &moves, 1u32).into_val(&hub.env),
        )),
        sub_invocations: StdVec::new(),
    };
    assert_eq!(hub.env.auths(), [(ana.clone(), submit)]);
}

#[test]
fn a_day_takes_runs_until_the_first_hour_of_the_next_one() {
    let hub = Hub::new();
    let moves = hub.moves(10, 0);
    let rejection = |day| hub.rejection(&hub.player(), &hub.rules, day, &moves);

    hub.go_to(TODAY + 1, 0);
    hub.go_to(TODAY + 1, 86_399);
    hub.submit(&hub.player(), TODAY + 1, 10);
    assert_eq!(rejection(TODAY + 2), Error::DayInFuture);
    assert_eq!(rejection(u32::MAX), Error::DayInFuture);
    assert_eq!(rejection(TODAY), Error::DayClosed);

    // Midnight.
    hub.go_to(TODAY + 2, 0);
    hub.submit(&hub.player(), TODAY + 2, 10);
    hub.submit(&hub.player(), TODAY + 1, 10);
    assert_eq!(rejection(TODAY), Error::DayClosed);
    assert_eq!(rejection(0), Error::DayClosed);

    // The last second of the first hour, and the next one.
    hub.go_to(TODAY + 2, 3_599);
    hub.submit(&hub.player(), TODAY + 1, 10);
    hub.go_to(TODAY + 2, 3_600);
    assert_eq!(rejection(TODAY + 1), Error::DayClosed);
    hub.submit(&hub.player(), TODAY + 2, 10);

    assert_eq!(hub.table(TODAY + 1).len(), 3);
    assert_eq!(hub.table(TODAY + 2).len(), 2);
}

#[test]
fn a_day_that_nobody_opened_takes_no_runs() {
    let hub = Hub::new();
    let ana = hub.player();
    let moves = hub.moves(10, 0);
    go_to(&hub.env, TODAY + 1, 0);
    assert_eq!(
        hub.rejection(&ana, &hub.rules, TODAY + 1, &moves),
        Error::DayNotOpen
    );
    // The day before is still open, and opening the new one does not touch it.
    hub.submit(&ana, TODAY, 10);
    hub.open_day();
    hub.submit(&ana, TODAY + 1, 10);
}

#[test]
fn the_table_is_sorted_and_has_one_row_per_player() {
    let hub = Hub::new();
    let (ana, beto, caro) = (hub.player(), hub.player(), hub.player());
    assert!(hub.submit(&ana, TODAY, 50).best_today);
    assert!(hub.submit(&beto, TODAY, 80).best_today);
    assert!(hub.submit(&caro, TODAY, 60).best_today);
    let table = |a: (&Address, u64), b: (&Address, u64), c: (&Address, u64)| {
        [a, b, c].map(|(player, score)| (player.clone(), score))
    };
    assert_eq!(
        hub.table(TODAY),
        table((&beto, 80), (&caro, 60), (&ana, 50))
    );

    // A better run moves the row, and a worse or equal one does nothing.
    assert!(hub.submit(&ana, TODAY, 70).best_today);
    assert!(!hub.submit(&ana, TODAY, 70).best_today);
    assert!(!hub.submit(&ana, TODAY, 69).best_today);
    assert_eq!(
        hub.table(TODAY),
        table((&beto, 80), (&ana, 70), (&caro, 60))
    );
    assert_eq!(hub.arcade.run(&hub.rules, &TODAY, &ana).unwrap().score, 70);

    // First place, from the last one and from the first one.
    hub.submit(&caro, TODAY, 90);
    hub.submit(&caro, TODAY, 91);
    assert_eq!(
        hub.table(TODAY),
        table((&caro, 91), (&beto, 80), (&ana, 70))
    );
}

#[test]
fn on_a_tie_whoever_got_there_first_stays_above() {
    let hub = Hub::new();
    let (ana, beto, caro) = (hub.player(), hub.player(), hub.player());
    hub.submit(&ana, TODAY, 50);
    hub.submit(&beto, TODAY, 80);
    hub.submit(&caro, TODAY, 80);
    // Ana was in the table before Caro, but reached 80 after her.
    hub.submit(&ana, TODAY, 80);
    let players: StdVec<_> = hub.table(TODAY).into_iter().map(|row| row.0).collect();
    assert_eq!(players, [beto, caro, ana]);
}

#[test]
fn the_table_keeps_the_best_twenty() {
    let hub = Hub::new();
    let players: StdVec<_> = (0..20).map(|_| hub.player()).collect();
    for (i, player) in players.iter().enumerate() {
        hub.submit(player, TODAY, 100 + i as u64);
    }
    let full = hub.table(TODAY);
    assert_eq!(full.len(), 20);

    // Below the last one, and tied with it. The run is still their best of the
    // day, and it still counts for their profile.
    let (dora, eva) = (hub.player(), hub.player());
    assert!(hub.submit(&dora, TODAY, 99).best_today);
    assert!(hub.submit(&dora, TODAY, 100).best_today);
    assert_eq!(hub.table(TODAY), full);
    assert_eq!(hub.profile(&dora).best, 100);
    assert_eq!(
        hub.arcade.run(&hub.rules, &TODAY, &dora).unwrap().score,
        100
    );

    // Better than the last one, who leaves.
    hub.submit(&eva, TODAY, 101);
    let table = hub.table(TODAY);
    assert_eq!(table.len(), 20);
    assert_eq!(table[18].0, players[1]);
    assert_eq!(table[19], (eva, 101));
    assert!(table.iter().all(|row| row.0 != players[0]));

    // Who left can come back.
    hub.submit(&players[0], TODAY, 500);
    assert_eq!(hub.table(TODAY)[0], (players[0].clone(), 500));
    assert_eq!(hub.table(TODAY).len(), 20);
}

#[test]
fn zero_points_is_a_run_too() {
    let hub = Hub::new();
    let ana = hub.player();
    assert!(hub.submit(&ana, TODAY, 0).best_today);
    assert!(!hub.submit(&ana, TODAY, 0).best_today);
    assert_eq!(hub.table(TODAY), [(ana.clone(), 0)]);
    assert_eq!(hub.profile(&ana).runs, 2);
}

#[test]
fn badges_add_up_and_are_new_only_once() {
    let hub = Hub::new();
    let ana = hub.player();
    assert_eq!(hub.submit_with(&ana, TODAY, 10, 0b0011).new_badges, 0b0011);
    assert_eq!(hub.submit_with(&ana, TODAY, 5, 0b0110).new_badges, 0b0100);
    assert_eq!(hub.submit_with(&ana, TODAY, 90, 0b0111).new_badges, 0);
    let profile = hub.profile(&ana);
    assert_eq!(
        (profile.badges, profile.best, profile.runs),
        (0b0111, 90, 3)
    );
    // A worse day later does not take anything away.
    hub.go_to(TODAY + 1, 0);
    hub.submit(&ana, TODAY + 1, 1);
    let profile = hub.profile(&ana);
    assert_eq!(
        (profile.badges, profile.best, profile.runs),
        (0b0111, 90, 4)
    );
}

#[test]
fn the_streak_counts_consecutive_days() {
    let hub = Hub::new();
    let ana = hub.player();
    assert_eq!(hub.submit(&ana, TODAY, 1).streak, 1);
    assert_eq!(hub.submit(&ana, TODAY, 2).streak, 1);
    hub.go_to(TODAY + 1, 7_200);
    assert_eq!(hub.submit(&ana, TODAY + 1, 1).streak, 2);
    hub.go_to(TODAY + 2, 86_399);
    assert_eq!(hub.submit(&ana, TODAY + 2, 1).streak, 3);
    // Two days without playing.
    hub.go_to(TODAY + 5, 0);
    assert_eq!(hub.submit(&ana, TODAY + 5, 1).streak, 1);
    let profile = hub.profile(&ana);
    assert_eq!((profile.streak, profile.last_day), (1, TODAY + 5));
}

#[test]
fn a_late_run_for_yesterday_does_not_break_the_streak() {
    let hub = Hub::new();
    let (ana, beto, caro) = (hub.player(), hub.player(), hub.player());
    // Ana and Beto play for two days, Caro does not play until the third.
    for day in [TODAY, TODAY + 1] {
        hub.go_to(day, 7_200);
        hub.submit(&ana, day, 1);
        hub.submit(&beto, day, 1);
    }
    let midnight = TODAY + 3;
    hub.go_to(TODAY + 2, 80_000);
    hub.go_to(midnight, 60);
    // All of them send today's run first, and yesterday's after it.
    assert_eq!(hub.submit(&ana, midnight, 1).streak, 1);
    assert_eq!(hub.submit(&beto, midnight, 1).streak, 1);
    assert_eq!(hub.submit(&caro, midnight, 1).streak, 1);
    assert_eq!(hub.submit(&ana, midnight - 1, 1).streak, 4);
    assert_eq!(hub.submit(&caro, midnight - 1, 1).streak, 2);
    // It joins once.
    assert_eq!(hub.submit(&ana, midnight - 1, 2).streak, 4);
    assert_eq!(hub.submit(&ana, midnight, 2).streak, 4);
    assert_eq!(hub.profile(&ana).last_day, midnight);

    hub.go_to(midnight + 1, 60);
    assert_eq!(hub.submit(&ana, midnight + 1, 1).streak, 5);
    // Beto did not send yesterday's in time.
    assert_eq!(hub.submit(&beto, midnight + 1, 1).streak, 2);
}

#[test]
fn a_late_run_after_a_longer_gap_joins_only_today() {
    let hub = Hub::new();
    let ana = hub.player();
    hub.submit(&ana, TODAY, 1);
    hub.go_to(TODAY + 2, 80_000);
    hub.go_to(TODAY + 3, 60);
    assert_eq!(hub.submit(&ana, TODAY + 3, 1).streak, 1);
    assert_eq!(hub.submit(&ana, TODAY + 2, 1).streak, 2);
}

#[test]
fn what_is_stored_lives_as_long_as_promised() {
    let hub = Hub::new();
    let ana = hub.player();
    let ttl = |key: DataKey| {
        hub.env.as_contract(&hub.arcade.address, || match key {
            DataKey::Profile(..) => hub.env.storage().persistent().get_ttl(&key),
            _ => hub.env.storage().temporary().get_ttl(&key),
        })
    };
    let run = || DataKey::Run(hub.rules.clone(), TODAY, ana.clone());
    let top = || DataKey::Top(hub.rules.clone(), TODAY);
    let profile = || DataKey::Profile(hub.rules.clone(), ana.clone());

    assert_eq!(ttl(DataKey::Seed(TODAY)), SEED_TTL - 1);
    hub.submit(&ana, TODAY, 1);
    assert_eq!((ttl(run()), ttl(top())), (RUN_TTL, RUN_TTL));
    assert_eq!(ttl(profile()), PROFILE_TTL);

    // Better runs of the same day do not pay for more time.
    let paid = hub.env.ledger().sequence() + RUN_TTL;
    hub.go_to(TODAY + 1, 3_599);
    hub.submit(&ana, TODAY, 2);
    let left = paid - hub.env.ledger().sequence();
    assert_eq!((ttl(run()), ttl(top())), (left, left));

    // The last player of a day. Its seed has to live longer than the run.
    let beto = hub.player();
    hub.submit(&beto, TODAY, 2);
    let last = DataKey::Run(hub.rules.clone(), TODAY, beto);
    assert_eq!(ttl(last), RUN_TTL);
    assert!(ttl(DataKey::Seed(TODAY)) >= RUN_TTL);
}

#[test]
fn a_profile_gains_time_once_a_week() {
    let hub = Hub::new();
    let ana = hub.player();
    let ttl = || {
        let key = DataKey::Profile(hub.rules.clone(), ana.clone());
        hub.env.as_contract(&hub.arcade.address, || {
            hub.env.storage().persistent().get_ttl(&key)
        })
    };
    let mut renewals = 0;
    for day in TODAY..TODAY + 30 {
        hub.go_to(day, 43_200);
        hub.submit(&ana, day, 1);
        assert!(ttl() >= PROFILE_TTL - 7 * LEDGERS_PER_DAY);
        renewals += u32::from(ttl() == PROFILE_TTL);
    }
    // The first day, and then every seven.
    assert_eq!(renewals, 5);
    assert_eq!(hub.profile(&ana).streak, 30);
}

#[test]
fn a_profile_that_was_archived_comes_back_whole() {
    let hub = Hub::new();
    let ana = hub.player();
    hub.submit_with(&ana, TODAY, 900, 0b11);
    hub.go_to(TODAY + 60, 43_200);
    assert_eq!(hub.arcade.run(&hub.rules, &TODAY, &ana), None);
    let verified = hub.submit_with(&ana, TODAY + 60, 5, 0b111);
    assert_eq!((verified.streak, verified.new_badges), (1, 0b100));
    let profile = hub.profile(&ana);
    assert_eq!(
        (profile.best, profile.runs, profile.badges),
        (900, 2, 0b111)
    );
}

#[test]
fn a_run_has_a_maximum_size() {
    let hub = Hub::new();
    let long = Bytes::from_slice(&hub.env, &[1; 16_385]);
    assert_eq!(
        hub.rejection(&hub.player(), &hub.rules, TODAY, &long),
        Error::RunTooLong
    );
}
