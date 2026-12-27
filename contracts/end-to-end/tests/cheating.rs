//! Runs through both compiled contracts, the way the hub sends them: first an
//! honest one, and then every way of cheating we could think of.

mod common;

use common::{game::Game, pack, play_corner, Hub, TODAY};
use soroban_sdk::{
    testutils::{Ledger as _, MockAuth, MockAuthInvoke},
    Address, Bytes, IntoVal,
};

// Errors of `arcade`.
const DAY_NOT_OPEN: u32 = 1;
const DAY_CLOSED: u32 = 2;
const DAY_IN_FUTURE: u32 = 3;
const RUN_TOO_LONG: u32 = 4;
const RUN_REJECTED: u32 = 5;
const BROKEN_RULES: u32 = 6;

/// A hub, a player and the whole game that the player just finished.
struct Table {
    hub: Hub,
    ana: Address,
    moves: Vec<u8>,
    game: Game,
}

impl Table {
    fn new() -> Self {
        let hub = Hub::with("rules_2048");
        hub.env.mock_all_auths();
        let ana = hub.player();
        let (moves, game) = play_corner(&hub.seed(&ana), usize::MAX);
        assert!(moves.len() > 40);
        Table {
            hub,
            ana,
            moves,
            game,
        }
    }

    fn submit(&self, player: &Address, day: u32, moves: &Bytes, count: usize) -> Result<u64, u32> {
        let rules = &self.hub.rules.address;
        self.hub
            .arcade
            .try_submit(player, rules, &day, moves, &(count as u32))
            .map(|verified| verified.unwrap().score)
            .map_err(|error| error.expect("not an error of the arcade").get_code())
    }

    fn submit_moves(&self, player: &Address, moves: &[u8]) -> Result<u64, u32> {
        self.submit(player, TODAY, &self.hub.bytes(&pack(moves)), moves.len())
    }

    /// Nothing that was rejected may leave a trace.
    fn assert_untouched(&self, player: &Address) {
        let (arcade, rules) = (&self.hub.arcade, &self.hub.rules.address);
        assert_eq!(arcade.profile(rules, player), None);
        assert_eq!(arcade.run(rules, &TODAY, player), None);
        assert!(arcade
            .top(rules, &TODAY)
            .iter()
            .all(|row| row.player != *player));
    }
}

#[test]
fn an_honest_run_counts_and_anyone_can_check_it() {
    let table = Table::new();
    assert_eq!(
        table.submit_moves(&table.ana, &table.moves),
        Ok(table.game.score)
    );
    let (arcade, rules) = (&table.hub.arcade, &table.hub.rules);
    let row = arcade.top(&rules.address, &TODAY).get_unchecked(0);
    assert_eq!(
        (row.player, row.score),
        (table.ana.clone(), table.game.score)
    );

    // What is stored is enough to replay it, without asking the player.
    let run = arcade.run(&rules.address, &TODAY, &table.ana).unwrap();
    let outcome = rules.replay(&table.hub.seed(&table.ana), &run.moves, &run.count);
    assert_eq!((outcome.score, outcome.over), (run.score, true));
}

#[test]
fn a_player_can_stop_at_any_point() {
    let table = Table::new();
    let (half, game) = play_corner(&table.hub.seed(&table.ana), 30);
    assert_eq!(table.submit_moves(&table.ana, &half), Ok(game.score));
    let rules = &table.hub.rules.address;
    let run = table.hub.arcade.run(rules, &TODAY, &table.ana).unwrap();
    assert!(!run.over);
    // And send the rest of the same game later.
    assert_eq!(
        table.submit_moves(&table.ana, &table.moves),
        Ok(table.game.score)
    );
}

#[test]
fn one_move_too_many() {
    let table = Table::new();
    for direction in 0..4 {
        let mut moves = table.moves.clone();
        moves.push(direction);
        assert_eq!(table.submit_moves(&table.ana, &moves), Err(RUN_REJECTED));
    }
    table.assert_untouched(&table.ana);
}

#[test]
fn a_move_that_does_nothing() {
    let table = Table::new();
    let seed = table.hub.seed(&table.ana).to_array();
    let mut tried = 0;
    for length in 0..table.moves.len() {
        let mut game = Game::new(&seed);
        assert!(table.moves[..length].iter().all(|d| game.play(*d)));
        let Some(dead) = (0..4).find(|d| !game.clone().play(*d)) else {
            continue;
        };
        // In its place in the middle of the game, with the rest behind.
        let mut moves = table.moves.clone();
        moves.insert(length, dead);
        assert_eq!(table.submit_moves(&table.ana, &moves), Err(RUN_REJECTED));
        assert_eq!(
            table.submit_moves(&table.ana, &moves[..=length]),
            Err(RUN_REJECTED)
        );
        tried += 1;
        if tried == 10 {
            break;
        }
    }
    assert_eq!(tried, 10);
    table.assert_untouched(&table.ana);
}

#[test]
fn the_run_of_another_player() {
    let table = Table::new();
    table.submit_moves(&table.ana, &table.moves).unwrap();
    // The moves are public: they can be read from the contract.
    let (arcade, rules) = (&table.hub.arcade, &table.hub.rules.address);
    let stolen = arcade.run(rules, &TODAY, &table.ana).unwrap();
    for _ in 0..25 {
        let thief = table.hub.player();
        assert_eq!(
            table.submit(&thief, TODAY, &stolen.moves, stolen.count as usize),
            Err(RUN_REJECTED)
        );
        table.assert_untouched(&thief);
    }

    // The first moves can happen to be legal on another board. Then they are a
    // game on that board, and worth what they earn there.
    let mut legal = 0;
    for _ in 0..25 {
        let thief = table.hub.player();
        let start = &table.moves[..3];
        let mut game = Game::new(&table.hub.seed(&thief).to_array());
        let expected = if start.iter().all(|d| game.play(*d)) {
            legal += 1;
            Ok(game.score)
        } else {
            Err(RUN_REJECTED)
        };
        assert_eq!(table.submit_moves(&thief, start), expected);
    }
    assert!(legal > 0);
}

#[test]
fn another_day() {
    let table = Table::new();
    let bytes = table.hub.bytes(&pack(&table.moves));
    let submit = |day| table.submit(&table.ana, day, &bytes, table.moves.len());
    let go_to = |day: u32, second: u64| {
        let ledger = table.hub.env.ledger();
        ledger.set_timestamp(u64::from(day) * 86_400 + second);
        ledger.set_sequence_number(1_000_000 + (day - TODAY) * 17_280 + second as u32 / 5);
    };
    assert_eq!(submit(TODAY + 1), Err(DAY_IN_FUTURE));
    assert_eq!(submit(TODAY - 1), Err(DAY_CLOSED));

    // The first hour of the next day.
    go_to(TODAY + 1, 3_600);
    assert_eq!(submit(TODAY), Err(DAY_CLOSED));
    assert_eq!(submit(TODAY + 1), Err(DAY_NOT_OPEN));
    // Yesterday's game, sent as if it were today's.
    table.hub.arcade.open_day();
    assert_eq!(submit(TODAY + 1), Err(RUN_REJECTED));
    table.assert_untouched(&table.ana);

    go_to(TODAY + 1, 3_599);
    assert_eq!(submit(TODAY), Ok(table.game.score));
}

#[test]
fn garbage_in_the_encoding() {
    let table = Table::new();
    let ana = &table.ana;
    // A length that leaves unused bits in the last byte.
    let count = table.moves.len() / 4 * 4 - 3;
    let clean = pack(&table.moves[..count]);
    let submit = |bytes: &[u8], count| table.submit(ana, TODAY, &table.hub.bytes(bytes), count);

    for bit in 2..8 {
        let mut dirty = clean.clone();
        *dirty.last_mut().unwrap() |= 1 << bit;
        assert_eq!(submit(&dirty, count), Err(RUN_REJECTED), "bit {bit}");
    }
    let mut longer = clean.clone();
    longer.push(0);
    assert_eq!(submit(&longer, count), Err(RUN_REJECTED));
    assert_eq!(submit(&clean[1..], count), Err(RUN_REJECTED));
    assert_eq!(submit(&[], count), Err(RUN_REJECTED));
    assert_eq!(submit(&[], 0), Err(RUN_REJECTED));
    assert_eq!(submit(&clean, 0), Err(RUN_REJECTED));
    assert_eq!(submit(&clean, count + 4), Err(RUN_REJECTED));
    assert_eq!(submit(&clean, u32::MAX as usize), Err(RUN_REJECTED));
    assert_eq!(submit(&[0; 2_001], 8_001), Err(RUN_REJECTED));
    assert_eq!(submit(&[0; 16_384], 65_536), Err(RUN_REJECTED));
    assert_eq!(submit(&[0; 16_385], 65_540), Err(RUN_TOO_LONG));
    table.assert_untouched(ana);

    assert!(submit(&clean, count).is_ok());
}

#[test]
fn a_player_who_did_not_sign() {
    let table = Table::new();
    let (hub, ana) = (&table.hub, &table.ana);
    let bytes = hub.bytes(&pack(&table.moves));
    let count = table.moves.len() as u32;
    let submit_signed_by = |signer: &Address| {
        let args = (ana, &hub.rules.address, TODAY, &bytes, count).into_val(&hub.env);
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
            .try_submit(ana, &hub.rules.address, &TODAY, &bytes, &count)
            .is_ok()
    };
    assert!(!submit_signed_by(&hub.player()));
    table.assert_untouched(ana);
    // The same run, signed.
    assert!(submit_signed_by(ana));
}

#[test]
fn rules_that_are_not_rules() {
    let table = Table::new();
    let (hub, ana) = (&table.hub, &table.ana);
    let bytes = hub.bytes(&pack(&table.moves));
    // An address without a contract, and the arcade itself.
    for rules in [&hub.player(), &hub.arcade.address] {
        let answer = hub.arcade.try_submit(ana, rules, &TODAY, &bytes, &1);
        assert_eq!(answer.unwrap_err().unwrap().get_code(), BROKEN_RULES);
    }
}

/// The compiled contract against the rules compiled for this machine, on runs
/// with one move changed at random.
#[test]
fn a_changed_run_is_worth_exactly_what_it_plays() {
    let table = Table::new();
    let mut dice: u64 = 20_481;
    let mut roll = |limit: usize| {
        dice ^= dice << 13;
        dice ^= dice >> 7;
        dice ^= dice << 17;
        (dice % limit as u64) as usize
    };
    let mut accepted = 0;
    for _ in 0..150 {
        let player = table.hub.player();
        let seed = table.hub.seed(&player);
        let (mut moves, _) = play_corner(&seed, 1 + roll(60));
        let changed = roll(moves.len());
        moves[changed] = roll(4) as u8;

        let mut game = Game::new(&seed.to_array());
        let expected = if moves.iter().all(|d| game.play(*d)) {
            accepted += 1;
            Ok(game.score)
        } else {
            Err(RUN_REJECTED)
        };
        assert_eq!(table.submit_moves(&player, &moves), expected);
    }
    assert!((10..140).contains(&accepted), "{accepted} of 150");
}
