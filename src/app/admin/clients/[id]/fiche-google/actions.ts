"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireTeam } from "@/lib/auth";
import { requireClientAcces } from "@/lib/perimetre";
import { estExterne } from "@/lib/permissions";
import { teamName } from "@/lib/crm";
import { CHECKLIST, modifierFiche, nouvelId, type AccesAcco, type CleChecklist, type ModeReponse } from "@/lib/fiche-google";

export type EtatFG = { error?: string; ok?: string };

async function acces(clientId: string) {
  const me = await requireTeam();
  await requireClientAcces(me, clientId);
  return { me, par: teamName(me) };
}
const rafraichir = (clientId: string) => { revalidatePath(`/admin/clients/${clientId}/fiche-google`, "layout"); revalidatePath(`/admin/clients/${clientId}`); };

export async function cocherChecklist(clientId: string, cle: CleChecklist, fait: boolean) {
  const { par } = await acces(clientId);
  const libelle = CHECKLIST.find(([k]) => k === cle)?.[1];
  if (!libelle) return;
  await modifierFiche(clientId, par, `${fait ? "Fait" : "Décoché"} : ${libelle}`, (f) => { if (fait) f.checklist[cle] = { at: new Date().toISOString(), par }; else delete f.checklist[cle]; });
  rafraichir(clientId);
}

export async function changerMode(clientId: string, mode: ModeReponse) {
  const { par } = await acces(clientId);
  await modifierFiche(clientId, par, mode === "AUTO" ? "Réponses aux avis : mode automatique" : "Réponses aux avis : mode manuel", (f) => { f.mode = mode; });
  rafraichir(clientId);
}

export async function ajouterPublication(clientId: string, _p: EtatFG, fd: FormData): Promise<EtatFG> {
  const { par } = await acces(clientId);
  const titre = String(fd.get("titre") ?? "").trim().slice(0, 200);
  const texte = String(fd.get("texte") ?? "").trim().slice(0, 1500);
  const prevueLe = String(fd.get("prevueLe") ?? "").trim();
  if (!titre) return { error: "Donnez un titre à la publication." };
  await modifierFiche(clientId, par, `Publication prévue : ${titre}${prevueLe ? ` (${new Date(prevueLe).toLocaleDateString("fr-FR")})` : ""}`, (f) => {
    f.publications.push({ id: nouvelId(), titre, texte: texte || undefined, prevueLe: prevueLe || undefined, statut: "A_FAIRE", par });
  });
  rafraichir(clientId);
  return { ok: "Publication ajoutée." };
}

export async function marquerPublication(clientId: string, id: string, action: "PUBLIEE" | "A_FAIRE" | "SUPPRIMER") {
  const { par } = await acces(clientId);
  await modifierFiche(clientId, par, "", (f) => {
    const p = f.publications.find((x) => x.id === id);
    if (!p) return;
    if (action === "SUPPRIMER") f.publications = f.publications.filter((x) => x.id !== id);
    else { p.statut = action; p.publieeLe = action === "PUBLIEE" ? new Date().toISOString() : undefined; }
    return `${action === "SUPPRIMER" ? "Publication supprimée" : action === "PUBLIEE" ? "Publiée" : "Remise à faire"} : ${p.titre}`;
  });
  rafraichir(clientId);
}

export async function ajouterDemande(clientId: string, _p: EtatFG, fd: FormData): Promise<EtatFG> {
  const { par } = await acces(clientId);
  const titre = String(fd.get("titre") ?? "").trim().slice(0, 300);
  if (!titre) return { error: "Décrivez la demande." };
  await modifierFiche(clientId, par, `Demande : ${titre}`, (f) => { f.demandes.unshift({ id: nouvelId(), titre, statut: "A_FAIRE", at: new Date().toISOString(), par }); });
  rafraichir(clientId);
  return { ok: "Demande ajoutée." };
}

export async function marquerDemande(clientId: string, id: string, fait: boolean) {
  const { par } = await acces(clientId);
  await modifierFiche(clientId, par, "", (f) => {
    const d = f.demandes.find((x) => x.id === id);
    if (!d) return;
    d.statut = fait ? "FAIT" : "A_FAIRE";
    d.faitLe = fait ? new Date().toISOString() : undefined;
    return `${fait ? "Demande traitée" : "Demande rouverte"} : ${d.titre}`;
  });
  rafraichir(clientId);
}

/** Avis : vérifie que l'avis appartient bien à un site de ce client. */
async function avisDuClient(clientId: string, reviewId: string) {
  return prisma.review.findFirst({ where: { id: reviewId, clientId }, select: { id: true, authorName: true, rating: true } });
}

export async function publierReponse(clientId: string, reviewId: string, _p: EtatFG, fd: FormData): Promise<EtatFG> {
  const { par } = await acces(clientId);
  const avis = await avisDuClient(clientId, reviewId);
  if (!avis) return { error: "Avis introuvable." };
  const texte = String(fd.get("reponse") ?? "").trim().slice(0, 4000);
  if (!texte) return { error: "La réponse est vide." };
  const { publishReply } = await import("@/lib/reviews");
  try { await publishReply(clientId, avis.id, texte); } catch (e) { return { error: (e as Error).message }; }
  await modifierFiche(clientId, par, `Réponse publiée à l’avis ${avis.rating}/5 de ${avis.authorName}`, () => {});
  rafraichir(clientId);
  return { ok: "Réponse publiée sur Google." };
}

export async function proposerReponseIA(clientId: string, reviewId: string) {
  const { me } = await acces(clientId);
  const avis = await avisDuClient(clientId, reviewId);
  if (!avis) return;
  const { proposerReponseAvis } = await import("@/lib/reviews");
  await proposerReponseAvis(clientId, avis.id, me.id);
  rafraichir(clientId);
}

export async function synchroniserAvis(clientId: string): Promise<EtatFG> {
  await acces(clientId);
  const { syncReviews } = await import("@/lib/reviews");
  try {
    const r = await syncReviews(clientId, { notify: true });
    if ("skipped" in r && r.skipped) return { error: r.skipped === "pas de fiche Google liée" ? "Aucune fiche Google n’est reliée (Réglages)." : "L’API Google Business Profile n’est pas activée (Paramètres → Connecteurs)." };
    rafraichir(clientId);
    return { ok: r.created ? `${r.created} nouvel${r.created > 1 ? "s" : ""} avis.` : "Avis à jour." };
  } catch (e) { return { error: (e as Error).message }; }
}

export async function enregistrerReglages(clientId: string, _p: EtatFG, fd: FormData): Promise<EtatFG> {
  const { me, par } = await acces(clientId);
  if (estExterne(me)) return { error: "Réservé à l’équipe interne." };
  const url = String(fd.get("gmbUrl") ?? "").trim();
  if (url) { try { if (new URL(url).protocol !== "https:") throw 0; } catch { return { error: "Collez le lien complet de la fiche (https://…)." }; } }
  const accesAcco = String(fd.get("acces") ?? "AUCUN") as AccesAcco;
  const prestataireId = String(fd.get("prestataireId") ?? "") || null;
  const googleLocationId = String(fd.get("googleLocationId") ?? "").trim() || null;
  if (googleLocationId && !/^accounts\/[^/]+\/locations\/[^/]+$/.test(googleLocationId)) return { error: "Identifiant de fiche attendu : accounts/…/locations/…" };
  if (prestataireId && !(await prisma.user.count({ where: { id: prestataireId, role: { not: "CLIENT" } } }))) return { error: "Membre introuvable." };
  await prisma.client.update({ where: { id: clientId }, data: { gmbUrl: url || null, googleLocationId } });
  await modifierFiche(clientId, par, "Réglages de la fiche modifiés", (f) => {
    f.acces = ["PROPRIETAIRE", "GESTIONNAIRE", "AUCUN"].includes(accesAcco) ? accesAcco : "AUCUN";
    f.prestataireId = prestataireId;
  });
  rafraichir(clientId);
  return { ok: "Réglages enregistrés." };
}
