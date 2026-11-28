"use server";

import { revalidatePath } from "next/cache";
import type { DemandeClientStatut } from "@prisma/client";
import { requireTeam } from "@/lib/auth";
import { majDemandeClient } from "@/lib/demandes-client";

export type DemandeAdminState = { error?: string; ok?: string };

/** Traitement d'une demande client : prise en charge, note interne, traitée, réouverture. Toute l'équipe interne. */
export async function traiterDemande(id: string, _prev: DemandeAdminState, fd: FormData): Promise<DemandeAdminState> {
  const me = await requireTeam();
  const statut = String(fd.get("statut") ?? "") as DemandeClientStatut;
  if (!["A_TRAITER", "EN_COURS", "TRAITEE"].includes(statut)) return { error: "État inconnu." };
  await majDemandeClient(id, { statut, note: String(fd.get("note") ?? ""), userId: me.id });
  revalidatePath("/admin/demandes"); revalidatePath("/admin"); revalidatePath("/admin/suivi"); revalidatePath("/admin/clients", "layout");
  return { ok: "Enregistré." };
}
