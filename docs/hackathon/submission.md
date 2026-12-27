# DoraHacks submission: Stellar Hacks: Full Orbit

## Name

Stellar Game Hub

## One line

A web game hub where a Soroban contract replays your game to work out the
score, so nobody has to trust the leaderboard.

## Description

Scores in web games are easy to fake: the browser reports a number and the
server believes it. Stellar Game Hub adds verified runs. The player sends the
list of moves, and a Soroban contract plays the whole game again from the start.
The score is whatever the contract works out. An illegal run is rejected.

**Try it.** Open the Daily Challenge, sign in with a passkey, play 2048 and
approve once at the end. There is no extension to install, no seed phrase and no
fee. Your score, streak and badges are stored on Stellar testnet, and anyone can
press play and watch your run move by move.

**How it is built.** `arcade` draws a seed once a day with the network's
randomness and derives a different board for each player, so copying a public run
does not help. It then calls a rules contract, `rules-2048`, that replays the
moves. A run of 1,000 moves takes about 7 million instructions. Neither contract
has an administrator.

**For game developers.** There is nothing to register. Write one Rust function
with the rules of your game, deploy it, and `arcade` gives it daily boards, a
top 20, replays, streaks and badges. The repo includes a complete example game
in one file.

**Check it yourself.** `pnpm verify:run <hash>` downloads a transaction, replays
the game on your computer and compares it with what the contract stored.

**What it does not do.** It proves that a run is legal, not that a person played
it. There are no prizes or tokens. It runs on testnet, the contracts have not
been audited, and today only 2048 has verified scores.

**What is new.** The hub existed before the hackathon, without a contract of its
own. Contracts, the Daily Challenge, replays and the verification flow were built
between December 14 and 29, as were the hosted open source games and their
isolation. The README links the exact starting commit.

## Links

- Live: https://stellargame.vercel.app/en/desafio
- Code: https://github.com/Bitcoindefi/stellar-game-hub
- Contracts on testnet: PENDIENTE
- Verified run: PENDIENTE

## Optional video, 90 seconds

1. 0:00. A normal leaderboard. Open the console, send a fake score, it appears.
   "This is how most web leaderboards work."
2. 0:12. The Daily Challenge. Sign in with a passkey, no extension.
3. 0:22. Play a few seconds, cut to the end of the game.
4. 0:32. Press Verify on Stellar, one touch. The result shows the score that the
   contract worked out, with the link to the transaction.
5. 0:48. Open the table and watch someone else's run, move by move.
6. 1:00. Terminal: `pnpm verify:run <hash>` gives the same score. Then the same
   run with one move changed, rejected.
7. 1:15. The Lights Out example: one Rust function, and your game has the same.
8. 1:25. Link and closing line: "Don't trust the score. Replay it."

## Lo que hace el dueño a mano

1. Registrarse en DoraHacks con su cuenta y aceptar las bases.
2. Submit BUIDL en https://dorahacks.io/hackathon/stellar-hacks-full-orbit antes
   del martes 29/12 a las 17:00 de Argentina.
3. Nombrar a quienes forman el equipo. Nadie puede ser empleado de la Stellar
   Development Foundation, del equipo organizador o jurado, ni familiar directo.
4. Si gana: validar identidad con documento y selfie, y dar una dirección de
   Stellar propia, dentro de los 14 días.
