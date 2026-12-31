# 3D characters for your game

The OpenGame Game Character Database (https://opengame.io/gcd) has more than 2,300
original 3D characters, each with a skeleton, and 168 animations that play on any of
them. They are free inside a game, also one that is sold, and need no credit.

Stellar Game Hub doesn't host or resell them: your agent searches and downloads them
from OpenGame, for the game it is making. This page says how to connect it, which file
to take so the game fits in the hub, and what the license doesn't allow.

## 1. Connect it

It is a second MCP server, next to the hub's: `https://characters.opengame.io/mcp`
(Streamable HTTP, no account, no key). If you already have tools called
`search_characters` and `get_character`, go to step 2.

Tell the person what you are adding and wait for their yes. Then:

- Claude Code: `claude mcp add --transport http opengame-game-character-database https://characters.opengame.io/mcp`
- Codex: `codex mcp add opengame-game-character-database --url https://characters.opengame.io/mcp`
- Gemini CLI: `gemini mcp add --transport http opengame-game-character-database https://characters.opengame.io/mcp`
- Claude (web or app): the person adds that address as a custom connector, in
  Customize, Connectors.
- Others: `{"mcpServers":{"opengame-game-character-database":{"type":"http","url":"https://characters.opengame.io/mcp"}}}`

The tools may only show up after the agent is restarted. If you can't connect it but
can open web addresses, the same data comes as JSON, with no key:

- `https://characters.opengame.io/v1/characters?q=knight&style=anime&limit=12`
- `https://characters.opengame.io/v1/characters/{id}`
- `https://characters.opengame.io/v1/animations?q=run`
- `https://characters.opengame.io/v1/types`: every value the filters take

If neither works, send the person to https://opengame.io/gcd to choose and download one.

## 2. Choose with the person

1. Settle the art style first and keep it for the whole cast: `stylized-3d`,
   `photoreal`, `anime`, `storybook`, `retro-low-poly` or `painterly`.
2. Search with `search_characters`, by words, style, genre, role or body.
3. Offer two or three with the link in `page`, where the person can see them move.

## 3. Take the files that fit

A game uploaded to the hub can weigh 25 MB in total and 9 MB per file. A character with
every animation inside weighs 14 to 25 MB, over the limit for one file, so don't use
`model_with_animations` or `small.with_animations`. Take instead:

- `small.glb` from `get_character`: the character alone, usually 4 to 9 MB. Look at its
  `bytes` before you download it, and choose another one if it is over 9 MB.
- One GLB for each move the game uses, from `list_animations`: idle, run, jump. Most
  weigh a few hundred KB.

Use one or two different characters, not ten. The same one can appear many times with
other colors. Most have 130,000 to 200,000 triangles, a lot for a phone: try the game
on one, and simplify the model if it runs slowly.

Download everything into the game's folder: inside the hub, a game can't load files from
OpenGame or from a CDN.

## 4. Play it with Three.js

`small.glb` is compressed with Draco and WebP. Copy the Draco decoder from the `three`
package (`examples/jsm/libs/draco/gltf/`) into the game's folder too, as `draco/`.

```js
import { AnimationMixer } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";

const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath("draco/"));
const [hero, run] = await Promise.all([loader.loadAsync("models/hero.glb"), loader.loadAsync("models/run.glb")]);
scene.add(hero.scene);

const mixer = new AnimationMixer(hero.scene);
mixer.clipAction(run.animations[0]).play();
// in your loop: mixer.update(seconds)
```

Every character is 1.8 meters tall, stands on the ground and faces +Z. The animations
find the bones by name. The ones that loop stay on the spot, so your code moves the
character.

## 5. The license

Read it whole: https://github.com/opengamehq/game-character-database/blob/main/LICENSE.md

- Yes: use them in the person's own game, change them, and publish or sell that game.
- No: share the files on their own, changed or not, even for free. That includes a
  public repository, a template, a starter kit, an asset pack or a library.

If the game's code is in a public repository, keep these files out of it: add their
folder to `.gitignore`, and put them only in the folder that gets published.
