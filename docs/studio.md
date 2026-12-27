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

## What the record proves

That whoever controls the author's account signed that build and that metadata,
in that ledger. It does not prove that they made the game, that the build exists,
or that it is safe to run: the contract only sees two hashes. So the hub has work
to do:

- Hash the files it received and compare them with `build` and `meta`. Both are
  the SHA-256 of exact bytes, so the hub keeps those bytes as they came.
- Review a build, not a name. A new version changes `build`, and what was
  approved before says nothing about it.
- Read `retired`, and stop serving a game when its author takes it down.

## What a name is worth

There is no administrator, so nobody can take a slug away from its owner, not even
when it should be.

What cannot happen:

- **Publishing under somebody else's name**, or retiring their game.
- **Getting a name because its owner left.** Entries are persistent: the network
  archives them when their time is over, and brings them back as they were when
  somebody needs them. An archived slug cannot be created again.
- **Trading names in the contract.** There is no transfer.
- **Lookalikes** with capitals, accents or letters from other alphabets.

What cannot be avoided without somebody in charge:

- **Taking names to hoard them.** Each one costs about 0.015 XLM of rent at
  testnet prices, and accounts are free. A price or a deposit would only slow it
  down, and then the contract would hold money and somebody would have to decide
  about it.
- **Selling the account.** Whoever hands over the key hands over the names. If the
  author is a contract account, changing its signer is as good as a transfer.
- **Getting there first.** Somebody who sees a publication before it is confirmed
  can take the name with a higher fee. They get the name and nothing else: they
  cannot publish on behalf of the author, who has to choose another one.
- **Losing the key.** The name stays with that account, and out of reach, forever.

That is why a slug here is a record and not a place in the hub. The hub chooses
what it shows, can refuse a name that pretends to be somebody else, and shows the
author's address. The ids of the games it already had are not in the contract, so
it never lets a slug from here take the place of one of them.

## How long it lasts

Each game takes the same room whatever its number of versions, because the
contract keeps only the last one. The history is in the `published` events and in
the transactions.

A game is live for 23 to 30 days after its last publication, and its place in the
list of its author for 7. Then they are archived, which changes little: the network
still answers `release` and `releases_of` when it simulates a call, and the next
publication pays to bring back what it needs. We checked on testnet, in December
2026, that a simulation can read a contract that had been archived for a year.
Anyone can also pay to extend the life of an entry, without asking its author.
