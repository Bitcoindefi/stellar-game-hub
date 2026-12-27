# Community games

Anyone with a hub account can upload a web game. There is no sign-up and no
password: the author signs the game with their Stellar account, and the
[`studio` contract](studio.md) keeps that signature.

Uploading a game means running a stranger's code next to other people's
sessions, wallets and saves. This page says what is signed, how the code is
contained, what can still go wrong, and how much the free plan can take.

## From a folder to the store

1. **In the author's browser.** The page reads a folder, a ZIP or an HTML file,
   leaves out what isn't part of the game, resizes the images and removes their
   metadata. It adds one line to each HTML file (the hub's
   [compatibility script](../public/sdk/hosted-shim.js), which gives the game a
   place to save) and packs everything into one file. Nothing is uploaded yet.
2. **One signature.** The author signs `publish(author, name, build, meta)`.
   With a passkey they pay nothing.
3. **Upload.** The hub reads the contract. If that name, build and page are
   signed there, it gives the browser a permit to upload that one file, of that
   size, once. The file goes straight to private storage.
4. **Automatic check.** The hub opens the file and works out every hash again.
   If it isn't what was signed, it is deleted.
5. **A person plays it.** Until the owner of the hub approves it, only its author
   can see it, with a private link that warns that nobody has reviewed it.
6. **It's in the store**, with its author, their account and the signed hashes.

## What is signed

- **Build hash.** The SHA-256 of a list with the format of `sha256sum`, one line
  per file, sorted by path. You can get it from the folder with standard tools:

  ```sh
  find . -type f -printf '%P\0' | LC_ALL=C sort -z | xargs -0 sha256sum | sha256sum
  ```

- **Page hash.** The SHA-256 of the exact JSON text of the game's page: title,
  texts, license, the hashes of its images and the version of the rules its
  author accepted.

The hub adds nothing to the files after they are signed. What it serves is what
was signed, byte for byte, and anyone can check it:

```sh
pnpm verify:game <name>
```

It reads the signature from the contract, downloads every file the way players
get it and compares. `files.txt` and `listing.json`, under `_sgh/` in the game's
folder, are the two texts behind the hashes.

What this proves: these files were signed by that account, under that name. It
does not prove that the author owns what is inside, or that the game is good.
That is what the review and the reports are for.

## How the code is contained

Files are served by [`src/lib/studio/serve.ts`](../src/lib/studio/serve.ts), only
from the games origin (`sgh-juegos.vercel.app`), a different site from the hub.
On the hub's own domain the same address is a 404.

```text
hub page  (stellargame.vercel.app)
  iframe: a small page of the hub  (games origin, runs one script of ours)
    iframe: the game  (opaque origin, sandbox="allow-scripts allow-pointer-lock")
```

- **The game has no origin.** No cookies, storage, passkeys or service workers,
  neither its own nor anyone else's. The `sandbox` is in the iframe and also in
  the response header, so opening a file some other way changes nothing.
- **It can only load its own folder.** An enforced Content Security Policy blocks
  every other address: other sites, the hub's API and the files of other games.
- **It can't leave.** The page around it only lets that iframe show files from
  the game's folder, so it can't turn into a fake sign-in page.
- **It can't talk to the hub.** No message from a community game is listened to,
  and it never gets the player's name or address.
- **It can still save.** Its `localStorage`, up to 256 KB, is kept by the page
  around it, in one entry per game. The name of the entry comes from the address,
  never from the game.
- **It isn't a web host.** Opening a file as a page goes to the game's page in the
  hub.

`pnpm check:sandbox` tries all of this in a real browser, with a hostile game that
attempts 29 ways to steal, call out or escape, four games that try to navigate
away, and an outside server that records whatever reaches it.

## Threats

| Threat | What stops it | What is left |
|---|---|---|
| Stealing the session, the wallet or a passkey | Opaque origin on another site, permissions off, no messages accepted | A browser bug |
| Reading or changing another game's saves | One entry per game, chosen by address | The curated games of the catalog share the games origin with that store and could read it. Their code is reviewed and pinned |
| Sending data out, trackers, mining pools | CSP with only the game's folder | WebRTC. A page can't block it: Chromium 156 doesn't know the `webrtc` directive that the CSP draft proposes. A game could learn a player's IP address, or send out what someone types in it. The automatic check points it out, and a game that uses WebRTC should be rejected |
| Using the player's processor | Nothing technical | The reviewer plays it, and closing the page ends it |
| Phishing inside the game | It can't navigate, open windows, submit forms or show browser dialogs. The hub's bar stays above it | It can draw a fake form, and WebRTC (above) is a way out for what is typed. Review and reports |
| Using the hub to host a fake page | Files don't open as pages, and only `<name>/<hash>` addresses that were approved exist | |
| Uploading in someone else's name | The author comes from the contract, not from the request. The upload also needs a key whose hash is inside the signed page | |
| Taking over someone's game | The contract gives a name to its first author for good, and the hub checks it again | Reserving names in bulk is possible. The hub only shows what it approves |
| Lying about the hash | Every hash is recalculated from the bytes | |
| Swapping the game or its page after the review | Approving takes a code that covers the version number, the build and the page, and reads the contract again. Every upload gets a place in storage that is never used twice, so an old permit can't write over a published game, and a file in use is never deleted. A new version waits in line while the old one runs. [`tests/studio-attacks.test.ts`](../tests/studio-attacks.test.ts) tries it | |
| Zip bombs, odd paths, fake types | ZIPs are opened only in the author's browser, with limits on what comes out. The server gets an uncompressed file, and finds files by exact name in the signed list. A closed list of types, `nosniff`, and programs are rejected by their contents | |
| Injection through the game's page | Closed fields and lengths, `https` links only, no invisible or text-reversing characters, always shown as text | |
| Filling the storage | Limits counted before the permit is given, including abandoned uploads | Someone with many test accounts can use up the month's 120 uploads. Publishing stops until next month. The rest of the hub does not |
| Using up the free plan with requests | Most files come from the CDN. The ones it doesn't keep (documents, partial reads, private previews) stay in memory if they are under 1 MB, and each server has a budget of reads. With uploads closed, questions about games that don't exist are answered without reading anything | The limits are per server, so someone determined can still do it, as with any page of the hub that runs code. A rate limit rule in Vercel's firewall for `/community/` and `/api/studio/` is needed before many people use this |
| Bringing down a game with fake reports | Reports are counted and hide nothing | Up to 100 a month are recorded. After that, the takedown form |
| Turning on the simulated studio in production | It isn't compiled. `pnpm check` looks for it in the finished build | |
| Something slipping past the review | `pnpm takedown add c-<name>` stops it within a couple of minutes, without a deploy. `pnpm studio off` stops all of them | Images and scripts already in the CDN stay there until its cache is cleared (below) |

If the storage doesn't answer, community games are not served. That is the
opposite of the rest of the hub, on purpose.

## Limits, and what the free plan takes

| Limit | Value |
|---|---|
| Build | 25 MB, 500 files, 9 MB per file |
| Images and video | 6 images of 1 MB, one video of 8 MB, 12 MB in total |
| Per account | 5 games, 2 waiting for review, 12 uploads a month |
| Whole hub | 600 MB, 20 waiting for review, 120 uploads a month |

Vercel's Hobby plan, read on 2026-12-27, gives 1 GB of Blob storage, 2,000 writes,
10,000 reads and 10 GB of transfer a month, plus 100 GB from the CDN to visitors
and 10 GB from the origin to the CDN. **Going over a Blob limit turns Blob off for
30 days, for the leaderboards and the takedown list too.** That decides the design:

- **One game is one file.** Uploading 500 files would be 500 writes, and four games
  would use up the month. This way a game costs four: reserve, upload, record,
  decide. 120 games and 100 reports are 580 writes, under a third.
- **Room for** 120 games of 5 MB, or 15 of the largest size.
- **Visits.** The CDN keeps each file for a month, so storage is read about once per
  region and deploy. Each of those reads counts twice, into the function and out of
  it: with 5 MB games, 10 GB are 1,000 of them. From the CDN, 100 GB are 20,000 plays
  of a 5 MB game, or 4,000 of a 25 MB one, if no browser had anything cached.
- Files over 10 MB are never kept by the CDN. That is why the limit is 9.

These are estimates from the published limits, not measurements: nothing has been
uploaded to production.

The signature has been measured on testnet, on 27 December 2026, with accounts made for
the test and only the storage simulated:

- With a wallet, a new game cost 0.015 XLM and was confirmed in under nine seconds.
- With a passkey, 0.035 XLM, paid by an account that the page creates and throws away.
  The public relayer turned the hub's request down. A new author made their account in
  18 seconds and signed once, even though the upload was cut on purpose and tried again.

## What it doesn't do

- No scores, achievements or leaderboards for community games.
- No IndexedDB, threads (`SharedArrayBuffer`) or files compressed in advance
  (`.br`, `.gz`). Large engine exports usually go over 25 MB.
- No accounts for reviewers: there is one owner, with one command.

## What the owner has to do

The `studio` contract is already on testnet, so the pages are on as soon as this is
deployed, with uploads closed. If its address in `src/lib/stellar/arcade.testnet.json`
were `null`, everything here would be off.

None of this has been done yet.

1. Approve the rules (`src/lib/studio/rules.ts`) and set `RULES_DRAFT` to `false`.
2. Check that production has `BLOB_READ_WRITE_TOKEN` and `NEXT_PUBLIC_GAMES_ORIGIN`.
   It already uses both. There is nothing new to create in Vercel.
3. Add a rate limit rule in Vercel's firewall for `/community/` and `/api/studio/`.
4. Open it: `TAKEDOWN_BLOB_TOKEN=... pnpm studio open`. It starts closed, and until
   then `/publicar` says that no games are being taken.
5. Upload a game, and try partial reads: a sound or a video that can be moved
   forward. That is the only thing that could not be tested without the real
   storage.

To take a game down completely, files in the CDN included:

```sh
TAKEDOWN_BLOB_TOKEN=... pnpm takedown add c-<name> "notice #7"
vercel cache dangerously-delete --tag c-<name>
```
