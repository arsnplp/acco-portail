/* eslint-disable @next/next/no-img-element */
import { LayoutTemplateIcon } from "lucide-react";
import { SectionTitle } from "@/components/ui/card";
import { fmtDate } from "@/lib/format";
import { modelesAvecApercu } from "@/lib/modeles";
import { AjoutModeles, AjouterCreation, RetirerModele } from "../modeles/forms";
import { prisma } from "@/lib/prisma";
import { signedUrl } from "@/lib/storage";
import type { Ctx } from "./ctx";

/** Onglet Modèles du Studio : visuels de référence que le client peut choisir dans Studio → Créer. */
export async function ModelesOnglet({ clientId }: Ctx) {
  const [modeles, pretes] = await Promise.all([
    modelesAvecApercu(clientId),
    prisma.studioCreation.findMany({ where: { clientId, statut: "PRETE", imagePath: { not: null } }, orderBy: { createdAt: "desc" }, take: 24, select: { id: true, titre: true, format: true, imagePath: true, createdAt: true } }),
  ]);
  const creations = await Promise.all(pretes.filter((p) => !modeles.some((m) => m.creation === p.id)).map(async (p) => ({ ...p, url: await signedUrl("documents", p.imagePath!, 3600) })));
  return (
    <div className="space-y-4">
      <SectionTitle icon={LayoutTemplateIcon}>Modèles du Studio ({modeles.length})</SectionTitle>
      <div className="rounded-card border border-border bg-surface p-4">
        <p className="mb-3 text-sm text-text">Déposez des visuels de référence (posts, stories, flyers réussis). Le client les retrouve dans Studio → Créer : s’il en choisit un, le visuel généré reprend sa mise en page et son style, adaptés à sa demande. Il peut aussi ajouter les siens.</p>
        <AjoutModeles clientId={clientId} />
      </div>
      {modeles.length === 0 ? <p className="text-sm text-text">Aucun modèle pour l’instant.</p> : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {modeles.map((m) => (
            <li key={m.id} className="overflow-hidden rounded-card border border-border bg-surface">
              {m.url ? <a href={m.url} target="_blank" rel="noreferrer"><img src={m.url} alt={m.titre} className="aspect-[4/5] w-full bg-bg object-cover" /></a> : <div className="aspect-[4/5] bg-bg" />}
              <div className="flex items-start gap-2 p-2.5">
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-title">{m.titre}</p><p className="text-[11px] text-text">{m.ajoutePar === "client" ? "Ajouté par le client" : "Ajouté par l’équipe"}{m.par ? ` · ${m.par}` : ""} · {fmtDate(new Date(m.creeLe))}</p></div>
                <RetirerModele clientId={clientId} id={m.id} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {creations.length > 0 && (
        <>
          <SectionTitle>Depuis ses créations du Studio</SectionTitle>
          <p className="-mt-2 text-sm text-text">Un visuel réussi ? Ajoutez-le aux modèles en un clic, sans le télécharger.</p>
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {creations.map((c) => (
              <li key={c.id} className="overflow-hidden rounded-card border border-border bg-surface">
                {c.url ? <img src={c.url} alt={c.titre} className="aspect-square w-full bg-bg object-cover" /> : <div className="aspect-square bg-bg" />}
                <div className="p-2"><p className="truncate text-xs font-medium text-title">{c.titre}</p><p className="text-[10px] text-text">{c.format} · {fmtDate(c.createdAt)}</p><div className="mt-1"><AjouterCreation clientId={clientId} id={c.id} /></div></div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
