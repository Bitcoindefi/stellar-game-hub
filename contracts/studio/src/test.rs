//! `studio` on its own. What it costs, compiled, is in `end-to-end/tests`.

extern crate std;

use crate::{
    interface::{Release, StudioClient},
    DataKey, Error, Published, Retired, Studio, GAME_TTL,
};
use soroban_sdk::{
    testutils::{
        storage::Persistent as _, Address as _, AuthorizedFunction, AuthorizedInvocation,
        EnvTestConfig, Events as _, Ledger as _, MockAuth, MockAuthInvoke,
    },
    Address, BytesN, Env, Event as _, IntoVal, String, Symbol, Val, Vec,
};
use std::{format, vec::Vec as StdVec};

struct Hub {
    env: Env,
    studio: StudioClient<'static>,
}

impl Hub {
    /// Every signature is valid.
    fn new() -> Self {
        let hub = Self::unsigned();
        hub.env.mock_all_auths();
        hub
    }

    /// Nobody has signed anything.
    fn unsigned() -> Self {
        let env = Env::new_with_config(EnvTestConfig {
            capture_snapshot_at_drop: false,
        });
        // What testnet had in December 2026.
        env.ledger().with_mut(|ledger| {
            ledger.min_temp_entry_ttl = 720;
            ledger.min_persistent_entry_ttl = 120_960;
            ledger.max_entry_ttl = 3_110_400;
            ledger.sequence_number = 1_000_000;
        });
        let studio = StudioClient::new(&env, &env.register(Studio, ()));
        Hub { env, studio }
    }

    fn author(&self) -> Address {
        Address::generate(&self.env)
    }

    fn slug(&self, slug: &str) -> String {
        String::from_str(&self.env, slug)
    }

    fn hash(&self, byte: u8) -> BytesN<32> {
        BytesN::from_array(&self.env, &[byte; 32])
    }

    /// Publishes a build, told apart from others by a number.
    fn publish(&self, author: &Address, slug: &str, build: u8) -> Result<(), Error> {
        let (slug, build, meta) = (self.slug(slug), self.hash(build), self.hash(build + 100));
        match self.studio.try_publish(author, &slug, &build, &meta) {
            Ok(_) => Ok(()),
            Err(error) => Err(error.unwrap().try_into().unwrap()),
        }
    }

    fn retire(&self, author: &Address, slug: &str) -> Result<(), Error> {
        match self.studio.try_retire(author, &self.slug(slug)) {
            Ok(_) => Ok(()),
            Err(error) => Err(error.unwrap().try_into().unwrap()),
        }
    }

    fn release(&self, slug: &str) -> Option<Release> {
        self.studio.release(&self.slug(slug))
    }

    fn slugs_of(&self, author: &Address, from: u32, count: u32) -> StdVec<std::string::String> {
        let page = self.studio.releases_of(author, &from, &count);
        page.iter().map(|game| format!("{}", game.slug)).collect()
    }

    fn wait(&self, days: u32) {
        let ledger = self.env.ledger();
        ledger.set_sequence_number(ledger.sequence() + days * 17_280);
    }
}

#[test]
fn a_game_has_versions() {
    let hub = Hub::new();
    let ana = hub.author();
    assert_eq!(hub.release("comet"), None);
    assert_eq!(hub.publish(&ana, "comet", 1), Ok(()));
    let first = Release {
        slug: hub.slug("comet"),
        author: ana.clone(),
        build: hub.hash(1),
        meta: hub.hash(101),
        version: 1,
        ledger: 1_000_000,
        retired: false,
    };
    assert_eq!(hub.release("comet"), Some(first.clone()));

    hub.wait(1);
    assert_eq!(hub.publish(&ana, "comet", 2), Ok(()));
    let second = Release {
        build: hub.hash(2),
        meta: hub.hash(102),
        version: 2,
        ledger: 1_017_280,
        ..first
    };
    assert_eq!(hub.release("comet"), Some(second));
    // A version is not another game.
    assert_eq!(hub.slugs_of(&ana, 0, 20), ["comet"]);
}

#[test]
fn a_slug_belongs_to_whoever_used_it_first() {
    let hub = Hub::new();
    let (ana, beto) = (hub.author(), hub.author());
    hub.publish(&ana, "comet", 1).unwrap();
    let before = hub.release("comet");
    assert_eq!(hub.publish(&beto, "comet", 2), Err(Error::NotYourSlug));
    assert_eq!(hub.retire(&beto, "comet"), Err(Error::NotYourSlug));
    assert_eq!(hub.release("comet"), before);
    assert!(hub.slugs_of(&beto, 0, 20).is_empty());

    // Retired, it is still hers.
    hub.retire(&ana, "comet").unwrap();
    assert_eq!(hub.publish(&beto, "comet", 2), Err(Error::NotYourSlug));
    assert_eq!(hub.publish(&ana, "comet", 3), Ok(()));
}

#[test]
fn a_retired_game_can_come_back() {
    let hub = Hub::new();
    let ana = hub.author();
    assert_eq!(hub.retire(&ana, "comet"), Err(Error::NoSuchSlug));
    hub.publish(&ana, "comet", 1).unwrap();
    let published = hub.release("comet").unwrap();
    hub.wait(1);
    hub.retire(&ana, "comet").unwrap();
    // What was published, and when, stays on record.
    let retired = Release {
        retired: true,
        ..published
    };
    assert_eq!(hub.release("comet"), Some(retired));
    assert_eq!(hub.retire(&ana, "comet"), Err(Error::AlreadyRetired));
    assert_eq!(hub.slugs_of(&ana, 0, 20), ["comet"]);

    hub.publish(&ana, "comet", 1).unwrap();
    let back = hub.release("comet").unwrap();
    assert_eq!((back.version, back.retired), (2, false));
    assert_eq!(hub.slugs_of(&ana, 0, 20), ["comet"]);
}

#[test]
fn what_a_slug_can_be() {
    let hub = Hub::new();
    let ana = hub.author();
    let longest = "a".repeat(40);
    for good in [
        "abc",
        "2048",
        "a-b",
        "a--b",
        "007",
        "human-vs-bots",
        &longest,
    ] {
        assert_eq!(hub.publish(&ana, good, 1), Ok(()), "{good}");
    }
    let too_long = "a".repeat(41);
    let huge = "a".repeat(5_000);
    for bad in [
        "", "a", "ab", "-ab", "ab-", "---", "Comet", "my game", "my_game", "juego.", "ñandu",
        "comet\0", "com/et", "сomet", &too_long, &huge,
    ] {
        assert_eq!(hub.publish(&ana, bad, 1), Err(Error::BadSlug), "{bad}");
        assert_eq!(hub.release(bad), None);
    }
}

/// Every byte in every position, against the rule written in another way.
#[test]
fn only_the_allowed_characters_pass() {
    let hub = Hub::new();
    let ana = hub.author();
    for byte in 0..=255u8 {
        for position in 0..3 {
            let mut bytes = *b"zzz";
            bytes[position] = byte;
            let slug = String::from_bytes(&hub.env, &bytes);
            let letter = byte.is_ascii_lowercase() || byte.is_ascii_digit();
            let good = letter || (byte == b'-' && position == 1);
            let answer = hub
                .studio
                .try_publish(&ana, &slug, &hub.hash(1), &hub.hash(2));
            assert_eq!(answer.is_ok(), good, "{byte} in {position}");
        }
    }
}

#[test]
fn the_games_of_an_author_come_in_pages() {
    let hub = Hub::new();
    let (ana, beto) = (hub.author(), hub.author());
    let names: StdVec<_> = (0..45).map(|i| format!("game-{i}")).collect();
    for (i, name) in names.iter().enumerate() {
        hub.publish(&ana, name, i as u8).unwrap();
        if i % 9 == 0 {
            hub.publish(&beto, &format!("beto-{i}"), 1).unwrap();
        }
    }
    // Neither a new version nor retiring moves a game in the list.
    hub.publish(&ana, "game-3", 9).unwrap();
    hub.retire(&ana, "game-4").unwrap();

    assert_eq!(hub.slugs_of(&ana, 0, 20), names[..20]);
    assert_eq!(hub.slugs_of(&ana, 20, 20), names[20..40]);
    assert_eq!(hub.slugs_of(&ana, 40, 20), names[40..]);
    assert_eq!(hub.slugs_of(&ana, 3, 2), names[3..5]);
    assert_eq!(hub.slugs_of(&ana, 7, u32::MAX), names[7..27]);
    for (from, count) in [(45, 20), (u32::MAX, 20), (u32::MAX, u32::MAX), (0, 0)] {
        assert!(hub.slugs_of(&ana, from, count).is_empty());
    }
    assert_eq!(hub.slugs_of(&beto, 0, 20).len(), 5);
    assert!(hub.slugs_of(&hub.author(), 0, 20).is_empty());

    let page = hub.studio.releases_of(&ana, &3, &2);
    assert_eq!(page.get(0), hub.release("game-3"));
    assert!(page.get_unchecked(1).retired);
}

#[test]
fn a_version_needs_the_signature_of_its_author() {
    let hub = Hub::unsigned();
    let (ana, beto) = (hub.author(), hub.author());
    let (slug, build, meta) = (hub.slug("comet"), hub.hash(1), hub.hash(2));
    let sign = |signer: &Address, fn_name: &str, args: Vec<Val>| {
        hub.env.mock_auths(&[MockAuth {
            address: signer,
            invoke: &MockAuthInvoke {
                contract: &hub.studio.address,
                fn_name,
                args,
                sub_invokes: &[],
            },
        }]);
    };
    let publish = || hub.studio.try_publish(&ana, &slug, &build, &meta).is_ok();
    let args = |build: &BytesN<32>| (&ana, &slug, build, &meta).into_val(&hub.env);

    assert!(!publish());
    sign(&beto, "publish", args(&build));
    assert!(!publish());
    // The signature is for one build, not for whatever comes next.
    sign(&ana, "publish", args(&hub.hash(9)));
    assert!(!publish());
    assert_eq!(hub.release("comet"), None);

    sign(&ana, "publish", args(&build));
    assert!(publish());
    let publication = AuthorizedInvocation {
        function: AuthorizedFunction::Contract((
            hub.studio.address.clone(),
            Symbol::new(&hub.env, "publish"),
            args(&build),
        )),
        sub_invocations: StdVec::new(),
    };
    assert_eq!(hub.env.auths(), [(ana.clone(), publication)]);

    let retire = || hub.studio.try_retire(&ana, &slug).is_ok();
    assert!(!retire());
    sign(&beto, "retire", (&ana, &slug).into_val(&hub.env));
    assert!(!retire());
    assert!(!hub.release("comet").unwrap().retired);
    sign(&ana, "retire", (&ana, &slug).into_val(&hub.env));
    assert!(retire());
}

#[test]
fn every_change_is_announced() {
    let hub = Hub::new();
    let ana = hub.author();
    hub.publish(&ana, "comet", 1).unwrap();
    hub.publish(&ana, "comet", 2).unwrap();
    let published = Published {
        author: ana.clone(),
        slug: hub.slug("comet"),
        build: hub.hash(2),
        meta: hub.hash(102),
        version: 2,
    };
    let id = &hub.studio.address;
    assert_eq!(hub.env.events().all(), [published.to_xdr(&hub.env, id)]);

    hub.retire(&ana, "comet").unwrap();
    let retired = Retired {
        author: ana.clone(),
        slug: hub.slug("comet"),
        version: 2,
    };
    assert_eq!(hub.env.events().all(), [retired.to_xdr(&hub.env, id)]);

    // What fails is not.
    hub.retire(&ana, "comet").unwrap_err();
    assert!(hub.env.events().all().events().is_empty());
}

#[test]
fn an_owner_is_never_lost_by_waiting() {
    let hub = Hub::new();
    let (ana, beto) = (hub.author(), hub.author());
    hub.publish(&ana, "comet", 1).unwrap();
    hub.publish(&ana, "orbit", 1).unwrap();
    hub.retire(&ana, "orbit").unwrap();
    let key = DataKey::Game(hub.slug("comet"));
    let ttl = hub.env.as_contract(&hub.studio.address, || {
        hub.env.storage().persistent().get_ttl(&key)
    });
    assert_eq!(ttl, GAME_TTL);

    // Two years without a single transaction: everything is archived, and the
    // test ledger brings it back the way the network does.
    let before = hub.release("comet");
    hub.wait(730);
    assert_eq!(hub.publish(&beto, "comet", 2), Err(Error::NotYourSlug));
    assert_eq!(hub.publish(&beto, "orbit", 2), Err(Error::NotYourSlug));
    assert_eq!(hub.release("comet"), before);
    assert_eq!(hub.slugs_of(&ana, 0, 20), ["comet", "orbit"]);
    hub.publish(&ana, "comet", 2).unwrap();
    assert_eq!(hub.release("comet").unwrap().version, 2);
    // A new game goes after the old ones.
    hub.publish(&ana, "nova", 1).unwrap();
    assert_eq!(hub.slugs_of(&ana, 0, 20), ["comet", "orbit", "nova"]);
}

/// Hundreds of random calls against the same rules, written in the plainest way.
#[test]
fn random_calls_match_a_simple_model() {
    let hub = Hub::new();
    let authors: StdVec<_> = (0..4).map(|_| hub.author()).collect();
    let names = ["aaa", "bbb", "ccc", "ddd", "eee", "fff", "-no", "NO!"];
    // For each game, in order of appearance: name, author, version, build, retired.
    let mut games = StdVec::<(&str, usize, u32, u8, bool)>::new();
    let mut dice: u64 = 40;
    let mut roll = |limit: usize| {
        dice ^= dice << 13;
        dice ^= dice >> 7;
        dice ^= dice << 17;
        (dice % limit as u64) as usize
    };
    for _ in 0..400 {
        let (who, name, build) = (roll(4), names[roll(8)], roll(100) as u8);
        let game = games.iter_mut().find(|game| game.0 == name);
        let expected = if roll(3) > 0 {
            let answer = hub.publish(&authors[who], name, build);
            let expected = match game {
                Some(game) if game.1 != who => Err(Error::NotYourSlug),
                Some(game) => {
                    *game = (name, who, game.2 + 1, build, false);
                    Ok(())
                }
                None if name.contains(['-', '!']) => Err(Error::BadSlug),
                None => {
                    games.push((name, who, 1, build, false));
                    Ok(())
                }
            };
            (answer, expected)
        } else {
            let answer = hub.retire(&authors[who], name);
            let expected = match game {
                None => Err(Error::NoSuchSlug),
                Some(game) if game.1 != who => Err(Error::NotYourSlug),
                Some(game) if game.4 => Err(Error::AlreadyRetired),
                Some(game) => {
                    game.4 = true;
                    Ok(())
                }
            };
            (answer, expected)
        };
        assert_eq!(expected.0, expected.1);

        let page = hub.studio.releases_of(&authors[who], &0, &20);
        let mine = games.iter().filter(|game| game.1 == who);
        assert_eq!(page.len() as usize, mine.clone().count());
        for (found, (name, _, version, build, retired)) in page.iter().zip(mine) {
            assert_eq!(found.slug, hub.slug(name));
            assert_eq!(found.author, authors[who]);
            assert_eq!((found.version, found.retired), (*version, *retired));
            assert_eq!(found.build, hub.hash(*build));
        }
    }
    assert_eq!(games.len(), 6);
}
