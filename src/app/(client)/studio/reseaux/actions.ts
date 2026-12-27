"use server";

import { revalidatePath } from "next/cache";
import { requireClientContext, displayName } from "@/lib/auth";
import { notifyAdmins, excerpt } from "@/lib/notify";
import { sendPushToUser } from "@/lib/push";
import { appUrl } from "@/lib/email";
import { logActivite } from "@/lib/activite";
import { extrait, lireReseaux, modifierReseaux, nouvelId } from "@/lib/reseaux";

export type EtatClientRS = { error?: string; ok?: string };

/** Prévient l'équipe : le gestionnaire (Arsène) et la personne qui gère les réseaux du client. */
async function prevenir(clientId: string, title: string, body: string) {
  const href = `/admin/clients/${clientId}/reseaux/details?onglet=planning`;
  await notifyAdmins({ title, body, href, pref: "changes" });
  const { prestataireId } = await lireReseaux(clientId);
  if (prestataireId) await sendPushToUser(prestataireId, { title, body, url: appUrl(href), tag: "reseaux" }).catch(() => {});
}
const rafraichir = (clientId: string) => { revalidatePath("/studio/reseaux"); revalidatePath("/studio"); revalidatePath(`/admin/clients/${clientId}/reseaux`, "layout"); };

/** Le client valide un post qui lui a été envoyé : il passe « Prêt à publier ». */
export async function validerPost(id: string): Promise<EtatClientRS> {
  const { client, user } = await requireClientContext();
  const par = `${displayName(user)} (client)`;
  let texte = "";
  await modifierReseaux(client.id, par, "", (e) => {
    const p = e.posts.find((x) => x.id === id && x.statut === "A_VALIDER");
    if (!p) return;
    p.statut = "PRET"; p.valideLe = new Date().toISOString(); p.commentaireClient = undefined; texte = p.texte;
    return `Post validé par le client : ${extrait(p.texte)}`;
  });
  if (!texte) return { error: "Ce post n’attend plus de validation." };
  await prevenir(client.id, `${client.name} a validé un post`, excerpt(texte));
  await logActivite({ kind: "reseaux", texte: `Post validé : ${extrait(texte)}`, href: `/admin/clients/${client.id}/reseaux/details?onglet=planning`, userId: user.id, clientId: client.id });
  rafraichir(client.id);
  return { ok: "Merci, c’est validé : votre équipe le publie à la date prévue." };
}

/** Le client demande une modification, avec son commentaire. */
export async function demanderModification(id: string, _p: EtatClientRS, fd: FormData): Promise<EtatClientRS> {
  const { client, user } = await requireClientContext();
  const commentaire = String(fd.get("commentaire") ?? "").trim().slice(0, 1500);
  if (!commentaire) return { error: "Dites-nous ce qu’il faut changer." };
  const par = `${displayName(user)} (client)`;
  let texte = "";
  await modifierReseaux(client.id, par, "", (e) => {
    const p = e.posts.find((x) => x.id === id && x.statut === "A_VALIDER");
    if (!p) return;
    p.statut = "A_MODIFIER"; p.commentaireClient = commentaire; texte = p.texte;
    return `Modification demandée par le client : ${extrait(p.texte)} (« ${extrait(commentaire, 120)} »)`;
  });
  if (!texte) return { error: "Ce post n’attend plus de validation." };
  await prevenir(client.id, `${client.name} demande une modification`, excerpt(commentaire));
  await logActivite({ kind: "reseaux", texte: `Modification demandée sur un post : ${extrait(commentaire, 120)}`, href: `/admin/clients/${client.id}/reseaux/details?onglet=planning`, userId: user.id, clientId: client.id });
  rafraichir(client.id);
  return { ok: "Bien reçu : votre équipe modifie le post et vous le renvoie." };
}

/** Le client propose une idée de post (promo, événement…) : elle arrive dans les demandes de l'espace Réseaux sociaux. */
export async function proposerIdee(_p: EtatClientRS, fd: FormData): Promise<EtatClientRS> {
  const { client, user } = await requireClientContext();
  const titre = String(fd.get("idee") ?? "").trim().slice(0, 300);
  if (!titre) return { error: "Décrivez votre idée." };
  const par = `${displayName(user)} (client)`;
  await modifierReseaux(client.id, par, `Idée proposée par le client : ${titre}`, (e) => { e.demandes.unshift({ id: nouvelId(), titre, statut: "A_FAIRE", at: new Date().toISOString(), par, duClient: true }); });
  await prevenir(client.id, `${client.name} propose une idée de post`, excerpt(titre));
  rafraichir(client.id);
  return { ok: "Merci ! Votre équipe la prend en compte dans le planning." };
}
