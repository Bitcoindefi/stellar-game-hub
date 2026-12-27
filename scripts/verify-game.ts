/**
 * Checks that the files the hub serves for a community game are the ones its
 * author signed, without trusting the hub.
 *
 *   pnpm verify:game <name>
 *
 * It reads the signature from the contract, downloads every file as players get
 * it, and compares the hashes. It signs nothing and needs no account.
 */
import { ORIGINS } from "../src/lib/games/frame-policy";
import { SITE_URL } from "../src/lib/site";
import { explorerAccountUrl } from "../src/lib/stellar/config";
import { STUDIO_ADDRESS } from "../src/lib/stellar/studio";
import { chainStudio, wasSignedIn } from "../src/lib/stellar/studio-chain";
import { buildBase, communitySlug } from "../src/lib/studio/ids";
import { isSlug } from "../src/lib/studio/listing-slug";
import type { ServedGame } from "../src/lib/studio/service";
import { checkGame, type GameCheck } from "../src/lib/studio/verify";

const HUB = process.env.VERIFY_HUB ?? SITE_URL;
const GAMES = process.env.VERIFY_GAMES_ORIGIN ?? ORIGINS.gamesOrigin ?? "https://sgh-juegos.vercel.app";

const VERDICTS: Record<GameCheck["outcome"], string> = {
  match: "OK. Every file is the one its author signed.",
  older: "OK. Every file is the one its author signed. They have signed a newer version since, which the hub hasn't published yet.",
  older_unproven: "CANNOT CHECK. The author has signed a newer version, and the network no longer has the transaction of this one.",
  unsigned: "NOT OK. The contract has no signature by that account for that name.",
  retired: "NOT OK. The author took this game down in the contract, and the hub still serves it.",
  tampered: "NOT OK. What the hub serves is not what the author signed.",
};

async function main() {
  const asked = process.argv[2]?.trim() ?? "";
  const slug = communitySlug(asked) ?? asked;
  if (!isSlug(slug)) throw new Error("usage: pnpm verify:game <name of a community game>");
  if (!STUDIO_ADDRESS) throw new Error("the studio contract is not deployed yet: src/lib/stellar/arcade.testnet.json has no address");

  const answer = await fetch(`${HUB}/api/studio/games`, { signal: AbortSignal.timeout(30_000) });
  if (!answer.ok) throw new Error(`the hub answered ${answer.status}`);
  const served = ((await answer.json()) as { games: ServedGame[] }).games.find((g) => g.slug === slug);
  if (!served) throw new Error("the hub is not serving a community game with that name");

  const base = `${GAMES}${buildBase(slug, served.build)}`;
  const { outcome, files, bytes, bad } = await checkGame(served, await chainStudio(STUDIO_ADDRESS).release(slug), {
    async file(path) {
      const res = await fetch(base + path.split("/").map(encodeURIComponent).join("/"), { signal: AbortSignal.timeout(60_000) });
      return res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
    },
    wasSigned: async (g) => (g.tx ? wasSignedIn(g.tx, STUDIO_ADDRESS!, g) : false),
  });
  const rows = { Game: slug, Author: `${served.author}\n${"".padEnd(16)}${explorerAccountUrl(served.author)}`, Contract: STUDIO_ADDRESS, Version: String(served.version), "Build hash": served.build, "Page hash": served.meta, Checked: `${files} files, ${bytes} bytes` };
  for (const [name, value] of Object.entries(rows)) console.log(`${name.padEnd(15)} ${value}`);
  for (const path of bad) console.log(`  differs: ${path}`);
  console.log(`\n${VERDICTS[outcome]}`);
  if (outcome !== "match" && outcome !== "older") process.exitCode = 1;
}

main().catch((e) => {
  console.error(`Error: ${e instanceof Error ? e.message : e}`);
  process.exitCode = 1;
});
