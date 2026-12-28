/**
 * Neverball: el primer nivel de Easy, de las primeras monedas a la meta, y el
 * comienzo de Medium. El juego corre en WebAssembly y no cuenta dónde está la
 * bola: `pilot` la busca en su memoria y la lleva por los puntos de una ruta con
 * las flechas, como la llevaría una persona.
 */

/** Dentro de la página. Las medidas del mapa son 64 veces las del juego. */
function pilot() {
  for (const name of ["instantiate", "instantiateStreaming"]) {
    const original = WebAssembly[name];
    WebAssembly[name] = async (...args) => {
      const result = await original.apply(WebAssembly, args);
      const memories = [...Object.values((result.instance ?? result).exports ?? {}), ...Object.values(args[1] ?? {}).flatMap((m) => Object.values(m))];
      window.__memory = memories.find((m) => m instanceof WebAssembly.Memory) ?? window.__memory;
      return result;
    };
  }
  const floats = () => new Float32Array(window.__memory.buffer);
  const CODES = { ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39 };
  const held = {};
  const key = (name, down) => {
    if (Boolean(held[name]) === down) return;
    held[name] = down;
    const event = new KeyboardEvent(down ? "keydown" : "keyup", { key: name, code: name, keyCode: CODES[name], which: CODES[name], bubbles: true, cancelable: true });
    (document.activeElement ?? document.body).dispatchEvent(event);
  };
  const release = () => Object.keys(CODES).forEach((name) => key(name, false));
  let spots = [];
  let ball = -1;

  /** Todo lo que en la memoria está donde arranca la bola. */
  window.__look = (x, y) => {
    const f = floats();
    spots = [];
    for (let i = 0; i < f.length - 2; i++) if (f[i] === x / 64 && f[i + 2] === -y / 64 && f[i + 1] > 0 && f[i + 1] < 1) spots.push([i, f[i + 2]]);
    key("ArrowUp", true);
    return spots.length;
  };
  /** La bola es lo que se movió. */
  window.__found = () => {
    const f = floats();
    release();
    ball = spots.find(([i, z]) => Math.abs(f[i + 2] - z) * 64 > 0.5)?.[0] ?? -1;
    return ball;
  };
  window.__ball = () => {
    const f = floats();
    return [f[ball] * 64, -f[ball + 2] * 64, f[ball + 1] * 64];
  };
  window.__stop = () => {
    window.__turn++;
    release();
  };
  /** Va por los puntos en orden: [x, y, cerca, velocidad]. */
  window.__drive = (points, top = 260) => {
    window.__at = 0;
    const turn = (window.__turn = (window.__turn ?? 0) + 1);
    let last;
    let speed = [0, 0];
    const step = () => {
      if (turn !== window.__turn) return;
      const now = performance.now();
      const [x, y] = window.__ball();
      const goal = points[window.__at];
      if (!goal) return release();
      if (last) {
        const dt = Math.max(0.001, (now - last.now) / 1000);
        speed = [0.5 * speed[0] + (0.5 * (x - last.x)) / dt, 0.5 * speed[1] + (0.5 * (y - last.y)) / dt];
      }
      last = { x, y, now };
      const [dx, dy] = [goal[0] - x, goal[1] - y];
      const far = Math.hypot(dx, dy);
      if (far < (goal[2] ?? 22)) window.__at++;
      else {
        const pace = Math.min(goal[3] ?? top, 1.6 * far + 25);
        const [ex, ey] = [(dx / far) * pace - speed[0], (dy / far) * pace - speed[1]];
        key("ArrowRight", ex > 14);
        key("ArrowLeft", ex < -14);
        key("ArrowUp", ey > 14);
        key("ArrowDown", ey < -14);
      }
      requestAnimationFrame(step);
    };
    step();
  };
}

/** Easy 1: por las monedas, y de ahí a la meta. */
const ROUTE = [[64, 440], [96, 544], [96, 608], [32, 608], [32, 544], [64, 740], [224, 928], [288, 928], [288, 864], [160, 1100], [160, 1184], [-32, 1184], [-32, 1080], [-96, 928], [-30, 960], [64, 1088, 8]];
/** Medium 1: una vuelta por la primera plataforma, sin caerse. */
const TOUR = [[64, 120, 22, 90], [120, 120, 22, 80], [120, 40, 22, 80], [64, 40, 22, 80]];

/** Los dos niveles arrancan en el mismo lugar. */
async function drive(k, route) {
  await k.eval(() => window.__look(64, 64));
  await k.sleep(route === ROUTE ? 700 : 350);
  await k.eval(() => window.__found());
  await k.hold();
  await k.eval((points) => window.__drive(points), route);
}

async function reach(k, stop) {
  for (let i = 0; i < 400 && (await k.eval(() => window.__at)) < stop; i++) await k.sleep(250);
}

/** Del menú de conjuntos al nivel 1 de uno. */
async function enter(k, row) {
  await k.clickAt(0.3, row);
  await k.sleep(1500);
  await k.clickAt(0.196, 0.223);
  await k.sleep(2500);
  await k.clickAt(0.5, 0.9);
  await k.sleep(3000);
  // La cámara fija, para que cada flecha empuje siempre para el mismo lado.
  await k.key("3");
  await k.sleep(1500);
}

export const plan = {
  alt: {
    es: "Una bola de metal rueda por un campo verde colgado del cielo que se inclina para todos lados. Junta monedas que estallan en estrellas y, con la número diez, se enciende la meta y entra. Después arranca otro nivel, con plataformas azules y un paso angosto.",
    en: "A metal ball rolls across a green field hung in the sky that tilts every which way. It picks up coins that burst into stars and, with the tenth, the goal lights up and the ball rolls in. Then another level starts, with blue platforms and a narrow crossing.",
  },
  close: { paper: "#0f2f16", ink: "#ffd23f", accent: "#ff5a1f" },
  before: (k) => k.page.addInitScript(pilot),
  async open(k) {
    await k.click("#run-button", 60_000);
    await k.until(() => window.Neverball?.isRunning, undefined, 120_000);
    await k.sleep(2000);
    await k.page.locator("#canvas-wrapper").evaluate((el) => el.requestFullscreen());
    await k.sleep(1500);
    await k.clickAt(0.5, 0.4);
    await k.sleep(1200);
    for (const c of "hub") await k.key(c);
    await k.sleep(300);
    await k.clickAt(0.615, 0.776);
    await k.sleep(1500);
    await enter(k, 0.19);
  },
  shots: [
    {
      name: "roll",
      seconds: 5,
      async ready(k) {
        await drive(k, ROUTE);
        await k.sleep(800);
      },
      play: (k) => k.sleep(5000),
    },
    {
      name: "coins",
      seconds: 2,
      ready: (k) => reach(k, 7),
      play: (k) => k.sleep(3000),
    },
    {
      // De la moneda que faltaba a la meta; se corta antes de la tabla de récords.
      name: "goal",
      seconds: 5.6,
      from: 2.2,
      ready: (k) => reach(k, 13),
      play: (k) => k.sleep(8000),
    },
    {
      name: "medium",
      seconds: 2.6,
      from: 0.4,
      async ready(k) {
        await k.eval(() => window.__stop());
        await k.sleep(3000);
        await k.clickAt(0.047, 0.055);
        await k.sleep(1500);
        await k.clickAt(0.194, 0.12);
        await k.sleep(1500);
        await enter(k, 0.264);
        await drive(k, TOUR);
      },
      play: (k) => k.sleep(3000),
    },
  ],
};
