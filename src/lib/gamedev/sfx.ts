import jsfxr, { type SynthDef } from "jsfxr";

/**
 * Efectos de sonido hechos en el hub con jsfxr (dominio público).
 *
 * Un sonido es un código corto: el mismo que usa sfxr.me en su dirección. El
 * hub no guarda nada: `/api/sfx/<código>.wav` lo sintetiza del código cada vez
 * que no está en la CDN, y `https://sfxr.me/#<código>` abre el mismo sonido
 * para retocarlo a mano.
 *
 * El código llega de afuera, así que se valida antes de sintetizar: con un
 * parámetro que no es un número, el bucle de jsfxr no termina nunca.
 */
export const SOUND_KINDS = {
  coin: { preset: "pickupCoin", use: "picking up coins, gems or items" },
  laser: { preset: "laserShoot", use: "shots and lasers" },
  explosion: { preset: "explosion", use: "explosions and things breaking" },
  powerup: { preset: "powerUp", use: "power-ups, level ups and checkpoints" },
  hit: { preset: "hitHurt", use: "taking or dealing damage" },
  jump: { preset: "jump", use: "jumps and bounces" },
  blip: { preset: "blipSelect", use: "menus, buttons and typing" },
  click: { preset: "click", use: "very short clicks and ticks" },
  synth: { preset: "synth", use: "longer synth notes" },
} as const;

export type SoundKind = keyof typeof SOUND_KINDS;

const SAMPLE_RATE = 44_100;
const BITS = 16;
const VOLUME = 0.5;
/** 23 parámetros: 1 byte y 22 números de 4. En base 58 no pasa de 122 letras. */
const CODE = /^[1-9A-HJ-NP-Za-km-z]{23,122}$/;

/** El sonido de un código, con cada parámetro en su rango, o null si no es un código válido. */
export function parseSound(code: string): SynthDef | null {
  if (!CODE.test(code)) return null;
  const raw = jsfxr.sfxr.b58decode(code);
  if (!raw) return null;
  const { order, signed } = jsfxr.parameters;
  const def: SynthDef = { oldParams: true, sound_vol: VOLUME, sample_rate: SAMPLE_RATE, sample_size: BITS };
  for (const name of order) {
    const value = raw[name];
    if (!Number.isFinite(value)) return null;
    if (name === "wave_type") {
      if (![0, 1, 2, 3].includes(value)) return null;
      def[name] = value;
    } else {
      def[name] = Math.min(1, Math.max(signed.includes(name) ? -1 : 0, value));
    }
  }
  return def;
}

function samples(def: SynthDef) {
  return new jsfxr.SoundEffect({ ...def, sound_vol: VOLUME, sample_rate: SAMPLE_RATE, sample_size: BITS }).getRawBuffer();
}

/** El WAV de un sonido: mono, 16 bits, 44,1 kHz. */
export function renderWav(def: SynthDef): Uint8Array<ArrayBuffer> {
  const { buffer } = samples(def);
  const bytes = new Uint8Array(44 + buffer.length);
  const view = new DataView(bytes.buffer);
  const text = (at: number, value: string) => [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + buffer.length, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, (SAMPLE_RATE * BITS) / 8, true);
  view.setUint16(32, BITS / 8, true);
  view.setUint16(34, BITS, true);
  text(36, "data");
  view.setUint32(40, buffer.length, true);
  bytes.set(buffer, 44);
  return bytes;
}

/** `mutate` a veces toca sólo parámetros que no se oyen: se insiste hasta que cambia el tono, el deslizamiento o el largo. */
const AUDIBLE = ["p_base_freq", "p_freq_ramp", "p_env_sustain", "p_env_decay"];

function vary(original: SynthDef): SynthDef {
  const def = new jsfxr.Params().fromJSON(original);
  for (let i = 0; i < 12; i++) {
    def.mutate();
    if (AUDIBLE.some((name) => Math.abs(Number(def[name]) - Number(original[name])) >= 0.03)) break;
  }
  return def;
}

export type Sound = { code: string; seconds: number };

/** Un sonido nuevo de un tipo, o una variación de otro. Descarta los que salen casi mudos o de un instante. */
export function newSound(from: { kind: SoundKind } | { variationOf: SynthDef }): Sound {
  let best: Sound & { peak: number } = { code: "", seconds: 0, peak: -1 };
  for (let attempt = 0; attempt < 8; attempt++) {
    const def = "kind" in from ? jsfxr.sfxr.generate(SOUND_KINDS[from.kind].preset) : vary(from.variationOf);
    const code = jsfxr.sfxr.b58encode(def);
    // Se mide lo que se va a servir: lo que sale del código, no de `def`.
    const served = parseSound(code);
    if (!served) continue;
    const { normalized } = samples(served);
    const peak = normalized.reduce((max, s) => Math.max(max, Math.abs(s)), 0);
    const seconds = Math.round((normalized.length / SAMPLE_RATE) * 100) / 100;
    if (peak > best.peak) best = { code, seconds, peak };
    if (peak >= 0.08 && seconds >= 0.03) return { code, seconds };
  }
  return { code: best.code, seconds: best.seconds };
}

export const soundPath = (code: string) => `/api/sfx/${code}.wav`;
export const soundEditor = (code: string) => `https://sfxr.me/#${code}`;
