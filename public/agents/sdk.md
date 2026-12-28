# The hub's SDK

For the games in the hub's catalog. It gives a game the player's name, a scores table
and achievements. A game uploaded by its author from the publish page doesn't have it:
the hub doesn't listen to those games. So always write the calls so that nothing
happens when it isn't there.

```html
<script src="/sdk/hosted-shim.js"></script>
<script src="/sdk/hub-sdk.js"></script>
```

```js
window.StellarHub?.onInit(({ player }) => {
  // player.name: the name they chose. player.address: their Stellar account, or null.
});
window.StellarHub?.score(120);            // live score, shown by the hub
window.StellarHub?.gameOver(120);         // the game ended: keeps the best score
window.StellarHub?.submit(120);           // keeps the best score without ending the game
window.StellarHub?.achievement("no-hits"); // an id declared in the game's page
```

- Scores are integers of 0 or more, and more is better.
- `onInit` can arrive late. Start the game without waiting for it.
- These scores are what the game says. They are for fun, and the hub shows them as not
  verified.
- Outside the hub every call does nothing, so the same files work anywhere.

## Verified runs

A game with a rules contract (see `get_stellar_guide`) also gets, in `onInit`, the
board of the day and the runs to replay:

```js
window.StellarHub?.onInit(({ daily, replay }) => {
  // daily:  { day, seed, closesAt } or null. The seed is 64 hexadecimal characters.
  // replay: { seed, moves, count, player } or null. The moves are in base64url.
});
window.StellarHub?.submitRun({ day, moves, count, score }); // moves: a Uint8Array
window.StellarHub?.onVerified(({ day, count, score, simulated }) => {});
```

The hub never trusts `score`: it plays the run again before asking for a signature,
and then the contract does.

The source is https://stellargame.vercel.app/sdk/hub-sdk.js, with every message
documented.
