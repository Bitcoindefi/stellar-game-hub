import { HubError } from "@/lib/stellar/errors";
import type { PassportProfile } from "./profile";

/**
 * La parte del navegador de entrar con Passport: pide el desafío, lo hace firmar
 * por la wallet y lo manda con el usuario. Tira HubError con el código que
 * contestó el servidor (`passport.errors` del diccionario).
 */
export async function provePassport(username: string, address: string, sign: (tx: string) => Promise<string>): Promise<PassportProfile> {
  const { tx } = await ask<{ tx?: string }>(`/api/passport-login?address=${encodeURIComponent(address)}`);
  if (!tx) throw new HubError("passport_error");
  const signed = await sign(tx);
  const answer = await ask<{ address?: string; profile?: PassportProfile; reason?: string }>("/api/passport-login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, tx: signed }),
  });
  if (!answer.profile) throw new HubError(answer.reason ?? "passport_error");
  if (answer.address !== address) throw new HubError("bad_signature");
  return answer.profile;
}

async function ask<T>(url: string, init?: RequestInit): Promise<T> {
  let data: (T & { error?: string }) | null = null;
  try {
    data = await (await fetch(url, init)).json();
  } catch {
    throw new HubError("passport_unreachable");
  }
  if (!data || data.error) throw new HubError(data?.error ?? "passport_error");
  return data;
}
