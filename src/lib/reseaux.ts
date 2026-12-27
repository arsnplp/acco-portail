import { prisma } from "@/lib/prisma";

/**
 * Espace « Réseaux sociaux » d'un client : planning des posts (avec validation du client si activée), demandes, historique, réglages.
 * Rangé dans Setting (`reseaux:<clientId>`, JSON), comme la Fiche Google : aucune migration tant que l'espace est en validation.
 * Les visuels sont dans le bucket documents (dossier reseaux/<clientId>) ou repris d'une création du Studio.
 */

export const RESEAUX = [["instagram", "Instagram"], ["facebook", "Facebook"], ["tiktok", "TikTok"], ["linkedin", "LinkedIn"]] as const;
export type Reseau = (typeof RESEAUX)[number][0];
export const RESEAU_LABEL = Object.fromEntries(RESEAUX) as Record<Reseau, string>;
export const estReseau = (v: string): v is Reseau => RESEAUX.some(([k]) => k === v);

export type AccesReseaux = "ADMIN" | "IDENTIFIANTS" | "AUCUN";
export const ACCES_RESEAUX_LABEL: Record<AccesReseaux, string> = { ADMIN: "Acco est administrateur (Meta Business, etc.)", IDENTIFIANTS: "Le client nous a confié ses accès", AUCUN: "Pas encore d’accès" };

/** A_PREPARER → (validation client : A_VALIDER → PRET ou A_MODIFIER) → PRET → PUBLIE. */
export type StatutPost = "A_PREPARER" | "A_VALIDER" | "A_MODIFIER" | "PRET" | "PUBLIE";
export const STATUT_POST: Record<StatutPost, { label: string; cls: string }> = {
  A_PREPARER: { label: "À préparer", cls: "bg-[#eef0f4] text-[#4b5263]" },
  A_VALIDER: { label: "À valider par le client", cls: "bg-[#fff3d6] text-[#9a6b00]" },
  A_MODIFIER: { label: "Modification demandée", cls: "bg-[#fde4e4] text-[#b73035]" },
  PRET: { label: "Prêt à publier", cls: "bg-[#e6edff] text-[#2458f5]" },
  PUBLIE: { label: "Publié", cls: "bg-[#d7f5df] text-[#256a36]" },
};

export type Visuel = { path: string; type: string; nom: string };
export type Post = {
  id: string;
  reseaux: Reseau[];
  prevuLe?: string; // AAAA-MM-JJ
  texte: string;
  visuel?: Visuel;
  statut: StatutPost;
  commentaireClient?: string;
  par?: string;
  creeLe: string;
  valideLe?: string;
  publieLe?: string;
};
export type DemandeReseaux = { id: string; titre: string; statut: "A_FAIRE" | "FAIT"; at: string; par?: string; duClient?: boolean; faitLe?: string };
export type Evenement = { at: string; par?: string; texte: string };

export type EspaceReseaux = {
  comptes: Partial<Record<Reseau, string>>;
  acces: AccesReseaux;
  rythme: number; // posts prévus par mois (0 : non défini)
  validationClient: boolean;
  prestataireId: string | null;
  posts: Post[];
  demandes: DemandeReseaux[];
  historique: Evenement[];
};

const VIDE: EspaceReseaux = { comptes: {}, acces: "AUCUN", rythme: 0, validationClient: true, prestataireId: null, posts: [], demandes: [], historique: [] };
const cle = (clientId: string) => `reseaux:${clientId}`;

export async function lireReseaux(clientId: string): Promise<EspaceReseaux> {
  const s = await prisma.setting.findUnique({ where: { key: cle(clientId) } });
  if (!s) return structuredClone(VIDE);
  try { return { ...structuredClone(VIDE), ...(JSON.parse(s.value) as Partial<EspaceReseaux>) }; } catch { return structuredClone(VIDE); }
}

/** Modifie l'espace et ajoute la ligne d'historique (300 dernières gardées) ; `maj` peut renvoyer le texte de cette ligne. */
export async function modifierReseaux(clientId: string, par: string | undefined, texte: string, maj: (e: EspaceReseaux) => string | void) {
  const e = await lireReseaux(clientId);
  const ligne = maj(e) || texte;
  if (ligne) e.historique = [{ at: new Date().toISOString(), par, texte: ligne }, ...e.historique].slice(0, 300);
  const value = JSON.stringify(e);
  await prisma.setting.upsert({ where: { key: cle(clientId) }, create: { key: cle(clientId), value }, update: { value } });
  return e;
}

export const nouvelId = () => Math.random().toString(36).slice(2, 10);

/** Chiffres du mois : posts publiés ce mois, objectif, prochain post prévu, posts en attente du client. */
export function chiffresReseaux(e: EspaceReseaux, maintenant = new Date()) {
  const mois = maintenant.toISOString().slice(0, 7);
  const publiesMois = e.posts.filter((p) => p.statut === "PUBLIE" && p.publieLe?.startsWith(mois)).length;
  const prevus = e.posts.filter((p) => p.statut !== "PUBLIE").sort((a, b) => (a.prevuLe ?? "9").localeCompare(b.prevuLe ?? "9"));
  return {
    publiesMois,
    objectif: e.rythme,
    prochain: prevus.find((p) => p.prevuLe) ?? prevus[0] ?? null,
    aValider: e.posts.filter((p) => p.statut === "A_VALIDER").length,
    aModifier: e.posts.filter((p) => p.statut === "A_MODIFIER").length,
    demandes: e.demandes.filter((d) => d.statut === "A_FAIRE").length,
  };
}

/** Extrait court d'un post pour les listes et l'historique. */
export const extrait = (texte: string, n = 60) => (texte.length > n ? `${texte.slice(0, n).trimEnd()}…` : texte) || "Post sans texte";
