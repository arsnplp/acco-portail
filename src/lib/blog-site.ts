import { prisma } from "@/lib/prisma";

export type ArticleDuSite = { titre: string; url: string; date: string };

/**
 * Lit la liste d'articles qu'un site publie à sa racine (`blog.json` : `{ articles: [{ titre, url, date }] }`).
 * Ne garde que les articles déjà parus (date du jour à Paris ou avant) dont l'adresse est bien sur le site.
 */
export function articlesParus(json: unknown, siteUrl: string, aujourdhui = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date())): ArticleDuSite[] {
  const liste = (json as { articles?: unknown } | null)?.articles;
  if (!Array.isArray(liste)) return [];
  let origine: string;
  try { origine = new URL(siteUrl).origin; } catch { return []; }
  const vus = new Set<string>();
  const parus: ArticleDuSite[] = [];
  for (const a of liste.slice(0, 500)) {
    const titre = typeof a?.titre === "string" ? a.titre.trim().slice(0, 160) : "";
    const date = typeof a?.date === "string" ? a.date : "";
    let url: URL;
    try { url = new URL(String(a?.url ?? "")); } catch { continue; }
    if (!titre || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date > aujourdhui || url.origin !== origine || url.protocol !== "https:" || vus.has(url.href)) continue;
    vus.add(url.href);
    parus.push({ titre, url: url.href, date });
  }
  return parus;
}

/**
 * Met l'espace client à jour avec les articles parus sur le site : chaque article du `blog.json` du site
 * absent de l'app y est ajouté comme « Publié », avec son lien. Ne lève jamais et ne supprime rien :
 * si le site ne répond pas ou n'a pas de `blog.json`, la liste reste telle quelle.
 */
export async function synchroniserArticlesSite(site: { id: string; url: string | null }): Promise<number> {
  if (!site.url) return 0;
  try {
    const r = await fetch(new URL("/blog.json", site.url), { signal: AbortSignal.timeout(4000), cache: "no-store", redirect: "error" });
    if (!r.ok) return 0;
    const parus = articlesParus(await r.json(), site.url);
    if (!parus.length) return 0;
    const connus = new Map((await prisma.article.findMany({ where: { siteId: site.id, url: { in: parus.map((a) => a.url) } }, select: { id: true, url: true, titre: true, statut: true } })).map((a) => [a.url, a]));
    let ajoutes = 0;
    for (const a of parus) {
      const deja = connus.get(a.url);
      const publieAt = new Date(`${a.date}T08:00:00+01:00`);
      if (!deja) { await prisma.article.create({ data: { siteId: site.id, titre: a.titre, url: a.url, statut: "PUBLIE", publieAt } }); ajoutes++; }
      else if (deja.titre !== a.titre || deja.statut !== "PUBLIE") await prisma.article.update({ where: { id: deja.id }, data: { titre: a.titre, statut: "PUBLIE", ...(deja.statut !== "PUBLIE" && { publieAt }) } });
    }
    return ajoutes;
  } catch {
    return 0;
  }
}
