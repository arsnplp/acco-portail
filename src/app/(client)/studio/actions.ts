"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireClientContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { creerDemandeClient } from "@/lib/demandes-client";
import { estFormat, genererCreation, quotaStudio, studioIaActif } from "@/lib/studio";

export type CreationState = { error?: string; ok?: string };

function lire(fd: FormData) {
  return {
    format: String(fd.get("format") ?? "").trim().slice(0, 60),
    titre: String(fd.get("titre") ?? "").trim().slice(0, 160),
    idee: String(fd.get("idee") ?? "").trim().slice(0, 2000),
    siteId: String(fd.get("siteId") ?? "").trim() || null,
  };
}

/** La DA appliquée : celle du site choisi (publiée et appartenant au client), sinon la seule DA publiée du client. */
async function siteDA(clientId: string, siteId: string | null) {
  const sites = await prisma.site.findMany({ where: { clientId, charte: { publieeAt: { not: null } } }, select: { id: true }, orderBy: { createdAt: "asc" } });
  return sites.find((s) => s.id === siteId)?.id ?? sites[0]?.id ?? null;
}

/** Studio → Créer → « Envoyer une demande à l'équipe » : arrive dans Admin → Demandes, et reste dans l'historique du client. */
export async function demanderCreation(_prev: CreationState, fd: FormData): Promise<CreationState> {
  const { client, user } = await requireClientContext();
  const { format, titre, idee, siteId } = lire(fd);
  if (!format || !titre || !idee) return { error: "Format, titre et description sont nécessaires." };
  await creerDemandeClient({ clientId: client.id, userId: user.id, kind: "creation", titre: `Création : ${format} · ${titre}`, detail: idee, unique: false, pref: "messages" });
  await prisma.studioCreation.create({ data: { clientId: client.id, userId: user.id, siteId: await siteDA(client.id, siteId), format, titre, idee, mode: "EQUIPE", statut: "ENVOYEE" } });
  revalidatePath("/admin/demandes");
  revalidatePath("/studio/historique");
  return { ok: "Demande envoyée : votre équipe revient vers vous par e-mail avec une proposition. Elle est aussi dans votre historique." };
}

/** Studio → Créer → « Générer avec ma DA » : création lancée en tâche de fond, le client suit le résultat sur sa page. */
export async function genererAvecDA(_prev: CreationState, fd: FormData): Promise<CreationState> {
  const { client, user } = await requireClientContext();
  if (!(await studioIaActif())) return { error: "La génération n’est pas disponible pour le moment. Envoyez plutôt la demande à votre équipe." };
  const { format, titre, idee, siteId } = lire(fd);
  if (!estFormat(format)) return { error: "Choisissez un format." };
  if (!titre || !idee) return { error: "Donnez un titre et décrivez votre idée." };
  const q = await quotaStudio(client.id);
  if (q.reste <= 0) return { error: `Vous avez utilisé vos ${q.quota} créations du mois. Envoyez la demande à votre équipe, ou attendez le mois prochain.` };
  const cr = await prisma.studioCreation.create({ data: { clientId: client.id, userId: user.id, siteId: await siteDA(client.id, siteId), format, titre, idee, mode: "IA" } });
  after(() => genererCreation(cr.id));
  redirect(`/studio/historique/${cr.id}`);
}

/** Refaire une création générée (nouvelle proposition, même demande) : compte dans le quota. */
export async function refaireCreation(id: string) {
  const { client, user } = await requireClientContext();
  const src = await prisma.studioCreation.findFirst({ where: { id, clientId: client.id } });
  if (!src || !estFormat(src.format) || !(await studioIaActif())) redirect("/studio/historique");
  const q = await quotaStudio(client.id);
  if (q.reste <= 0) redirect(`/studio/historique/${id}?quota=1`);
  const cr = await prisma.studioCreation.create({ data: { clientId: client.id, userId: user.id, siteId: src.siteId, format: src.format, titre: src.titre, idee: src.idee, mode: "IA" } });
  after(() => genererCreation(cr.id));
  redirect(`/studio/historique/${cr.id}`);
}
