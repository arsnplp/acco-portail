/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { CheckIcon, ImagesIcon, LayoutTemplateIcon } from "lucide-react";
import { requireClientContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Page } from "@/components/page";
import { BackLink } from "@/components/ui/back-link";
import { Empty } from "@/components/ui/empty";
import { Badge } from "@/components/ui/badge";
import { AutoRefresh } from "@/components/messages/auto-refresh";
import { signedUrl } from "@/lib/storage";
import { fmtDate } from "@/lib/format";
import { nettoyerBloquees } from "@/lib/studio";
import { lireModeles } from "@/lib/modeles";
import { SubmitButton } from "@/components/ui/submit-button";
import { ajouterCreationAuxModeles } from "../actions";
import { STATUT_CREATION } from "./statuts";
import { QuotaStudio } from "../quota";

export const metadata = { title: "Mes créations" };

/** Studio → historique : tout ce que le client a rédigé (générations avec sa DA et demandes à l'équipe). */
export default async function HistoriquePage() {
  const { client } = await requireClientContext();
  await nettoyerBloquees(client.id);
  const creations = await prisma.studioCreation.findMany({ where: { clientId: client.id }, orderBy: { createdAt: "desc" }, take: 100 });
  const vignettes = new Map(await Promise.all(creations.filter((c) => c.imagePath).map(async (c) => [c.id, await signedUrl("documents", c.imagePath!, 3600)] as const)));
  const enCours = creations.some((c) => c.statut === "EN_COURS");
  const enModele = new Set((await lireModeles(client.id)).map((m) => m.creation).filter(Boolean));
  return (
    <Page title="Mes créations." subtitle="Tout ce que vous avez demandé au Studio, au même endroit.">
      {enCours && <AutoRefresh seconds={5} />}
      <div className="-mt-4 mb-4"><BackLink fallback="/studio" label="Studio" /></div>
      <div className="mb-4"><QuotaStudio clientId={client.id} lien /></div>
      {creations.length === 0 ? (
        <Empty icon={ImagesIcon} title="Aucune création pour l’instant" text="Vos visuels générés et vos demandes à l’équipe apparaîtront ici." />
      ) : (
        <ul className="grid gap-3">
          {creations.map((c) => {
            const st = STATUT_CREATION[c.statut];
            const url = vignettes.get(c.id);
            return (
              <li key={c.id} className="relative">
                <Link href={`/studio/historique/${c.id}`} className="flex gap-3 rounded-[22px] bg-surface p-2.5 shadow-[0_2px_14px_rgba(17,17,17,0.05)]">
                  <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-surface-2">
                    {url ? <img src={url} alt="" className="size-full object-cover" loading="lazy" /> : <span className="px-1 text-center text-[11px] font-semibold text-text">{c.format}</span>}
                  </div>
                  <div className="min-w-0 flex-1 py-1">
                    <div className="flex items-start justify-between gap-2"><p className="truncate font-semibold text-title">{c.titre}</p><Badge tone={st.tone}>{st.label}</Badge></div>
                    <p className="text-xs text-text">{c.format} · {c.mode === "IA" ? "Générée avec ma DA" : "Demande à l’équipe"} · {fmtDate(c.createdAt)}</p>
                    <p className="mt-1 line-clamp-2 text-sm text-text-strong">{c.idee}</p>
                    {c.statut === "PRETE" && c.imagePath && <span className="block h-8" aria-hidden />}
                  </div>
                </Link>
                {c.statut === "PRETE" && c.imagePath && (enModele.has(c.id) ? (
                  <span className="absolute bottom-2.5 right-2.5 inline-flex h-8 items-center gap-1 rounded-full bg-surface-2 px-3 text-xs font-bold text-title"><CheckIcon size={13} aria-hidden /> Dans mes modèles</span>
                ) : (
                  <form action={ajouterCreationAuxModeles.bind(null, c.id)} className="absolute bottom-2.5 right-2.5">
                    <SubmitButton variant="secondary" size="sm" className="h-8 gap-1 rounded-full border-title bg-surface px-3 text-xs font-bold" pendingLabel="Ajout…"><LayoutTemplateIcon size={13} aria-hidden /> En faire un modèle</SubmitButton>
                  </form>
                ))}
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-6 text-sm text-text"><Link href="/studio/creer" className="font-semibold text-title underline">Créer un nouveau visuel</Link></p>
    </Page>
  );
}
