/** Lo que el hub usa de jsfxr (https://github.com/chr15m/jsfxr), que no trae tipos. */
declare module "jsfxr" {
  /** Los parámetros de un sonido: `wave_type` de 0 a 3 y el resto entre -1 y 1. */
  export type SynthDef = Record<string, number | boolean>;
  const jsfxr: {
    sfxr: {
      generate(preset: string, options?: { sound_vol?: number; sample_rate?: number; sample_size?: number }): SynthDef & { mutate(): SynthDef };
      b58encode(def: object): string;
      b58decode(code: string): Record<string, number> | undefined;
    };
    Params: new () => SynthDef & { mutate(): SynthDef; fromJSON(def: SynthDef): SynthDef & { mutate(): SynthDef } };
    SoundEffect: new (def: SynthDef) => { getRawBuffer(): { buffer: number[]; normalized: number[]; clipped: number } };
    parameters: { order: string[]; signed: string[] };
  };
  export default jsfxr;
}
