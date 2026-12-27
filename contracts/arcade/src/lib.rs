//! Daily tables of verified runs, for any game that has a rules contract.
//!
//! `arcade` hands out one board per player and day, asks the rules contract to
//! play the run again, and records what that contract says it was worth.
//!
//! There is no administrator, no registry of games and no upgrade. Everything
//! is stored under the address of the rules contract, and that address takes
//! part in the board seed, so a broken or hostile rules contract can only spoil
//! its own table. This contract holds no assets and has no special power over
//! any other, so being called by it gains nothing.

#![no_std]

#[cfg(test)]
mod test;

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contractmeta, contracttype,
    panic_with_error, xdr::ScErrorType, xdr::ToXdr, Address, Bytes, BytesN, Env, Vec,
};
use verified_run::{ArcadeInterface, Outcome, Profile, Row, RulesClient, Run, Verified};

contractmeta!(
    key = "Description",
    val = "Daily tables of verified runs: the score comes from replaying the game"
);

const SECONDS_PER_DAY: u64 = 86_400;
/// How long the previous day still takes runs, so that a game that started
/// before midnight can finish.
const GRACE_SECONDS: u64 = 3_600;
/// Rows in the table of a day.
const TOP_SIZE: u32 = 20;
/// The longest run a game can send, in bytes. The best run of every player and
/// day is stored, and this is what keeps it far from the 64 KB an entry can
/// have. 2048 needs 2,000 at most.
const MAX_MOVES_BYTES: u32 = 16_384;

// How long the data lives, in ledgers. At about 5 seconds each, a day has
// 17,280.
//
// - Tables and runs are temporary: 30 days to look at them and watch them
//   again, and then the network deletes them for good. That is the cheap kind
//   of storage, and it stops the contract from growing without end.
// - The seed of a day outlives the runs played with it, because without the
//   seed they cannot be replayed. The last run of a day can arrive 25 hours
//   after the seed was drawn.
// - Profiles are persistent, because badges have no expiry date. After 120 days
//   without playing the entry is archived, not deleted: the next run brings it
//   back.
// - The contract itself, instance and code, stays alive 30 days after the last
//   call. The first call of each day pays for the day that went by, so no
//   player is left with a big bill.
const LEDGERS_PER_DAY: u32 = 17_280;
const RUN_TTL: u32 = 30 * LEDGERS_PER_DAY;
const SEED_TTL: u32 = RUN_TTL + 2 * LEDGERS_PER_DAY;
const PROFILE_TTL: u32 = 120 * LEDGERS_PER_DAY;
const CONTRACT_TTL: u32 = 30 * LEDGERS_PER_DAY;

/// Why a run was not recorded.
#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    /// Nobody drew the seed of that day: call `open_day` first.
    DayNotOpen = 1,
    /// The day is over, and so is the first hour of the next one.
    DayClosed = 2,
    /// The day has not started yet.
    DayInFuture = 3,
    /// `moves` is longer than 16,384 bytes.
    RunTooLong = 4,
    /// The rules contract says that the run is not legal.
    RunRejected = 5,
    /// The rules contract does not exist, crashed or did not answer with an
    /// `Outcome`.
    BrokenRules = 6,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    /// Day to `BytesN<32>`, temporary.
    Seed(u32),
    /// Rules and day to `Vec<Row>`, temporary.
    Top(Address, u32),
    /// Rules, day and player to `Run`, temporary.
    Run(Address, u32, Address),
    /// Rules and player to `Record`, persistent.
    Profile(Address, Address),
}

/// A profile as it is stored.
#[contracttype]
#[derive(Clone)]
struct Record {
    profile: Profile,
    /// The streak that ended two days before `last_day`, or 0. If a run for the
    /// day in between arrives late, in the first hour of the next one, the two
    /// streaks are really one.
    streak_before_gap: u32,
}

/// Published once per accepted run, with the topics `verified`, rules and
/// player.
#[contractevent(topics = ["verified"])]
pub struct RunVerified {
    #[topic]
    pub rules: Address,
    #[topic]
    pub player: Address,
    pub day: u32,
    pub score: u64,
}

#[contract]
pub struct Arcade;

#[contractimpl]
impl ArcadeInterface for Arcade {
    /// Draws the seed of the day the first time, and returns it after that.
    /// The seed seen in a simulation of the first call is not the final one.
    fn open_day(env: Env) -> BytesN<32> {
        extend_contract(&env);
        let key = DataKey::Seed(Self::day(env.clone()));
        let days = env.storage().temporary();
        if let Some(seed) = days.get(&key) {
            return seed;
        }
        let mut bytes = [0u8; 32];
        env.prng().fill(&mut bytes);
        let seed = BytesN::from_array(&env, &bytes);
        days.set(&key, &seed);
        days.extend_ttl(&key, SEED_TTL, SEED_TTL);
        seed
    }

    /// The current day: ledger time in seconds divided by 86,400, in UTC.
    fn day(env: Env) -> u32 {
        (env.ledger().timestamp() / SECONDS_PER_DAY) as u32
    }

    /// The seed of a player's board on a day, or nothing if the day was never
    /// opened: sha256(day seed || XDR(rules) || XDR(player)).
    fn board_seed(env: Env, rules: Address, day: u32, player: Address) -> Option<BytesN<32>> {
        let day_seed: BytesN<32> = env.storage().temporary().get(&DataKey::Seed(day))?;
        let mut preimage = Bytes::from(day_seed);
        preimage.append(&rules.to_xdr(&env));
        preimage.append(&player.to_xdr(&env));
        Some(env.crypto().sha256(&preimage).to_bytes())
    }

    /// Replays a run and records its result. Needs the player's signature, and
    /// takes the current day, plus the previous one during its first hour.
    fn submit(
        env: Env,
        player: Address,
        rules: Address,
        day: u32,
        moves: Bytes,
        count: u32,
    ) -> Verified {
        player.require_auth();
        require_day_takes_runs(&env, day);
        if moves.len() > MAX_MOVES_BYTES {
            panic_with_error!(&env, Error::RunTooLong);
        }
        let Some(seed) = Self::board_seed(env.clone(), rules.clone(), day, player.clone()) else {
            panic_with_error!(&env, Error::DayNotOpen);
        };

        // The only call to code this contract does not control. It happens before
        // any result is read or written, and the network does not let the rules
        // contract call back in here.
        let outcome = replay(&env, &rules, &seed, &moves, count);

        let score = outcome.score;
        let run = Run {
            score,
            count,
            moves,
            over: outcome.over,
        };
        let best_today = record_run(&env, &rules, day, &player, run);
        let (streak, new_badges) = record_profile(&env, &rules, day, &player, &outcome);
        extend_contract(&env);
        RunVerified {
            rules,
            player,
            day,
            score,
        }
        .publish(&env);
        Verified {
            score,
            best_today,
            streak,
            new_badges,
        }
    }

    /// The best players of a day, highest score first. On a tie, whoever got
    /// there first stays above.
    fn top(env: Env, rules: Address, day: u32) -> Vec<Row> {
        env.storage()
            .temporary()
            .get(&DataKey::Top(rules, day))
            .unwrap_or_else(|| Vec::new(&env))
    }

    /// The best run of a player on a day, moves included.
    fn run(env: Env, rules: Address, day: u32, player: Address) -> Option<Run> {
        env.storage()
            .temporary()
            .get(&DataKey::Run(rules, day, player))
    }

    /// The history of a player in a game. The streak is the one of `last_day`.
    fn profile(env: Env, rules: Address, player: Address) -> Option<Profile> {
        env.storage()
            .persistent()
            .get(&DataKey::Profile(rules, player))
            .map(|record: Record| record.profile)
    }
}

fn extend_contract(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(CONTRACT_TTL - LEDGERS_PER_DAY, CONTRACT_TTL);
}

fn require_day_takes_runs(env: &Env, day: u32) {
    let today = Arcade::day(env.clone());
    if day > today {
        panic_with_error!(env, Error::DayInFuture);
    }
    let in_grace = env.ledger().timestamp() % SECONDS_PER_DAY < GRACE_SECONDS;
    let is_yesterday = today - day == 1;
    if day != today && !(is_yesterday && in_grace) {
        panic_with_error!(env, Error::DayClosed);
    }
}

fn replay(env: &Env, rules: &Address, seed: &BytesN<32>, moves: &Bytes, count: u32) -> Outcome {
    match RulesClient::new(env, rules).try_replay(seed, moves, &count) {
        Ok(Ok(outcome)) => outcome,
        // The code of the game's own error stays in the diagnostics of the
        // failed transaction.
        Err(Ok(error)) if error.is_type(ScErrorType::Contract) => {
            panic_with_error!(env, Error::RunRejected)
        }
        _ => panic_with_error!(env, Error::BrokenRules),
    }
}

/// Keeps the run if it is the player's best of the day, and places it in the
/// table. Returns whether it was.
fn record_run(env: &Env, rules: &Address, day: u32, player: &Address, run: Run) -> bool {
    let days = env.storage().temporary();
    let run_key = DataKey::Run(rules.clone(), day, player.clone());
    let previous: Option<Run> = days.get(&run_key);
    if previous.is_some_and(|previous| previous.score >= run.score) {
        return false;
    }
    days.set(&run_key, &run);
    days.extend_ttl(&run_key, RUN_TTL, RUN_TTL);

    let top_key = DataKey::Top(rules.clone(), day);
    let mut top: Vec<Row> = days.get(&top_key).unwrap_or_else(|| Vec::new(env));
    // A player has one row: the old one goes before the new one comes in.
    if let Some(old) = top.iter().position(|row| row.player == *player) {
        top.remove(old as u32);
    }
    // Only a strictly lower score gives up its place, so ties go below.
    let place = top
        .iter()
        .position(|row| row.score < run.score)
        .map_or(top.len(), |place| place as u32);
    if place < TOP_SIZE {
        top.insert(
            place,
            Row {
                player: player.clone(),
                score: run.score,
                count: run.count,
            },
        );
        if top.len() > TOP_SIZE {
            top.pop_back();
        }
        days.set(&top_key, &top);
        days.extend_ttl(&top_key, RUN_TTL, RUN_TTL);
    }
    true
}

/// Adds the run to the player's history. Returns the streak and the badges that
/// are new.
fn record_profile(
    env: &Env,
    rules: &Address,
    day: u32,
    player: &Address,
    outcome: &Outcome,
) -> (u32, u32) {
    let profiles = env.storage().persistent();
    let key = DataKey::Profile(rules.clone(), player.clone());
    let mut record = profiles.get(&key).unwrap_or(Record {
        profile: Profile {
            best: 0,
            runs: 0,
            streak: 0,
            last_day: day,
            badges: 0,
        },
        streak_before_gap: 0,
    });
    advance_streak(&mut record, day);
    let profile = &mut record.profile;
    let new_badges = outcome.badges & !profile.badges;
    profile.badges |= outcome.badges;
    profile.best = profile.best.max(outcome.score);
    profile.runs = profile.runs.saturating_add(1);
    let streak = profile.streak;

    profiles.set(&key, &record);
    profiles.extend_ttl(&key, PROFILE_TTL - LEDGERS_PER_DAY, PROFILE_TTL);
    (streak, new_badges)
}

fn advance_streak(record: &mut Record, day: u32) {
    let Record {
        profile,
        streak_before_gap,
    } = record;
    if profile.streak == 0 {
        // The first run ever.
        profile.streak = 1;
        profile.last_day = day;
    } else if day > profile.last_day {
        match day - profile.last_day {
            1 => profile.streak = profile.streak.saturating_add(1),
            distance => {
                *streak_before_gap = if distance == 2 { profile.streak } else { 0 };
                profile.streak = 1;
            }
        }
        profile.last_day = day;
    } else if day < profile.last_day && profile.streak == 1 {
        // A run for yesterday, sent after one for today. Yesterday had none, or
        // the streak would be longer, so it joins today with whatever came
        // before it.
        profile.streak = streak_before_gap.saturating_add(2);
    }
}
