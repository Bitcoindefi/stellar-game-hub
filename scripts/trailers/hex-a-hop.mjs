/** Hex-a-hop: cada paso rompe la baldosa que dejás, y hay que romperlas todas. */

// Las teclas w, e, d, s, a, q son las seis direcciones. Soluciones completas de
// los dos primeros niveles, sacadas con un buscador que conoce las reglas.
const TRIANGLE = "ewweedddddddaaaaaaaqqwweeeddaawas";
const HIVE = "sdsdedewewqwqasdsaqwqwee";
const BEAT = 460;
// El juego ocupa un cuadro de 4 a 3: se encuadra sólo eso, sin el margen.
const crop = [0.125, 0.13, 0.75];

async function hop(k, path) {
  for (const key of path) {
    await k.press(key, 40);
    await k.sleep(BEAT - 40);
  }
}

export const plan = {
  alt: {
    es: "Una nena salta por baldosas verdes sobre el mar, y cada una se rompe cuando la deja atrás. Cuando no queda ninguna, el nivel está resuelto y se abre el siguiente.",
    en: "A girl hops across green tiles over the sea, and each one breaks as she leaves it. When none are left the level is solved and the next one opens.",
  },
  close: { paper: "#0d1438", ink: "#ffffff", accent: "#5bff8a" },
  async open(k) {
    await k.until(() => document.getElementById("status").style.display === "none");
    await k.sleep(1500);
    await k.hold();
    await k.key("Enter");
    await k.sleep(4000);
    // La ayuda del primer nivel son dos carteles.
    await k.key("Space");
    await k.sleep(1500);
    await k.key("Space");
    await k.sleep(1500);
  },
  shots: [
    {
      name: "triangle",
      seconds: 5.4,
      speed: 1.7,
      crop,
      async ready(k) {
        await k.hold();
        await hop(k, TRIANGLE.slice(0, 17));
      },
      async play(k) {
        await hop(k, TRIANGLE.slice(17));
        await k.sleep(1900);
      },
    },
    {
      name: "map",
      seconds: 2.4,
      crop,
      async ready(k) {
        await k.hold();
        await k.sleep(1500);
        // "Level Complete" y el cartel que explica el mapa.
        await k.key("Enter");
        await k.sleep(2500);
      },
      async play(k) {
        await k.key("Space");
        await k.sleep(1500);
        // El nivel recién abierto, justo arriba del que se resolvió.
        await k.page.mouse.move(528, 350);
        await k.sleep(300);
        await k.page.mouse.click(528, 350);
        await k.sleep(300);
        await k.snap("m3");
        await k.page.mouse.click(528, 350);
        await k.sleep(300);
      },
    },
    {
      name: "hive",
      seconds: 7.6,
      speed: 1.7,
      crop,
      async ready(k) {
        await k.hold();
        await k.sleep(2500);
        await k.snap("m4");
      },
      async play(k) {
        await hop(k, HIVE);
        await k.sleep(1900);
        await k.snap("m5");
      },
    },
  ],
};
