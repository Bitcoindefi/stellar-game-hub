//! What a run costs whoever sends it, and what the money goes to. Almost all of
//! it is rent: the network charges for storing something according to its size
//! and for how long. To see the numbers:
//!
//!     cargo test -p end-to-end --test fee -- --nocapture

mod common;

use common::{pack, play_corner, play_long, Hub, TODAY};
use soroban_env_host::{
    budget::Budget,
    e2e_invoke::entry_size_for_rent,
    fees::{
        compute_rent_fee, compute_transaction_resource_fee, FeeConfiguration,
        LedgerEntryRentChange, RentFeeConfiguration, TransactionResources,
    },
};
use soroban_sdk::{
    testutils::Ledger as _,
    xdr::{
        ContractDataDurability, LedgerEntry, LedgerEntryData, LedgerKey, Limits, ScVal, WriteXdr,
    },
    Address,
};
use std::collections::BTreeMap;

struct Prices {
    fees: FeeConfiguration,
    /// For a KB. It follows the size of the whole state of the network.
    rent: i64,
}

/// Read from the network on 27 December 2026, with `stellar network settings
/// --network testnet --internal`. Rent was at its minimum.
const TESTNET: Prices = Prices {
    fees: FeeConfiguration {
        fee_per_instruction_increment: 3,
        fee_per_disk_read_entry: 781,
        fee_per_write_entry: 1_250,
        fee_per_disk_read_1kb: 223,
        fee_per_write_1kb: 437,
        fee_per_historical_1kb: 2_029,
        fee_per_contract_event_1kb: 2_500,
        fee_per_transaction_size_1kb: 203,
    },
    rent: 1_000,
};

/// The prices of mainnet on 10 July 2026 that `soroban-sdk` 28.0.0 uses for its
/// own estimates. It says that the rent is higher than the real one on purpose,
/// so this is a ceiling and not what a run would cost there.
const MAINNET_CEILING: Prices = Prices {
    fees: FeeConfiguration {
        fee_per_instruction_increment: 7,
        fee_per_disk_read_entry: 1_563,
        fee_per_write_entry: 2_500,
        fee_per_disk_read_1kb: 447,
        fee_per_write_1kb: 875,
        fee_per_historical_1kb: 4_059,
        fee_per_contract_event_1kb: 5_000,
        fee_per_transaction_size_1kb: 406,
    },
    rent: 12_000,
};

const LEDGERS_PER_DAY: u32 = 17_280;
const STROOPS_PER_XLM: f64 = 10_000_000.0;

/// An entry of the ledger, as far as its rent is concerned.
struct Stored {
    /// The name of the key in `arcade`, or "Contracts" for instances and code.
    part: String,
    persistent: bool,
    code: bool,
    size: u32,
    live_until: u32,
}

impl Stored {
    fn new(entry: &LedgerEntry, live_until: u32) -> Self {
        let size = entry.to_xdr(Limits::none()).unwrap().len() as u32;
        let (part, persistent) = match &entry.data {
            LedgerEntryData::ContractData(data) => (
                match &data.key {
                    ScVal::Vec(Some(key)) => match &key[0] {
                        ScVal::Symbol(name) => name.to_string(),
                        key => panic!("unknown key: {key:?}"),
                    },
                    _ => "Contracts".into(),
                },
                data.durability == ContractDataDurability::Persistent,
            ),
            _ => ("Contracts".into(), true),
        };
        Stored {
            part,
            persistent,
            code: matches!(entry.data, LedgerEntryData::ContractCode(_)),
            // Code pays for the memory it takes once it is loaded.
            size: entry_size_for_rent(&Budget::default(), entry, size).unwrap(),
            live_until,
        }
    }
}

/// Everything that has an expiry date, by key.
fn stored(hub: &Hub) -> BTreeMap<Vec<u8>, Stored> {
    let snapshot = hub.env.to_ledger_snapshot();
    let entries = snapshot.ledger_entries.iter();
    entries
        // The simulated signatures of the tests leave a mark that lasts for
        // months. A wallet leaves none, and a passkey one of a few minutes.
        .filter(|(key, _)| match &**key {
            LedgerKey::ContractData(data) => !matches!(data.key, ScVal::LedgerKeyNonce(_)),
            _ => true,
        })
        .filter_map(|(key, (entry, live_until))| {
            let key = key.to_xdr(Limits::none()).unwrap();
            Some((key, Stored::new(entry, (*live_until)?)))
        })
        .collect()
}

/// A transaction that was sent, with what is needed to put a price on it.
struct Sent {
    ledger: u32,
    before: BTreeMap<Vec<u8>, Stored>,
    after: BTreeMap<Vec<u8>, Stored>,
    resources: TransactionResources,
}

impl Sent {
    fn new(hub: &Hub, moves: usize, call: impl FnOnce()) -> Self {
        let before = stored(hub);
        call();
        let used = hub.env.cost_estimate().resources();
        Sent {
            ledger: hub.env.ledger().sequence(),
            before,
            after: stored(hub),
            resources: TransactionResources {
                instructions: used.instructions as u32,
                disk_read_entries: used.disk_read_entries,
                write_entries: used.write_entries,
                disk_read_bytes: used.disk_read_bytes,
                write_bytes: used.write_bytes,
                contract_events_size_bytes: used.contract_events_size_bytes,
                // The moves travel twice, in the call and in its authorization,
                // and 2,000 bytes are enough for the rest.
                transaction_size_bytes: 2_000 + 2 * moves.div_ceil(4) as u32,
            },
        }
    }

    /// The fee in XLM: the rent of each part, and the rest.
    fn parts(&self, prices: &Prices) -> BTreeMap<String, f64> {
        let config = RentFeeConfiguration {
            fee_per_write_1kb: prices.fees.fee_per_write_1kb,
            fee_per_rent_1kb: prices.rent,
            fee_per_write_entry: prices.fees.fee_per_write_entry,
            persistent_rent_rate_denominator: 1_215,
            temporary_rent_rate_denominator: 2_430,
        };
        let mut parts = BTreeMap::<String, f64>::new();
        for (key, new) in &self.after {
            let old = self.before.get(key);
            let change = LedgerEntryRentChange {
                is_persistent: new.persistent,
                is_code_entry: new.code,
                old_size_bytes: old.map_or(0, |old| old.size),
                new_size_bytes: new.size,
                old_live_until_ledger: old.map_or(0, |old| old.live_until),
                new_live_until_ledger: new.live_until,
            };
            let rent = compute_rent_fee(&[change], &config, self.ledger);
            if rent > 0 {
                *parts.entry(new.part.clone()).or_default() += rent as f64 / STROOPS_PER_XLM;
            }
        }
        let (fixed, refundable) = compute_transaction_resource_fee(&self.resources, &prices.fees);
        parts.insert(
            "Other".into(),
            (fixed + refundable) as f64 / STROOPS_PER_XLM,
        );
        parts
    }

    fn total(&self, prices: &Prices) -> f64 {
        self.parts(prices).values().sum()
    }

    fn part(&self, name: &str) -> f64 {
        self.parts(&TESTNET).get(name).copied().unwrap_or(0.0)
    }
}

fn go_to(hub: &Hub, day: u32, second: u32) {
    hub.env.ledger().with_mut(|ledger| {
        ledger.timestamp = u64::from(day) * 86_400 + u64::from(second);
        ledger.sequence_number = 2_000_000 + (day - TODAY) * LEDGERS_PER_DAY + second / 5;
    });
}

fn submit(hub: &Hub, player: &Address, day: u32, moves: &[u8]) -> Sent {
    let (bytes, count) = (hub.bytes(&pack(moves)), moves.len() as u32);
    let rules = &hub.rules.address;
    Sent::new(hub, moves.len(), || {
        hub.arcade.submit(player, rules, &day, &bytes, &count);
    })
}

/// What `scripts/deploy-testnet.sh` does: 90 days, paid by whoever deploys.
fn pay_for_the_contracts(hub: &Hub) {
    for contract in [&hub.arcade.address, &hub.rules.address] {
        let days = 90 * LEDGERS_PER_DAY;
        hub.env.as_contract(contract, || {
            hub.env.storage().instance().extend_ttl(days, days);
        });
    }
}

#[test]
fn what_a_run_costs() {
    let hub = Hub::with("rules_2048");
    hub.env.mock_all_auths();
    pay_for_the_contracts(&hub);

    let names = [
        "New player, first run of the day",
        "New player, the table already has others",
        "Known player, first run of the day",
        "Better run on the same day, twice as long",
        "Run that is not better",
    ];
    // Two days for each length, so that every table starts empty.
    let measure = |moves: usize, day: u32| {
        go_to(&hub, day, 40_000);
        hub.open_day();
        let (ana, long) = play_long(&hub, day, moves);
        let first_of_all = submit(&hub, &ana, day, &long);
        let (beto, long) = play_long(&hub, day, moves);
        let first = submit(&hub, &beto, day, &long);
        let (caro, long) = play_long(&hub, day, moves);
        submit(&hub, &caro, day, &long[..moves / 2]);
        go_to(&hub, day, 80_000);
        let better = submit(&hub, &caro, day, &long);
        let same = submit(&hub, &caro, day, &long);

        // In the first hour of the next day, yesterday's run still counts.
        go_to(&hub, day + 1, 60);
        hub.open_day();
        let (dora, long) = play_long(&hub, day + 1, moves);
        let yesterday = hub.arcade.board_seed(&hub.rules.address, &day, &dora);
        let (short, _) = play_corner(&yesterday.unwrap(), 20);
        submit(&hub, &dora, day, &short);
        let known = submit(&hub, &dora, day + 1, &long);
        [first_of_all, first, known, better, same]
    };
    let (usual, longest) = (measure(1_000, TODAY + 1), measure(8_000, TODAY + 3));

    println!("XLM | testnet, 1,000 moves | testnet, 8,000 | mainnet ceiling, 1,000 | 8,000");
    for (i, name) in names.iter().enumerate() {
        println!(
            "| {name} | {:.3} | {:.3} | {:.3} | {:.3} |",
            usual[i].total(&TESTNET),
            longest[i].total(&TESTNET),
            usual[i].total(&MAINNET_CEILING),
            longest[i].total(&MAINNET_CEILING),
        );
    }
    println!("\nWhere it goes, on testnet:\n");
    for (i, name) in names.iter().enumerate() {
        println!("{name}: {:.4?}", usual[i].parts(&TESTNET));
        println!("    longest: {:.4?}", longest[i].parts(&TESTNET));
    }

    // The limits, in XLM and at testnet prices.
    let limits = [
        (0.030, 0.070),
        (0.030, 0.070),
        (0.020, 0.060),
        (0.015, 0.035),
    ];
    for (i, (limit, limit_longest)) in limits.into_iter().chain([(0.002, 0.005)]).enumerate() {
        let (cost, cost_longest) = (usual[i].total(&TESTNET), longest[i].total(&TESTNET));
        assert!(cost < limit, "{}: {cost}", names[i]);
        assert!(cost_longest < limit_longest, "{}: {cost_longest}", names[i]);
    }
    for run in usual.iter().chain(&longest) {
        assert_eq!(
            run.part("Contracts"),
            0.0,
            "a player paid for the contracts"
        );
    }
}

/// Once the time that the deployer bought is over, each day pays for itself.
#[test]
fn what_keeping_the_contracts_alive_costs() {
    let hub = Hub::with("rules_2048");
    hub.env.mock_all_auths();
    let short_run = |player: &Address, day: u32| {
        let seed = hub.arcade.board_seed(&hub.rules.address, &day, player);
        let (moves, _) = play_corner(&seed.unwrap(), 20);
        submit(&hub, player, day, &moves)
    };
    let ana = hub.player();
    for day in TODAY + 1..TODAY + 3 {
        go_to(&hub, day, 43_200);
        hub.open_day();
        short_run(&ana, day);
    }
    let day = TODAY + 3;
    go_to(&hub, day, 43_200);
    let opening = Sent::new(&hub, 0, || hub.arcade.open_day());
    go_to(&hub, day, 43_300);
    let (first, second) = (short_run(&ana, day), short_run(&hub.player(), day));

    println!("Opening a day: {:.4?}", opening.parts(&TESTNET));
    println!("First run of a day: {:.4?}", first.parts(&TESTNET));
    assert!(opening.total(&TESTNET) < 0.090);
    assert!(first.part("Contracts") < 0.050);
    assert_eq!(second.part("Contracts"), 0.0);

    // A profile gets more time once a week.
    go_to(&hub, day + 5, 43_200);
    hub.open_day();
    let renewal = short_run(&ana, day + 5).part("Profile");
    println!("Renewing a profile: {renewal:.4}");
    assert!(renewal > 0.0 && renewal < 0.004);
}
