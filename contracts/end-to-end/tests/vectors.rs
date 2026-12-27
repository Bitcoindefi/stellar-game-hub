//! The compiled `rules-2048` against the runs of the JavaScript engine that the
//! game and the hub use. `contracts/vectors/generate.mjs` writes the file.

mod common;

use serde_json::Value;
use soroban_sdk::{Bytes, BytesN};
use verified_run::{Outcome, RulesClient};

fn vectors() -> Value {
    serde_json::from_str(include_str!("../../vectors/2048.json")).unwrap()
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
fn replay(vector: &Value) -> Result<Outcome, u32> {
    let env = common::ledger();
    let wasm = common::wasm("rules_2048");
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
    let vectors = vectors();
    let legal = vectors["legal"].as_array().unwrap();
    assert!(legal.len() > 25);
    for vector in legal {
        let expected = Outcome {
            score: vector["score"].as_u64().unwrap(),
            badges: vector["badges"].as_u64().unwrap() as u32,
            over: vector["over"].as_bool().unwrap(),
        };
        assert_eq!(replay(vector), Ok(expected), "{}", vector["name"]);
    }
}

#[test]
fn illegal_runs_are_rejected_for_the_same_reason() {
    let codes = [
        "NoMoves",
        "TooManyMoves",
        "WrongLength",
        "DirtyPadding",
        "IllegalMove",
        "MoveAfterEnd",
    ];
    let vectors = vectors();
    let mut seen = [false; 6];
    for vector in vectors["illegal"].as_array().unwrap() {
        let error = codes.iter().position(|code| vector["error"] == *code);
        let error = error.expect("an error that the contract does not have");
        assert_eq!(replay(vector), Err(error as u32 + 1), "{}", vector["name"]);
        seen[error] = true;
    }
    assert_eq!(seen, [true; 6], "some error has no vector");
}
