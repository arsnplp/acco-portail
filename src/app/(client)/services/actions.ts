"use server";

import { revalidatePath } from "next/cache";
import { requireClientContext } from "@/lib/auth";
import { creerDemandeClient } from "@/lib/demandes-client";
import { SERVICES, type ServiceKey } from "@/lib/services-client";

/** Le client demande un service non souscrit (fiche Google, publicité) : demande dans Admin → Demandes, commercial prévenu, une seule demande ouverte à la fois. */
export async function demanderService(key: ServiceKey) {
  const { client, user } = await requireClientContext();
  const s = SERVICES[key];
  if (!s.kind) return;
  await creerDemandeClient({ clientId: client.id, userId: user.id, kind: `service_${key}`, titre: s.label, detail: `${user.firstName ?? user.email} veut en savoir plus sur « ${s.label} » (${s.court.toLowerCase()}) : fonctionnement et tarif.` });
  revalidatePath("/services"); revalidatePath("/admin/demandes");
}
