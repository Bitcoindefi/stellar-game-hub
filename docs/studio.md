# Publishing a game

Anyone can upload a game to the hub. Instead of a user name and a password, the
author signs each version with their Stellar account, and the `studio` contract
keeps that signature as a public record: who published which build, under which
name, and when.

## Contract

```rust
fn publish(env: Env, author: Address, slug: String, build: BytesN<32>, meta: BytesN<32>);
fn retire(env: Env, author: Address, slug: String);
fn release(env: Env, slug: String) -> Option<Release>;
fn releases_of(env: Env, author: Address, from: u32, count: u32) -> Vec<Release>;

pub struct Release {
    pub slug: String,
    pub author: Address,
    pub build: BytesN<32>, // SHA-256 of the build
    pub meta: BytesN<32>,  // SHA-256 of the metadata
    pub version: u32,      // 1, 2, 3...
    pub ledger: u32,       // when this version was published
    pub retired: bool,
}
```

- `publish` and `retire` need the author's authorization and nothing else.
- **Slug.** 3 to 40 characters: lowercase letters, digits and hyphens. It cannot
  start or end with a hyphen.
- The first author who uses a slug owns it. From then on only they can publish
  new versions of it, or retire it.
- `retire` takes the game down and keeps its last version on record. The slug
  still belongs to the author, and publishing again brings the game back.
- `releases_of` returns the games of an author in the order they were first
  published, retired ones included, starting at number `from` (from 0). A page
  has 20 at most, even if more are asked for. An empty page is the end.
- `publish` publishes a `published` event with the topics `"published"`, author
  and slug, and the data `{ build, meta, version }`. `retire` publishes a
  `retired` event with the topics `"retired"`, author and slug, and the data
  `{ version }`.

| Code | Name | Meaning |
|---|---|---|
| 1 | `BadSlug` | The slug does not follow the rules above. |
| 2 | `NotYourSlug` | The slug belongs to another author. |
| 3 | `NoSuchSlug` | Nobody has published anything under that slug. |
| 4 | `AlreadyRetired` | The game is already retired. |

The address is `studio` in
[`src/lib/stellar/arcade.testnet.json`](../src/lib/stellar/arcade.testnet.json).
While it is `null`, the contract is not deployed.
