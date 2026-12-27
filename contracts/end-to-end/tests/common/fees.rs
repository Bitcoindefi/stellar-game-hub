//! What a transaction costs, and what the money goes to. Almost all of it is
//! rent: the network charges for storing something according to its size and for
//! how long.

use soroban_env_host::{
    budget::Budget,
    e2e_invoke::entry_size_for_rent,
    fees::{
        compute_rent_fee, compute_transaction_resource_fee, FeeConfiguration,
        LedgerEntryRentChange, RentFeeConfiguration, TransactionResources,
    },
};
use soroban_sdk::{
    xdr::{
        ContractDataDurability, LedgerEntry, LedgerEntryData, LedgerKey, Limits, ScVal, WriteXdr,
    },
    Env,
};
use std::collections::BTreeMap;

pub struct Prices {
    fees: FeeConfiguration,
    /// For a KB. It follows the size of the whole state of the network.
    rent: i64,
}

/// Read from the network on 27 December 2026, with `stellar network settings
/// --network testnet --internal`. Rent was at its minimum.
pub const TESTNET: Prices = Prices {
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
pub const MAINNET_CEILING: Prices = Prices {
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

const STROOPS_PER_XLM: f64 = 10_000_000.0;

/// An entry of the ledger, as far as its rent is concerned.
struct Stored {
    /// The name of the key in its contract, or "Contracts" for instances and code.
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
fn stored(env: &Env) -> BTreeMap<Vec<u8>, Stored> {
    let snapshot = env.to_ledger_snapshot();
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
pub struct Sent {
    ledger: u32,
    before: BTreeMap<Vec<u8>, Stored>,
    after: BTreeMap<Vec<u8>, Stored>,
    resources: TransactionResources,
}

impl Sent {
    /// Sends a transaction, with `payload` bytes on top of what any of them has.
    pub fn new(env: &Env, payload: u32, call: impl FnOnce()) -> Self {
        let before = stored(env);
        call();
        let used = env.cost_estimate().resources();
        Sent {
            ledger: env.ledger().sequence(),
            before,
            after: stored(env),
            resources: TransactionResources {
                instructions: used.instructions as u32,
                disk_read_entries: used.disk_read_entries,
                write_entries: used.write_entries,
                disk_read_bytes: used.disk_read_bytes,
                write_bytes: used.write_bytes,
                contract_events_size_bytes: used.contract_events_size_bytes,
                transaction_size_bytes: 2_000 + payload,
            },
        }
    }

    /// The fee in XLM: the rent of each part, and the rest.
    pub fn parts(&self, prices: &Prices) -> BTreeMap<String, f64> {
        let config = RentFeeConfiguration {
            fee_per_write_1kb: prices.fees.fee_per_write_1kb,
            fee_per_rent_1kb: prices.rent,
            fee_per_write_entry: prices.fees.fee_per_write_entry,
            persistent_rent_rate_denominator: 1_215,
            temporary_rent_rate_denominator: 2_430,
        };
        let mut parts = BTreeMap::<String, f64>::new();
        // What is still archived was not touched.
        let live = |entry: &&Stored| entry.live_until >= self.ledger;
        for (key, new) in self.after.iter().filter(|(_, new)| live(new)) {
            // An entry that was archived is brought back, and pays like a new one.
            let old = self.before.get(key).filter(live);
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

    pub fn total(&self, prices: &Prices) -> f64 {
        self.parts(prices).values().sum()
    }

    pub fn part(&self, name: &str) -> f64 {
        self.parts(&TESTNET).get(name).copied().unwrap_or(0.0)
    }
}
