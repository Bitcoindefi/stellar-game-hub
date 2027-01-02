# Make a game for Stellar Game Hub

Stellar Game Hub (https://stellargame.vercel.app) is a store of web games that open
in the page: no install, no account. This guide is for a coding agent that makes a
game with a person. It says what a game can do inside the hub, and what tends to
separate a good one from a demo.

For the craft of directing the model, playtesting, and picking a tool by game
type (browser, 3D, pixel, UI and HUD, motion, sound), read `get_craft_guide`.

## Work in this order

1. Agree on the idea with the person in two or three lines: what the player does,
   what makes it hard, how a game ends.
2. Make the smallest version that can be played from start to end, with plain shapes.
   If it isn't fun yet, change the rules before adding art.
3. Then the look, the sound and the feel of every action.
4. Check the files with `check_game`, and play it in a real browser at computer and
   phone size.
5. Show the person how to open it, what you used from others with its license, and
   what is missing.

Don't spend money, create accounts or publish anything without asking the person.

## The folder

A game is a folder of static files with an `index.html` at its root. There is no
server behind it.

- 25 MB in total, 9 MB per file, 500 files at most.
- Relative paths only: `art/ship.png`, not `/art/ship.png`. Upper and lower case
  matter.
- Everything the game uses is inside the folder: libraries, fonts, sounds, models.
- Plain JavaScript, Three.js, Phaser or PixiJS fit well. `get_web_libraries` gives the exact
  files to copy, with a fixed version and an example that runs under the hub's rules. Big engines rarely fit: the
  web engine of Godot 4 weighs 30 MB by itself. A game like that can live on its own
  site and be added to the catalog from there. Export it without threads.
- No build step is needed. If you use one, deliver its output.

Put this line first inside `<head>`. It gives the game somewhere to save:

```html
<script src="/sdk/hosted-shim.js"></script>
```

That address only exists in the hub. Anywhere else the browser gets a 404 and the
game goes on.

## What works inside the hub, and what doesn't

The game runs in a sandboxed frame.

| Works | Doesn't work |
|---|---|
| Canvas, WebGL, WebAssembly, Web Audio, inline scripts | Any request to another site: CDNs, web fonts, APIs, analytics, WebSockets |
| Mouse, touch, keyboard, gamepad, pointer lock | `alert`, `confirm`, `prompt`: draw your own message |
| `localStorage`, up to 256 KB for a game uploaded by its author | IndexedDB, cookies and service workers |
| Workers made from the game's own files | `SharedArrayBuffer`, WebAssembly threads |
| | `requestFullscreen` (the hub has its own full screen button), form submits, downloads, camera, microphone |

Wrap storage in `try`/`catch`: a browser can refuse it, and the game has to go on.

The window can measure 0 by 0 when your script first runs inside the frame. Don't
divide by its size or start the first drawing until it has one, and lay everything out
again on `resize`.

The hub adds `?lang=es` or `?lang=en` to the address of the game. Use it, and fall
back to `navigator.language`. The hub is in Spanish and English.

## What a good one does

- **It explains itself by playing.** The first thing on screen is the game, with at
  most one sentence. No menu before the first move if it can be avoided.
- **It gives people time to learn.** Someone who has never played it should last about a
  minute. With the rules in a file of their own, a short script can play them hundreds
  of times and tell you how long a game lasts and where it ends.
- **It answers every action** within a tenth of a second, with something that moves
  and something that sounds.
- **It works with a finger and with a keyboard.** Touch targets of 44 px or more. Answer when
  the finger lands (`pointerdown`), not when it lifts: it feels quicker. Apagón shows how to do
  it without breaking the keyboard.
  Nothing that only appears when the mouse is over it.
- **It fits any screen**, from 320 px wide to a big monitor, upright and sideways,
  without scrolling.
- **It respects people.** Text of 16 px or more, enough contrast, nothing told only by
  color, `prefers-reduced-motion`, a visible mute button, sound only after the first
  press.
- **It stops when nobody is looking**: pause on `visibilitychange`.
- **It keeps the best score** and says clearly when it was beaten.
- **It has a look of its own.** Choose one idea for the art (a material, a place, an
  era), a palette of 6 to 12 colors and one typeface, and hold to them in the game,
  the buttons and the messages. Avoid what every generated page has: purple
  gradients, glowing cards, emoji as icons, a panel for everything.
- **The words are few and concrete.** "Turn off all the windows", not "Embark on an
  epic journey".

## Art, sound and models

Use `search_resources` for the directory of tools and `search_3d_models` for free 3D
models. For 3D characters that move, `get_3d_characters` says how to connect OpenGame's
database and which files fit here (https://stellargame.vercel.app/agents/characters.md).
For 3D props, scenes and procedural or physics pieces you build from scratch, Bob
(`get_mcp_servers`) is a small and very new MIT tool that runs as an MCP server: from a
short script it models, lights and renders, then exports a GLB with named clips, ready for
Three.js. It suits objects and procedural assets, not 2D and not organic characters (for
those, reuse a model or use Tripo).

For agent skills that teach building games, 3D characters, animation and interaction step
by step (all in `search_resources`), MengTo Skills is an MIT pack for Codex, Claude and
Cursor and the main pick when you build a game; its README has skills like
`image-to-rigged-character`, `build-game-camera-controls`, `build-elemental-spells`,
`optimize-threejs-games` and `ship-web-games`. EL4CTEO's Blender Skills (MIT) cover
modeling, rigging, physics and export but need Blender installed and run offline, not in
the browser, so build the GLB with them and load it in Three.js. Nanolize is an optional
code2video for the trailer only, and its multi-agent harness runs on a Linux Slurm
cluster, not a simple local tool. Installing a skill adds other people's instructions to
the agent: show the person which one and wait for their yes.

`generate_sound` makes simple effects (jumps, coins, hits) as WAV files. Then:

- Read the license of every file and keep a list: name, author, link, license.
- Credit what asks for credit, inside the game or in its page.
- "Inside the game only" means that the files can't be shared on their own, and that
  includes a public repository.
- Prefer free, ready-made assets. Tools that spend credits need the person's yes.
- Don't copy names, characters, music, levels or art of existing games. Rules can
  inspire you; the rest has to be yours.

Drawing with code (canvas, SVG, CSS) and making sounds with Web Audio weighs nothing
and needs no license. The example does both.

## The example

`get_starter_game` gives you Apagón, a finished game of the hub in five small files:
https://stellargame.vercel.app/games/apagon/index.html. Take its structure:

- the rules in a file of their own, with no drawing in it,
- texts in two languages in one place,
- saving, sound, input and drawing in separate blocks,
- calls to the hub that do nothing when there is no hub.

Give yours its own rules, name and art.

## Getting it into the hub

A person does this, not an agent. On https://stellargame.vercel.app/en/publicar the
author drops the folder, writes the page of the game and signs with their Stellar
account. Someone from the hub plays it, and it only appears if they approve it. That
page says whether uploads are open today. If they are closed, the game still works on
any static host.

Prepare what the author will need: a title (60 characters), one line that says what
you do in it (120), a description (1,200), the controls (300), up to 6 images of the
game being played, and the credits. The rules are at
https://stellargame.vercel.app/en/publicar/reglas.

Games uploaded this way have no scores table, achievements or access to the player's
name: the hub doesn't listen to them. Games in the hub's own catalog do, through the
SDK (`get_sdk`).

## Scores that nobody can make up

If a game can be played again exactly from a seed and a list of moves, a Stellar
contract can work out its score. `get_stellar_guide` explains how. It is optional, and
it suits puzzles and turn-based games.
