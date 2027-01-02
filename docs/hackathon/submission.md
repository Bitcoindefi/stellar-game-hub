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

**Try it.** Open the Daily Challenge, sign in with a passkey, play 2048 or Apagón
and approve once at the end. There is no extension to install, no seed phrase and no
fee. Your score, streak and badges are stored on Stellar testnet, and anyone can
press play and watch your run move by move.

**How it is built.** `arcade` draws a seed once a day with the network's
randomness and derives a different board for each player, so copying a public run
does not help. It then calls the rules contract of the game, which replays the
moves. The first run on the live site, by a new player with a passkey account,
was charged 0.040 XLM. None of these contracts has an administrator.

**For game developers.** There is nothing to register. Write one Rust function
with the rules of your game, deploy it, and `arcade` gives it daily boards, a
top 20, stored runs, streaks and badges. The repo includes a complete example, the
rules of Apagón, in one file. That same contract checks the second game of the Daily
Challenge, and `arcade` did not change to take it.

**For people who make games with an agent.** The hub is also an MCP server, at
https://stellargame.vercel.app/mcp, with no account and no key. It gives a coding agent
the guide, 73 resources with their licenses, the source of Apagón, a checker,
and the way to have a contract check the scores of the new game.

**Check it yourself.** `pnpm verify:run <hash>` downloads a transaction, replays
the game on your computer and compares it with what the contract stored. Add
`--tamper` and it changes one move and asks the contract, which rejects the run.

**What it does not do.** It proves that a run is legal, not that a person played
it. There are no prizes or tokens. It runs on testnet, the contracts have not
been audited, and today two games have verified scores: 2048 and Apagón.

**Beyond the challenge.** The hub is also a store of games that open in the browser,
with trailers recorded from real play. Authors can sign their game with their
account on a third contract, `studio`, and the owner approves it before anyone sees
it. That part is built and runs in a simulated mode; uploads are still closed on the
live site.

**What is new.** The hub existed before the hackathon, without a contract of its
own. Contracts, the Daily Challenge, replays and the verification flow were built
between December 14 and 29, as were the hosted open source games and their
isolation, community publishing, the MCP server, the trailers and the current interface. The README
links the exact starting commit.

## Links

- Live: https://stellargame.vercel.app/en/desafio
- Make a game with an agent: https://stellargame.vercel.app/en/crear
- Code: https://github.com/Bitcoindefi/stellar-game-hub
- `arcade` on testnet: https://stellar.expert/explorer/testnet/contract/CATUVE3YRHNKJBNVC33XHV27YNDL7RXV2GQ6UTKS47BRJUXR7TAVBHHM
- `rules-2048` on testnet: https://stellar.expert/explorer/testnet/contract/CDBZKXQ65436C5GSD2P554QAWFV5GGTJB55WQH4XO7M57SNP4VN3WB5P
- `rules-lights-out`, the rules of Apagón, on testnet: https://stellar.expert/explorer/testnet/contract/CD42MVFMVXT5WVF7LEFFARYM35ILQRG7MEQL22REJ76FEEJB2KA2VFCC
- `studio` on testnet: https://stellar.expert/explorer/testnet/contract/CAWXZTXEW5OCOEHNC44OLWMPZAAIWLVKNR5FQ76ZPKYC5SOJ5SLL3M7J
- A verified run of 2048: https://stellar.expert/explorer/testnet/tx/954b5db821905c95714b114351d8e8e03bc027a41d00aab2d102a50adc5b49b8
- A verified run of Apagón: https://stellar.expert/explorer/testnet/tx/093a27cc8432e61a6609c05768813a1616bf0d8e798ec72407d766b6107103f1

## Video

https://stellargame.vercel.app/demo.mp4 (87 seconds, captions and an AI voice)

1. 0:00. A common leaderboard, on an example page. One line in the console and the
   cheater is first.
2. 0:08. The Daily Challenge on the live site. Sign in with a passkey.
3. 0:18. Play the board of the day.
4. 0:27. Approve once. The contract plays the game again and works out the score.
5. 0:40. The transaction: the list of moves, and no score.
6. 0:46. The leaderboard, and the run played back move by move.
7. 0:58. `pnpm verify:run <hash> --tamper`: the same score, and then the same run
   with one move changed, rejected.
8. 1:09. The Lights Out example: the rules of a game as one Rust function.
9. 1:15. The rest of the hub, and the links.

A script plays, with a simulated passkey, and the long waits are shortened. The run
is https://stellar.expert/explorer/testnet/tx/08f3dd926bd6f7d2012949266bb16054f761b9b8060ef68230e5eb12d52e8845
