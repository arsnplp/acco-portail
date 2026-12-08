import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { estExterne } from "@/lib/permissions";
import { peutVoirClient } from "@/lib/perimetre";
import { estMailEtape, rendreMailEtape, varsExemple } from "@/lib/emails/acco";
import { destinatairesMail, lireSource, varsMail } from "@/lib/mails-etape";

const page = (html: string) => new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex", "Cache-Control": "no-store" } });
const message = (texte: string, status = 200) => new NextResponse(`<!doctype html><html lang="fr"><body style="font-family:Arial,sans-serif;padding:32px;color:#18181b">${texte}</body></html>`, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });

/**
 * Aperçu d'un mail d'étape, réservé à l'équipe interne :
 * ?type=<mail> avec des valeurs d'exemple (Paramètres), ou ?tache=<id> tel que le client le recevra (tâche « Envoyer le mail … »).
 */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role === "CLIENT" || estExterne(user)) return new NextResponse(null, { status: 403 });
  const sp = new URL(req.url).searchParams;
  const tacheId = sp.get("tache");
  if (tacheId) {
    const t = await prisma.tacheClient.findUnique({ where: { id: tacheId }, select: { clientId: true, siteId: true, source: true } });
    const src = lireSource(t?.source);
    if (!t || !src || !(await peutVoirClient(user, t.clientId))) return message("Mail introuvable.", 404);
    const v = await varsMail(src.type, { clientId: t.clientId, siteId: t.siteId, objetId: src.objetId });
    if ("erreur" in v) return message(`Ce mail ne peut pas partir : ${v.erreur}`);
    const dest = await destinatairesMail(t.clientId, src.type);
    if (!dest.length) return message("Aucun destinataire : ajoutez un contact avec un email sur la fiche du client.");
    return page(rendreMailEtape(src.type, { ...v.vars, prenom: dest[0].prenom }).html);
  }
  const type = sp.get("type") ?? "";
  if (!estMailEtape(type)) return message("Mail inconnu.", 404);
  return page(rendreMailEtape(type, varsExemple(type)).html);
}
