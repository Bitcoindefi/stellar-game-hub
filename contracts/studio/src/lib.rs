//! The public record of the games that people upload to the hub: who published
//! which build, under which name, and when. The author's signature takes the
//! place of a user name and a password.
//!
//! There is no administrator, no fee and no upgrade. The contract holds no
//! assets and calls no other contract, so signing for it authorizes one version
//! of one game and nothing else.
//!
//! It cannot open the files behind a hash. Whether a build exists, works, or is
//! fit to be shown is for the hub to decide.

#![no_std]

mod interface;
#[cfg(test)]
mod test;

use interface::{Release, StudioInterface};
use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contractmeta, contracttype,
    panic_with_error, Address, BytesN, Env, String, Vec,
};

contractmeta!(
    key = "Description",
    val = "Who published which build of a game, signed by its author"
);

const MIN_SLUG: usize = 3;
const MAX_SLUG: usize = 40;
/// Games in a page of `releases_of`.
const MAX_PAGE: u32 = 20;

// How long the data lives, in ledgers. At about 5 seconds each, a day has
// 17,280.
//
// - Everything about a game is persistent, which is the kind of storage that the
//   network never deletes. When its time is over an entry is archived: it cannot
//   be used, and nobody can create it again either. The next transaction that
//   needs it brings it back as it was, with its owner, and pays for it. A name
//   cannot be lost by waiting. With temporary storage it could.
// - That is why 30 days are enough for a game, and the list of an author is left
//   with the least that the network gives, 7 days on testnet. A longer life would
//   only make publishing more expensive.
// - The contract itself, instance and code, is kept 7 days ahead by whoever
//   publishes, who pays for the days that went by. Nobody does while the time
//   bought at deployment lasts.
const LEDGERS_PER_DAY: u32 = 17_280;
const GAME_TTL: u32 = 30 * LEDGERS_PER_DAY;
const GAME_RENEWAL: u32 = GAME_TTL - 7 * LEDGERS_PER_DAY;
const CONTRACT_TTL: u32 = 7 * LEDGERS_PER_DAY;
const CONTRACT_RENEWAL: u32 = CONTRACT_TTL - LEDGERS_PER_DAY;

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    /// A slug has 3 to 40 lowercase letters, digits and hyphens, and does not
    /// start or end with a hyphen.
    BadSlug = 1,
    /// The slug belongs to another author.
    NotYourSlug = 2,
    /// Nobody has published anything under that slug.
    NoSuchSlug = 3,
    /// The game is already retired.
    AlreadyRetired = 4,
}

/// Each game takes one `Game` and one `Slug`, whatever the number of versions,
/// and each author one `Count`. No entry grows.
#[contracttype]
#[derive(Clone)]
enum DataKey {
    /// Slug to the fields of a `Release`, without their names.
    Game(String),
    /// Author to the number of slugs they own.
    Count(Address),
    /// Author and position, from 0, to a slug they own.
    Slug(Address, u32),
}

/// An author published a version. The contract only remembers the last one: this
/// is the history of a game.
#[contractevent]
pub struct Published {
    #[topic]
    pub author: Address,
    #[topic]
    pub slug: String,
    pub build: BytesN<32>,
    pub meta: BytesN<32>,
    pub version: u32,
}

/// An author took a game down.
#[contractevent]
pub struct Retired {
    #[topic]
    pub author: Address,
    #[topic]
    pub slug: String,
    pub version: u32,
}

#[contract]
pub struct Studio;

#[contractimpl]
impl StudioInterface for Studio {
    /// Publishes a version of a game. `build` and `meta` are SHA-256 hashes. The
    /// first author who uses a slug owns it.
    fn publish(env: Env, author: Address, slug: String, build: BytesN<32>, meta: BytesN<32>) {
        author.require_auth();
        if !is_valid(&slug) {
            panic_with_error!(&env, Error::BadSlug);
        }
        let version = match Self::release(env.clone(), slug.clone()) {
            Some(last) if last.author != author => panic_with_error!(&env, Error::NotYourSlug),
            Some(last) => last.version + 1,
            None => {
                add_to_author(&env, &author, &slug);
                1
            }
        };
        save(
            &env,
            &Release {
                slug: slug.clone(),
                author: author.clone(),
                build: build.clone(),
                meta: meta.clone(),
                version,
                ledger: env.ledger().sequence(),
                retired: false,
            },
        );
        env.storage()
            .persistent()
            .extend_ttl(&DataKey::Game(slug.clone()), GAME_RENEWAL, GAME_TTL);
        env.storage()
            .instance()
            .extend_ttl(CONTRACT_RENEWAL, CONTRACT_TTL);
        Published {
            author,
            slug,
            build,
            meta,
            version,
        }
        .publish(&env);
    }

    /// Takes a game down. The slug still belongs to its author, who can publish
    /// again.
    fn retire(env: Env, author: Address, slug: String) {
        author.require_auth();
        let Some(mut game) = Self::release(env.clone(), slug.clone()) else {
            panic_with_error!(&env, Error::NoSuchSlug);
        };
        if game.author != author {
            panic_with_error!(&env, Error::NotYourSlug);
        }
        if game.retired {
            panic_with_error!(&env, Error::AlreadyRetired);
        }
        game.retired = true;
        save(&env, &game);
        Retired {
            author,
            slug,
            version: game.version,
        }
        .publish(&env);
    }

    /// The last version of a game, or nothing if nobody used that slug.
    fn release(env: Env, slug: String) -> Option<Release> {
        // The network fails when a key is too long, and here the answer is no.
        if !is_valid(&slug) {
            return None;
        }
        let key = DataKey::Game(slug.clone());
        let (author, build, meta, version, ledger, retired) =
            env.storage().persistent().get(&key)?;
        Some(Release {
            slug,
            author,
            build,
            meta,
            version,
            ledger,
            retired,
        })
    }

    /// The games of an author, oldest first: `count` from number `from`, and 20
    /// at most.
    fn releases_of(env: Env, author: Address, from: u32, count: u32) -> Vec<Release> {
        let end = from
            .saturating_add(count.min(MAX_PAGE))
            .min(count_of(&env, &author));
        let mut page = Vec::new(&env);
        page.extend((from..end).filter_map(|i| {
            let key = DataKey::Slug(author.clone(), i);
            let slug = env.storage().persistent().get(&key)?;
            Self::release(env.clone(), slug)
        }));
        page
    }
}

fn is_valid(slug: &String) -> bool {
    let length = slug.len() as usize;
    if !(MIN_SLUG..=MAX_SLUG).contains(&length) {
        return false;
    }
    let mut buffer = [0u8; MAX_SLUG];
    let bytes = &mut buffer[..length];
    slug.copy_into_slice(bytes);
    bytes
        .iter()
        .all(|byte| matches!(byte, b'a'..=b'z' | b'0'..=b'9' | b'-'))
        && bytes[0] != b'-'
        && bytes[length - 1] != b'-'
}

fn count_of(env: &Env, author: &Address) -> u32 {
    let key = DataKey::Count(author.clone());
    env.storage().persistent().get(&key).unwrap_or(0)
}

/// Adds a new slug to the list of its author, one entry per slug. A single list
/// would make each game more expensive than the one before.
fn add_to_author(env: &Env, author: &Address, slug: &String) {
    let count = count_of(env, author);
    let slug_key = DataKey::Slug(author.clone(), count);
    let count_key = DataKey::Count(author.clone());
    env.storage().persistent().set(&slug_key, slug);
    env.storage().persistent().set(&count_key, &(count + 1));
}

/// The slug is in the key, and the names of the fields would only take up room.
fn save(env: &Env, game: &Release) {
    let Release {
        slug,
        author,
        build,
        meta,
        version,
        ledger,
        retired,
    } = game.clone();
    env.storage().persistent().set(
        &DataKey::Game(slug),
        &(author, build, meta, version, ledger, retired),
    );
}
