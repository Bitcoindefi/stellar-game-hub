// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Trailer } from "@/components/games/Trailer";
import { I18nProvider } from "@/components/i18n/I18nProvider";
import { getDictionary } from "@/lib/i18n";
import { getScreens } from "@/lib/games/screens";
import { trailerOf } from "@/lib/games/trailers";

/** El componente en una página de mentira: qué se baja, y cuándo. */
const t = getDictionary("es").trailers;
const trailer = trailerOf("2048")!;

let root: Root;
let host: HTMLElement;
let reduced = false;
let look: (inView: boolean) => void;
const play = vi.fn(() => Promise.resolve());
const pause = vi.fn();

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => ({ matches: reduced, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        look = (isIntersecting) => act(() => callback([{ isIntersecting }]));
      }
      observe() {}
      disconnect() {}
    },
  );
  HTMLMediaElement.prototype.play = play;
  HTMLMediaElement.prototype.pause = pause;
  reduced = false;
  play.mockClear();
  pause.mockClear();
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

function show(id: string, mode: "hover" | "view" | "click") {
  const trailer = createElement(Trailer, { id, mode });
  const inPage = mode === "hover" ? createElement("a", { href: "/x" }, trailer) : trailer;
  act(() => root.render(createElement(I18nProvider, { lang: "es" } as Parameters<typeof I18nProvider>[0], inPage)));
}
const video = () => host.querySelector("video");
const button = () => host.querySelector("button");
const point = (type: string, pointerType: string) =>
  act(() => {
    host.querySelector("a")!.dispatchEvent(Object.assign(new Event(type), { pointerType }));
  });

describe("tráiler con el mouse encima", () => {
  it("no baja nada hasta que el mouse se queda en la card, y al salir se va", () => {
    vi.useFakeTimers();
    show("2048", "hover");
    expect(video()).toBeNull();
    point("pointerenter", "mouse");
    act(() => void vi.advanceTimersByTime(100));
    expect(video()).toBeNull();
    act(() => void vi.advanceTimersByTime(300));
    expect([...video()!.querySelectorAll("source")].map((s) => s.getAttribute("src"))).toEqual([trailer.webm, trailer.mp4]);
    point("pointerleave", "mouse");
    expect(video()).toBeNull();
  });

  it("un dedo no lo prende, y con movimiento reducido el mouse tampoco", () => {
    vi.useFakeTimers();
    show("2048", "hover");
    point("pointerenter", "touch");
    act(() => void vi.advanceTimersByTime(1000));
    expect(video()).toBeNull();

    reduced = true;
    act(() => root.unmount());
    root = createRoot(host);
    show("2048", "hover");
    point("pointerenter", "mouse");
    act(() => void vi.advanceTimersByTime(1000));
    expect(video()).toBeNull();
  });
});

describe("tráiler en la página del juego", () => {
  it("arranca cuando está a la vista, frena al salir y se puede pausar", () => {
    show("2048", "view");
    expect(video()).toBeNull();
    expect(host.querySelector("img")!.getAttribute("src")).toBe(trailer.poster);
    look(true);
    expect(video()!.getAttribute("aria-label")).toBe(trailer.alt.es);
    expect(play).toHaveBeenCalled();

    act(() => void video()!.dispatchEvent(new Event("playing", { bubbles: true })));
    expect(button()!.getAttribute("aria-label")).toBe(t.pause);
    act(() => button()!.click());
    expect(pause).toHaveBeenCalled();
    expect(button()!.getAttribute("aria-label")).toBe(t.play);

    // Pausado a mano, volver a mirarlo no lo prende.
    play.mockClear();
    look(false);
    look(true);
    expect(play).not.toHaveBeenCalled();
  });

  it("con movimiento reducido espera a que se lo pidan", () => {
    reduced = true;
    show("2048", "view");
    look(true);
    expect(video()).toBeNull();
    act(() => button()!.click());
    expect(video()).not.toBeNull();
    expect(play).toHaveBeenCalled();
  });

  it("si el video falla queda la imagen, sin botón", () => {
    show("2048", "view");
    look(true);
    act(() => void video()!.querySelector("source:last-of-type")!.dispatchEvent(new Event("error")));
    expect(video()).toBeNull();
    expect(button()).toBeNull();
    expect(host.querySelector("img")!.getAttribute("alt")).toBe(trailer.alt.es);
  });

  it("un juego sin tráiler muestra su captura", () => {
    show("kalien", "click");
    expect(host.querySelector("img")!.getAttribute("src")).toBe(getScreens("kalien").wide[0]);
    expect(button()).toBeNull();
  });

  it("un juego sin tráiler ni captura no deja un hueco", () => {
    show("un-borrador", "view");
    expect(host.innerHTML).toBe("");
  });
});
