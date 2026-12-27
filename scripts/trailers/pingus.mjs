/** Pingus. Cada plano abre un nivel directo, con el argumento que acepta el juego en la línea de comandos. */

async function level(k, name) {
  const url = new URL(k.page.url());
  url.search = `?lang=en&autostart=1&level=data/levels/${name}.pingus`;
  await k.page.goto(url.href);
  await k.until(() => document.getElementById("overlay").classList.contains("hidden"));
  await k.sleep(1500);
  await k.hold();
  // La casilla "Play" del pizarrón.
  const { width, height } = k.page.viewportSize();
  await k.page.mouse.click(width / 2 + 277, height / 2 + 183);
  await k.sleep(1000);
}

/** El borde del acantilado, donde hay que dar la hélice. */
const EDGE = [[0.69, 0.55], [0.72, 0.55], [0.7, 0.54], [0.73, 0.54]];

/** Toca una y otra vez un punto del camino: el que pase por ahí recibe la tarea elegida. */
async function assign(k, spots, ms) {
  for (let t = 0; t < ms; t += 100) {
    const [x, y] = spots[(t / 100) % spots.length];
    await k.clickAt(x, y);
    await k.sleep(100);
  }
}

export const plan = {
  alt: {
    es: "Pingüinos cavan un piso de hielo hasta la salida. Otros se tiran de un acantilado con una hélice en la cabeza, caminan entre calabazas y, al final, explotan todos juntos en la selva.",
    en: "Penguins dig through a floor of ice to reach the exit. Others jump off a cliff with a propeller on their heads, walk among pumpkins and, in the end, all blow up together in the jungle.",
  },
  close: { paper: "#2f6fb0", ink: "#ffffff", accent: "#ffb347" },
  async before(k) {
    // El nivel va como argumento del programa, que es como se abre uno suelto en la compu.
    await k.page.addInitScript(() => {
      let real;
      Object.defineProperty(window, "Module", {
        configurable: true,
        get: () => real,
        set: (value) => {
          real = value;
          const name = new URLSearchParams(window.location.search).get("level");
          if (name && !value.arguments.includes(name)) value.arguments.push(name);
        },
      });
    });
  },
  shots: [
    {
      name: "dig",
      seconds: 4,
      crop: [0.24, 0.4, 0.54],
      async ready(k) {
        await level(k, "tutorial/digger-tutorial2-grumbel");
        await k.sleep(9000);
        await assign(k, [[0.6, 0.505], [0.52, 0.505], [0.44, 0.505]], 5000);
        await k.sleep(1000);
      },
      play: (k) => k.sleep(4000),
    },
    {
      name: "float",
      seconds: 3.6,
      crop: [0.42, 0.42, 0.46],
      async ready(k) {
        await level(k, "tutorial/floater-tutorial-grumbel");
        await assign(k, EDGE, 17000);
      },
      play: (k) => assign(k, EDGE, 3600),
    },
    {
      name: "halloween",
      seconds: 3,
      crop: [0.0, 0.2, 0.6],
      async ready(k) {
        await level(k, "halloween/halloween7-grumbel");
        await k.sleep(26000);
      },
      play: (k) => k.sleep(3000),
    },
    {
      name: "boom",
      seconds: 4.6,
      speed: 1.4,
      // El nivel mide 800 por 480 y el juego lo centra: se encuadra justo.
      crop: [0.1875, 0.175, 0.625],
      async ready(k) {
        await level(k, "jungle/headbang");
        await k.sleep(30000);
      },
      async play(k) {
        await k.sleep(700);
        // El hongo de la esquina: doble toque y explotan todos.
        await k.page.mouse.dblclick(1258, 686);
        await k.sleep(5800);
      },
    },
  ],
};
