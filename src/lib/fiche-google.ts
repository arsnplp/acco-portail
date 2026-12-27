import { prisma } from "@/lib/prisma";

/**
 * Espace « Fiche Google » d'un client : optimisation (checklist), publications, demandes, historique, réglages.
 * Rangé dans Setting (`fiche_google:<clientId>`, JSON) : aucune migration tant que l'espace est en validation.
 * Les avis restent dans la table Review (par site ayant une fiche Google liée).
 */

/** Checklist d'optimisation : base de « Fiche Google optimisée » et de la note de la fiche. */
export const CHECKLIST = [
  ["categories", "Catégorie principale et catégories secondaires"],
  ["description", "Description complète (750 caractères, mots-clés locaux)"],
  ["coordonnees", "Nom, adresse ou zone desservie, téléphone identiques au site"],
  ["horaires", "Horaires d’ouverture"],
  ["feries", "Horaires exceptionnels et jours fériés"],
  ["photos", "Photos : logo, couverture, au moins 10 photos récentes"],
  ["services", "Services ou produits renseignés"],
  ["attributs", "Attributs (accessibilité, paiements, prise de RDV…)"],
  ["site", "Lien du site et lien de prise de RDV"],
  ["questions", "Questions / réponses"],
  ["avis", "Avis : tous les avis récents ont une réponse"],
  ["publications", "Au moins une publication ce mois-ci"],
] as const;
export type CleChecklist = (typeof CHECKLIST)[number][0];

export type ModeReponse = "MANUEL" | "AUTO";
export type AccesAcco = "PROPRIETAIRE" | "GESTIONNAIRE" | "AUCUN";
export const ACCES_LABEL: Record<AccesAcco, string> = { PROPRIETAIRE: "Acco est propriétaire", GESTIONNAIRE: "Acco est gestionnaire", AUCUN: "Pas encore d’accès" };

export type Publication = { id: string; titre: string; texte?: string; prevueLe?: string; statut: "A_FAIRE" | "PUBLIEE"; publieeLe?: string; par?: string };
export type DemandeFiche = { id: string; titre: string; statut: "A_FAIRE" | "FAIT"; at: string; par?: string; faitLe?: string };
export type Evenement = { at: string; par?: string; texte: string };

export type FicheGoogle = {
  mode: ModeReponse;
  acces: AccesAcco;
  prestataireId: string | null;
  checklist: Partial<Record<CleChecklist, { at: string; par?: string }>>;
  publications: Publication[];
  demandes: DemandeFiche[];
  historique: Evenement[];
};

const VIDE: FicheGoogle = { mode: "MANUEL", acces: "AUCUN", prestataireId: null, checklist: {}, publications: [], demandes: [], historique: [] };
const cle = (clientId: string) => `fiche_google:${clientId}`;

export async function lireFiche(clientId: string): Promise<FicheGoogle> {
  const s = await prisma.setting.findUnique({ where: { key: cle(clientId) } });
  if (!s) return structuredClone(VIDE);
  try { return { ...structuredClone(VIDE), ...(JSON.parse(s.value) as Partial<FicheGoogle>) }; } catch { return structuredClone(VIDE); }
}

/** Modifie la fiche et ajoute la ligne d'historique (300 dernières gardées) ; `maj` peut renvoyer le texte de cette ligne. */
export async function modifierFiche(clientId: string, par: string | undefined, texte: string, maj: (f: FicheGoogle) => string | void) {
  const f = await lireFiche(clientId);
  const ligne = maj(f) || texte;
  if (ligne) f.historique = [{ at: new Date().toISOString(), par, texte: ligne }, ...f.historique].slice(0, 300);
  const value = JSON.stringify(f);
  await prisma.setting.upsert({ where: { key: cle(clientId) }, create: { key: cle(clientId), value }, update: { value } });
  return f;
}

/** Note de la fiche : part de la checklist cochée, en %. */
export const noteFiche = (f: FicheGoogle) => Math.round((CHECKLIST.filter(([k]) => f.checklist[k]).length / CHECKLIST.length) * 100);

export const nouvelId = () => Math.random().toString(36).slice(2, 10);

/** Avis Google du client (tous ses sites liés à une fiche) et chiffres clés. */
export async function avisDuClient(clientId: string) {
  const sites = await prisma.site.findMany({ where: { clientId }, select: { id: true, name: true, googleLocationId: true, reviewAverage: true, reviewTotal: true, reviewsSyncedAt: true } });
  const ids = sites.map((s) => s.id);
  const avis = ids.length ? await prisma.review.findMany({ where: { siteId: { in: ids } }, orderBy: { publishedAt: "desc" }, take: 300 }) : [];
  const lies = sites.filter((s) => s.googleLocationId);
  const totalGoogle = lies.reduce((a, s) => a + (s.reviewTotal ?? 0), 0);
  const moyenneGoogle = totalGoogle ? lies.reduce((a, s) => a + (s.reviewAverage ?? 0) * (s.reviewTotal ?? 0), 0) / totalGoogle : null;
  const moyenneLocale = avis.length ? avis.reduce((a, r) => a + r.rating, 0) / avis.length : null;
  return {
    sites, lies, avis,
    total: totalGoogle || avis.length,
    moyenne: moyenneGoogle ?? moyenneLocale,
    sansReponse: avis.filter((r) => !r.reply).length,
    synchroLe: lies.map((s) => s.reviewsSyncedAt).filter(Boolean).sort((a, b) => b!.getTime() - a!.getTime())[0] ?? null,
  };
}

/** Nombre d'avis et note moyenne des 6 derniers mois. */
export function avisParMois(avis: { rating: number; publishedAt: Date }[], mois = 6) {
  const now = new Date();
  return Array.from({ length: mois }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (mois - 1 - i), 1);
    const du = avis.filter((r) => r.publishedAt.getFullYear() === d.getFullYear() && r.publishedAt.getMonth() === d.getMonth());
    return { label: d.toLocaleDateString("fr-FR", { month: "short" }).replace(".", ""), nombre: du.length, moyenne: du.length ? du.reduce((a, r) => a + r.rating, 0) / du.length : null };
  });
}
