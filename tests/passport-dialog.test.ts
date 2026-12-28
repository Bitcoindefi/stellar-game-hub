// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { ConnectButton } from "@/components/auth/ConnectButton";
import { I18nProvider } from "@/components/i18n/I18nProvider";
import { getDictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";
import { HubError } from "@/lib/stellar/errors";

/** El diálogo de entrar, con la opción de Stellar Passport: qué se ve y qué queda guardado. */
const ADDRESS = `G${"A".repeat(55)}`;
const wallet = vi.hoisted(() => ({
  connectWithWalletKit: vi.fn(),
  signWithWalletKit: vi.fn(),
  disconnectWalletKit: vi.fn(),
  connectCosmosWallet: vi.fn(),
  signWithCosmos: vi.fn(),
}));
vi.mock("@/lib/stellar/wallet-kit", () => wallet);
vi.mock("@/lib/stellar/cosmos-wallet", () => ({ ...wallet, preloadCosmos: async () => {} }));

const profile = { githubUsername: "ana", displayName: "Ana", avatarUrl: null, roleTitle: null, scfTier: null, bio: null, projects: null };
const server = vi.fn();
let root: Root;
let host: HTMLElement;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", server);
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
  localStorage.clear();
  wallet.connectWithWalletKit.mockResolvedValue(ADDRESS);
  wallet.connectCosmosWallet.mockResolvedValue(ADDRESS);
  wallet.signWithWalletKit.mockResolvedValue("firmada");
  wallet.signWithCosmos.mockResolvedValue("firmada");
  wallet.disconnectWalletKit.mockResolvedValue(undefined);
  server.mockImplementation(async (_url: string, init?: RequestInit) => Response.json(init ? { verified: true, address: ADDRESS, profile } : { tx: "desafio" }));
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

async function openDialog(lang: Locale, passport: boolean) {
  const page = createElement(AuthProvider, { passport } as Parameters<typeof AuthProvider>[0], createElement(ConnectButton));
  await act(async () => root.render(createElement(I18nProvider, { lang } as Parameters<typeof I18nProvider>[0], page)));
  await press(getDictionary(lang).auth.signIn);
}
const button = (text: string) => [...host.querySelectorAll("button")].find((b) => b.textContent?.includes(text));
const press = (text: string) => act(async () => button(text)!.click());
async function type(value: string) {
  const input = host.querySelector<HTMLInputElement>("form[id$='-form'] input")!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const session = () => JSON.parse(localStorage.getItem("sgh:session:v1") ?? "null");

describe("la opción de Stellar Passport", () => {
  it("sin la key en el servidor no aparece", async () => {
    await openDialog("es", false);
    expect(button(getDictionary("es").auth.passportTitle)).toBeUndefined();
    expect(button(getDictionary("es").auth.walletTitle)).toBeDefined();
  });

  for (const lang of ["es", "en"] as const) {
    const t = getDictionary(lang);

    it(`${lang}: con la wallet del perfil se entra y el perfil queda vinculado`, async () => {
      await openDialog(lang, true);
      await press(t.auth.passportTitle);
      expect(host.textContent).toContain(t.auth.passportHow);
      expect(button(t.auth.passportWallet)!.disabled).toBe(true);
      await type("@ana");
      await press(t.auth.passportWallet);
      expect(wallet.signWithWalletKit).toHaveBeenCalledWith("desafio", ADDRESS);
      expect(JSON.parse(server.mock.calls[1][1].body)).toEqual({ username: "ana", tx: "firmada" });
      expect(session()).toEqual({ kind: "wallet", address: ADDRESS });
      expect(JSON.parse(localStorage.getItem(`sgh:passport:${ADDRESS}`)!)).toMatchObject(profile);
      expect(host.textContent).toContain("Ana");
    });

    it(`${lang}: si el perfil es de otra wallet no se entra, y se dice por qué`, async () => {
      server.mockImplementation(async (_url: string, init?: RequestInit) => Response.json(init ? { verified: false, reason: "address_mismatch" } : { tx: "desafio" }));
      await openDialog(lang, true);
      await press(t.auth.passportTitle);
      await type("ana");
      await press(t.auth.passportWallet);
      expect(session()).toBeNull();
      expect(localStorage.getItem(`sgh:passport:${ADDRESS}`)).toBeNull();
      expect(wallet.disconnectWalletKit).toHaveBeenCalled();
      expect(host.querySelector("dialog")!.hasAttribute("open")).toBe(true);
      expect(host.querySelector("[role=alert]")!.textContent).toBe(t.passport.errors.address_mismatch);
    });
  }

  it("con Cosmos Pay Wallet queda la sesión de Cosmos", async () => {
    const t = getDictionary("es");
    await openDialog("es", true);
    await press(t.auth.passportTitle);
    await type("ana");
    await press(t.auth.passportCosmos);
    expect(session()).toEqual({ kind: "cosmos", address: ADDRESS });
  });

  it("el nombre que el jugador ya eligió no se pisa", async () => {
    const t = getDictionary("es");
    localStorage.setItem(`sgh:profile:${ADDRESS}`, JSON.stringify({ displayName: "Mi nombre" }));
    await openDialog("es", true);
    await press(t.auth.passportTitle);
    await type("ana");
    await press(t.auth.passportWallet);
    expect(host.textContent).toContain("Mi nombre");
  });

  it("si la wallet no firma, no hay sesión", async () => {
    const t = getDictionary("es");
    wallet.signWithCosmos.mockRejectedValue(new HubError("cosmos_blocked"));
    await openDialog("es", true);
    await press(t.auth.passportTitle);
    await type("ana");
    await press(t.auth.passportCosmos);
    expect(session()).toBeNull();
    expect(host.querySelector("[role=alert]")!.textContent).toBe(t.auth.errors.cosmos_blocked);
  });
});
