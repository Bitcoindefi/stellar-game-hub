/** Human vs Bots: la isla a mitad de partida, con la guerra encima. */

/** Una isla con caminos, campos y tres máquinas a punto de caer en la frontera, justo ese día. */
const MATCH = { seed: 19, day: 30 };
/** Otra, a los pocos días: alguien llega a lo de la ermitaña, con manadas alrededor. */
const EARLY = { seed: 29, day: 14 };

/**
 * Dentro de la página: juega los primeros días con las reglas y la inteligencia
 * del propio juego en los dos lados, y la abre como se abre una partida guardada.
 */
async function playAhead({ seed, day }) {
  const at = (file) => import(new URL(file, document.baseURI).href);
  const { newMatch, beginMatch, play, round, pickResearch, pickBuilds, moveUnits } = await at("./ciclo.js");
  const { openBook, bookText, importMatch } = await at("./libro.js");
  const match = newMatch({
    seed,
    size: "standard",
    human: "person",
    self: "balanced",
    rival: "balanced",
    difficulty: "easy",
    victories: { conquest: true, dominion: false, science: true },
  });
  const book = openBook(match, { person: "alba" });
  const how = { asPerson: true };
  beginMatch(match);
  while (match.state.turn < day) {
    play(match, pickResearch(match, "human", how));
    play(match, pickBuilds(match, "human", how));
    play(match, moveUnits(match, "human", how));
    play(match, round(match));
  }
  // "over": la partida preparada antes para otro plano se pisa sin preguntar.
  return importMatch(bookText(book), { over: true }).ok && window.HumanVsBotsDebug.resumeMatch();
}

/** Dentro de la página: las peleas que se pueden dar ahora, las que rompen una máquina primero. */
function duels() {
  const game = window.HumanVsBotsDebug;
  const { humans, bots } = game.getState();
  const away = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2;
  const out = [];
  for (const unit of humans) {
    for (const bot of bots) {
      if (!unit.alive || !bot.alive || !unit.movesLeft || unit.acted || ["settler", "worker"].includes(unit.unitType) || away(unit, bot) !== 1) continue;
      const [, deals, takes] = /deals (\d+)(?:, counter (\d+))?/.exec(game.combatPreview(unit.id, bot.id)) ?? [];
      if (unit.hp <= Number(takes ?? 0)) continue;
      out.push({ from: [unit.q, unit.r], to: [bot.q, bot.r], breaks: Number(deals) >= bot.hp, deals: Number(deals) });
    }
  }
  return out.sort((a, b) => b.breaks - a.breaks || b.deals - a.deals);
}

async function tap(k, [q, r]) {
  const at = await k.eval(([q, r]) => window.HumanVsBotsDebug.hexToClient(q, r), [q, r]);
  await k.page.mouse.move(at.x, at.y);
  await k.sleep(120);
  await k.page.mouse.click(at.x, at.y);
}

const look = (k, [q, r], zoom) =>
  k.eval(
    ([q, r, zoom]) => {
      window.HumanVsBotsDebug.centerOnHex(q, r);
      window.HumanVsBotsDebug.setZoom(zoom);
    },
    [q, r, zoom],
  );

async function openMatch(k, which) {
  // La ficha del plano anterior no pasa a la otra partida.
  await k.eval(() => document.querySelector("#placeCard:not([hidden]) #btnPlaceClose")?.click());
  if (!(await k.eval(playAhead, which))) throw new Error("El juego no abrió la partida preparada.");
  await k.sleep(5000);
}

/** Quien está al lado de un lugar sin abrir: se asoma, y elige la primera de las dos maneras. */
async function meet(k) {
  await openMatch(k, EARLY);
  const [unit, place] = await k.eval(() => {
    const { humans, places } = window.HumanVsBotsDebug.getState();
    const away = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2;
    const place = places.find((p) => p.kind === "hermit" && !p.by && humans.some((u) => u.alive && u.unitType !== "settler" && away(u, p) <= 1));
    const unit = humans.find((u) => u.alive && u.unitType !== "settler" && away(u, place) <= 1);
    return [[unit.q, unit.r], [place.q, place.r]];
  });
  k.meeting = unit;
  await look(k, place, 1.9);
  await k.hold();
  await k.sleep(1200);
}
async function choose(k, reading, ending) {
  await k.sleep(500);
  await tap(k, k.meeting);
  await k.sleep(600);
  if (!(await k.eval(() => !!document.querySelector("#placeCard:not([hidden]) [data-way]")))) await k.click('#unitCardActions [data-action="visit"]');
  await k.sleep(reading);
  await k.click("#placeWays [data-way]:not([aria-disabled='true'])");
  await k.sleep(ending);
}

/** La mejor ciudad de la partida, de cerca, y la cámara que la rodea `ms`. */
async function visit(k) {
  await openMatch(k, MATCH);
  const city = await k.eval(() => {
    const { cities, mapCells } = window.HumanVsBotsDebug.getState();
    const near = (c) => mapCells.filter((cell) => cell.improvement && Math.max(Math.abs(cell.q - c.q), Math.abs(cell.r - c.r), Math.abs(cell.q + cell.r - c.q - c.r)) <= 2).length;
    const best = cities.filter((c) => c.owner === "human").sort((a, b) => near(b) - near(a))[0];
    return [best.q, best.r];
  });
  await look(k, city, 2.2);
  await k.hold();
  await k.sleep(1500);
}
async function orbit(k, ms) {
  for (let t = 0; t < ms; t += 33) {
    await k.eval(() => window.HumanVsBotsDebug.rotate(0.3));
    await k.sleep(33);
  }
}

/** Al frente: la primera pelea que se puede dar, de cerca. */
async function front(k, turned = 0) {
  const [first] = await k.eval(duels);
  await k.eval((back) => window.HumanVsBotsDebug.rotate(back), -turned);
  await look(k, first.to, 2.1);
  await k.sleep(1500);
}
async function battle(k, most) {
  for (let n = 0; n < most; n++) {
    const [duel] = await k.eval(duels);
    if (!duel) return;
    if (n) {
      await k.eval(([q, r]) => window.HumanVsBotsDebug.glideTo(q, r, 600), duel.to);
      await k.sleep(750);
    }
    await tap(k, duel.from);
    await k.sleep(700);
    await tap(k, duel.to);
    await k.sleep(1500);
  }
}

/** La isla entera, sin la ficha de la pieza elegida, y el sol que cierra el día. */
async function stepBack(k) {
  if (await k.eval(() => window.HumanVsBotsDebug.getState().selectedUnitId != null)) await k.key("Escape");
  await k.eval(() => window.HumanVsBotsDebug.fit());
  await k.sleep(1500);
}
async function endDay(k, ms) {
  await k.sleep(500);
  await k.click("#btnTurn");
  await k.sleep(ms);
}

const LONG = [
  {
    name: "cover",
    seconds: 4,
    from: 0.6,
    // El juego no suena hasta el primer toque: se toca el cielo, que no hace nada.
    async ready(k) {
      await k.clickAt(0.5, 0.03);
      await k.sleep(6000);
    },
    play: (k) => k.sleep(4700),
  },
  { name: "meet", seconds: 6, ready: meet, play: (k) => choose(k, 2400, 2300) },
  { name: "land", seconds: 5.5, ready: visit, play: (k) => orbit(k, 5500) },
  { name: "war", seconds: 9, ready: (k) => front(k, 50), play: (k) => battle(k, 4) },
  { name: "day", seconds: 5.6, ready: stepBack, play: (k) => endDay(k, 5400) },
  // A la mañana siguiente, la revancha.
  { name: "dawn", seconds: 3.4, ready: (k) => front(k), play: (k) => battle(k, 2) },
];

export const plan = {
  url: "https://human-vs-bots.vercel.app/demo/human-vs-bots/?lang=en&motion=full",
  alt: {
    es: "Una exploradora de sombrero y un robot de ojos rojos se miran en la portada. Después, una isla de casillas: la visita a una ermitaña, ciudades con campos sembrados, la pelea con las máquinas en la frontera y el sol que cierra el día.",
    en: "An explorer in a hat and a red-eyed robot face each other on the cover. Then an island of tiles: a visit to a hermit, cities with ploughed fields, the fight against the machines at the border and a sun that ends the day.",
  },
  close: { paper: "#f0c84b", ink: "#1d1a15", accent: "#ff5a36" },
  full: {
    alt: {
      es: "Una exploradora de sombrero y un robot de ojos rojos se miran en la portada. Después, la isla: la visita a una ermitaña, ciudades con campos sembrados, la pelea con las máquinas en la frontera, el sol que cierra el día, el rival que contesta y otra mañana de pelea. Suenan la música del juego, los golpes y los avisos de cada turno.",
      en: "An explorer in a hat and a red-eyed robot face each other on the cover. Then the island: a visit to a hermit, cities with ploughed fields, the fight against the machines at the border, a sun that ends the day, the rival's answer and another morning of fighting. You hear the game's music, the hits and the sounds of every turn.",
    },
    shots: LONG,
  },
  async open(k) {
    await k.until(() => window.HumanVsBotsDebug?.getRenderer() === "3d", null, 60_000);
    await k.sleep(4000);
  },
  shots: [
    // El primer cuadro es el póster: se saltea el parpadeo del robot.
    { name: "cover", seconds: 1.8, from: 0.6, play: (k) => k.sleep(2500) },
    { name: "meet", seconds: 4.2, ready: meet, play: (k) => choose(k, 1500, 1500) },
    {
      name: "land",
      seconds: 2.6,
      ready: visit,
      play: (k) => orbit(k, 2570),
    },
    {
      name: "war",
      seconds: 5.6,
      ready: (k) => front(k, 27),
      play: (k) => battle(k, 2),
    },
    {
      name: "day",
      seconds: 4,
      ready: stepBack,
      play: (k) => endDay(k, 3500),
    },
  ],
};
