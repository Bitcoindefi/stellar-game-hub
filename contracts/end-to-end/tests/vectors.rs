//! The compiled rules of each game against the runs of the JavaScript engine
//! that the game and the hub use. The scripts next to the vectors write them.

mod common;

use serde_json::Value;
use soroban_sdk::{Bytes, BytesN};
use verified_run::{Outcome, RulesClient};

/// A game: its runs, its compiled rules, and its errors in the order of their codes.
struct Game {
    vectors: &'static str,
    wasm: &'static str,
    errors: &'static [&'static str],
}

const GAMES: [Game; 2] = [
    Game {
        vectors: include_str!("../../vectors/2048.json"),
        wasm: "rules_2048",
        errors: &[
            "NoMoves",
            "TooManyMoves",
            "WrongLength",
            "DirtyPadding",
            "IllegalMove",
            "MoveAfterEnd",
        ],
    },
    Game {
        vectors: include_str!("../../vectors/lights-out.json"),
        wasm: "rules_lights_out",
        errors: &[
            "WrongCount",
            "WrongLength",
            "NoSuchCell",
            "AlreadySolved",
            "NotSolved",
        ],
    },
];

fn vectors(game: &Game) -> Value {
    serde_json::from_str(game.vectors).unwrap()
}

fn unhex(text: &Value) -> Vec<u8> {
    let text = text.as_str().unwrap();
    (0..text.len())
        .step_by(2)
        .map(|i| u8::from_str_radix(&text[i..i + 2], 16).unwrap())
        .collect()
}

/// Replays a vector in the compiled contract, on a ledger with the limits of
/// the network.
fn replay(game: &Game, vector: &Value) -> Result<Outcome, u32> {
    let env = common::ledger();
    let wasm = common::wasm(game.wasm);
    let rules = RulesClient::new(&env, &env.register(wasm.as_slice(), ()));
    let seed: [u8; 32] = unhex(&vector["seed"]).try_into().unwrap();
    let answer = rules.try_replay(
        &BytesN::from_array(&env, &seed),
        &Bytes::from_slice(&env, &unhex(&vector["moves"])),
        &(vector["count"].as_u64().unwrap() as u32),
    );
    match answer {
        Ok(outcome) => Ok(outcome.unwrap()),
        Err(error) => {
            let error = error.unwrap();
            assert!(
                error.is_type(soroban_sdk::xdr::ScErrorType::Contract),
                "{}: {error:?}",
                vector["name"]
            );
            Err(error.get_code())
        }
    }
}

#[test]
fn legal_runs_get_the_same_result() {
    for game in &GAMES {
        let vectors = vectors(game);
        let legal = vectors["legal"].as_array().unwrap();
        assert!(legal.len() > 25);
        for vector in legal {
            let expected = Outcome {
                score: vector["score"].as_u64().unwrap(),
                badges: vector["badges"].as_u64().unwrap() as u32,
                over: vector["over"].as_bool().unwrap(),
            };
            let name = &vector["name"];
            assert_eq!(replay(game, vector), Ok(expected), "{}: {name}", game.wasm);
        }
    }
}

#[test]
fn illegal_runs_are_rejected_for_the_same_reason() {
    for game in &GAMES {
        let vectors = vectors(game);
        let mut seen = vec![false; game.errors.len()];
        for vector in vectors["illegal"].as_array().unwrap() {
            let error = game.errors.iter().position(|code| vector["error"] == *code);
            let error = error.expect("an error that the contract does not have");
            let name = &vector["name"];
            assert_eq!(
                replay(game, vector),
                Err(error as u32 + 1),
                "{}: {name}",
                game.wasm
            );
            seen[error] = true;
        }
        assert!(
            seen.iter().all(|seen| *seen),
            "{}: some error has no vector",
            game.wasm
        );
    }
}
