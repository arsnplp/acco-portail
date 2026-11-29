"use server";

import { revalidatePath } from "next/cache";
import { requireClientContext } from "@/lib/auth";
import { creerDemandeClient } from "@/lib/demandes-client";
import { PRESTATIONS, type PrestationKey } from "@/lib/prestations";
import { syncClientEmails } from "@/lib/gmail";

export type RdvState = { error?: string; ok?: string };

const FORMATS: Record<string, string> = { visio: "en visioconférence", presentiel: "en présentiel", tel: "par téléphone" };

/** Accompagnement → Prendre rendez-vous : demande dans Admin → Demandes, le commercial est prévenu et cale le créneau. */
export async function demanderRdv(_prev: RdvState, fd: FormData): Promise<RdvState> {
  const { client, user } = await requireClientContext();
  const date = String(fd.get("date") ?? "").trim();
  const format = String(fd.get("format") ?? "visio");
  const motif = String(fd.get("motif") ?? "").trim().slice(0, 1000);
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Indiquez une date souhaitée." };
  if (!motif) return { error: "Dites-nous en deux mots de quoi vous voulez parler." };
  const quand = new Date(`${date}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  await creerDemandeClient({ clientId: client.id, userId: user.id, kind: "rdv", titre: `Rendez-vous souhaité ${quand}`, detail: `${FORMATS[format] ?? FORMATS.visio}\n${motif}`, unique: false, pref: "messages" });
  revalidatePath("/accompagnement"); revalidatePath("/admin/demandes");
  return { ok: `Demande envoyée. Votre conseiller vous confirme le créneau par e-mail ou par téléphone, généralement dans la journée.` };
}

/** Accompagnement → Nos services : « Demander un devis » sur une prestation, une seule demande par prestation. */
export async function demanderPrestation(key: PrestationKey) {
  const { client, user } = await requireClientContext();
  const p = PRESTATIONS[key];
  if (!p) return;
  await creerDemandeClient({ clientId: client.id, userId: user.id, kind: `prestation_${key}`, titre: `Devis : ${p.titre}`, detail: `${user.firstName ?? user.email} souhaite un devis pour « ${p.titre} » : fonctionnement et tarif.` });
  revalidatePath("/accompagnement/services"); revalidatePath("/accompagnement"); revalidatePath("/admin/demandes");
}

/** Accompagnement → Mes échanges → Actualiser : récupère les derniers e-mails échangés (Gmail) pour ce client. */
export async function actualiserEchanges() {
  const { client } = await requireClientContext();
  await syncClientEmails(client.id).catch(() => null);
  revalidatePath("/accompagnement/echanges");
}
