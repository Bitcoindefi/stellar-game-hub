import { Link } from "@/components/i18n/Link";
import type { Dictionary } from "@/lib/i18n";

/** La publicación está apagada (sin contrato) o en pausa (la cerró el dueño), y se dice. */
export function StudioOff({ t, paused = false }: { t: Dictionary; paused?: boolean }) {
  return (
    <section className="panel mt-8 max-w-[44rem] p-5 sm:p-6">
      <h2 className="heading text-xl">{paused ? t.studio.closedTitle : t.studio.offTitle}</h2>
      <p className="mt-2 text-muted">{paused ? t.studio.closedBody : t.studio.offBody}</p>
      <Link href="/publicar/reglas" className="btn btn-secondary mt-5">
        {t.studio.publish.rulesFull}
      </Link>
    </section>
  );
}
