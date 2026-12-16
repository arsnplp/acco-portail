import { cache } from "react";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { ficheUtilisateur } from "@/lib/fiche-utilisateur";
import { createSupabaseServer } from "@/lib/supabase/server";
import { EQUIPE, canAccess, homeFor, type Module } from "@/lib/roles";
import { can, type Droit } from "@/lib/permissions";
import type { Role } from "@prisma/client";

export const CLIENT_COOKIE = "acco_client";
/** Aperçu de l'espace d'un client par un membre de l'équipe (valeur : id du client). */
export const APERCU_COOKIE = "acco_apercu";

/**
 * Utilisateur courant : lit la session Supabase puis la ligne `User` de l'app.
 * Crée la ligne à la première connexion (prénom/nom pris dans les métadonnées d'invitation).
 */
export const getCurrentUser = cache(async () => {
  const supabase = await createSupabaseServer();
  // Jeton vérifié localement (pas d'aller-retour vers Supabase à chaque page) ; une ligne User lue, créée seulement à la première connexion.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub || !claims.email) return null;

  const email = claims.email.toLowerCase();
  const meta = (claims.user_metadata ?? {}) as Record<string, string | undefined>;
  const inclure = { memberships: { include: { client: true }, orderBy: { createdAt: "asc" as const } } };
  // Première connexion : la fiche est créée, ou recollée sur ce compte si une fiche périmée porte déjà cette adresse.
  let fiche = await prisma.user.findUnique({ where: { id: claims.sub }, include: inclure });
  if (!fiche) {
    await ficheUtilisateur(claims.sub, email, { firstName: meta.first_name ?? null, lastName: meta.last_name ?? null, role: EQUIPE.includes(meta.role as Role) ? (meta.role as Role) : "CLIENT" });
    fiche = await prisma.user.findUniqueOrThrow({ where: { id: claims.sub }, include: inclure });
  }
  const user = fiche;
  // Casquette unique (Bilel) : un administrateur passé « simple commercial » est vu partout comme un COMMERCIAL
  // (menus, droits, périmètre) ; `roleReel` garde son rôle d'origine pour lui permettre de revenir.
  const commercial = user.role === "ADMIN" && user.roleActif === "COMMERCIAL";
  return { ...user, role: (commercial ? "COMMERCIAL" : user.role) as Role, roleReel: user.role };
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/connexion");
  return user;
}

/** Accès à un module ; sinon renvoi vers l'accueil du rôle. */
export async function requireModule(module: Module) {
  const user = await requireUser();
  if (!canAccess(user.role, module)) redirect(homeFor(user.role, user.modeDefaut));
  return user;
}
/** Direction (droit `pilotage` : les admins, et Lucas sans administration). */
export async function requireAdmin() {
  const user = await requireUser();
  if (!can(user, "pilotage")) redirect(user.role === "CLIENT" ? "/" : "/admin"); // hub de l'équipe, jamais le mode Direction (boucle)
  return user;
}
/** Un droit unitaire précis (section 20.1) ; sinon renvoi vers l'accueil de l'équipe. */
export async function requireDroit(droit: Droit) {
  const user = await requireModule("suivi");
  if (!can(user, droit)) redirect("/admin");
  return user;
}
/** Prospection (CRM) : Direction et Commerciaux. */
export const requireProspection = () => requireModule("prospection");
/** Coffre à leads : réservé à la Direction (droit `pilotage`), jamais aux commerciaux. */
export async function requireCoffre() {
  const user = await requireProspection();
  if (!can(user, "pilotage")) redirect("/crm");
  return user;
}

export { isGestionnaire } from "@/lib/roles";
import { isGestionnaire } from "@/lib/roles";

export async function requireGestionnaire() {
  const user = await requireAdmin();
  if (!isGestionnaire(user)) redirect("/admin/parametres");
  return user;
}

/** Suivi : toute l'équipe (Direction, commerciaux, développeurs, experts, spécialistes), jamais les clients. */
export const requireTeam = () => requireModule("suivi");

/** Client (entreprise) actif pour un utilisateur côté client. */
export async function requireClientContext() {
  const user = await requireUser();
  const cookieStore = await cookies();
  if (user.role !== "CLIENT") {
    // L'équipe peut ouvrir l'espace d'un client (bouton « Voir son espace » de la fiche) : vu comme le gérant.
    const apercuId = cookieStore.get(APERCU_COOKIE)?.value;
    if (apercuId) {
      const { peutVoirClient } = await import("@/lib/perimetre");
      const client = (await peutVoirClient(user, apercuId)) ? await prisma.client.findUnique({ where: { id: apercuId } }) : null;
      if (client) {
        const membership = { id: `apercu-${client.id}`, clientId: client.id, userId: user.id, role: "OWNER" as const, createdAt: client.createdAt, client };
        return { user, client, membership, apercu: true };
      }
    }
    redirect(homeFor(user.role, user.modeDefaut));
  }
  if (user.memberships.length === 0) redirect("/connexion?erreur=aucun-compte");

  const wanted = cookieStore.get(CLIENT_COOKIE)?.value;
  const membership = user.memberships.find((m) => m.clientId === wanted) ?? user.memberships[0];
  return { user, client: membership.client, membership, apercu: false };
}

export function displayName(u: { firstName: string | null; lastName: string | null; email: string }) {
  return [u.firstName, u.lastName].filter(Boolean).join(" ") || u.email;
}

export function initials(u: { firstName: string | null; lastName: string | null; email: string }) {
  const s = `${u.firstName ?? ""}${u.lastName ? " " + u.lastName : ""}`.trim() || u.email;
  return s.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("");
}
