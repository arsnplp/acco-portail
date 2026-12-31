import { prisma } from "@/lib/prisma";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { sendEmail, appUrl, statutEmail } from "@/lib/email";
import { rendreMailEtape } from "@/lib/emails/acco";
import { checkRealEmail } from "@/lib/email-check";

/** Crée (ou retrouve) le compte Auth sans envoyer d'email Supabase ; `cree` dit si le compte vient d'être créé à l'instant. */
export async function compteAuth(email: string, meta: Record<string, string | undefined>): Promise<{ id: string; cree: boolean }> {
  const real = await checkRealEmail(email);
  if (!real.ok) throw new Error(real.error);
  const sb = createSupabaseAdmin();
  const { data: created, error } = await sb.auth.admin.createUser({ email, email_confirm: true, user_metadata: meta });
  if (!error) return { id: created.user.id, cree: true };
  // Le compte existe déjà : son identifiant réel est celui du compte de connexion (une fiche de l'app peut en porter un périmé).
  const { data } = await sb.auth.admin.listUsers({ perPage: 1000 });
  const u = data?.users.find((x) => x.email?.toLowerCase() === email.toLowerCase());
  if (u) return { id: u.id, cree: false };
  const existing = await prisma.user.findUnique({ where: { email } });
  if (!existing) throw new Error(error.message);
  return { id: existing.id, cree: false };
}
export const ensureAuthUser = async (email: string, meta: Record<string, string | undefined>) => (await compteAuth(email, meta)).id;

/**
 * Mot de passe défini par l'équipe à la création d'un client. À n'appeler que pour un compte tout juste créé :
 * on ne remplace jamais le mot de passe d'un compte existant. Le mot de passe n'est enregistré nulle part ailleurs.
 * Il est provisoire (`password_provisoire`) : il sert à la première connexion, où la personne choisit et confirme le sien.
 */
export async function definirMotDePasse(userId: string, motDePasse: string, meta: Record<string, string | undefined>) {
  const { error } = await createSupabaseAdmin().auth.admin.updateUserById(userId, { password: motDePasse, user_metadata: { ...meta, password_set: true, password_provisoire: true } });
  if (error) throw new Error(error.message);
}

/** Résultat d'un envoi de mail d'accès : `sent` n'est vrai que si Resend a accepté le mail. */
export type EnvoiAcces = { sent: true } | { sent: false; error: string };

/**
 * Trace une tentative d'envoi (createdAt = date de la tentative), envoie, puis note le résultat :
 * `envoyeAt` seulement si Resend accepte le mail, sinon `erreurEnvoi`. Ne lève jamais d'exception.
 */
async function envoyerEtTracer(opts: { email: string; clientId: string; inviterId?: string | null }, mail: (token: string) => Promise<{ subject: string; html: string; text?: string }>): Promise<EnvoiAcces> {
  const inv = await prisma.invitation.create({ data: { clientId: opts.clientId, email: opts.email, invitedBy: opts.inviterId ?? null, expiresAt: new Date(Date.now() + 365 * 86400_000) } }); // le bouton reste valable tant que le mot de passe n’est pas choisi ; la ligne est effacée (RGPD) 30 jours après cette date si elle n’a jamais servi
  let r: EnvoiAcces, resendId: string | null = null;
  try {
    const m = await mail(inv.token);
    const res = await sendEmail({ to: opts.email, subject: m.subject, html: m.html, text: m.text });
    if (res.sent) resendId = ("id" in res && res.id) || null;
    r = res.sent ? { sent: true } : { sent: false, error: ("error" in res && res.error) || "clé Resend absente : aucun mail ne peut partir" };
  } catch (e) {
    r = { sent: false, error: (e as Error).message || "erreur inconnue" };
  }
  await prisma.invitation.update({ where: { id: inv.id }, data: r.sent ? { envoyeAt: new Date(), erreurEnvoi: null, resendId, livraison: resendId ? "sent" : null, livraisonAt: new Date() } : { erreurEnvoi: r.error.slice(0, 500) } });
  return r;
}

/** Événements après lesquels la remise ne changera plus : inutile de redemander à Resend. */
const LIVRAISON_FINALE = new Set(["clicked", "bounced", "complained", "failed", "suppressed", "canceled"]);

/**
 * Met à jour la remise des mails d'accès récents d'un client (reçu, rejeté, indésirable, ouvert…) en demandant à Resend.
 * Seulement les mails envoyés depuis moins de 14 jours, pas encore dans un état final, et pas vérifiés depuis moins d'une minute.
 * N'échoue jamais : sans réponse de Resend, l'état connu reste affiché.
 */
export async function actualiserLivraisons(clientId: string) {
  const maintenant = Date.now();
  const aSuivre = await prisma.invitation.findMany({
    where: { clientId, resendId: { not: null }, envoyeAt: { gte: new Date(maintenant - 14 * 86400_000) } },
    select: { id: true, resendId: true, livraison: true, livraisonAt: true },
  });
  await Promise.all(aSuivre
    .filter((i) => !LIVRAISON_FINALE.has(i.livraison ?? "") && (!i.livraisonAt || maintenant - i.livraisonAt.getTime() > 60_000))
    .map(async (i) => {
      try {
        const ev = await statutEmail(i.resendId!);
        await prisma.invitation.update({ where: { id: i.id }, data: { livraisonAt: new Date(), ...(ev ? { livraison: ev } : {}) } });
      } catch { /* Resend injoignable : on réessaiera au prochain affichage */ }
    }));
}

/**
 * Contenu du mail « Espace client » : avec identifiants (mot de passe temporaire) ou avec un lien de connexion.
 * Utilisé à l'identique pour l'aperçu et pour l'envoi.
 */
export function mailAcces(v: { email: string; prenom?: string | null; motDePasse?: string | null; clientName?: string; lien?: string }) {
  return v.motDePasse
    ? rendreMailEtape("espace_client", {
        prenom: v.prenom,
        lien: appUrl("/connexion"),
        identifiants: { email: v.email, motDePasse: v.motDePasse },
        note: "Ce mot de passe est provisoire : à votre première connexion, vous choisirez votre propre mot de passe, qui servira ensuite pour toutes vos connexions.",
      })
    : rendreMailEtape("espace_client", {
        prenom: v.prenom,
        lien: v.lien ?? appUrl("/connexion"),
        note: `Ce bouton vous connecte à l’espace de ${v.clientName ?? "votre entreprise"} et vous demande de choisir votre mot de passe. Il reste valable jusqu’à ce que vous l’ayez choisi ; ensuite, connectez-vous sur ${appUrl("/connexion")} avec votre adresse e-mail et ce mot de passe.`,
      });
}

/** Mail « Espace client » avec les identifiants (adresse e-mail + mot de passe défini par l'équipe) ; le bouton ouvre la page de connexion. */
export async function sendIdentifiantsEmail(opts: { email: string; firstName?: string | null; motDePasse: string; clientId: string; inviterId?: string | null }): Promise<EnvoiAcces> {
  return envoyerEtTracer(opts, async () => mailAcces({ email: opts.email, prenom: opts.firstName, motDePasse: opts.motDePasse }));
}

/** Adresse du bouton d'un mail d'accès : elle mène à /auth/invitation, qui crée la connexion au moment du clic. */
export const lienInvitation = (token: string) => appUrl(`/auth/invitation/${token}`);

/**
 * Envoie l'email d'invitation. Le bouton ne contient pas de lien Supabase (valable 1 h au plus) : il mène à
 * /auth/invitation/<jeton>, qui connecte la personne au moment du clic tant qu'elle n'a pas choisi son mot de passe.
 */
export async function sendInvitationEmail(opts: { email: string; firstName?: string | null; clientName: string; invitedBy?: string | null; clientId: string; inviterId?: string | null }): Promise<EnvoiAcces> {
  return envoyerEtTracer(opts, async (token) => mailAcces({ email: opts.email, prenom: opts.firstName, clientName: opts.clientName, lien: lienInvitation(token) }));
}
