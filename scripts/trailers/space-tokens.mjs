/** Space Tokens: de la órbita al suelo y del suelo a la galaxia, sin cortes de cámara. */

const FIRSTS = ["descended", "lifted", "stowed", "scanned", "delivered", "sold", "climate", "planted", "founded", "harvested"];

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

export const plan = {
  url: "https://spacetokens.vercel.app/?lang=en&debug",
  alt: {
    es: "Una nave azul cae desde la órbita a un mundo de montañas y bahías, levanta un animal con un rayo, atiende la llamada de un embajador alienígena y vuelve a subir hasta que el planeta es un punto en un mapa de estrellas.",
    en: "A blue ship drops from orbit into a world of mountains and bays, lifts an animal with a beam, takes a call from an alien ambassador and climbs again until the planet is a dot on a map of stars.",
  },
  close: { paper: "#2d1b52", ink: "#fff4d6", accent: "#ff6a45" },
  async open(k) {
    await k.sleep(5000);
    await k.click(/^Fly$/);
    await k.sleep(12_000);
    // Sin las ayudas de los primeros minutos: es la partida de alguien que ya sabe volar.
    await k.eval((firsts) => window.__st.store.setState({ lesson: "done", firsts, errandsDone: 1 }), FIRSTS);
    await k.moveTo(0.5, 0.4);
    await k.sleep(1500);
  },
  shots: [
    {
      name: "dive",
      seconds: 4.6,
      async play(k) {
        await k.sleep(500);
        await wheel(k, 3, 160);
        await k.press("w", 3000);
      },
    },
    {
      name: "beam",
      seconds: 2.5,
      async ready(k) {
        await k.hold();
        await k.sleep(1500);
        await chase(k, 9000);
      },
      play: (k) => k.press(" ", 2500),
    },
    {
      name: "call",
      seconds: 2.6,
      async ready(k) {
        await k.eval(() => window.__st.store.setState({ panel: "comms" }));
        await k.sleep(2500);
      },
    },
    {
      name: "climb",
      seconds: 3.6,
      async ready(k) {
        await k.eval(() => window.__st.store.setState({ panel: null }));
        await k.sleep(1500);
      },
      async play(k) {
        await k.sleep(200);
        await wheel(k, -30, 110);
      },
    },
    {
      name: "map",
      seconds: 2.6,
      async play(k) {
        await k.key("m");
        await k.sleep(700);
        await wheel(k, -8, 150);
      },
    },
  ],
};
