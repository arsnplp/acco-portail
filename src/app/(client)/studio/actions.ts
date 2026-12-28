"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { displayName, requireClientContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { creerDemandeClient } from "@/lib/demandes-client";
import { estFormat, genererCreation, lirePhotos, quotaStudio, studioIaActif, type PhotoJointe } from "@/lib/studio";
import { imagesCommande } from "@/lib/blog-images";
import { signedUrl, uploadFile } from "@/lib/storage";
import { ajouterModele, ajouterModeleDepuisCreation, lierModeleCreation, lierRetouche, modeleDeCreation, retirerModele, trouverModele } from "@/lib/modeles";

export type CreationState = { error?: string; ok?: string };

function lire(fd: FormData) {
  return {
    format: String(fd.get("format") ?? "").trim().slice(0, 60),
    titre: String(fd.get("titre") ?? "").trim().slice(0, 160),
    idee: String(fd.get("idee") ?? "").trim().slice(0, 2000),
    siteId: String(fd.get("siteId") ?? "").trim() || null,
    modeleId: String(fd.get("modeleId") ?? "").trim() || null,
  };
}

/** Photos jointes à la demande (5 au plus) : déposées dans le stockage. Lève une erreur lisible si un fichier est refusé. */
async function deposerPhotos(clientId: string, fd: FormData): Promise<PhotoJointe[]> {
  const photos: PhotoJointe[] = [];
  for (const f of imagesCommande(fd.getAll("photos"))) photos.push({ path: await uploadFile("documents", `studio/${clientId}/photos`, f), nom: f.name.slice(0, 120), type: f.type });
  return photos;
}

/** La DA appliquée : celle du site choisi (publiée et appartenant au client), sinon la seule DA publiée du client. */
async function siteDA(clientId: string, siteId: string | null) {
  const sites = await prisma.site.findMany({ where: { clientId, charte: { publieeAt: { not: null } } }, select: { id: true }, orderBy: { createdAt: "asc" } });
  return sites.find((s) => s.id === siteId)?.id ?? sites[0]?.id ?? null;
}

/** Studio → Créer → « Envoyer une demande à l'équipe » : arrive dans Admin → Demandes, et reste dans l'historique du client. */
export async function demanderCreation(_prev: CreationState, fd: FormData): Promise<CreationState> {
  const { client, user } = await requireClientContext();
  const { format, titre, idee, siteId, modeleId } = lire(fd);
  if (!format || !titre || !idee) return { error: "Format, titre et description sont nécessaires." };
  const modele = await trouverModele(client.id, modeleId);
  let photos: PhotoJointe[];
  try { photos = await deposerPhotos(client.id, fd); } catch (e) { return { error: `Une photo n’a pas pu être envoyée (${(e as Error).message}). Réessayez, ou retirez-la.` }; }
  // L'équipe retrouve les photos par des liens valables 30 jours, dans le détail de la demande.
  const liens = (await Promise.all(photos.map((ph) => signedUrl("documents", ph.path, 30 * 86400)))).filter(Boolean);
  const lienModele = modele ? await signedUrl("documents", modele.path, 30 * 86400) : null;
  const texte = modele ? `${idee}\n\nModèle à reprendre : ${modele.titre}${lienModele ? ` (lien valable 30 jours : ${lienModele})` : ""}` : idee;
  const detail = photos.length ? `${texte}\n\n${photos.length} photo${photos.length > 1 ? "s" : ""} jointe${photos.length > 1 ? "s" : ""} (liens valables 30 jours) :\n${liens.join("\n")}` : texte;
  await creerDemandeClient({ clientId: client.id, userId: user.id, kind: "creation", titre: `Création : ${format} · ${titre}`, detail, unique: false, pref: "messages" });
  const cr = await prisma.studioCreation.create({ data: { clientId: client.id, userId: user.id, siteId: await siteDA(client.id, siteId), format, titre, idee, mode: "EQUIPE", statut: "ENVOYEE", ...(photos.length && { photos }) } });
  if (modele) await lierModeleCreation(cr.id, modele);
  revalidatePath("/admin/demandes");
  revalidatePath("/studio/historique");
  return { ok: "Demande envoyée : votre équipe revient vers vous par e-mail avec une proposition. Elle est aussi dans votre historique." };
}

/** Studio → Créer → « Générer avec ma DA » : création lancée en tâche de fond, le client suit le résultat sur sa page. */
export async function genererAvecDA(_prev: CreationState, fd: FormData): Promise<CreationState> {
  const { client, user } = await requireClientContext();
  if (!(await studioIaActif())) return { error: "La génération n’est pas disponible pour le moment. Envoyez plutôt la demande à votre équipe." };
  const { format, titre, idee, siteId, modeleId } = lire(fd);
  if (!estFormat(format)) return { error: "Choisissez un format." };
  const modele = await trouverModele(client.id, modeleId);
  if (!titre || !idee) return { error: "Donnez un titre et décrivez votre idée." };
  const q = await quotaStudio(client.id);
  if (q.reste <= 0) return { error: `Vous avez utilisé vos ${q.quota} créations du mois. Envoyez la demande à votre équipe, ou attendez le mois prochain.` };
  let photos: PhotoJointe[];
  try { photos = await deposerPhotos(client.id, fd); } catch (e) { return { error: `Une photo n’a pas pu être envoyée (${(e as Error).message}). Réessayez, ou retirez-la.` }; }
  const cr = await prisma.studioCreation.create({ data: { clientId: client.id, userId: user.id, siteId: await siteDA(client.id, siteId), format, titre, idee, mode: "IA", ...(photos.length && { photos }) } });
  if (modele) await lierModeleCreation(cr.id, modele);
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
  const cr = await prisma.studioCreation.create({ data: { clientId: client.id, userId: user.id, siteId: src.siteId, format: src.format, titre: src.titre, idee: src.idee, mode: "IA", ...(lirePhotos(src.photos).length && { photos: lirePhotos(src.photos) }) } });
  const modele = await modeleDeCreation(src.id);
  if (modele) await lierModeleCreation(cr.id, modele);
  after(() => genererCreation(cr.id));
  redirect(`/studio/historique/${cr.id}`);
}

/** Le client demande une modification précise d'un visuel prêt : on repart de cette image et on n'applique que sa demande. */
export async function modifierCreation(id: string, fd: FormData) {
  const { client, user } = await requireClientContext();
  const demande = String(fd.get("modification") ?? "").trim().slice(0, 600);
  const src = await prisma.studioCreation.findFirst({ where: { id, clientId: client.id } });
  if (!src || !estFormat(src.format) || src.statut !== "PRETE" || !src.imagePath || !(await studioIaActif())) redirect("/studio/historique");
  if (!demande) redirect(`/studio/historique/${id}`);
  const q = await quotaStudio(client.id);
  if (q.reste <= 0) redirect(`/studio/historique/${id}?quota=1`);
  const idee = `${src.idee.replace(/\n\nModification demandée : [\s\S]*$/, "")}\n\nModification demandée : ${demande}`.slice(0, 2600);
  const cr = await prisma.studioCreation.create({ data: { clientId: client.id, userId: user.id, siteId: src.siteId, format: src.format, titre: src.titre, idee, mode: "IA", ...(lirePhotos(src.photos).length && { photos: lirePhotos(src.photos) }) } });
  await lierRetouche(cr.id, { source: src.imagePath, demande, depuis: src.id });
  const modele = await modeleDeCreation(src.id);
  if (modele) await lierModeleCreation(cr.id, modele);
  after(() => genererCreation(cr.id));
  redirect(`/studio/historique/${cr.id}`);
}

/** Le client ajoute une de ses créations à ses modèles, en un clic (depuis la liste ou la page de la création). */
export async function ajouterCreationAuxModeles(id: string) {
  const { client, user } = await requireClientContext();
  const c = await prisma.studioCreation.findFirst({ where: { id, clientId: client.id, statut: "PRETE" }, select: { id: true, titre: true, imagePath: true } });
  if (!c) return;
  await ajouterModeleDepuisCreation(client.id, c, "client", displayName(user)).catch(() => null);
  revalidatePath("/studio/historique"); revalidatePath(`/studio/historique/${id}`); revalidatePath("/studio/creer"); revalidatePath("/studio/bibliotheque"); revalidatePath(`/admin/clients/${client.id}`, "layout");
}

export type ModeleState = { error?: string; modele?: { id: string; titre: string; url: string | null; ajoutePar: "equipe" | "client" } };

/** Studio → Créer : le client ajoute un modèle à sa collection en déposant une image de référence. */
export async function ajouterModeleClient(fd: FormData): Promise<ModeleState> {
  const { client, user } = await requireClientContext();
  const file = fd.get("image");
  if (!(file instanceof File) || file.size === 0) return { error: "Choisissez une image." };
  try {
    const m = await ajouterModele(client.id, file, String(fd.get("titre") ?? ""), "client", displayName(user));
    revalidatePath("/studio/creer"); revalidatePath("/studio/bibliotheque"); revalidatePath(`/admin/clients/${client.id}/branding`);
    return { modele: { id: m.id, titre: m.titre, url: await signedUrl("documents", m.path, 3600), ajoutePar: m.ajoutePar } };
  } catch (e) { return { error: (e as Error).message }; }
}

/** Le client retire un modèle qu'il a ajouté (ceux de l'équipe restent). */
export async function retirerModeleClient(id: string) {
  const { client } = await requireClientContext();
  await retirerModele(client.id, id, true);
  revalidatePath("/studio/creer"); revalidatePath("/studio/bibliotheque"); revalidatePath(`/admin/clients/${client.id}/branding`);
}
