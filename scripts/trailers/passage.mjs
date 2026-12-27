/**
 * Passage: una vida dura cinco minutos. El tráiler la corta en cinco momentos,
 * siempre con el mismo encuadre: quien camina va pasando de un lado al otro de
 * la pantalla a medida que envejece. El final no se muestra.
 */

/** Camina hacia la derecha por el sendero de arriba, que nunca se corta. */
const walk = (k, ms) => k.press("ArrowRight", ms);

/** Un momento más adelante en la vida. */
const later = (name, seconds, skip) => ({
  name,
  seconds,
  speed: 2,
  async ready(k) {
    await k.hold();
    await walk(k, skip * 1000);
  },
  play: (k) => walk(k, seconds * 2000),
});

export const plan = {
  alt: {
    es: "Una figura de pocos píxeles camina por una franja de paisaje, se encuentra con alguien y siguen juntas. Los lugares cambian, el pelo se aclara y la caminata se acerca al otro borde de la pantalla.",
    en: "A figure made of a few pixels walks along a strip of landscape, meets someone and they go on together. The places change, their hair fades and the walk nears the other edge of the screen.",
  },
  close: { paper: "#000000", ink: "#ffffff", accent: "#ffffff" },
  async open(k) {
    await k.key("Space");
    await k.sleep(2500);
    await k.hold();
  },
  shots: [
    {
      name: "meeting",
      seconds: 4.2,
      crop: [0.02, 0.27, 0.5],
      async ready(k) {
        await k.hold();
        await walk(k, 3600);
      },
      play: (k) => walk(k, 4200),
    },
    later("young", 2.6, 55),
    later("grown", 2.6, 65),
    later("older", 2.6, 60),
    later("old", 2.8, 20),
  ],
};
