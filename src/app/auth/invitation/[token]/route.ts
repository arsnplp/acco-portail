import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { createSupabaseServer } from "@/lib/supabase/server";
import { recordLogin } from "@/lib/login-log";

/**
 * Bouton du mail d'accès. Le mail ne porte pas de lien Supabase (valable 1 h au plus) mais le jeton de l'invitation :
 * au clic, on crée un lien Supabase tout neuf et on l'utilise aussitôt, ce qui connecte la personne.
 * Le bouton reste donc valable tant qu'elle n'a pas choisi son mot de passe ; ensuite, il mène à la page de connexion.
 * Un passage d'un antivirus de messagerie ne consomme rien : chaque clic refait un lien.
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/auth/invitation/[token]">) {
  const origin = process.env.NEXT_PUBLIC_APP_URL!; // adresse publique, même derrière nginx
  const invalide = NextResponse.redirect(`${origin}/connexion?erreur=lien-invalide`);
  const { token } = await ctx.params;

  const inv = await prisma.invitation.findUnique({ where: { token }, select: { id: true, email: true, acceptedAt: true } });
  if (!inv) return invalide;

  // Le compte de connexion de l'adresse invitée (la fiche de l'app peut porter un identifiant périmé : on retombe sur l'adresse).
  const admin = createSupabaseAdmin();
  const fiche = await prisma.user.findFirst({ where: { email: { equals: inv.email, mode: "insensitive" } }, select: { id: true } });
  let compte = fiche ? (await admin.auth.admin.getUserById(fiche.id)).data.user : null;
  if (!compte) compte = (await admin.auth.admin.listUsers({ perPage: 1000 })).data?.users.find((u) => u.email?.toLowerCase() === inv.email.toLowerCase()) ?? null;
  if (!compte?.email) return invalide;

  // Mot de passe déjà choisi : le bouton ne connecte plus, il ouvre la page de connexion.
  if (compte.user_metadata?.password_set === true) return NextResponse.redirect(`${origin}/connexion?info=compte-pret`);

  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email: compte.email });
  if (error || !data?.properties?.hashed_token) return invalide;
  const supabase = await createSupabaseServer();
  if ((await supabase.auth.verifyOtp({ token_hash: data.properties.hashed_token, type: "magiclink" })).error) return invalide;

  await recordLogin(compte.id, request.headers.get("user-agent"));
  if (!inv.acceptedAt) await prisma.invitation.update({ where: { id: inv.id }, data: { acceptedAt: new Date() } });
  return NextResponse.redirect(`${origin}/nouveau-mot-de-passe?premiere=1`);
}
