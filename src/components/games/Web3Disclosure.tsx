import { disclosure, realMoneyNotice, type Disclosure } from "@/lib/games/labels";
import type { GameManifest } from "@/lib/games/types";
import type { Dictionary } from "@/lib/i18n";

/** Una entrada del recuadro, en el idioma del diccionario. */
export function disclosureRow(item: Disclosure, t: Dictionary): { label: string; text: string } {
  const g = t.game;
  switch (item.kind) {
    case "chain":
      return { label: g.chain, text: item.stellar ? g.chainStellar : g.chainNote(item.name) };
    case "network":
      return {
        label: g.network,
        text: { testnet: g.networkTestnet, mainnet: g.networkMainnet, "sin confirmar": g.networkUnknown }[item.network],
      };
    case "wallet":
      return { label: g.wallet, text: { required: g.walletRequired(item.chain), optional: g.walletOptional, none: g.walletNone }[item.wallet] };
    case "spend":
      return { label: g.spend, text: { none: g.spendNone, optional: g.spendOptional, required: g.spendRequired }[item.spend] };
    case "assets":
      return { label: g.assets, text: item.nft || item.token ? g.assetsText(item.nft, item.token, item.tradable) : g.assetsNone };
    case "cryptoPayments":
      return { label: g.payments, text: g.paymentsText };
    case "onchainRecords":
      return { label: g.onchain, text: g.onchainText };
    case "irreversible":
      return { label: g.reversal, text: g.reversalText };
    case "noEarnings":
      return { label: g.earnings, text: g.earningsText };
    case "regions":
      return { label: g.regions, text: g.regionsText(item.regions.join(", ")) };
    case "age":
      return { label: g.age, text: g.ageText };
  }
}

/**
 * El recuadro "Antes de jugar" de un juego Web3: cadena, red, wallet, gasto,
 * NFTs o tokens, pagos en cripto, lo que escribe en la cadena, que las
 * transacciones no se revierten y que no hay promesas de ganancia. Es fijo: sale de `chain`, no de un texto escrito a mano. Sirve
 * en la ficha (servidor) y en el aviso antes de jugar (cliente).
 */
export function Web3Disclosure({ game, t, className = "" }: { game: GameManifest; t: Dictionary; className?: string }) {
  if (!game.chain) return null;
  const rows = disclosure(game).map((item) => disclosureRow(item, t));
  return (
    <dl className={`divide-y divide-line text-sm ${className}`}>
      {rows.map((row) => (
        <div key={row.label} className="grid gap-x-4 gap-y-0.5 px-4 py-2.5 sm:grid-cols-[7.5rem_1fr]">
          <dt className="text-faint">{row.label}</dt>
          <dd className="text-muted">{row.text}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * El aviso de compras con dinero real: "Tiene compras con dinero real y
 * premios al azar" si hay premios al azar que se pagan. Va arriba del
 * recuadro, en la ficha y en el aviso antes de jugar. Sólo avisa: no pide
 * confirmar edad (decisión del dueño, 2026-12-18).
 */
export function RealMoneyNotice({ game, t, className = "" }: { game: GameManifest; t: Dictionary; className?: string }) {
  const notice = realMoneyNotice(game);
  if (!notice) return null;
  return (
    <p role="note" className={`rounded-(--radius-panel) border border-line px-4 py-3 text-sm ${className}`}>
      <span className="font-semibold">{t.game.realMoneyText(notice.randomRewards)}</span>
    </p>
  );
}
