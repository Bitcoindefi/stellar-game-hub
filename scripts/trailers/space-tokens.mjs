/** Space Tokens: de la órbita al suelo, del suelo a la galaxia y, del otro lado del salto, los corsarios. */

const FIRSTS = ["descended", "lifted", "stowed", "released", "scanned", "delivered", "sold", "climate", "planted", "founded", "harvested"];

/** Rueda del mouse: para adelante baja, para atrás sube. */
async function wheel(k, notches, beat = 90) {
  for (let n = 0; n < Math.abs(notches); n++) {
    await k.page.mouse.wheel(0, notches > 0 ? -120 : 120);
    await k.sleep(beat);
  }
}

/** Dentro de la página: hacia dónde queda el animal más cercano, visto desde la cámara. */
function nearestAnimal() {
  const { live } = window.__st.viaje;
  const world = live.world.now;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const ship = live.ship.dir;
  const up = live.cam.fwd;
  const right = [up[1] * ship[2] - up[2] * ship[1], up[2] * ship[0] - up[0] * ship[2], up[0] * ship[1] - up[1] * ship[0]];
  const found = world.things
    .filter((t) => t.thing.kind === "fauna" && t.phase === "home")
    .map((t) => ({ away: dot(t.dir, ship), dir: t.dir }))
    .sort((a, b) => b.away - a.away)[0];
  if (!found) return null;
  const v = found.dir.map((x, i) => x - ship[i] * found.away);
  const n = Math.hypot(...v) || 1;
  return { x: dot(v, right) / n, y: dot(v, up) / n, d: Math.acos(Math.min(1, found.away)) * world.spec.R };
}

/** Vuela hasta tener un animal debajo. */
async function chase(k, ms) {
  const { keyboard } = k.page;
  for (let t = 0; t < ms; t += 66) {
    const to = await k.eval(nearestAnimal);
    if (!to || to.d < 1.2) break;
    const keys = (to.y > 0.38 ? "w" : to.y < -0.38 ? "s" : "") + (to.x > 0.38 ? "d" : to.x < -0.38 ? "a" : "");
    for (const key of "wasd") await keyboard[keys.includes(key) ? "down" : "up"](key);
    await k.sleep(66);
  }
  for (const key of "wasd") await keyboard.up(key);
}

/** Si alguien dejó un pedido en una tarjeta, le dice que ahora no, para que no tape el vuelo, y espera a que el copiloto termine de contarlo. */
async function decline(k, patience = 0) {
  const asked = await k.until(() => document.querySelector(".vj-offer .ghost") !== null, null, patience).catch(() => false);
  if (!asked) return;
  await k.click(".vj-offer .ghost");
  // El mouse, donde no señale a nadie.
  await k.moveTo(0.95, 0.4);
  await k.sleep(7000);
}

/** Corta la llamada. */
async function hangUp(k) {
  await k.eval(() => window.__st.store.setState({ panel: null }));
  await k.moveTo(0.95, 0.4);
  await decline(k, 4000);
}

/** Dentro de la página: la estrella más cercana, a un salto, con planetas para ver al llegar. */
function nextStar() {
  const { actions, store, systems } = window.__st;
  const { at } = store.getState();
  const here = systems.find((s) => s.id === at);
  const away = ({ gpos: [x, z] }) => Math.hypot(x - here.gpos[0], z - here.gpos[1]);
  return systems.filter((s) => s.id !== at && s.members.length >= 3 && actions.inJumpRange(s.id)).sort((a, b) => away(a) - away(b))[0]?.id;
}

/** Del suelo al mapa de estrellas sin cortes, y de ahí a otra estrella. */
async function leap(k, map = 1000, arrival = 900) {
  await k.sleep(300);
  await k.key("m");
  await k.until(() => window.__st.store.getState().view === "galaxy");
  await k.sleep(map);
  await k.eval((id) => window.__st.actions.jumpTo(id), await k.eval(nextStar));
  await k.until(() => window.__st.store.getState().view === "system");
  await k.sleep(arrival);
}

/** Dentro de la página: el corsario más cercano, en los ejes de la pantalla. Cerca del borde del sistema, además, para dónde queda el centro. */
function nearestCorsair() {
  const { rt, store, systems, viaje } = window.__st;
  const { yaw } = viaje.live.cam;
  const { ship } = rt;
  const onScreen = (x, z, d) => [(x * Math.cos(yaw) - z * Math.sin(yaw)) / d, (-x * Math.sin(yaw) - z * Math.cos(yaw)) / d];
  const [found] = rt.enemies
    .filter((e) => e.alive)
    .map((e) => ({ x: e.x - ship.x, z: e.z - ship.z }))
    .sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
  if (!found) return null;
  const d = Math.hypot(found.x, found.z);
  const far = Math.hypot(ship.x, ship.z);
  const { edge } = systems.find((s) => s.id === store.getState().at);
  return { d, to: onScreen(found.x, found.z, d), home: far > edge * 0.75 ? onScreen(-ship.x, -ship.z, far) : null };
}

/**
 * Pelea: dispara sin soltar, se acerca al que está lejos y rodea al que está cerca. Con `arms`, va cambiando de arma; con
 * `under`, se le pone a esa distancia por debajo, para que se lo vea entero en pantalla.
 */
async function fight(k, ms, { arms = "", under = 0, won = () => false } = {}) {
  const { keyboard } = k.page;
  await keyboard.down(" ");
  for (let t = 0; t < ms && !(await k.eval(won)); t += 100) {
    if (arms && t % 1500 === 0) await k.key(arms[(t / 1500) % arms.length]);
    const near = await k.eval(nearestCorsair);
    const place = near && [near.to[0] * near.d, near.to[1] * near.d - under];
    const away = place && Math.hypot(...place);
    const [x, y] = !near ? [0, 0] : (near.home ?? (away > (under ? 12 : 60) ? place.map((v) => v / away) : [near.to[1], -near.to[0]]));
    const keys = (y > 0.38 ? "w" : y < -0.38 ? "s" : "") + (x > 0.38 ? "d" : x < -0.38 ? "a" : "");
    for (const key of "wasd") await keyboard[keys.includes(key) ? "down" : "up"](key);
    await k.sleep(100);
  }
  for (const key of [..."wasd", " "]) await keyboard.up(key);
}

/** Deja una nave enemiga a tiro. `wave` es la oleada: cuántas vienen y cuáles. Con `boss`, viene la nave insignia y la propia llega con todo comprado. */
async function ambush(k, wave, boss = false) {
  await k.until(() => window.__st.store.getState().view === "system" && !window.__st.store.getState().transitioning);
  await k.eval(({ wave, boss }) => {
    const { actions, rt, store } = window.__st;
    const { upgrades } = store.getState();
    const bought = boss ? { laser: 3, plasma: 3, missile: 3, shield: 3 } : { laser: 2, missile: 1, shield: 2 };
    store.setState({ panel: null, raidsOff: false, upgrades: { ...upgrades, ...bought } });
    if (boss) rt.director.bossAt = wave;
    actions.forceWave(wave);
  }, { wave, boss });
  await k.until((boss) => window.__st.store.getState()[boss ? "bossHere" : "corsairsHere"], boss);
  for (let t = 0; t < 12_000 && ((await k.eval(nearestCorsair))?.d ?? 999) > 90; t += 100) await k.sleep(100);
}

/** Vuela al ras hasta encontrar un animal que levantar. Si en `patience` ms llaman, primero dice que no. */
async function hunt(k, patience = 0) {
  await k.hold();
  await k.sleep(1500);
  await decline(k, patience);
  await chase(k, 9000);
}

/** Atiende al embajador que está llamando. */
async function answer(k) {
  await k.eval(() => window.__st.store.setState({ panel: "comms" }));
  await k.sleep(2500);
}

const LONG = [
  {
    name: "dive",
    seconds: 5,
    async play(k) {
      await k.sleep(900);
      await wheel(k, 3, 200);
      await k.press("w", 3400);
    },
  },
  { name: "beam", seconds: 4.2, ready: (k) => hunt(k, 15_000), play: (k) => k.press(" ", 3000) },
  { name: "call", seconds: 3.2, ready: answer },
  { name: "jump", seconds: 7.4, take: "end", ready: hangUp, play: (k) => leap(k, 1600, 1700) },
  {
    name: "boss",
    seconds: 13,
    take: "end",
    ready: (k) => ambush(k, 7, true),
    async play(k) {
      await fight(k, 25_000, { arms: "321", under: 42, won: () => !window.__st.store.getState().bossHere });
      await k.sleep(1500);
    },
  },
];

export const plan = {
  url: "https://spacetokens.vercel.app/?lang=en&debug",
  alt: {
    es: "Una nave azul cae desde la órbita a un mundo de montañas y bahías, levanta un animal con un rayo, atiende la llamada de un embajador alienígena, sube hasta que el planeta es un punto en un mapa de estrellas, salta a otra y pelea contra los corsarios que la esperan.",
    en: "A blue ship drops from orbit into a world of mountains and bays, lifts an animal with a beam, takes a call from an alien ambassador, climbs until the planet is a dot on a map of stars, jumps to another one and fights the corsairs waiting there.",
  },
  close: { paper: "#2d1b52", ink: "#fff4d6", accent: "#ff6a45", seconds: 1.6 },
  // La misma partida con más aire y con lo que suena: el motor, el rayo, el salto, los disparos y la música del juego.
  full: {
    alt: {
      es: "Una nave azul cae desde la órbita a un mundo de montañas y bahías, levanta un animal con un rayo y atiende la llamada de un embajador alienígena. Sube del suelo al mapa de estrellas, salta a otra, se abre paso entre corsarios y vuela en pedazos a su nave insignia. Suenan la música del juego, el motor, el salto y los disparos.",
      en: "A blue ship drops from orbit into a world of mountains and bays, lifts an animal with a beam and takes a call from an alien ambassador. It climbs from the ground to the star map, jumps to another star, fights its way through corsairs and blows up their flagship. You hear the game's music, the engine, the jump and the shots.",
    },
    close: { paper: "#2d1b52", ink: "#fff4d6", accent: "#ff6a45", seconds: 2.4 },
    shots: LONG,
  },
  // Sin las ayudas de los primeros minutos: es la partida de alguien que ya sabe volar.
  before: (k) => k.page.addInitScript(() => localStorage.setItem("spacetokens-cabina", '["fly","out","down","jump"]')),
  async open(k) {
    await k.sleep(5000);
    await k.click(/^Fly$/);
    await k.sleep(12_000);
    await k.eval((firsts) => window.__st.store.setState({ lesson: "done", firsts, errandsDone: 1 }), FIRSTS);
    await k.moveTo(0.5, 0.4);
    await k.sleep(1500);
  },
  shots: [
    {
      name: "dive",
      seconds: 3.9,
      async play(k) {
        await k.sleep(500);
        await wheel(k, 3, 160);
        await k.press("w", 3000);
      },
    },
    {
      name: "beam",
      seconds: 2.1,
      ready: (k) => hunt(k),
      play: (k) => k.press(" ", 2500),
    },
    {
      name: "call",
      seconds: 2.1,
      ready: answer,
    },
    {
      name: "jump",
      seconds: 6,
      take: "end",
      from: 0.3,
      ready: hangUp,
      play: (k) => leap(k),
    },
    {
      name: "fight",
      seconds: 4.2,
      ready: (k) => ambush(k, 2),
      play: (k) => fight(k, 9000),
    },
  ],
};
