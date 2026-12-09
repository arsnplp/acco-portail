import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyTurnstile, rateLimit, CORS_HEADERS, lireFormulaire, formulaireVide, resumeFormulaire } from "@/lib/forms";
import { notifyClient } from "@/lib/notify";
import { layout, appUrl } from "@/lib/email";

/**
 * Réception des formulaires des sites clients. Accepte n'importe quel formulaire :
 * JSON, multipart ou urlencoded, champs aux noms libres (nom/prenom, tel, courriel, commentaire…), champs en plus gardés.
 * Envoi en JavaScript (fetch) → réponse JSON. Formulaire HTML classique (action="…") → page de remerciement ou redirection.
 */

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: CORS_HEADERS });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Page affichée après l'envoi d'un formulaire HTML classique (sans JavaScript). */
function page(titre: string, texte: string, retour: string | null, status = 200) {
  const lien = retour && /^https?:\/\//.test(retour) ? `<a href="${esc(retour)}" style="display:inline-block;margin-top:24px;padding:12px 22px;border-radius:999px;background:#111;color:#fff;text-decoration:none;font-weight:600">Revenir au site</a>` : "";
  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(titre)}</title></head><body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,sans-serif;background:#f6f6f4;color:#111"><main style="max-width:440px;padding:32px;text-align:center"><h1 style="font-size:28px;margin:0 0 12px">${esc(titre)}</h1><p style="margin:0;color:#555;line-height:1.5">${esc(texte)}</p>${lien}</main></body></html>`;
  return new NextResponse(html, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ siteKey: string }> }) {
  const { siteKey } = await params;
  const ct = req.headers.get("content-type") ?? "";
  // Navigation du navigateur (formulaire HTML sans JS) : on répond par une page, pas du JSON.
  const enPage = !ct.includes("application/json") && (req.headers.get("accept") ?? "").includes("text/html");
  const retour = req.headers.get("referer");
  const erreur = (message: string, status: number) => (enPage ? page("Envoi impossible", message, retour, status) : json({ ok: false, error: message }, status));

  const site = await prisma.site.findUnique({ where: { siteKey }, select: { id: true, clientId: true, name: true, status: true } });
  if (!site || site.status === "SUSPENDU") return erreur("site inconnu", 404);

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "ip";
  if (!rateLimit(`${siteKey}:${ip}`)) return erreur("trop d’envois, réessayez plus tard", 429);

  let paires: [string, unknown][] = [];
  if (ct.includes("application/json")) {
    const raw = await req.json().catch(() => ({}));
    const obj = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
    // Un niveau d'imbrication accepté ({ fields: { … } }, { data: { … } }).
    for (const [k, v] of Object.entries(obj)) {
      if (v && typeof v === "object" && !Array.isArray(v)) paires.push(...Object.entries(v as Record<string, unknown>));
      else paires.push([k, v]);
    }
  } else {
    paires = [...(await req.formData().catch(() => new FormData())).entries()];
  }

  const f = lireFormulaire(paires);
  const merci = () => {
    if (!enPage) return json({ ok: true });
    if (f.redirection && /^https?:\/\//.test(f.redirection)) return NextResponse.redirect(f.redirection, 303);
    return page("Merci !", "Votre demande a bien été envoyée. Nous vous répondons très vite.", retour);
  };

  // Champ piège rempli = robot : on répond OK sans rien enregistrer.
  if (f.piege) return merci();
  if (formulaireVide(f)) return erreur("formulaire vide", 400);

  const captcha = await verifyTurnstile(f.turnstile, ip);
  if (!captcha.ok) return erreur(captcha.reason, 403);

  const pageUrl = f.pageUrl ?? retour?.slice(0, 500) ?? null;
  const request = await prisma.contactRequest.create({
    data: { siteId: site.id, name: f.name, email: f.email, phone: f.phone, type: f.type, message: f.message, pageUrl, champs: f.champs.length ? f.champs : undefined },
  });

  const href = `/sites/${site.id}/activite`;
  const lines = [f.type && `<strong>Objet :</strong> ${esc(f.type)}`, f.phone && `<strong>Téléphone :</strong> <a href="tel:${esc(f.phone)}">${esc(f.phone)}</a>`, f.email && `<strong>Email :</strong> <a href="mailto:${esc(f.email)}">${esc(f.email)}</a>`, ...f.champs.map((c) => `<strong>${esc(c.label)} :</strong> ${esc(c.valeur)}`)].filter(Boolean).join("<br>");
  const resume = resumeFormulaire(f, 100);
  await notifyClient({
    clientId: site.clientId, siteId: site.id, kind: "DEMANDE_CONTACT", pref: "contactRequests",
    title: `Nouvelle demande de ${f.name}`,
    body: f.type ? `${f.type}${resume ? ` · ${resume}` : ""}` : resume || "Formulaire du site",
    href,
    emailSubject: `${f.name} vous a contacté via ${site.name}`,
    emailHtml: layout(`Nouvelle demande de ${esc(f.name)}`, `${lines ? `<p>${lines}</p>` : ""}${f.message ? `<blockquote style="margin:16px 0;padding:12px 16px;border-left:3px solid #e4e4e7;color:#3f3f46;white-space:pre-wrap">${esc(f.message)}</blockquote>` : ""}<p style="font-size:13px;color:#71717a">Reçue via ${esc(site.name)}${pageUrl ? ` (${esc(pageUrl)})` : ""}.</p>`, { label: "Voir dans mon espace", href: appUrl(href) }),
  });

  if (!enPage) return json({ ok: true, id: request.id });
  return merci();
}
