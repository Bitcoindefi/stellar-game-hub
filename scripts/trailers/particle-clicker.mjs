/** Particle Clicker. El robot hace lo mismo que cualquiera: toca el detector y gasta lo que junta. */

/** Dentro de la página: compra lo primero que se pueda pagar, empezando por lo más caro. */
function spend() {
  const buttons = [...document.querySelectorAll("#researchContent .btn-primary, #hrContent .btn-primary, #upgradesContent .btn-primary")];
  const open = buttons.filter((b) => !b.disabled && b.offsetParent);
  const button = open.at(-1);
  button?.click();
  return Boolean(button);
}

/** `beat`: ms entre toques al detector. */
async function work(k, ms, beat) {
  for (let t = 0; t < ms; t += beat) {
    await k.clickAt(0.415 + Math.sin(t) * 0.05, 0.5 + Math.cos(t * 1.7) * 0.08);
    if (t % 400 < beat) await k.eval(spend);
    await k.sleep(beat);
  }
}

export const plan = {
  scale: 2,
  alt: {
    es: "Un detector de partículas dibujado en anillos estalla en trazos con cada toque, mientras suben los datos, la reputación y los fondos del laboratorio. Una ficha cuenta el descubrimiento de una partícula.",
    en: "A particle detector drawn as rings bursts into tracks with every tap, while the lab's data, reputation and funding climb. A card tells how a particle was discovered.",
  },
  close: { paper: "#d91c1c", ink: "#ffffff", accent: "#fff371" },
  async open(k) {
    await k.sleep(1000);
    await k.click(/^OK$/).catch(() => {});
    await k.page.fill("#labname", "Higgs hunters");
    await k.eval(() => document.activeElement.blur());
    await k.hold();
    // Nadie mira todavía: el detector no se dibuja, y así pasa mucho más rápido.
    await k.eval(() => {
      window.__draw = window.detector.draw;
      window.detector.draw = () => {};
    });
    // Tres minutos de laboratorio, a ocho toques por segundo.
    for (let s = 0; s < 180; s++) {
      await k.eval(() => {
        for (let n = 0; n < 8; n++) document.getElementById("detector-events").click();
      });
      await k.eval(spend);
      await k.sleep(1000);
    }
    await k.eval(() => {
      window.detector.events.list.length = 0;
      window.detector.draw = window.__draw;
    });
  },
  shots: [
    { name: "burst", seconds: 3.4, crop: [0.15, 0.25, 0.53], play: (k) => work(k, 3400, 66) },
    { name: "lab", seconds: 4.2, play: (k) => work(k, 4200, 100) },
    {
      name: "discovery",
      seconds: 2.4,
      crop: [0.16, 0, 0.66],
      async ready(k) {
        await k.hold();
        await k.eval(() => [...document.querySelectorAll("#researchContent .btn-info")].filter((b) => b.offsetParent).at(-1).click());
      },
    },
    {
      name: "more",
      seconds: 3.4,
      async ready(k) {
        await k.eval(() => window.$(".modal").modal("hide"));
        await k.sleep(1500);
      },
      play: (k) => work(k, 3400, 66),
    },
  ],
};
