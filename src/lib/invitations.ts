import { prisma } from "@/lib/prisma";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { sendEmail, appUrl } from "@/lib/email";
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

/** Mail « Espace client » avec les identifiants (adresse e-mail + mot de passe défini par l'équipe) ; le bouton ouvre la page de connexion. */
export async function sendIdentifiantsEmail(opts: { email: string; firstName?: string | null; motDePasse: string; clientId: string; inviterId?: string | null }) {
  await prisma.invitation.create({ data: { clientId: opts.clientId, email: opts.email, invitedBy: opts.inviterId ?? null, expiresAt: new Date(Date.now() + 7 * 86400_000) } });
  const mail = rendreMailEtape("espace_client", {
    prenom: opts.firstName,
    lien: appUrl("/connexion"),
    identifiants: { email: opts.email, motDePasse: opts.motDePasse },
    note: "Ce mot de passe est provisoire : à votre première connexion, vous choisirez votre propre mot de passe, qui servira ensuite pour toutes vos connexions.",
  });
  return sendEmail({ to: opts.email, subject: mail.subject, html: mail.html, text: mail.text });
}

/**
 * Envoie l'email d'invitation avec un lien de connexion direct (valable 1 h)
 * et le lien de secours vers la page de connexion.
 */
export async function sendInvitationEmail(opts: { email: string; firstName?: string | null; clientName: string; invitedBy?: string | null; clientId: string; inviterId?: string | null }) {
  const sb = createSupabaseAdmin();
  const { data } = await sb.auth.admin.generateLink({ type: "magiclink", email: opts.email });
  const direct = data?.properties?.hashed_token ? appUrl(`/auth/callback?token_hash=${data.properties.hashed_token}&type=magiclink`) : appUrl("/connexion");

  await prisma.invitation.create({
    data: { clientId: opts.clientId, email: opts.email, invitedBy: opts.inviterId ?? null, expiresAt: new Date(Date.now() + 7 * 86400_000) },
  });

  // Gabarit « Espace client » (src/lib/emails/acco.ts) : le bouton porte le lien de connexion direct.
  const mail = rendreMailEtape("espace_client", {
    prenom: opts.firstName,
    lien: direct,
    note: `Ce bouton est valable 1 heure : il vous connecte à l’espace de ${opts.clientName} et vous demande de choisir votre mot de passe. Lien expiré ? Rendez-vous sur ${appUrl("/mot-de-passe-oublie")}`,
  });
  return sendEmail({ to: opts.email, subject: mail.subject, html: mail.html, text: mail.text });
}
