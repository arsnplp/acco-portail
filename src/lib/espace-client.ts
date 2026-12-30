import { prisma } from "@/lib/prisma";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { actualiserLivraisons } from "@/lib/invitations";

/**
 * État de l'espace client, pour la fiche :
 *  - AUCUN    : aucun compte, personne ne peut se connecter ;
 *  - INVITE   : compte créé (mail d'accès envoyé ou non), mais jamais connecté ;
 *  - PROVISOIRE : déjà connecté, mais n'a pas encore choisi son propre mot de passe ;
 *  - ACTIF    : s'est connecté et a choisi son mot de passe.
 */
export type EtatEspace = "AUCUN" | "INVITE" | "PROVISOIRE" | "ACTIF";

export type CompteEspace = {
  userId: string; email: string; nom: string | null; principal: boolean; creeLe: Date;
  mailEnvoyeLe: Date | null; // dernier envoi accepté par Resend
  derniereTentative: Date | null; echecEnvoi: string | null; // la dernière tentative a échoué : pourquoi
  livraison: Livraison | null; // remise du dernier mail parti (reçu, rejeté, ouvert…)
  derniereConnexion: Date | null; connexions: number;
  motDePasseProvisoire: boolean; // mot de passe donné par l'équipe, pas encore remplacé par le sien
  etat: EtatEspace;
};

const RANG: Record<EtatEspace, number> = { AUCUN: 0, INVITE: 1, PROVISOIRE: 2, ACTIF: 3 };

export async function etatEspaceClient(clientId: string): Promise<{ etat: EtatEspace; comptes: CompteEspace[] }> {
  await actualiserLivraisons(clientId).catch(() => {});
  const [membres, invitations, connexions] = await Promise.all([
    prisma.clientMembership.findMany({ where: { clientId }, orderBy: { createdAt: "asc" }, select: { role: true, createdAt: true, user: { select: { id: true, email: true, firstName: true, lastName: true } } } }),
    prisma.invitation.findMany({ where: { clientId }, orderBy: { createdAt: "desc" }, select: { email: true, createdAt: true, envoyeAt: true, erreurEnvoi: true, livraison: true, livraisonAt: true } }),
    prisma.loginLog.groupBy({ by: ["userId"], where: { clientId }, _max: { at: true }, _count: { _all: true } }),
  ]);
  if (!membres.length) return { etat: "AUCUN", comptes: [] };

  const sb = createSupabaseAdmin();
  const comptes = await Promise.all(membres.map(async (m): Promise<CompteEspace> => {
    let motDePasseProvisoire = false, dernierAuth: Date | null = null;
    try {
      const u = (await sb.auth.admin.getUserById(m.user.id)).data.user;
      motDePasseProvisoire = u?.user_metadata?.password_provisoire === true;
      dernierAuth = u?.last_sign_in_at ? new Date(u.last_sign_in_at) : null;
    } catch { /* état inconnu : on s'en tient au journal des connexions */ }
    const cx = connexions.find((c) => c.userId === m.user.id);
    // Le journal des connexions est purgé après 6 mois (RGPD) : la dernière connexion du compte de connexion le complète.
    const journal = cx?._max.at ?? null;
    const derniereConnexion = journal && dernierAuth ? (journal > dernierAuth ? journal : dernierAuth) : journal ?? dernierAuth;
    const etat: EtatEspace = !derniereConnexion ? "INVITE" : motDePasseProvisoire ? "PROVISOIRE" : "ACTIF";
    return {
      userId: m.user.id, email: m.user.email, nom: [m.user.firstName, m.user.lastName].filter(Boolean).join(" ") || null, principal: m.role === "OWNER", creeLe: m.createdAt,
      ...suiviEnvoi(invitations, m.user.email),
      derniereConnexion, connexions: cx?._count._all ?? 0, motDePasseProvisoire, etat,
    };
  }));
  // L'espace est aussi avancé que le compte le plus avancé (un associé actif suffit à dire que l'espace sert).
  const etat = comptes.reduce<EtatEspace>((a, c) => (RANG[c.etat] > RANG[a] ? c.etat : a), "INVITE");
  return { etat, comptes };
}

type Tentative = { email: string; createdAt: Date; envoyeAt: Date | null; erreurEnvoi: string | null; livraison?: string | null; livraisonAt?: Date | null };

/** Remise d'un mail parti, d'après le dernier événement Resend. `ton` : vert = bien arrivé, orange = en attente, rouge = problème. */
export type Livraison = { evenement: string; label: string; ton: "green" | "orange" | "red"; vuLe: Date | null };
const LIVRAISONS: Record<string, Omit<Livraison, "evenement" | "vuLe">> = {
  queued: { label: "en cours d’envoi", ton: "orange" },
  scheduled: { label: "en cours d’envoi", ton: "orange" },
  sent: { label: "parti, remise en cours", ton: "orange" },
  delivery_delayed: { label: "remise retardée par sa messagerie (nouvel essai en cours)", ton: "orange" },
  delivered: { label: "reçu dans sa boîte mail", ton: "green" },
  opened: { label: "reçu et ouvert", ton: "green" },
  clicked: { label: "reçu, ouvert, lien cliqué", ton: "green" },
  bounced: { label: "rejeté par sa messagerie : adresse invalide ou boîte pleine, vérifiez l’e-mail", ton: "red" },
  complained: { label: "classé comme indésirable par le client", ton: "red" },
  failed: { label: "échec chez Resend", ton: "red" },
  suppressed: { label: "bloqué par Resend (adresse en échec lors d’envois précédents), vérifiez l’e-mail", ton: "red" },
  canceled: { label: "annulé", ton: "red" },
};
export const libelleLivraison = (ev: string | null | undefined, vuLe: Date | null = null): Livraison | null =>
  ev ? { evenement: ev, vuLe, ...(LIVRAISONS[ev] ?? { label: ev, ton: "orange" as const }) } : null;

/**
 * Suivi des mails d'accès d'un compte : date du dernier envoi accepté par Resend (jamais une simple tentative),
 * date de la dernière tentative, l'erreur si cette dernière tentative a échoué, et la remise du dernier mail parti.
 */
export function suiviEnvoi(invitations: Tentative[], email: string) {
  const miennes = invitations.filter((i) => i.email.toLowerCase() === email.toLowerCase()).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const derniere = miennes[0] ?? null;
  const reussie = miennes.find((i) => i.envoyeAt);
  return {
    mailEnvoyeLe: reussie?.envoyeAt ?? null,
    derniereTentative: derniere?.createdAt ?? null,
    echecEnvoi: derniere && !derniere.envoyeAt ? derniere.erreurEnvoi : null, // vide sans erreur : tentative antérieure au suivi, non confirmée
    livraison: libelleLivraison(reussie?.livraison, reussie?.livraisonAt ?? null),
  };
}

export const ETAT_ESPACE: Record<EtatEspace, { label: string; court: string; ton: "red" | "orange" | "green" }> = {
  AUCUN: { label: "Espace client pas encore créé", court: "Pas de compte", ton: "red" },
  INVITE: { label: "Espace créé, jamais connecté", court: "Jamais connecté", ton: "orange" },
  PROVISOIRE: { label: "Connecté, mot de passe à choisir", court: "Mot de passe provisoire", ton: "orange" },
  ACTIF: { label: "Espace client actif", court: "Compte actif", ton: "green" },
};
