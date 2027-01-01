/**
 * Librerías para un juego web, listas para copiar a su carpeta. En el hub un juego
 * no puede pedir nada a otro sitio, así que no alcanza con decir "usá Three.js":
 * hace falta qué archivo bajar, cuánto pesa y cómo se importa desde la carpeta.
 *
 * La versión va fija. Los ejemplos no son de adorno: `pnpm check:libraries` baja
 * cada archivo, compara su peso con el de acá y corre el ejemplo en un navegador
 * con la misma CSP de los juegos subidos. Al cambiar una versión hay que correrlo.
 * Los textos son para agentes y van en inglés.
 */
export const LIBRARY_JOBS = ["3d", "2d", "physics", "camera", "effects", "sound", "hud", "touch"] as const;
export type LibraryJob = (typeof LIBRARY_JOBS)[number];

export type ReadyLibrary = {
  id: string;
  name: string;
  jobs: readonly LibraryJob[];
  /** El repo, para leer la licencia y la documentación. */
  url: string;
  license: string;
  pkg: string;
  version: string;
  /** `from`: dentro del paquete. `to`: dentro de la carpeta del juego. */
  files: readonly { from: string; to: string; bytes: number }[];
  /** Para el import map, si otro archivo la pide por su nombre. */
  imports?: Readonly<Record<string, string>>;
  /** Otras librerías de esta lista que hacen falta. */
  needs?: readonly string[];
  /** Cuándo elegirla. */
  pick: string;
  /** Un módulo entero, que anda solo en una página vacía. */
  code: string;
  notes?: readonly string[];
};

export const READY_LIBRARIES: readonly ReadyLibrary[] = [
  {
    id: "threejs",
    name: "Three.js",
    jobs: ["3d"],
    url: "https://github.com/mrdoob/three.js",
    license: "MIT",
    pkg: "three",
    version: "0.188.0",
    files: [
      { from: "build/three.module.js", to: "lib/three.module.js", bytes: 675006 },
      { from: "build/three.core.js", to: "lib/three.core.js", bytes: 1500994 },
    ],
    imports: { three: "./lib/three.module.js" },
    pick: "The default for a 3D game. Most examples, models and add-ons are made for it.",
    code: `import * as THREE from "three";

const renderer = new THREE.WebGLRenderer({ antialias: true });
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
camera.position.set(0, 1.5, 4);
camera.lookAt(0, 0, 0);
const box = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshNormalMaterial());
scene.add(box);

const resize = () => {
  const { innerWidth: w, innerHeight: h } = window;
  if (!w || !h) return; // the frame can start at 0 by 0
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
};
addEventListener("resize", resize);
resize();
renderer.setAnimationLoop((ms) => {
  box.rotation.y = ms / 1000;
  renderer.render(scene, camera);
});`,
    notes: [
      "To load a GLB, also copy examples/jsm/loaders/GLTFLoader.js, examples/jsm/utils/BufferGeometryUtils.js and examples/jsm/utils/SkeletonUtils.js to lib/addons/loaders/ and lib/addons/utils/, add \"three/addons/\": \"./lib/addons/\" to the import map, and import { GLTFLoader } from \"three/addons/loaders/GLTFLoader.js\".",
    ],
  },
  {
    id: "playcanvas",
    name: "PlayCanvas",
    jobs: ["3d"],
    url: "https://github.com/playcanvas/engine",
    license: "MIT",
    pkg: "playcanvas",
    version: "2.25.0",
    files: [{ from: "build/playcanvas.min.mjs", to: "lib/playcanvas.js", bytes: 2982314 }],
    pick: "A full 3D engine with entities and components, when Three.js leaves too much to write.",
    code: `import * as pc from "./lib/playcanvas.js";

const canvas = document.createElement("canvas");
document.body.append(canvas);
const app = new pc.Application(canvas);
app.setCanvasFillMode(pc.FILLMODE_FILL_WINDOW);
app.setCanvasResolution(pc.RESOLUTION_AUTO);
addEventListener("resize", () => app.resizeCanvas());

const camera = new pc.Entity("camera");
camera.addComponent("camera", { clearColor: new pc.Color(0.1, 0.12, 0.16) });
camera.setPosition(0, 0, 4);
const light = new pc.Entity("light");
light.addComponent("light");
light.setEulerAngles(45, 30, 0);
const box = new pc.Entity("box");
box.addComponent("render", { type: "box" });
for (const entity of [camera, light, box]) app.root.addChild(entity);
app.on("update", (seconds) => box.rotate(10 * seconds, 40 * seconds, 0));
app.start();`,
  },
  {
    id: "phaser",
    name: "Phaser",
    jobs: ["2d", "physics"],
    url: "https://github.com/phaserjs/phaser",
    license: "MIT",
    pkg: "phaser",
    version: "4.3.0",
    files: [{ from: "dist/phaser.esm.min.js", to: "lib/phaser.js", bytes: 1562034 }],
    pick: "A whole 2D engine: scenes, sprites, tilemaps, input, sound and arcade physics. The default for a platformer or a top-down game.",
    code: `import * as Phaser from "./lib/phaser.js";

class Play extends Phaser.Scene {
  create() {
    this.player = this.add.rectangle(160, 40, 24, 24, 0xfdda24);
    this.physics.add.existing(this.player);
    this.player.body.setCollideWorldBounds(true);
    this.input.on("pointerdown", () => this.player.body.setVelocityY(-220));
  }
}
const game = new Phaser.Game({
  type: Phaser.AUTO,
  width: 320,
  height: 180,
  backgroundColor: "#16324f",
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: "arcade", arcade: { gravity: { x: 0, y: 500 } } },
  scene: Play,
});`,
    notes: ["This is version 4. Many examples on the web are for version 3: check them against the current docs."],
  },
  {
    id: "pixijs",
    name: "PixiJS",
    jobs: ["2d"],
    url: "https://github.com/pixijs/pixijs",
    license: "MIT",
    pkg: "pixi.js",
    version: "8.24.0",
    files: [{ from: "dist/pixi.min.mjs", to: "lib/pixi.js", bytes: 920524 }],
    pick: "Only draws, and very fast: thousands of sprites. Choose it when you want to write the rules yourself.",
    code: `import { Application, Graphics } from "./lib/pixi.js";

const app = new Application();
await app.init({ resizeTo: window, background: "#16324f", antialias: true });
document.body.append(app.canvas);
const star = new Graphics().star(0, 0, 5, 40).fill("#fdda24");
app.stage.addChild(star);
app.ticker.add((ticker) => {
  star.position.set(app.screen.width / 2, app.screen.height / 2);
  star.rotation += 0.02 * ticker.deltaTime;
});`,
  },
  {
    id: "littlejs",
    name: "LittleJS",
    jobs: ["2d"],
    url: "https://github.com/KilledByAPixel/LittleJS",
    license: "MIT",
    pkg: "littlejsengine",
    version: "1.31.11",
    files: [{ from: "dist/littlejs.esm.min.js", to: "lib/littlejs.js", bytes: 720976 }],
    pick: "A small 2D engine with its own sound, particles and tile collisions. Good for pixel art and arcade games.",
    code: `import * as LJS from "./lib/littlejs.js";

let angle = 0;
LJS.engineInit(
  () => LJS.setCameraPos(LJS.vec2(0, 0)),
  () => { angle += 0.02; },
  () => {},
  () => LJS.drawRect(LJS.vec2(0, 0), LJS.vec2(6, 6), LJS.rgb(0.99, 0.85, 0.14), angle),
  () => {},
);`,
  },
  {
    id: "rapier",
    name: "Rapier 3D",
    jobs: ["physics"],
    url: "https://github.com/dimforge/rapier",
    license: "Apache-2.0",
    pkg: "@dimforge/rapier3d-compat",
    version: "0.21.0",
    files: [{ from: "dist/rapier.mjs", to: "lib/rapier3d.js", bytes: 4340292 }],
    pick: "Real 3D physics: gravity, collisions, joints, a character controller. Add it once the controls feel right without it.",
    code: `import RAPIER from "./lib/rapier3d.js";

await RAPIER.init();
const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
world.createCollider(RAPIER.ColliderDesc.cuboid(10, 0.1, 10));
const ball = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 3, 0));
world.createCollider(RAPIER.ColliderDesc.ball(0.5), ball);
// Fixed steps: the game plays the same on a fast and on a slow screen.
let before = performance.now(), owed = 0;
requestAnimationFrame(function frame(now) {
  owed = Math.min(owed + (now - before) / 1000, 0.1);
  before = now;
  for (; owed >= world.timestep; owed -= world.timestep) world.step();
  // copy ball.translation() and ball.rotation() to your mesh here
  requestAnimationFrame(frame);
});`,
    notes: ["Use the -compat package: it carries the WebAssembly inside the .js file, so there is no second file to find. It weighs 4 MB, a sixth of what a game can weigh."],
  },
  {
    id: "rapier2d",
    name: "Rapier 2D",
    jobs: ["physics"],
    url: "https://github.com/dimforge/rapier",
    license: "Apache-2.0",
    pkg: "@dimforge/rapier2d-compat",
    version: "0.21.0",
    files: [{ from: "dist/rapier.mjs", to: "lib/rapier2d.js", bytes: 3409863 }],
    pick: "Real 2D physics for stacks, ropes and vehicles. For jumping and bumping into walls, what Phaser brings is enough.",
    code: `import RAPIER from "./lib/rapier2d.js";

await RAPIER.init();
const world = new RAPIER.World({ x: 0, y: -9.81 });
world.createCollider(RAPIER.ColliderDesc.cuboid(10, 0.1));
const ball = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 3));
world.createCollider(RAPIER.ColliderDesc.ball(0.5), ball);
let before = performance.now(), owed = 0;
requestAnimationFrame(function frame(now) {
  owed = Math.min(owed + (now - before) / 1000, 0.1);
  before = now;
  for (; owed >= world.timestep; owed -= world.timestep) world.step();
  requestAnimationFrame(frame);
});`,
  },
  {
    id: "camera-controls",
    name: "Camera Controls",
    jobs: ["camera"],
    url: "https://github.com/yomotsu/camera-controls",
    license: "MIT",
    pkg: "camera-controls",
    version: "3.1.2",
    files: [{ from: "dist/camera-controls.module.min.js", to: "lib/camera-controls.js", bytes: 62817 }],
    needs: ["threejs"],
    pick: "A smooth camera for Three.js that orbits, follows and zooms, with mouse and with fingers.",
    code: `import * as THREE from "three";
import CameraControls from "./lib/camera-controls.js";

CameraControls.install({ THREE });
const renderer = new THREE.WebGLRenderer();
document.body.append(renderer.domElement);
renderer.setSize(innerWidth || 320, innerHeight || 180);
const scene = new THREE.Scene();
scene.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshNormalMaterial()));
const camera = new THREE.PerspectiveCamera(60, (innerWidth || 320) / (innerHeight || 180), 0.1, 100);
const controls = new CameraControls(camera, renderer.domElement);
controls.setLookAt(0, 6, 10, 0, 0, 0, false);
controls.dollyTo(4, true); // true: gets there smoothly
let before = performance.now();
renderer.setAnimationLoop((now) => {
  controls.update(Math.max(0, now - before) / 1000);
  before = now;
  renderer.render(scene, camera);
});`,
    notes: ["To follow a player, call controls.moveTo(x, y, z, true) in the loop with a steady point, not with the body that bobs."],
  },
  {
    id: "postprocessing",
    name: "Postprocessing",
    jobs: ["effects"],
    url: "https://github.com/pmndrs/postprocessing",
    license: "Zlib",
    pkg: "postprocessing",
    version: "6.39.7",
    files: [{ from: "build/index.js", to: "lib/postprocessing.js", bytes: 636860 }],
    needs: ["threejs"],
    pick: "Glow, vignette, depth of field and color for Three.js. Add one effect at a time and measure on a phone.",
    code: `import * as THREE from "three";
import { BloomEffect, EffectComposer, EffectPass, RenderPass, VignetteEffect } from "./lib/postprocessing.js";

const renderer = new THREE.WebGLRenderer({ antialias: false, stencil: false, depth: false });
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, (innerWidth || 320) / (innerHeight || 180), 0.1, 100);
camera.position.z = 4;
scene.add(new THREE.Mesh(new THREE.TorusKnotGeometry(1, 0.3), new THREE.MeshBasicMaterial({ color: 0xffc46b })));
const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
composer.setSize(innerWidth || 320, innerHeight || 180);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new EffectPass(camera, new BloomEffect({ intensity: 1.2 }), new VignetteEffect()));
renderer.setAnimationLoop(() => composer.render());`,
    notes: ["This version works with Three.js from 0.168 to 0.188. Update the two together."],
  },
  {
    id: "zzfx",
    name: "ZzFX",
    jobs: ["sound"],
    url: "https://github.com/KilledByAPixel/ZzFX",
    license: "MIT",
    pkg: "zzfx",
    version: "1.4.0",
    files: [{ from: "ZzFX.js", to: "lib/zzfx.js", bytes: 10301 }],
    pick: "Shots, jumps and hits made with code while the game runs, with no sound files. For WAV files, use generate_sound.",
    code: `import { zzfx, ZZFX } from "./lib/zzfx.js";

const coin = [, , 1675, , 0.06, 0.24, 1, 1.82, , , 837, 0.06];
addEventListener("pointerdown", () => {
  ZZFX.audioContext.resume(); // the browser keeps sound off until the first press
  zzfx(...coin);
});`,
  },
  {
    id: "animejs",
    name: "Anime.js",
    jobs: ["hud"],
    url: "https://github.com/juliangarnier/anime",
    license: "MIT",
    pkg: "animejs",
    version: "5.1.0",
    files: [{ from: "dist/bundles/anime.esm.min.js", to: "lib/anime.js", bytes: 131138 }],
    pick: "Life bars, counters, menus and screen changes, with good curves.",
    code: `import { animate } from "./lib/anime.js";

const bar = document.createElement("div");
bar.style.cssText = "height:16px;width:10%;background:#fdda24";
document.body.append(bar);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
animate(bar, { width: "60%", duration: calm ? 0 : 400, ease: "outQuad" });`,
  },
  {
    id: "nipplejs",
    name: "nipplejs",
    jobs: ["touch"],
    url: "https://github.com/yoannmoinet/nipplejs",
    license: "MIT",
    pkg: "nipplejs",
    version: "1.0.4",
    files: [{ from: "dist/index.mjs", to: "lib/nipplejs.js", bytes: 21081 }],
    pick: "An on-screen joystick for the thumb. Put it in from the start: many people play on a phone.",
    code: `import nipplejs from "./lib/nipplejs.js";

const zone = document.createElement("div");
zone.style.cssText = "position:fixed;left:0;bottom:0;width:50%;height:60%;touch-action:none";
document.body.append(zone);
const move = { x: 0, y: 0 };
const stick = nipplejs.create({ zone, mode: "dynamic", color: "#fdda24" });
stick.on("move", ({ data }) => Object.assign(move, data.vector)); // from -1 to 1, and y grows upward
stick.on("end", () => Object.assign(move, { x: 0, y: 0 }));`,
  },
];

const CDN = "https://cdn.jsdelivr.net/npm";
export const libraryFileUrl = ({ pkg, version }: ReadyLibrary, from: string) => `${CDN}/${pkg}@${version}/${from}`;

const size = (bytes: number) => (bytes < 1_000_000 ? `${Math.ceil(bytes / 1000)} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`);

/** Ella y las que necesita, primero las que necesita. */
export function withNeeds(library: ReadyLibrary): ReadyLibrary[] {
  const needed = (library.needs ?? []).map((id) => READY_LIBRARIES.find((l) => l.id === id)!);
  return [...new Set([...needed.flatMap(withNeeds), library])];
}

/** El import map de una página que usa esa librería, o null si no le hace falta. */
export function importMapOf(library: ReadyLibrary): Record<string, string> | null {
  const imports = Object.assign({}, ...withNeeds(library).map((l) => l.imports ?? {}));
  return Object.keys(imports).length > 0 ? imports : null;
}

export function librariesFor(job?: LibraryJob): readonly ReadyLibrary[] {
  return job ? READY_LIBRARIES.filter((l) => l.jobs.includes(job)) : READY_LIBRARIES;
}

/** Una línea por librería, para elegir. */
export const libraryLine = (l: ReadyLibrary) => `- ${l.name} [${l.id}] (${l.jobs.join(", ")}): ${l.pick} ${size(l.files.reduce((sum, f) => sum + f.bytes, 0))}, ${l.license}.`;

/** Todo lo que hace falta para usarla en un juego del hub. */
export function libraryText(library: ReadyLibrary): string {
  const imports = importMapOf(library);
  return [
    `## ${library.name} ${library.version} [${library.id}]`,
    library.pick,
    `License: ${library.license}. Source and docs: ${library.url}`,
    [
      "Copy into the game's folder:",
      ...withNeeds(library).flatMap((l) => l.files.map((f) => `- ${f.to} (${size(f.bytes)}) from ${libraryFileUrl(l, f.from)}`)),
    ].join("\n"),
    ...(imports ? [`In index.html, before any module:\n\`\`\`html\n<script type="importmap">${JSON.stringify({ imports })}</script>\n\`\`\``] : []),
    `A module that works as it is, at the root of the game's folder:\n\`\`\`js\n${library.code}\n\`\`\``,
    ...(library.notes ?? []),
  ].join("\n\n");
}
