import { prisma } from "@/lib/prisma";
import { getReviewsProvider } from "@/lib/reviews-provider";
import { suggestReviewReply } from "@/lib/ai";
import { notifyClient } from "@/lib/notify";
import { hasModule } from "@/lib/offers";
import { journal, marquerSync } from "@/lib/connecteurs";
import { lireFiche, modifierFiche } from "@/lib/fiche-google";

/**
 * Synchronise les avis de la fiche Google d'un client (Client.googleLocationId), avec ou sans site.
 * Notifie chaque nouvel avis récent et prépare une réponse ; en mode automatique (espace Fiche Google), la publie.
 */
export async function syncReviews(clientId: string, opts: { notify?: boolean } = { notify: true }) {
  const client = await prisma.client.findUniqueOrThrow({ where: { id: clientId }, select: { id: true, name: true, googleLocationId: true, sites: { orderBy: { createdAt: "asc" }, take: 1, select: { id: true } } } });
  const provider = await getReviewsProvider();
  if (!provider) return { mode: "aucun" as const, created: 0, skipped: "API Business Profile non activée" as const };
  const locationId = client.googleLocationId;
  if (!locationId) return { mode: provider.mode, created: 0, skipped: "pas de fiche Google liée" as const };

  let page;
  try { page = await provider.fetchReviews(locationId); } catch (e) { await journal("business_profile", "erreur", `${client.name} : ${(e as Error).message}`); throw e; }
  const source = "GOOGLE";
  let created = 0;
  // Espace Fiche Google : en mode automatique, chaque nouvel avis reçoit la réponse rédigée par l'IA, publiée tout de suite.
  const auto = (await lireFiche(clientId)).mode === "AUTO";
  // L'espace client affiche les avis dans la page de son site (s'il en a un).
  const siteId = client.sites[0]?.id ?? null;
  for (const r of page.reviews) {
    const existing = await prisma.review.findUnique({ where: { clientId_externalId: { clientId, externalId: r.externalId } } });
    if (existing) {
      if ((r.reply ?? null) !== existing.reply) await prisma.review.update({ where: { id: existing.id }, data: { reply: r.reply, repliedAt: r.repliedAt } });
      continue;
    }
    // Réponse gabarit (sans IA) ; une rédaction Claude se demande sur clic (proposerReponseAvis).
    const suggestedReply = r.reply ? null : await suggestReviewReply({ businessName: client.name, authorName: r.authorName, rating: r.rating, text: r.text });
    const cree = await prisma.review.create({ data: { clientId, siteId, source, externalId: r.externalId, authorName: r.authorName, authorPhotoUrl: r.authorPhotoUrl ?? null, rating: r.rating, text: r.text, reply: r.reply, repliedAt: r.repliedAt, suggestedReply, publishedAt: r.publishedAt } });
    created++;
    const recent = Date.now() - r.publishedAt.getTime() < 30 * 86400_000;
    let repondu = false;
    if (auto && !r.reply && recent) {
      try {
        const texte = await suggestReviewReply({ businessName: client.name, authorName: r.authorName, rating: r.rating, text: r.text, ia: true });
        await provider.reply(locationId, r.externalId, texte);
        await prisma.review.update({ where: { id: cree.id }, data: { reply: texte, repliedAt: new Date(), suggestedReply: texte } });
        await modifierFiche(clientId, "Réponse automatique", `Réponse automatique publiée à l’avis ${r.rating}/5 de ${r.authorName}`, () => {});
        repondu = true;
      } catch (e) {
        await journal("business_profile", "erreur", `${client.name} : réponse automatique impossible (${(e as Error).message})`);
      }
    }
    if (opts.notify && !r.reply && recent) {
      await notifyClient({
        clientId, siteId, kind: "NOUVEL_AVIS", pref: "reviews",
        title: `Nouvel avis ${r.rating}/5 de ${r.authorName}`,
        body: r.text ? r.text.slice(0, 120) : repondu ? "Sans commentaire. Une réponse a été publiée." : "Sans commentaire. Une réponse est prête à publier.",
        href: siteId ? `/sites/${siteId}/avis` : "/",
      });
    }
  }
  await prisma.client.update({ where: { id: clientId }, data: { reviewsSyncedAt: new Date(), reviewAverage: page.averageRating, reviewTotal: page.totalReviewCount } });
  await marquerSync("business_profile");
  return { mode: provider.mode, created };
}

/** Sur clic (client ou équipe) : réponse rédigée par Claude, sous interrupteur et plafond ; sinon le gabarit reste. */
export async function proposerReponseAvis(clientId: string, reviewId: string, userId?: string | null) {
  const review = await prisma.review.findFirstOrThrow({ where: { id: reviewId, clientId }, include: { client: { select: { name: true } } } });
  const texte = await suggestReviewReply({ businessName: review.client.name, authorName: review.authorName, rating: review.rating, text: review.text, ia: true, userId });
  await prisma.review.update({ where: { id: review.id }, data: { suggestedReply: texte } });
  return texte;
}

/** Publie une réponse sur la fiche Google du client et l'enregistre. */
export async function publishReply(clientId: string, reviewId: string, text: string) {
  const review = await prisma.review.findFirstOrThrow({ where: { id: reviewId, clientId }, include: { client: { select: { googleLocationId: true } } } });
  const provider = await getReviewsProvider();
  const locationId = review.client.googleLocationId;
  if (!provider || !locationId || review.source !== "GOOGLE") throw new Error("Cet avis ne peut pas recevoir de réponse Google (API non activée ou fiche non reliée).");
  if (review.externalId) await provider.reply(locationId, review.externalId, text);
  return prisma.review.update({ where: { id: review.id }, data: { reply: text, repliedAt: new Date() } });
}

/** Tous les clients dont la fiche Google est reliée. */
export async function runReviewsSync() {
  const clients = await prisma.client.findMany({ where: { googleLocationId: { not: null }, statut: { not: "ARCHIVE" } }, select: { id: true } });
  const results = [];
  for (const { id } of clients) {
    try { results.push({ clientId: id, ...(await syncReviews(id)) }); } catch (e) { results.push({ clientId: id, error: (e as Error).message }); }
  }
  return results;
}

export { hasModule };

/** Données de plus de 6 h (ou jamais synchronisées). */
export function isStale(d: Date | null, hours = 6) {
  return !d || Date.now() - d.getTime() > hours * 3600_000;
}
