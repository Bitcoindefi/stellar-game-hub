# Build a game with AI: direction, playtests and a toolbox

This guide is for a coding agent making a web game for Stellar Game Hub with a
person. It is not about the hub's rules (size limits, the sandbox, how a game
gets published): that is `get_game_guide`. It is about the craft of getting a
good game out of a model, playtesting it, and picking the right tool for the
kind of game you are making.

It is curated from "How to Build Almost Anything with AI: 228 GitHub Repos,
Skills & Prompts" by @everyonebpup
(https://x.com/everyonebpup/status/2137120456121409974), kept to the parts that
help build browser games and dropped where it went into CAD or film. The tools
it names that already live in the hub's directory are not repeated here: reach
for them with `search_resources` and `search_3d_models`.

## Reuse before you generate

The most expensive habit in vibe coding a game is writing a collision system, a
lighting pass or a map generator from scratch. A mature open-source library
almost always exists, costs no tokens to write, and has been tested by more
people than your project ever will. Knowing which wheel to pull off GitHub beats
a longer prompt.

- Before you generate, search. The hub's directory now carries a set of web-game
  libraries picked for exactly this: `search_resources` surfaces engines
  (three.js, Babylon.js, PlayCanvas, LittleJS), physics and camera (Rapier,
  camera-controls), visual quality (postprocessing, shaders, VFX, fluid),
  procedural worlds (map, tree and terrain generators), sound (ZzFX), HUD motion
  (anime), a mobile joystick (nipplejs) and shipping (single-file bundling).
  Reach for those by name instead of reinventing them. For the ones you will use
  most, `get_web_libraries` gives the files to copy and a module that already runs
  inside the hub, where a game can't load anything from a CDN. The hub's
  `docs/recursos-para-crear-juegos.md` has the full list with per-tool notes.
- A classic combo for a 3D browser game is three.js for the scene, Rapier for
  physics, postprocessing for the finish and ZzFX for sound. A reusable way to
  ask for it: name the engine and libraries, then the genre, then the mechanics,
  then two standing rules: "favor mature open-source libraries" and "when it's
  done, open the browser, playtest it yourself, screenshot it, check FPS and
  collisions, keep optimizing, and package it as a single shareable page". Reuse
  is what makes that possible: the tokens you don't spend reinventing physics or
  shaders go into feel and self-playtesting instead.
- Check the license before you ship, not after. Most of these are permissive
  (MIT, Apache-2.0, zlib). Watch two in particular: LYGIA is the real exception,
  under the Prosperity license, which is noncommercial (a 30-day commercial trial
  only), so swap it for something else in a paid game or get a license from the
  author; and WaveFunctionCollapse ships MIT code, but its sample images and tiles
  are outside that license, so bring your own art. Inside the hub, keep multiplayer
  (Trystero) for a game hosted on its own site: the sandbox blocks WebSockets and
  outside requests, so an uploaded game is single player.

This set of web-game libraries is curated from a post by @JamesDa55049936
(https://x.com/JamesDa55049936/status/2138417351460864376). Credit and check
each project's license and current state before you rely on it.

## Direct the model, don't say "better"

The most expensive word in a creative conversation is "better": it gives
permission to change everything, including the 90% that was already right.

- Name the one thing to keep and the one thing to change, not a wish list. "I
  like the wide stance and the single eye. Drop the antenna and make the metal
  look like a used tool." A reference image carries over everything you did not
  mention, so say what you are taking from it and what you are not.
- A screenshot with a badly drawn red circle beats a paragraph of vocabulary.
  "This bar at the bottom disappears when the character turns" is a specific,
  fixable note.
- Ask for a precise second version, not a better one. Change one variable and
  keep the rest, so you can tell what the change did.
- When a new version goes backwards, the delightful accident from the last one
  is usually what vanished. Point at it by name before asking for the next pass.

A prompt is today's job. A skill is how you want a job that keeps coming back
handled every time. If you find yourself writing the same correction on three
projects, that is a skill worth keeping. Keep the ones that produce something
you can look at: a screenshot with the collision marked, a list of broken
links, a replay of the route that got the player stuck. A reviewer that can
only tell you the work looks great is worth nothing.

## A browser game people play twice

Favor an idea you can say in one sentence: "You are a small robot in a dark
warehouse. You have to carry a battery back to the door, but the battery covers
your only headlight." That sentence already tells you the loop, the tension and
the trailer.

- Build the smallest version that plays from start to end with plain shapes, and
  a restart that always works, before any art. If it is not fun with boxes,
  changing the rules is cheaper than changing the art.
- The most brutal test: hand the keyboard to someone who has not read the
  prompt, and stay quiet. If they find the goal on their own, you have a game.
  If they spend 45 seconds fighting a decorative pipe, you have learned where
  the read is wrong.
- Break it on purpose. Walk into a wall diagonally. Interact before you are
  allowed to. Restart while carrying an object, walk back to where it was, and
  see if you can pick up a second invisible copy. These are the bugs a trailer
  never shows.
- Weight is a feature. A small robot can feel heavy if it takes a moment to
  build speed and leans into a stop; a big one can feel like a mouse pointer if
  it turns instantly. Make two versions and play the same corner. If it feels
  floaty but you keep missing the pickup, try stronger braking before you widen
  the interaction radius: a giant invisible pickup circle hides the real
  problem until two objects sit side by side.
- Attach the camera to a stable target that follows the body, not to the body
  itself. The character can bob with every step while the view glides. Most
  people feel the difference before they can name it.
- A ghost of the player's previous run turns the second attempt into a race
  against their own shortcut, for very little code.

Engines that fit inside the hub's frame (plain files, no outside requests):
three.js (https://github.com/mrdoob/three.js), Phaser
(https://github.com/phaserjs/phaser), Babylon.js
(https://github.com/BabylonJS/Babylon.js), PlayCanvas
(https://github.com/playcanvas/engine) and PixiJS
(https://github.com/pixijs/pixijs). For physics and navigation once the
controller feels right: Rapier (https://github.com/dimforge/rapier) and
Recast Navigation (https://github.com/recastnavigation/recastnavigation). Big
native engines (Godot, Unity, Unreal) rarely fit a direct upload; the hub's
guide and `docs/recursos-para-crear-juegos.md` cover when and how. Keep
multiplayer in mind only if the game lives on its own site: the hub's sandbox
blocks WebSockets and outside requests, so a hosted upload is single player.

## 3D in the browser

- For a model someone rotates on a page, google/model-viewer
  (https://github.com/google/model-viewer) is the smallest path; with React,
  react-three-fiber (https://github.com/pmndrs/react-three-fiber) and drei
  (https://github.com/pmndrs/drei) give you scene structure and controls.
- Keep a known good glTF sample next to your scene. If the sample loads and your
  model does not, the export is wrong; if neither loads, check the page, the
  paths and the console. This beats "please fix WebGL" every time.
- Watch the texture math. Half the width and half the height is a quarter of the
  pixels, but the file does not shrink by the same factor. Keep the texture the
  lens looks at large and shrink the ones nobody studies, like the soles of the
  feet.
- For finishing passes and performance, pmndrs/postprocessing
  (https://github.com/pmndrs/postprocessing) and three-mesh-bvh
  (https://github.com/gkjohnson/three-mesh-bvh), the latter only once profiling
  points at a bottleneck.
- For characters and props, search the hub's directory first with
  `search_resources` (OpenGame characters, which are in game only) and
  `search_3d_models` (Polyfork) rather than generating or modeling from scratch.
  Follow each file's license and never redistribute an in game only file.

## Pixel and 2D games

- Look at a sprite animation against a plain grid. If the belt jumps while the
  feet are meant to be still, something moved inside the sprite cell, and a
  prettier background only hides it.
- PixiJS (https://github.com/pixijs/pixijs) when you want a fast 2D scene and to
  own the logic. For original sprites and animation cells, agent-sprite-forge
  (https://github.com/0x0funky/agent-sprite-forge) and pixelcore
  (https://github.com/xikhar/pixelcore). Compare the loop at native resolution,
  not scaled up.

## UI and a HUD that gets out of the way

- Write the brief as a situation, not "a beautiful screen". "A mechanic holds a
  phone in one hand, knows which part makes noise, has no idea what it is
  called" tells you where the labels, the search box and the model belong. "You
  have to carry the battery back in the dark" is a better headline than
  "Experience a next generation robotics simulation".
- A HUD shows only what the moment needs. When the robot grabs the battery and
  the light dies, "Battery loaded" and "Return to the door" is the whole
  interface for that beat. A label that reads well in a still can be the most
  annoying thing on screen in motion: settle that with a five second recording,
  not an argument.
- Stress the layout cheaply. Replace every label with the longest real string,
  switch a number to "unavailable", and turn the phone sideways. That is when
  you find out whether you have a design system or one lucky screenshot.
- Keep a tiny component page with every state side by side. It doubles as a
  style guide and a place to try horrible strings without replaying the whole
  game.
- For interface references in a single consistent style (menu, HUD, pause,
  results), use OpenGame's Game UI Database through `search_resources`, or the
  `crear-juego` skill in this repo. They are references for hierarchy and
  spacing, not art to copy.

## Motion, feel and sound

- Web motion lives in GSAP (https://github.com/greensock/GSAP), Motion
  (https://github.com/motiondivision/motion) and anime
  (https://github.com/juliangarnier/anime); for a small vector animation,
  lottie-web (https://github.com/airbnb/lottie-web). A hover spring and a film
  you render frame by frame have very different ideas about time, so match the
  tool to the job. The hub's directory has easing curves and shader references
  under `search_resources`; reuse them and honor prefers-reduced-motion.
- Mind the loop seam. A full turn over 120 frames is 360 times the frame index
  divided by 120, so frame 119 lands at 357 degrees and the next frame is 0
  again. Adding a separate 360 degree frame shows the start twice and the loop
  stutters.
- Sound sells the contact. Put the click exactly where the latch closes, then
  try it two frames early and two late; one version will feel like the battery
  is loose. Leave a little quiet around a blackout or a big beat, or the
  audience misses the moment the world gets smaller. Check it on a phone speaker
  and on headphones, then mute it and watch again. jsfxr
  (https://github.com/chr15m/jsfxr), which the directory lists as sfxr, makes
  procedural cues; Tone.js (https://github.com/Tonejs/Tone.js) schedules browser
  audio against game events. Audio can only start after the first tap or key,
  which is a hub rule as much as a browser one.

## Reviews and skills worth keeping

- Give a builder a precise task and a reviewer the brief, the output and the
  test criteria, and let the reviewer look at the result before it reads the
  builder's enthusiastic account of what a great job it did.
- Bring a repository in through the smallest test in a disposable project, keep
  the version that worked, and save a short note on why you installed it.
- Skill libraries worth reading: anthropics/skills
  (https://github.com/anthropics/skills), openai/skills
  (https://github.com/openai/skills) and agents.md
  (https://github.com/agentsmd/agents.md). Game specific:
  Donchitos/Claude-Code-Game-Studios
  (https://github.com/Donchitos/Claude-Code-Game-Studios) for splitting a larger
  project into roles, and awesome-gamedev-agent-skills
  (https://github.com/gamedev-skills/awesome-gamedev-agent-skills) for a skill
  tied to a specific engine or task.

Source and credit: "How to Build Almost Anything with AI" by @everyonebpup,
https://x.com/everyonebpup/status/2137120456121409974. Check each project's
license and current state before you rely on it.
