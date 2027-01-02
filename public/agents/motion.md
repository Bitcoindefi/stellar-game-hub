# Custom character motion

When a game needs a specific human animation that no ready set has, a particular
turn, a vault, a parkour line or a gesture with its own timing, you can generate it
with Ajian Motion and bring the result into the game as animation data.

Ajian Motion is an open-source engine for procedural human animation, by TY
(https://github.com/ycwdjb599-hub). It is MIT, so you can run it, change it and ship
the motion it makes. It does not draw a character: it produces the movement as JSON
or BVH, which you then play on a character's skeleton.

This complements `get_3d_characters`. OpenGame gives you a rigged character and a set
of ready animations; reach for Ajian Motion when the move you want is not in that set
and you need to make it: a signed turn at a chosen speed, a vault, continuous parkour,
or a timed gesture such as a wave, a nod or a point. Stellar Game Hub does not host or
run it: your agent sets it up on the person's computer and uses the file it exports.

## 1. Set it up

It is a Python command-line engine, not an MCP server. Clone it or download the ZIP,
then work in an isolated environment.

- Source: https://github.com/Ajian-Motion/ajian-motion (ZIP:
  https://github.com/Ajian-Motion/ajian-motion/archive/refs/heads/main.zip)
- Python 3.10 or 3.11 with NumPy and SciPy. Pose reconstruction also needs Node.js.
- Read https://github.com/Ajian-Motion/ajian-motion/blob/main/docs/START.md for the
  exact setup per system.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python motion.py --list
```

Run every command from the folder that holds `motion.py`. Keep outputs under a fresh
path in `local/`; the engine protects existing files, so change the name on each run.

## 2. Generate the movement

The engine generates, reconstructs and reuses motion, and you drive it from the
command line.

- Walk, run or sprint along a curve, with a chosen pace and a signed turn. Use one
  route for continuous changes of speed.
- Compose a gesture from timed events (a weight shift, a look, a wave, a nod, a point)
  written as a small scene file.
- Reconstruct a planted-foot motion from 7, 13 or 21 key poses.
- Reuse one of the 200 presets (stairs, sharp turns, vaults, parkour, tool use) or the
  48 featured examples as a starting point.

```sh
python motion.py --example run --seconds 4 --speed 3.42 --turn 60 --out local/run.json
python motion.py --preset stairFlow/ArmDownFree --set seed=731 --out local/descent.json
python motion.py --check local/run.json
```

The checker measures a finished clip against the floor and gravity and names the times
to look at. It assumes flat ground, so it may flag stair or seated poses. See
https://github.com/Ajian-Motion/ajian-motion/blob/main/docs/PRESETS.md for the preset
recipes and https://github.com/Ajian-Motion/ajian-motion/blob/main/docs/FORMAT.md for
the scene and gesture fields.

## 3. Export and bring it into the game

Export the neutral JSON first, then BVH if you only want body motion.

- JSON carries the body poses and, when a preset has them, prop paths. It is what the
  bundled viewer loads for a preview.
- BVH carries skeletal body motion alone, 51 joints, offsets and translation in
  centimetres. It holds no character, no prop geometry and no facial data.

Both are plain data you can version and ship. Download the file into the game's folder:
inside the hub a game cannot load anything from another site or a CDN.

## 4. Play it on a character

The motion is skeletal, so you retarget it onto whatever character the game uses by
mapping Ajian Motion's joints onto that character's bones. Do this once per rig:

- In Blender, import the BVH and retarget it to the target armature, then export the
  character with the clip to GLB for Three.js.
- For an OpenGame character from `get_3d_characters`, whose skeleton uses Mixamo bone
  names, map Ajian Motion's joints to those bones. The hub's directory lists helpers
  for this step (Expy-Kit, UniRig): find them with `search_resources`.

Keep the character's own identity: adapt the motion to how that character should move
rather than forcing a generic walk.

## 5. The license

Read the license map:
https://github.com/Ajian-Motion/ajian-motion/blob/main/NOTICE.md

- Yes: the engine and the motion data you generate from the project's own inputs are
  MIT. You can use, change and ship that JSON or BVH, including in a game you sell,
  keeping the MIT notice.
- No: the bundled Ajian AC02 character has separate, noncommercial terms
  (https://github.com/Ajian-Motion/ajian-motion/blob/main/licenses/AJIAN-CHARACTER.md).
  Do not modify, redistribute, embed or sell it. The MIT grant for the motion data does
  not cover Ajian's likeness or character assets.

The source archive contains no character, and the engine and its tests run without
loading one, so you can generate motion without touching the character terms. If the
game's code is in a public repository, keep the character file, Start.html and the full
kit out of it and out of uploads. For a character you can publish or sell, retarget the
motion onto one you license yourself, such as an OpenGame character used inside a game.

Credit: Ajian Motion by TY (https://github.com/Ajian-Motion/ajian-motion).
