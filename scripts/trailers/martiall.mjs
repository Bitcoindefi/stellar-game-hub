/**
 * Martiall, modo Pelea: los tres rivales, uno detrás del otro.
 *
 * El juego se juega con el cuerpo frente a la cámara. Acá no hay cámara ni
 * persona: los golpes los da el lector de prueba que trae el propio juego
 * (`abrirPelea({ lector })`, en su pelea.js), que recibe lo que hay que hacer y
 * contesta qué "vio". La pelea, las notas y el daño son los de siempre.
 */

/** Dentro de la página: abre la pelea con alguien que pega a tiempo y se defiende. */
async function openFight({ rival, scores }) {
  const { abrirPelea, estadoPelea } = await import(new URL("./pelea.js", document.baseURI).href);
  window.__fight?.cierra();
  const seen = [];
  const lector = ({ t, abiertas, cola }) => {
    const puntos = [];
    for (const { n, at } of abiertas) {
      if (t < at + 0.1) continue;
      if (!seen.includes(n)) seen.push(n);
      puntos.push([n, scores[seen.indexOf(n) % scores.length], ""]);
    }
    const coming = cola.find((m) => m.k === "defensa" && m.avisado && t > m.at - 0.4);
    return { puntos, def: coming ? { [coming.pide]: true } : {} };
  };
  window.__state = estadoPelea;
  window.__fight = abrirPelea({ rival, lector });
}

/** Entra a la pelea contra `rival` y deja el reloj quieto en el primer segundo. */
async function enter(k, rival, scores = [1]) {
  await k.eval(openFight, { rival, scores });
  await k.until(() => window.__state()?.r3d);
  await k.sleep(1500);
  await k.eval(() => window.__fight.arranca());
  await k.until(() => window.__state().modo === "pelea");
  await k.hold();
}

/** Deja pasar la pelea hasta `lead` segundos antes de que llegue la marca buscada. */
const before = (k, lead, want) =>
  k.until(
    ({ lead, kind, ask, combo = 0, then, last }) => {
      const { E } = window.__state();
      const [next, after] = E.cola;
      if (!next || next.k !== kind || next.at - E.tr > lead || E.combo < combo) return false;
      if (then && after?.k !== then) return false;
      if (ask && next.pide !== ask) return false;
      const times = E.combo >= 7 ? 3 : E.combo >= 4 ? 2 : E.combo >= 2 ? 1.5 : 1;
      return !last || 10 * times * E.bono >= E.rival;
    },
    { lead, ...want },
    120_000,
  );

export const plan = {
  url: "https://martiall.vercel.app/#pelea",
  alt: {
    es: "Un ring dibujado como un cómic y tres peleadores con cabeza de gallo. Las técnicas llegan por un carril y cada una que entra a tiempo estalla en colores sobre el rival. Uno avisa su golpe y se lo esquiva; el último cae en cámara lenta: K.O.",
    en: "A ring drawn like a comic book and three fighters with rooster heads. Moves slide in along a lane and each one that lands on time bursts in color on the rival. One telegraphs his punch and gets dodged; the last one drops in slow motion: K.O.",
  },
  close: { paper: "#1a0f33", ink: "#ffd23f", accent: "#ff2a6d", title: "Martiall", seconds: 1.6 },
  async before(k) {
    await k.page.addInitScript(() => {
      // Alguien que ya ganó las dos primeras peleas, con el dibujo de cómic siempre prendido.
      localStorage.setItem("mt-pelea", JSON.stringify({ ganados: { principiante: true, boxeador: true }, marca: {} }));
      localStorage.setItem("mt-news-tut2", "1");
      localStorage.setItem("mt-comic", "1");
      // Ni preguntar por la cámara.
      delete Navigator.prototype.mediaDevices;
    });
  },
  open: (k) => k.until(() => document.querySelector(".riv")),
  shots: [
    {
      // Dos golpes seguidos. Arranca con el estallido del primero, que es también el póster.
      name: "beto",
      seconds: 2.8,
      from: 0.2,
      async ready(k) {
        await enter(k, "principiante");
        await before(k, -0.5, { kind: "golpe", combo: 2, then: "golpe" });
      },
    },
    {
      // Avisa el golpe, se lo esquiva y el que sigue pega más fuerte.
      name: "ramos",
      seconds: 5.2,
      async ready(k) {
        await enter(k, "boxeador");
        await before(k, 1.9, { kind: "defensa", ask: "esquiva", combo: 2 });
      },
    },
    {
      name: "niran",
      seconds: 2.4,
      async ready(k) {
        await enter(k, "muaythai");
        await before(k, 1.3, { kind: "defensa", ask: "check" });
      },
    },
    {
      name: "ko",
      seconds: 3.4,
      async ready(k) {
        await before(k, 0.5, { kind: "golpe", last: true });
      },
    },
  ],
};
