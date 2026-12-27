/**
 * Evolve es un juego de esperar: una partida lleva semanas. El reloj interno
 * va por un worker, así que acá se lo reemplaza por uno que cuenta con el reloj
 * de la grabación y puede ir más rápido. La partida avanzada
 * (evolve.save.txt) la jugó un robot, y es un guardado común del juego.
 */
import { readFileSync } from "node:fs";

const SAVE = readFileSync(new URL("./evolve.save.txt", import.meta.url), "utf8").trim();

/** Dentro de la página: el worker del juego, con `window.__turbo` vueltas por latido. */
function fasterWorker() {
  window.__turbo = 1;
  window.Worker = class extends EventTarget {
    postMessage({ loop, period }) {
      clearInterval(this.beat);
      if (loop === "start") this.beat = setInterval(() => this.dispatchEvent(new MessageEvent("message", { data: { loop: "main", periods: window.__turbo } })), period);
    }
    terminate() {
      clearInterval(this.beat);
    }
  };
}

/** Abre el guardado, cambiado antes por `edit`, y espera a ver la ciudad. */
async function load(k, edit) {
  await k.until(() => Boolean(window.LZString && window.importGame));
  await k
    .eval(
      ([save, edit]) => {
        const { compressToBase64, decompressFromBase64 } = window.LZString;
        const state = JSON.parse(decompressFromBase64(save));
        new Function("state", edit)(state);
        window.importGame(compressToBase64(JSON.stringify(state)));
      },
      [SAVE, `(${edit})(state)`],
    )
    .catch(() => {}); // Importar recarga la página.
  await k.sleep(2500);
  await k.until(() => [...document.querySelectorAll("#mainColumn a, #mainColumn span")].some((el) => el.textContent.trim() === "Research" && el.offsetParent));
}

/** Toca los botones que se pueden pagar, de a uno por latido. */
async function buy(k, ms, beat, pick) {
  for (let t = 0; t < ms; t += beat) {
    await k.eval(
      ([pick, n]) => {
        const open = [...document.querySelectorAll(".action:not(.cna):not(.cnam)")].filter((el) => new RegExp(pick).test(el.id) && el.offsetParent);
        open[n % open.length]?.querySelector("a.button, a")?.click();
      },
      [pick, t / beat],
    );
    await k.sleep(beat);
  }
}

/** La célula: junta ARN, lo pasa a ADN y se compra cada paso de la evolución apenas alcanza. */
async function evolve(k, ms, beat, clicks) {
  for (let t = 0; t < ms; t += beat) {
    await k.eval((clicks) => {
      const tap = (el) => el?.querySelector("a.button, a")?.click();
      const count = (el) => Number(el.querySelector(".count")?.textContent ?? 0);
      const amount = (name) => {
        const [now, max] = (document.getElementById(`cnt${name}`)?.textContent ?? "0/1").replace(/,/g, "").split("/").map(parseFloat);
        return now / max;
      };
      const steps = [...document.querySelectorAll('.action[id^="evolution-"]')].filter((el) => el.offsetParent && !/-(rna|dna|sentience|bunker)$/.test(el.id));
      // De lo que se compra muchas veces, primero lo que menos hay: así aparece todo.
      const next = steps.sort((a, b) => count(a) - count(b))[0];
      if (next && !/\bcnam?\b/.test(next.className)) return tap(next);
      for (let i = 0; i < clicks; i++) tap(document.getElementById(amount("RNA") > 0.45 && amount("DNA") < 0.9 ? "evolution-dna" : "evolution-rna"));
    }, clicks);
    await k.sleep(beat);
  }
}

/** Una sección del menú de arriba. */
const section = (k, name) => k.eval((name) => [...document.querySelectorAll("#mainColumn nav a")].find((el) => el.offsetParent && el.textContent.trim() === name)?.click(), name);

export const plan = {
  scale: 2,
  alt: {
    es: "Una pantalla oscura llena de números. Una célula junta ARN y ADN hasta tener membrana, orgánulos y núcleo; después una aldea se vuelve ciudad: cabañas, minas y bibliotecas se suman de a decenas.",
    en: "A dark screen full of numbers. A cell gathers RNA and DNA until it has a membrane, organelles and a nucleus; then a village becomes a city, as cabins, mines and libraries add up by the dozen.",
  },
  close: { paper: "#282828", ink: "#fabd2f", accent: "#fabd2f" },
  before: (k) => k.page.addInitScript(fasterWorker),
  // Una ventana chica: el juego se acomoda solo y las letras salen más grandes.
  viewport: { width: 900, height: 506 },
  shots: [
    {
      name: "city",
      seconds: 5.4,
      async ready(k) {
        await load(k, (state) => {
          // La misma ciudad cuando era seis veces más chica, con todos trabajando: se la ve crecer de nuevo.
          for (const building of Object.values(state.city)) if (building?.count > 1) building.count = Math.ceil(building.count / 6);
          for (const resource of Object.values(state.resource)) if (resource?.max > 0) resource.amount = resource.max;
          const jobs = { farmer: 16, lumberjack: 12, quarry_worker: 12, miner: 9, coal_miner: 6, cement_worker: 6, professor: 5, banker: 2 };
          for (const [job, workers] of Object.entries(jobs)) state.civic[job].workers = workers;
          state.civic.d_job = "lumberjack";
        });
        await k.snap("ciudad0");
        await k.eval(() => (window.__turbo = 60));
      },
      async play(k) {
        await buy(k, 5400, 100, "^city-(?!food|lumber$|stone$|slave|s_alter|biodome|horseshoe)");
        await k.snap("ciudad1");
      },
    },
    {
      name: "sections",
      seconds: 3.2,
      async ready(k) {
        await load(k, () => {});
      },
      async play(k) {
        for (const name of ["Civics", "Research", "Resources", "Stats"]) {
          await section(k, name);
          await k.sleep(400);
          await k.snap(`s_${name}`);
          await k.sleep(400);
        }
      },
    },
    {
      name: "soup",
      seconds: 5,
      fresh: {},
      async ready(k) {
        await k.sleep(1500);
        await k.eval(() => (window.__turbo = 10));
        await evolve(k, 6000, 60, 6);
        await k.snap("sopa0");
      },
      async play(k) {
        await evolve(k, 5000, 66, 6);
        await k.snap("sopa1");
        console.log(await k.eval(() => [...document.querySelectorAll(".action")].map((el) => `${el.id}.${el.className}`).join(" | ")));
      },
    },
  ],
};
