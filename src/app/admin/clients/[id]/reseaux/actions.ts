"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireTeam } from "@/lib/auth";
import { requireClientAcces } from "@/lib/perimetre";
import { estExterne } from "@/lib/permissions";
import { teamName } from "@/lib/crm";
import { uploadFile } from "@/lib/storage";
import { notifyClient } from "@/lib/notify";
import { estReseau, extrait, modifierReseaux, nouvelId, RESEAUX, type AccesReseaux, type Reseau, type Visuel } from "@/lib/reseaux";

export type EtatRS = { error?: string; ok?: string };

async function acces(clientId: string) {
  const me = await requireTeam();
  await requireClientAcces(me, clientId);
  return { me, par: teamName(me) };
}
const rafraichir = (clientId: string) => { revalidatePath(`/admin/clients/${clientId}/reseaux`, "layout"); revalidatePath(`/admin/clients/${clientId}`); revalidatePath("/studio/reseaux"); revalidatePath("/studio"); };
const dateFr = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { timeZone: "UTC" });

/** Visuel du post : fichier déposé, ou création du Studio du client (déjà dans le bucket documents). */
async function lireVisuel(clientId: string, fd: FormData): Promise<Visuel | null | { error: string }> {
  const fichier = fd.get("visuel");
  if (fichier instanceof File && fichier.size > 0) {
    if (!/^(image|video)\//.test(fichier.type)) return { error: "Le visuel doit être une image ou une vidéo." };
    try { return { path: await uploadFile("documents", `reseaux/${clientId}`, fichier), type: fichier.type, nom: fichier.name.slice(0, 120) }; }
    catch (e) { return { error: `Visuel refusé : ${(e as Error).message}` }; }
  }
  const creationId = String(fd.get("creationId") ?? "");
  if (creationId) {
    const c = await prisma.studioCreation.findFirst({ where: { id: creationId, clientId, imagePath: { not: null } }, select: { imagePath: true, titre: true } });
    if (!c?.imagePath) return { error: "Création introuvable." };
    return { path: c.imagePath, type: "image/jpeg", nom: `Studio : ${c.titre}`.slice(0, 120) };
  }
  return null;
}

/** Crée un post (postId null) ou modifie un post existant (texte, réseaux, date, visuel). */
export async function enregistrerPost(clientId: string, postId: string | null, _p: EtatRS, fd: FormData): Promise<EtatRS> {
  const { par } = await acces(clientId);
  const reseaux = fd.getAll("reseaux").map(String).filter(estReseau) as Reseau[];
  const texte = String(fd.get("texte") ?? "").trim().slice(0, 3000);
  const prevuLe = String(fd.get("prevuLe") ?? "").trim();
  if (prevuLe && !/^\d{4}-\d{2}-\d{2}$/.test(prevuLe)) return { error: "Date invalide." };
  if (!reseaux.length) return { error: "Choisissez au moins un réseau." };
  if (!texte) return { error: "Écrivez le texte du post." };
  const visuel = await lireVisuel(clientId, fd);
  if (visuel && "error" in visuel) return { error: visuel.error };
  const retirer = fd.get("retirerVisuel") === "on";
  let introuvable = false;
  await modifierReseaux(clientId, par, "", (e) => {
    if (!postId) {
      e.posts.push({ id: nouvelId(), reseaux, prevuLe: prevuLe || undefined, texte, visuel: visuel ?? undefined, statut: "A_PREPARER", par, creeLe: new Date().toISOString() });
      return `Post ajouté au planning : ${extrait(texte)}${prevuLe ? ` (${dateFr(prevuLe)})` : ""}`;
    }
    const p = e.posts.find((x) => x.id === postId);
    if (!p) { introuvable = true; return; }
    Object.assign(p, { reseaux, texte, prevuLe: prevuLe || undefined });
    if (visuel) p.visuel = visuel; else if (retirer) p.visuel = undefined;
    return `Post modifié : ${extrait(texte)}`;
  });
  if (introuvable) return { error: "Post introuvable." };
  rafraichir(clientId);
  return { ok: postId ? "Post enregistré." : "Post ajouté au planning." };
}

/**
 * « Prêt » : si la validation du client est activée, le post lui est envoyé (À valider, il est prévenu) ; sinon il passe Prêt à publier.
 * « Publié » : publié à la main sur les réseaux, puis marqué ici. « À préparer » : retour en préparation.
 */
export async function changerStatutPost(clientId: string, id: string, action: "PRET" | "PUBLIE" | "A_PREPARER" | "SUPPRIMER"): Promise<EtatRS> {
  const { par } = await acces(clientId);
  let envoye = false;
  const e = await modifierReseaux(clientId, par, "", (e) => {
    const p = e.posts.find((x) => x.id === id);
    if (!p) return;
    const nom = extrait(p.texte);
    if (action === "SUPPRIMER") { e.posts = e.posts.filter((x) => x.id !== id); return `Post supprimé : ${nom}`; }
    if (action === "PUBLIE") { p.statut = "PUBLIE"; p.publieLe = new Date().toISOString(); return `Post publié : ${nom}`; }
    if (action === "A_PREPARER") { p.statut = "A_PREPARER"; p.publieLe = undefined; return `Post remis en préparation : ${nom}`; }
    if (e.validationClient) { p.statut = "A_VALIDER"; p.commentaireClient = undefined; envoye = true; return `Post envoyé au client pour validation : ${nom}`; }
    p.statut = "PRET"; return `Post prêt à publier : ${nom}`;
  });
  if (envoye) {
    const n = e.posts.filter((p) => p.statut === "A_VALIDER").length;
    await notifyClient({ clientId, kind: "MESSAGE_EQUIPE", pref: "messages", title: n > 1 ? `${n} posts attendent votre validation` : "Un post attend votre validation", body: "Votre équipe ACCO a préparé une publication pour vos réseaux : relisez-la et validez-la, ou demandez une modification.", href: "/studio/reseaux" });
  }
  rafraichir(clientId);
  return { ok: envoye ? "Envoyé au client pour validation." : "C’est noté." };
}

export async function ajouterDemande(clientId: string, _p: EtatRS, fd: FormData): Promise<EtatRS> {
  const { par } = await acces(clientId);
  const titre = String(fd.get("titre") ?? "").trim().slice(0, 300);
  if (!titre) return { error: "Décrivez la demande." };
  await modifierReseaux(clientId, par, `Demande : ${titre}`, (e) => { e.demandes.unshift({ id: nouvelId(), titre, statut: "A_FAIRE", at: new Date().toISOString(), par }); });
  rafraichir(clientId);
  return { ok: "Demande ajoutée." };
}

export async function marquerDemande(clientId: string, id: string, fait: boolean) {
  const { par } = await acces(clientId);
  await modifierReseaux(clientId, par, "", (e) => {
    const d = e.demandes.find((x) => x.id === id);
    if (!d) return;
    d.statut = fait ? "FAIT" : "A_FAIRE";
    d.faitLe = fait ? new Date().toISOString() : undefined;
    return `${fait ? "Demande traitée" : "Demande rouverte"} : ${d.titre}`;
  });
  rafraichir(clientId);
}

export async function enregistrerReglages(clientId: string, _p: EtatRS, fd: FormData): Promise<EtatRS> {
  const { me, par } = await acces(clientId);
  if (estExterne(me)) return { error: "Réservé à l’équipe interne." };
  const comptes: Partial<Record<Reseau, string>> = {};
  for (const [k, l] of RESEAUX) {
    const url = String(fd.get(`compte_${k}`) ?? "").trim();
    if (!url) continue;
    try { if (new URL(url).protocol !== "https:") throw 0; } catch { return { error: `${l} : collez le lien complet du compte (https://…).` }; }
    comptes[k] = url.slice(0, 300);
  }
  const accesRS = String(fd.get("acces") ?? "AUCUN") as AccesReseaux;
  const rythme = Math.max(0, Math.min(60, Math.round(Number(fd.get("rythme") ?? 0)) || 0));
  const prestataireId = String(fd.get("prestataireId") ?? "") || null;
  if (prestataireId && !(await prisma.user.count({ where: { id: prestataireId, role: { not: "CLIENT" } } }))) return { error: "Membre introuvable." };
  await modifierReseaux(clientId, par, "Réglages des réseaux modifiés", (e) => {
    e.comptes = comptes;
    e.acces = ["ADMIN", "IDENTIFIANTS", "AUCUN"].includes(accesRS) ? accesRS : "AUCUN";
    e.rythme = rythme;
    e.validationClient = fd.get("validationClient") === "on";
    e.prestataireId = prestataireId;
  });
  rafraichir(clientId);
  return { ok: "Réglages enregistrés." };
}
