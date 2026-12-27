//! Thousands of random calls against a second version of the arcade, written in
//! the plainest way: it remembers every accepted run and works everything out
//! from that list.

use super::{Hub, StdVec, TODAY};
use crate::Error;
use soroban_sdk::Address;

/// xorshift64, so that the test needs no dependency and always repeats.
struct Dice(u64);

impl Dice {
    fn below(&mut self, limit: u64) -> u64 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        self.0 % limit
    }
}

#[derive(Clone, Copy)]
struct Accepted {
    player: usize,
    day: u32,
    score: u64,
    badges: u32,
}

/// The best of each player, first come first served on a tie.
fn table(runs: &[Accepted], day: u32) -> StdVec<(usize, u64)> {
    let mut table = StdVec::<(usize, u64)>::new();
    for run in runs.iter().filter(|run| run.day == day) {
        match table.iter().position(|row| row.0 == run.player) {
            Some(row) if table[row].1 >= run.score => continue,
            Some(row) => drop(table.remove(row)),
            None => {}
        }
        table.push((run.player, run.score));
    }
    // A stable sort keeps the order of arrival between equals.
    table.sort_by_key(|row| core::cmp::Reverse(row.1));
    table.truncate(20);
    table
}

/// Days in a row with a run, counting back from the last one.
fn streak(runs: &[Accepted], player: usize) -> (u32, u32) {
    let played = |day| {
        runs.iter()
            .any(|run| run.player == player && run.day == day)
    };
    let of_player = runs.iter().filter(|run| run.player == player);
    let last_day = of_player.map(|run| run.day).max().unwrap();
    let days = (0..=last_day).rev().take_while(|day| played(*day)).count();
    (days as u32, last_day)
}

fn play(seed: u64, players: usize, calls: usize) {
    let mut dice = Dice(seed);
    let hub = Hub::new();
    let players: StdVec<Address> = (0..players).map(|_| hub.player()).collect();
    let mut runs = StdVec::<Accepted>::new();
    let (mut today, mut second) = (TODAY, 43_200);

    for _ in 0..calls {
        // Time goes by, and it lingers around midnight.
        if dice.below(12) == 0 {
            second += dice.below(30_000) as u32;
            if second >= 86_400 {
                today += 1 + (dice.below(5) / 4) as u32;
                second = dice.below(5_000) as u32;
            }
            hub.go_to(today, second);
        }
        let who = dice.below(players.len() as u64) as usize;
        let run = Accepted {
            player: who,
            day: today + 1 - dice.below(4) as u32,
            // Few different scores, so that there are ties.
            score: dice.below(40),
            badges: 1 << dice.below(6),
        };
        let moves = hub.moves(run.score, run.badges);
        let answer = hub
            .arcade
            .try_submit(&players[who], &hub.rules, &run.day, &moves, &1);

        let skipped = hub.arcade.board_seed(&hub.rules, &run.day, &players[who]);
        let expected = if run.day > today {
            Err(Error::DayInFuture)
        } else if run.day < today && !(run.day + 1 == today && second < 3_600) {
            Err(Error::DayClosed)
        } else if skipped.is_none() {
            Err(Error::DayNotOpen)
        } else {
            let mine = || runs.iter().filter(|old| old.player == who);
            let best_today = !mine().any(|old| old.day == run.day && old.score >= run.score);
            let badges = mine().fold(0, |badges, old| badges | old.badges);
            Ok((best_today, run.badges & !badges))
        };
        match (answer, expected) {
            (Ok(Ok(verified)), Ok((best_today, new_badges))) => {
                runs.push(run);
                let (streak, last_day) = streak(&runs, who);
                assert_eq!(verified.score, run.score);
                assert_eq!(verified.best_today, best_today);
                assert_eq!(verified.new_badges, new_badges);
                assert_eq!(verified.streak, streak);

                let mine = || runs.iter().filter(|old| old.player == who);
                let profile = hub.profile(&players[who]);
                assert_eq!(profile.runs as usize, mine().count());
                assert_eq!(profile.best, mine().map(|old| old.score).max().unwrap());
                assert_eq!(profile.badges, mine().fold(0, |all, old| all | old.badges));
                assert_eq!((profile.streak, profile.last_day), (streak, last_day));
            }
            (Err(Ok(error)), Err(expected)) => assert_eq!(error, expected.into()),
            (answer, expected) => panic!("{answer:?} and not {expected:?}"),
        }
        let expected: StdVec<_> = table(&runs, run.day)
            .into_iter()
            .map(|(player, score)| (players[player].clone(), score))
            .collect();
        assert_eq!(hub.table(run.day), expected);
    }
    assert!(runs.len() > calls / 5, "most calls were rejected");
}

#[test]
fn random_calls_with_few_players() {
    for seed in 1..=4 {
        play(seed, 3, 250);
    }
}

#[test]
fn random_calls_with_more_players_than_rows() {
    for seed in 5..=6 {
        play(seed, 30, 500);
    }
}
