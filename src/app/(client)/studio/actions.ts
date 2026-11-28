"use server";

import { revalidatePath } from "next/cache";
import { requireClientContext } from "@/lib/auth";
import { creerDemandeClient } from "@/lib/demandes-client";

export type CreationState = { error?: string; ok?: string };

/** Studio → Créer : le client décrit le support voulu ; la demande arrive dans Admin → Demandes et le commercial est prévenu. */
export async function demanderCreation(_prev: CreationState, fd: FormData): Promise<CreationState> {
  const { client, user } = await requireClientContext();
  const format = String(fd.get("format") ?? "").trim().slice(0, 60);
  const titre = String(fd.get("titre") ?? "").trim().slice(0, 160);
  const idee = String(fd.get("idee") ?? "").trim().slice(0, 2000);
  if (!format || !titre || !idee) return { error: "Format, titre et description sont nécessaires." };
  await creerDemandeClient({ clientId: client.id, userId: user.id, kind: "creation", titre: `Création : ${format} · ${titre}`, detail: idee, unique: false, pref: "messages" });
  revalidatePath("/admin/demandes");
  return { ok: "Demande envoyée : votre équipe revient vers vous par e-mail avec une proposition." };
}
