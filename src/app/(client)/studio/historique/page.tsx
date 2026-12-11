/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ImagesIcon } from "lucide-react";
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
              <li key={c.id}>
                <Link href={`/studio/historique/${c.id}`} className="flex gap-3 rounded-[22px] bg-surface p-2.5 shadow-[0_2px_14px_rgba(17,17,17,0.05)]">
                  <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-surface-2">
                    {url ? <img src={url} alt="" className="size-full object-cover" loading="lazy" /> : <span className="px-1 text-center text-[11px] font-semibold text-text">{c.format}</span>}
                  </div>
                  <div className="min-w-0 flex-1 py-1">
                    <div className="flex items-start justify-between gap-2"><p className="truncate font-semibold text-title">{c.titre}</p><Badge tone={st.tone}>{st.label}</Badge></div>
                    <p className="text-xs text-text">{c.format} · {c.mode === "IA" ? "Générée avec ma DA" : "Demande à l’équipe"} · {fmtDate(c.createdAt)}</p>
                    <p className="mt-1 line-clamp-2 text-sm text-text-strong">{c.idee}</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-6 text-sm text-text"><Link href="/studio/creer" className="font-semibold text-title underline">Créer un nouveau visuel</Link></p>
    </Page>
  );
}
