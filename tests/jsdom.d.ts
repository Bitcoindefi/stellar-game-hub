/** jsdom no trae tipos propios: acá está sólo lo que usan los tests. */
declare module "jsdom" {
  export class VirtualConsole {
    on(event: "jsdomError", listener: (error: Error) => void): this;
  }
  export class JSDOM {
    constructor(
      html: string,
      options?: { url?: string; runScripts?: "outside-only" | "dangerously"; pretendToBeVisual?: boolean; virtualConsole?: VirtualConsole },
    );
    readonly window: Window & typeof globalThis;
  }
}
