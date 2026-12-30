"use server";

import { prisma } from "@/lib/prisma";
import { requireTeam } from "@/lib/auth";
import { can, estExterne } from "@/lib/permissions";
import { requireClientAcces, requireSiteAcces } from "@/lib/perimetre";
import { EXPEDITEUR } from "@/lib/email";
import { unstable_rethrow } from "next/navigation";

/** Mail dont on veut voir l'aperçu avant de l'envoyer. */
export type CibleMail =
  | { kind: "tache"; tacheId: string }
  | { kind: "avis"; clientId: string }
  | { kind: "maquette"; siteId: string }
  | { kind: "site_pret"; siteId: string }
  | { kind: "contrat"; contratId: string; email?: string; nom?: string }
  | { kind: "campagne"; campagneId: string };

export type ApercuMail = { error?: string; de?: string; a?: string; objet?: string; html?: string; note?: string; lienPersonnel?: boolean };

const plusieurs = (a: string[]) => (a.length > 1 ? `${a.join(", ")} (un mail par personne)` : a[0]);

/**
 * Aperçu d'un mail tel qu'il partira : expéditeur, destinataire(s), objet et contenu rendus avec les vraies données.
 * Ne crée, n'envoie et ne modifie rien.
 */
export async function apercuMail(cible: CibleMail): Promise<ApercuMail> {
  const me = await requireTeam();
  if (estExterne(me)) return { error: "Réservé à l’équipe interne." };
  try {
    const { apercuMailEtape, lireSource } = await import("@/lib/mails-etape");
    if (cible.kind === "tache") {
      const t = await prisma.tacheClient.findUnique({ where: { id: cible.tacheId }, select: { clientId: true, siteId: true, source: true } });
      const src = lireSource(t?.source);
      if (!t || !src) return { error: "Ce mail est introuvable." };
      await requireClientAcces(me, t.clientId);
      const r = await apercuMailEtape(src.type, { clientId: t.clientId, siteId: t.siteId, objetId: src.objetId });
      return "erreur" in r ? { error: r.erreur } : { de: EXPEDITEUR, a: plusieurs(r.a), objet: r.objet, html: r.html };
    }
    if (cible.kind === "avis") {
      await requireClientAcces(me, cible.clientId);
      const r = await apercuMailEtape("demande_avis", { clientId: cible.clientId, objetId: cible.clientId });
      return "erreur" in r ? { error: r.erreur } : { de: EXPEDITEUR, a: plusieurs(r.a), objet: r.objet, html: r.html, note: "Une seule demande d’avis par client : le bouton disparaît après l’envoi." };
    }
    if (cible.kind === "maquette" || cible.kind === "site_pret") {
      await requireSiteAcces(me, cible.siteId);
      const site = await prisma.site.findUnique({ where: { id: cible.siteId }, select: { clientId: true, version: true } });
      if (!site) return { error: "Site introuvable." };
      const objetId = cible.kind === "maquette" ? `${cible.siteId}:v${site.version}` : cible.siteId;
      const r = await apercuMailEtape(cible.kind, { clientId: site.clientId, siteId: cible.siteId, objetId });
      return "erreur" in r ? { error: r.erreur } : { de: EXPEDITEUR, a: plusieurs(r.a), objet: r.objet, html: r.html };
    }
    if (cible.kind === "contrat") {
      const { apercuEnvoiContrat } = await import("@/lib/contrats");
      const c = await prisma.contrat.findUnique({ where: { id: cible.contratId }, select: { clientId: true } });
      if (c?.clientId) await requireClientAcces(me, c.clientId);
      const email = cible.email?.trim().toLowerCase();
      if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Adresse email invalide." };
      const r = await apercuEnvoiContrat(cible.contratId, me.id, email ? { nom: cible.nom?.trim() ?? "", email } : null);
      return "error" in r ? { error: r.error } : { ...r, note: "Envoyé depuis la boîte Gmail indiquée. Le bouton du mail contient le lien personnel d’acceptation du contrat." };
    }
    if (cible.kind === "campagne") {
      if (!can(me, "campagnes")) return { error: "Réservé aux personnes habilitées (droit campagnes)." };
      const c = await prisma.campagne.findUnique({ where: { id: cible.campagneId }, select: { auteurId: true, _count: { select: { destinataires: { where: { statut: "EN_ATTENTE" } } } } } });
      if (!c) return { error: "Campagne introuvable." };
      const [{ apercu }, { expediteurGmail }] = await Promise.all([import("@/lib/campagnes"), import("@/lib/gmail-send")]);
      const [a, exp] = await Promise.all([apercu(cible.campagneId), expediteurGmail(c.auteurId)]);
      if ("error" in exp) return { error: exp.error };
      const n = c._count.destinataires;
      return { de: exp.de, a: a.email ? (n > 1 ? `${a.email} et ${n - 1} autre${n > 2 ? "s" : ""}` : a.email) : "aucun destinataire", objet: a.objet, html: a.html, note: `Un mail individuel par destinataire (${n} au total), 5 par minute. Aperçu tel que le recevra ${a.email ?? "un destinataire"} ; prénom, société et site sont adaptés pour chacun.` };
    }
    return { error: "Mail inconnu." };
  } catch (e) {
    unstable_rethrow(e);
    return { error: (e as Error).message || "Aperçu impossible." };
  }
}
