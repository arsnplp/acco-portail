import { prisma } from "@/lib/prisma";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { sendEmail, appUrl } from "@/lib/email";
import { rendreMailEtape } from "@/lib/emails/acco";
import { checkRealEmail } from "@/lib/email-check";

/** Crée (ou retrouve) le compte Auth sans envoyer d'email Supabase. */
export async function ensureAuthUser(email: string, meta: Record<string, string | undefined>) {
  const real = await checkRealEmail(email);
  if (!real.ok) throw new Error(real.error);
  const sb = createSupabaseAdmin();
  const { data: created, error } = await sb.auth.admin.createUser({ email, email_confirm: true, user_metadata: meta });
  if (!error) return created.user.id;
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return existing.id;
  const { data } = await sb.auth.admin.listUsers({ perPage: 1000 });
  const u = data?.users.find((x) => x.email?.toLowerCase() === email);
  if (!u) throw new Error(error.message);
  return u.id;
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
