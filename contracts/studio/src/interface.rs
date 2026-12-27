//! What `studio` offers. A contract that wants to call it can copy this file.

use soroban_sdk::{contractclient, contracttype, Address, BytesN, Env, String, Vec};

/// The last version of a game.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Release {
    pub slug: String,
    /// The only one who can publish or retire this slug.
    pub author: Address,
    /// SHA-256 of the build, as the author signed it.
    pub build: BytesN<32>,
    /// SHA-256 of the metadata: title, description, license and the like.
    pub meta: BytesN<32>,
    /// 1 for the first one, and one more every time the author publishes.
    pub version: u32,
    /// The ledger in which this version was published.
    pub ledger: u32,
    /// The author took the game down. Publishing again brings it back.
    pub retired: bool,
}

/// The public functions of `studio`.
#[allow(dead_code)]
#[contractclient(name = "StudioClient")]
pub trait StudioInterface {
    /// Publishes a version of a game, signed by its author. The first author who
    /// uses a slug owns it for good.
    fn publish(env: Env, author: Address, slug: String, build: BytesN<32>, meta: BytesN<32>);

    /// Takes a game down, signed by its author. The slug is still theirs.
    fn retire(env: Env, author: Address, slug: String);

    /// The last version of a game, or nothing if nobody used that slug.
    fn release(env: Env, slug: String) -> Option<Release>;

    /// The games of an author, in the order they were first published. It starts
    /// at number `from`, counting from 0, and returns `count` at most, and never
    /// more than 20. An empty page means that there are no more.
    fn releases_of(env: Env, author: Address, from: u32, count: u32) -> Vec<Release>;
}
