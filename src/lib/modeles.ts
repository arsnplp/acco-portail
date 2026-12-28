import { prisma } from "@/lib/prisma";
import { signedUrl, uploadFile } from "@/lib/storage";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

/**
 * Modèles du Studio : images de référence d'un client (ajoutées par l'équipe dans Branding, ou par le client depuis Créer).
 * Quand le client en choisit un pour générer un visuel, le visuel reprend ce modèle en l'adaptant à sa demande.
 * Rangés dans Setting (`studio_modeles:<clientId>`, JSON) ; images dans le bucket documents (studio/<clientId>/modeles).
 * Le modèle choisi pour une création est gardé dans `studio_creation_modele:<creationId>` (copie, pour la génération en tâche de fond).
 */

export type Modele = { id: string; titre: string; path: string; type: string; ajoutePar: "equipe" | "client"; par?: string; creeLe: string; creation?: string };
export const MAX_MODELES = 40;
const TYPES = ["image/png", "image/jpeg", "image/webp"];

const cle = (clientId: string) => `studio_modeles:${clientId}`;
const cleCreation = (creationId: string) => `studio_creation_modele:${creationId}`;

async function lireJson<T>(key: string, defaut: T): Promise<T> {
  const s = await prisma.setting.findUnique({ where: { key } });
  if (!s) return defaut;
  try { return JSON.parse(s.value) as T; } catch { return defaut; }
}
async function ecrireJson(key: string, v: unknown) {
  const value = JSON.stringify(v);
  await prisma.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
}

export async function lireModeles(clientId: string): Promise<Modele[]> {
  const l = await lireJson<Modele[]>(cle(clientId), []);
  return Array.isArray(l) ? l.filter((m) => m && typeof m.id === "string" && typeof m.path === "string") : [];
}

/** Modèles avec une adresse d'aperçu valable 1 heure. */
export async function modelesAvecApercu(clientId: string) {
  const l = await lireModeles(clientId);
  return Promise.all(l.map(async (m) => ({ ...m, url: await signedUrl("documents", m.path, 3600) })));
}

export async function ajouterModele(clientId: string, file: File, titre: string, ajoutePar: Modele["ajoutePar"], par?: string): Promise<Modele> {
  if (!TYPES.includes(file.type)) throw new Error("Image attendue : PNG, JPG ou WebP.");
  const l = await lireModeles(clientId);
  if (l.length >= MAX_MODELES) throw new Error(`${MAX_MODELES} modèles au plus : retirez-en un d’abord.`);
  const path = await uploadFile("documents", `studio/${clientId}/modeles`, file);
  const m: Modele = { id: Math.random().toString(36).slice(2, 10), titre: titre.trim().slice(0, 80) || file.name.replace(/\.[^.]+$/, "").slice(0, 80) || "Modèle", path, type: file.type, ajoutePar, par, creeLe: new Date().toISOString() };
  await ecrireJson(cle(clientId), [m, ...l]);
  return m;
}

/** Une création du Studio devient un modèle en un clic : l'image est copiée (le modèle reste si la création est supprimée). */
export async function ajouterModeleDepuisCreation(clientId: string, c: { id: string; titre: string; imagePath: string | null }, ajoutePar: Modele["ajoutePar"], par?: string): Promise<Modele> {
  if (!c.imagePath) throw new Error("Cette création n’a pas d’image.");
  const l = await lireModeles(clientId);
  const deja = l.find((m) => m.creation === c.id);
  if (deja) return deja;
  if (l.length >= MAX_MODELES) throw new Error(`${MAX_MODELES} modèles au plus : retirez-en un d’abord.`);
  const path = `studio/${clientId}/modeles/${Date.now()}-${c.id}.jpg`;
  const { error } = await createSupabaseAdmin().storage.from("documents").copy(c.imagePath, path);
  if (error) throw new Error(error.message);
  const m: Modele = { id: Math.random().toString(36).slice(2, 10), titre: c.titre.trim().slice(0, 80) || "Modèle", path, type: "image/jpeg", ajoutePar, par, creeLe: new Date().toISOString(), creation: c.id };
  await ecrireJson(cle(clientId), [m, ...l]);
  return m;
}

/** Retire un modèle ; `seulementClient` : le client ne retire que ceux qu'il a ajoutés. L'image reste stockée (créations passées). */
export async function retirerModele(clientId: string, id: string, seulementClient = false) {
  const l = await lireModeles(clientId);
  const m = l.find((x) => x.id === id);
  if (!m || (seulementClient && m.ajoutePar !== "client")) return false;
  await ecrireJson(cle(clientId), l.filter((x) => x.id !== id));
  return true;
}

export async function trouverModele(clientId: string, id: string | null | undefined) {
  if (!id) return null;
  return (await lireModeles(clientId)).find((m) => m.id === id) ?? null;
}

export const lierModeleCreation = (creationId: string, m: Modele) => ecrireJson(cleCreation(creationId), m);
export async function modeleDeCreation(creationId: string): Promise<Modele | null> {
  const m = await lireJson<Modele | null>(cleCreation(creationId), null);
  return m && typeof m.path === "string" ? m : null;
}

/**
 * Retouche : le client demande une modification précise d'un visuel déjà généré. La nouvelle création repart de l'image
 * source (`source`, chemin dans le bucket documents) et n'applique que `demande`. Gardé dans `studio_creation_retouche:<creationId>`.
 */
export type Retouche = { source: string; demande: string; depuis: string };
const cleRetouche = (creationId: string) => `studio_creation_retouche:${creationId}`;
export const lierRetouche = (creationId: string, r: Retouche) => ecrireJson(cleRetouche(creationId), r);
export async function retoucheDeCreation(creationId: string): Promise<Retouche | null> {
  const r = await lireJson<Retouche | null>(cleRetouche(creationId), null);
  return r && typeof r.source === "string" && typeof r.demande === "string" ? r : null;
}
