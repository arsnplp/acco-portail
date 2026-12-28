"use server";

import { revalidatePath } from "next/cache";
import { requireTeam } from "@/lib/auth";
import { requireClientAcces } from "@/lib/perimetre";
import { teamName } from "@/lib/crm";
import { prisma } from "@/lib/prisma";
import { ajouterModele, ajouterModeleDepuisCreation, retirerModele } from "@/lib/modeles";

export type EtatModele = { error?: string; ok?: string };
const rafraichir = (clientId: string) => { revalidatePath(`/admin/clients/${clientId}/branding`); revalidatePath("/studio/creer"); revalidatePath("/studio/bibliotheque"); };

/** L'équipe ajoute un ou plusieurs modèles (images de référence) à la collection du client. */
export async function ajouterModelesEquipe(clientId: string, _p: EtatModele, fd: FormData): Promise<EtatModele> {
  const me = await requireTeam();
  await requireClientAcces(me, clientId);
  const fichiers = fd.getAll("images").filter((f): f is File => f instanceof File && f.size > 0);
  if (!fichiers.length) return { error: "Choisissez au moins une image." };
  const titre = String(fd.get("titre") ?? "").trim();
  let n = 0;
  for (const f of fichiers) {
    try { await ajouterModele(clientId, f, fichiers.length > 1 && titre ? `${titre} ${n + 1}` : titre, "equipe", teamName(me)); n++; }
    catch (e) { rafraichir(clientId); return { error: `${f.name} : ${(e as Error).message}` }; }
  }
  rafraichir(clientId);
  return { ok: `${n} modèle${n > 1 ? "s" : ""} ajouté${n > 1 ? "s" : ""} : le client le${n > 1 ? "s" : ""} retrouve dans Studio → Créer.` };
}

export async function retirerModeleEquipe(clientId: string, id: string) {
  const me = await requireTeam();
  await requireClientAcces(me, clientId);
  await retirerModele(clientId, id);
  rafraichir(clientId);
}

/** L'équipe transforme une création du client en modèle, en un clic. */
export async function ajouterCreationEquipe(clientId: string, creationId: string) {
  const me = await requireTeam();
  await requireClientAcces(me, clientId);
  const c = await prisma.studioCreation.findFirst({ where: { id: creationId, clientId, statut: "PRETE" }, select: { id: true, titre: true, imagePath: true } });
  if (c) await ajouterModeleDepuisCreation(clientId, c, "equipe", teamName(me)).catch(() => null);
  rafraichir(clientId); revalidatePath("/studio/historique");
}
