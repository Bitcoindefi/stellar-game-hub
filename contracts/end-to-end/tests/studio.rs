//! The compiled `studio`: that it does what its tests say, what it costs to
//! publish a game, and how long it lasts. To see the numbers:
//!
//!     cargo test -p end-to-end --test studio -- --nocapture

mod common;
#[path = "../../studio/src/interface.rs"]
mod interface;

use common::{
    fees::{Sent, MAINNET_CEILING, TESTNET},
    LEDGERS_PER_DAY, TX_INSTRUCTIONS,
};
use interface::StudioClient;
use soroban_sdk::{
    testutils::{Address as _, Deployer as _, Ledger as _},
    Address, BytesN, Env, String,
};

const NOT_YOUR_SLUG: u32 = 2;

struct Hub {
    env: Env,
    studio: StudioClient<'static>,
}

impl Hub {
    fn new() -> Self {
        let env = common::ledger();
        env.mock_all_auths();
        let studio = env.register(common::wasm("studio").as_slice(), ());
        Hub {
            studio: StudioClient::new(&env, &studio),
            env,
        }
    }

    fn author(&self) -> Address {
        Address::generate(&self.env)
    }

    fn hash(&self, byte: u8) -> BytesN<32> {
        BytesN::from_array(&self.env, &[byte; 32])
    }

    fn publish(&self, author: &Address, slug: &str, build: u8) -> Sent {
        let slug = String::from_str(&self.env, slug);
        // The arguments travel twice, in the call and in its authorization.
        Sent::new(&self.env, 2 * 200, || {
            self.studio
                .publish(author, &slug, &self.hash(build), &self.hash(build));
        })
    }

    fn retire(&self, author: &Address, slug: &str) -> Sent {
        let slug = String::from_str(&self.env, slug);
        Sent::new(&self.env, 2 * 100, || self.studio.retire(author, &slug))
    }

    fn wait(&self, days: u32) {
        let ledger = self.env.ledger();
        ledger.set_sequence_number(ledger.sequence() + days * LEDGERS_PER_DAY);
    }

    /// What `scripts/deploy-testnet.sh` does: 90 days, paid by whoever deploys.
    fn pay_for_the_contract(&self) {
        let days = 90 * LEDGERS_PER_DAY;
        self.env.as_contract(&self.studio.address, || {
            self.env.storage().instance().extend_ttl(days, days);
        });
    }
}

/// The longest slug there can be, which is the most expensive one.
const SLUG: &str = "a-name-as-long-as-a-slug-can-possibly-be";

#[test]
fn what_publishing_costs() {
    let hub = Hub::new();
    hub.pay_for_the_contract();
    let (ana, beto) = (hub.author(), hub.author());
    let first = hub.publish(&ana, SLUG, 1);
    hub.wait(1);
    let version = hub.publish(&ana, SLUG, 2);
    for i in 0..50 {
        hub.publish(&ana, &format!("another-game-with-a-long-name-{i}"), 1);
    }
    let another = hub.publish(&ana, "one-more-game-with-a-name-just-as-long-1", 1);
    let retire = hub.retire(&ana, SLUG);
    hub.wait(40);
    let archived = hub.publish(&ana, SLUG, 3);

    println!("XLM | testnet | mainnet ceiling | parts, on testnet");
    let rows = [
        ("First game of an author", first, 0.020),
        ("Another game of the same author", another, 0.018),
        ("New version", version, 0.002),
        ("Retire", retire, 0.002),
        ("New version, 40 days later", archived, 0.016),
    ];
    for (name, sent, limit) in &rows {
        let cost = sent.total(&TESTNET);
        println!(
            "| {name} | {cost:.3} | {:.3} | {:.4?}",
            sent.total(&MAINNET_CEILING),
            sent.parts(&TESTNET)
        );
        assert!(cost < *limit, "{name}: {cost}");
        assert_eq!(sent.part("Contracts"), 0.0, "{name}");
    }

    // A full page is the most expensive thing to read. It is only simulated, but
    // it still has to fit in a transaction.
    let page = hub.studio.releases_of(&ana, &10, &20);
    assert_eq!(page.len(), 20);
    let used = hub.env.cost_estimate().resources();
    println!("a page of 20: {} instructions", used.instructions);
    assert!(used.instructions < TX_INSTRUCTIONS / 20);
    let size = common::wasm("studio").len();
    println!("studio: {size} bytes");
    assert!(size < 7_000);
    assert!(hub.studio.releases_of(&beto, &0, &20).is_empty());
}

/// Once the time that the deployer bought is over, authors pay for the days that
/// went by, and never for more than 7.
#[test]
fn what_keeping_the_contract_alive_costs() {
    let hub = Hub::new();
    let ana = hub.author();
    let left = || {
        hub.env
            .deployer()
            .get_contract_code_ttl(&hub.studio.address)
    };
    hub.publish(&ana, "comet", 1);
    hub.wait(3);
    let day = hub.publish(&ana, "comet", 2).part("Contracts") / 3.0;
    println!("Contract, per day: {day:.4}");
    assert!(day > 0.0 && day < 0.060);
    assert_eq!(left(), 7 * LEDGERS_PER_DAY);
}

#[test]
fn the_owner_survives_the_archive() {
    let hub = Hub::new();
    let (ana, beto) = (hub.author(), hub.author());
    hub.publish(&ana, "comet", 1);
    // A year later everything is archived: the game, the list of its author and
    // the contract itself.
    hub.wait(365);
    let slug = String::from_str(&hub.env, "comet");
    let taken = hub
        .studio
        .try_publish(&beto, &slug, &hub.hash(2), &hub.hash(2));
    assert_eq!(taken.unwrap_err().unwrap().get_code(), NOT_YOUR_SLUG);
    assert_eq!(hub.studio.release(&slug).unwrap().author, ana);
    hub.publish(&ana, "comet", 2);
    let games = hub.studio.releases_of(&ana, &0, &20);
    assert_eq!((games.len(), games.get_unchecked(0).version), (1, 2));
}
