"use server";

import { revalidatePath } from "next/cache";
import { requireTeam } from "@/lib/auth";
import { avantValidationMaquette, decider } from "@/lib/validations";

/** Décision en un clic depuis l'accueil ou la page Validations. */
export async function deciderValidation(id: string, statut: "VALIDEE" | "REFUSEE", motif?: string | null, envoyerMaquette = false) {
  const me = await requireTeam();
  // Maquette, validation technique (côté développeur) : pas de validation sans lien de prévisualisation (c'est lui que le client ouvrira).
  if (statut === "VALIDEE") {
    const info = await avantValidationMaquette(id);
    if (info.maquette && info.lienManquant) return { error: `Renseignez d’abord le lien de prévisualisation de ${info.site} (fiche du site), puis validez la maquette.` };
  }
  const r = await decider(id, me, statut, motif?.trim() || null, { envoyerMaquette });
  revalidatePath("/admin", "layout");
  return r ? { ok: true as const } : { error: "Cette validation ne vous est pas confiée ou a déjà été décidée." };
}

/** Clic « Valider » sur une maquette : dit si c'est la dernière validation interne, pour ouvrir la fenêtre « envoyer au client maintenant ? ». */
export async function infoValidationMaquette(id: string) {
  await requireTeam();
  return avantValidationMaquette(id);
}
