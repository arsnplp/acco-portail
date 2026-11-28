import { ArrowDownLeftIcon, ArrowUpRightIcon, MailIcon, RefreshCwIcon } from "lucide-react";
import { requireClientContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Page } from "@/components/page";
import { BackLink } from "@/components/ui/back-link";
import { Empty } from "@/components/ui/empty";
import { SubmitButton } from "@/components/ui/submit-button";
import { MoreList } from "@/components/ui/more-list";
import { isGmailMeta } from "@/lib/echange-meta";
import { fmtDayTime } from "@/lib/crm";
import { actualiserEchanges } from "../actions";

export const metadata = { title: "Mes échanges" };

/** Accompagnement → Mes échanges : les e-mails échangés entre le client et l'équipe (synchronisés depuis Gmail), pas un chat. */
export default async function EchangesPage() {
  const { client } = await requireClientContext();
  const [echanges, agence] = await Promise.all([
    prisma.echange.findMany({ where: { clientId: client.id, type: "MAIL", origine: "gmail" }, orderBy: { date: "desc" }, take: 200, select: { id: true, date: true, meta: true, auteur: { select: { firstName: true, lastName: true } } } }),
    prisma.setting.findUnique({ where: { key: "agence_email" } }),
  ]);
  const mails = echanges.map((e) => ({ id: e.id, date: e.date, meta: isGmailMeta(e.meta) ? e.meta : null, auteur: e.auteur ? `${e.auteur.firstName ?? ""} ${e.auteur.lastName ?? ""}`.trim() : "" })).filter((m) => m.meta);
  const contact = agence?.value?.trim() || "contact@acco-lab.fr";

  return (
    <Page title={<><BackLink fallback="/accompagnement" label="Accompagnement" className="mb-3 !flex" />Mes échanges.</>} subtitle="Les e-mails échangés avec votre équipe ACCO, du plus récent au plus ancien.">
      <div className="mb-4 flex items-center justify-between gap-3">
        <a href={`mailto:${contact}`} className="inline-flex h-10 items-center gap-2 rounded-card bg-title px-4 text-sm font-semibold text-bg hover:bg-text-strong"><MailIcon size={15} /> Écrire à l’équipe</a>
        <form action={actualiserEchanges}><SubmitButton size="sm" variant="ghost" pendingLabel="Actualisation…"><RefreshCwIcon size={14} /> Actualiser</SubmitButton></form>
      </div>
      {mails.length === 0 ? (
        <Empty icon={MailIcon} title="Aucun e-mail pour le moment" text={`Vos échanges par e-mail avec l’équipe apparaîtront ici. Pour nous écrire : ${contact}.`} />
      ) : (
        <MoreList title="E-mails" limit={20} items={mails.map((m) => { const g = m.meta!; const recu = g.direction === "recu"; return (
          <article key={m.id} className="rounded-card border border-border bg-surface p-4">
            <div className="flex items-start justify-between gap-3">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-text">{recu ? <ArrowUpRightIcon size={13} className="text-blue" /> : <ArrowDownLeftIcon size={13} className="text-green" />}{recu ? "Vous → ACCO" : `ACCO${m.auteur ? ` (${m.auteur})` : ""} → vous`}</p>
              <time className="shrink-0 text-xs text-text">{fmtDayTime(m.date)}</time>
            </div>
            <h2 className="mt-1.5 font-semibold text-title">{g.objet || "(sans objet)"}</h2>
            {g.extrait && <p className="mt-1 line-clamp-3 text-sm text-text">{g.extrait}</p>}
          </article>
        ); })} />
      )}
    </Page>
  );
}
