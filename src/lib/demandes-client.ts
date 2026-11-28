/**
 * Demandes faites par un client depuis son espace (service, blog, création Studio, devis d'une prestation, rendez-vous).
 * Une seule table, une seule boîte de réception : Admin → Demandes. Le commercial du client reçoit un push, le gestionnaire aussi.
 */
import type { DemandeClientStatut } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { logActivite } from "@/lib/activite";
import { notifyAdmins, excerpt } from "@/lib/notify";
import { sendPushToUser } from "@/lib/push";
import { appUrl } from "@/lib/email";
import type { Tone } from "@/components/ui/badge";

export const DEMANDE_STATUT: Record<DemandeClientStatut, { label: string; tone: Tone }> = {
  A_TRAITER: { label: "À rappeler", tone: "pink" },
  EN_COURS: { label: "En cours", tone: "yellow" },
  TRAITEE: { label: "Traitée", tone: "green" },
};

/** Libellé court d'un type de demande, pour les filtres. */
export function demandeKindLabel(kind: string) {
  if (kind.startsWith("service_")) return "Service";
  if (kind.startsWith("prestation_")) return "Devis";
  return { blog: "Blog", creation: "Création", rdv: "Rendez-vous" }[kind] ?? "Demande";
}

/**
 * Enregistre une demande et prévient l'équipe. `unique` : pas de doublon tant qu'une demande du même type est ouverte.
 * Retourne la demande, ou null si elle existait déjà.
 */
export async function creerDemandeClient(opts: { clientId: string; userId?: string | null; siteId?: string | null; kind: string; titre: string; detail?: string | null; unique?: boolean; pref?: "offers" | "messages" }) {
  if (opts.unique !== false) {
    const deja = await prisma.demandeClient.findFirst({ where: { clientId: opts.clientId, kind: opts.kind, siteId: opts.siteId ?? undefined, statut: { not: "TRAITEE" } }, select: { id: true } });
    if (deja) return null;
  }
  const d = await prisma.demandeClient.create({ data: { clientId: opts.clientId, userId: opts.userId ?? null, siteId: opts.siteId ?? null, kind: opts.kind, titre: opts.titre, detail: opts.detail ?? null } });
  const client = await prisma.client.findUnique({ where: { id: opts.clientId }, select: { name: true, commercialId: true } });
  const href = "/admin/demandes";
  await logActivite({ kind: opts.kind, texte: `Demande du client : ${opts.titre}`, href, userId: opts.userId ?? undefined, clientId: opts.clientId, siteId: opts.siteId ?? undefined });
  const title = `${opts.titre} · ${client?.name ?? "client"}`;
  const body = excerpt(opts.detail || "À rappeler depuis Admin → Demandes.");
  // Le commercial qui suit ce client, puis le gestionnaire (selon ses réglages). Le push ne doit jamais faire échouer la demande.
  try {
    if (client?.commercialId) await sendPushToUser(client.commercialId, { title, body, url: appUrl(href), tag: `demande-${d.id}` });
    await notifyAdmins({ pref: opts.pref ?? "offers", tag: `demande-${d.id}`, href, title, body });
  } catch (e) { console.warn("[creerDemandeClient]", (e as Error).message); }
  return d;
}

/** Traitement côté équipe : prise en charge, note interne, traitée, réouverture. */
export async function majDemandeClient(id: string, opts: { statut: DemandeClientStatut; note?: string | null; userId: string }) {
  const now = new Date();
  await prisma.demandeClient.update({
    where: { id },
    data: {
      statut: opts.statut, note: opts.note?.trim() || null, traiteParId: opts.userId,
      ...(opts.statut === "EN_COURS" ? { prisEnChargeAt: now, traiteAt: null } : {}),
      ...(opts.statut === "TRAITEE" ? { traiteAt: now } : {}),
      ...(opts.statut === "A_TRAITER" ? { prisEnChargeAt: null, traiteAt: null } : {}),
    },
  });
}

/** La demande ouverte d'un client pour un type (ou un site) donné : pour afficher « Demande envoyée le … » côté client. */
export function demandeOuverte(clientId: string, kind: string, siteId?: string | null) {
  return prisma.demandeClient.findFirst({ where: { clientId, kind, siteId: siteId ?? undefined }, orderBy: { createdAt: "desc" }, select: { id: true, createdAt: true, statut: true } });
}
