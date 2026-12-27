/**
 * Charte graphique (DA) d'un site, rédigée par l'équipe à la livraison, lue par le client dans « Votre DA » (deux volets :
 * identité visuelle, esprit de marque et conseils). Contenu JSON sur la table Charte ; fichiers (logo, polices) sur ChartePiece.
 */
import { prisma } from "@/lib/prisma";

export type Couleur = { nom: string; hex: string; usage: string };
export type Puce = { titre: string; texte: string };
export type Charte = {
  // 01 identité visuelle
  couleurs: Couleur[]; // ex. Vert végétal #586B50 « boutons, titres »
  policeTitres: string; policeTextes: string; policesNote: string;
  photoTexte: string; // univers photographique : phrase d'intention
  photoPuces: Puce[]; // ancien format (texte) ; remplacé par des photos du site (ChartePiece kind « photo »)
  densite: string; formes: string; mode: string; // style (facultatif)
  // 03 esprit de marque
  espritTexte: string; // une marque chaleureuse, artisanale…
  adjectifs: string[]; // Authentique, Chaleureuse…
  ressenti: string; // ce que les clients doivent ressentir
  // 04 façon de communiquer
  ton: string; privilegier: string; eviter: string;
  // 05 conseils Acco
  conseils: Puce[];
  note: string; // bon à savoir (règles d'usage du logo…)
  // fichiers sur Drive (lien raccourci accepté) : le client y télécharge logo, photos, polices ; l'app ne montre qu'un aperçu
  lienDrive: string; lienLogos: string; lienPhotos: string; lienPolices: string;
};

export const CHARTE_VIDE: Charte = { couleurs: [], policeTitres: "", policeTextes: "", policesNote: "", photoTexte: "", photoPuces: [], densite: "", formes: "", mode: "", espritTexte: "", adjectifs: [], ressenti: "", ton: "", privilegier: "", eviter: "", conseils: [], note: "", lienDrive: "", lienLogos: "", lienPhotos: "", lienPolices: "" };

export const DENSITES: { key: string; label: string; aide: string }[] = [
  { key: "aere", label: "Aéré", aide: "beaucoup d’espace, on respire" }, { key: "equilibre", label: "Équilibré", aide: "ni trop, ni trop peu" }, { key: "dense", label: "Dense", aide: "beaucoup d’infos visibles d’un coup" },
];
export const FORMES: { key: string; label: string; aide: string }[] = [{ key: "arrondi", label: "Arrondies", aide: "angles doux" }, { key: "droit", label: "Droites", aide: "angles nets" }];
export const MODES: { key: string; label: string; aide: string }[] = [{ key: "clair", label: "Clair", aide: "fond clair, texte foncé" }, { key: "sombre", label: "Sombre", aide: "fond foncé, texte clair" }, { key: "les-deux", label: "Les deux", aide: "selon le réglage du visiteur" }];
export const PIECE_KINDS: Record<string, string> = { logo: "Logo", police: "Police", photo: "Photo du site", autre: "Autre" };

export const lab = (liste: { key: string; label: string }[], key: string) => liste.find((x) => x.key === key)?.label ?? "";
const HEX = /^#[0-9a-fA-F]{6}$/;
export const hexOk = (v: string) => HEX.test(v);

const str = (o: Record<string, unknown>, k: string, max = 2000) => (typeof o[k] === "string" ? (o[k] as string).trim().slice(0, max) : "");
/** Lien https uniquement (dossier Drive, lien raccourci…). */
const lien = (o: Record<string, unknown>, k: string) => { const v = str(o, k, 500); return /^https:\/\/\S+$/.test(v) ? v : ""; };
const puces = (v: unknown, max = 12): Puce[] => (Array.isArray(v) ? v : []).map((p) => (p && typeof p === "object" ? { titre: str(p as Record<string, unknown>, "titre", 120), texte: str(p as Record<string, unknown>, "texte", 600) } : null)).filter((p): p is Puce => !!p && !!(p.titre || p.texte)).slice(0, max);

/** Lecture tolérante du JSON stocké (les anciennes chartes à 5 couleurs fixes sont converties). */
export function lireCharte(raw: unknown): Charte {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  let couleurs: Couleur[] = (Array.isArray(o.couleurs) ? o.couleurs : []).map((c) => (c && typeof c === "object" ? { nom: str(c as Record<string, unknown>, "nom", 60), hex: str(c as Record<string, unknown>, "hex", 7).toLowerCase(), usage: str(c as Record<string, unknown>, "usage", 120) } : null)).filter((c): c is Couleur => !!c && HEX.test(c.hex)).slice(0, 8);
  if (!couleurs.length && o.couleurs && typeof o.couleurs === "object" && !Array.isArray(o.couleurs)) {
    const anc = o.couleurs as Record<string, unknown>;
    const noms: Record<string, string> = { principale: "Principale", secondaire: "Secondaire", accent: "Accent", fond: "Fond", texte: "Texte" };
    couleurs = Object.entries(noms).filter(([k]) => typeof anc[k] === "string" && HEX.test(anc[k] as string)).map(([k, n]) => ({ nom: n, hex: (anc[k] as string).toLowerCase(), usage: "" }));
  }
  return {
    couleurs, policeTitres: str(o, "policeTitres", 120), policeTextes: str(o, "policeTextes", 120), policesNote: str(o, "policesNote", 600),
    photoTexte: str(o, "photoTexte", 600), photoPuces: puces(o.photoPuces), densite: str(o, "densite", 20), formes: str(o, "formes", 20), mode: str(o, "mode", 20),
    espritTexte: str(o, "espritTexte", 800) || str(o, "ambiance", 800), adjectifs: (Array.isArray(o.adjectifs) ? o.adjectifs : []).filter((a): a is string => typeof a === "string" && !!a.trim()).map((a) => a.trim().slice(0, 30)).slice(0, 10), ressenti: str(o, "ressenti", 400),
    ton: str(o, "ton", 600), privilegier: str(o, "privilegier", 400), eviter: str(o, "eviter", 400),
    conseils: puces(o.conseils), note: str(o, "note", 3000),
    lienDrive: lien(o, "lienDrive"), lienLogos: lien(o, "lienLogos"), lienPhotos: lien(o, "lienPhotos"), lienPolices: lien(o, "lienPolices"),
  };
}

/** Nettoyage avant enregistrement : valeurs connues uniquement. */
export function nettoyerCharte(raw: unknown): Charte {
  const c = lireCharte(raw);
  const dans = (liste: { key: string }[], v: string) => (liste.some((x) => x.key === v) ? v : "");
  return { ...c, densite: dans(DENSITES, c.densite), formes: dans(FORMES, c.formes), mode: dans(MODES, c.mode) };
}

export const charteRenseignee = (c: Charte) => !!(c.couleurs.length || c.policeTitres || c.policeTextes || c.espritTexte || c.conseils.length);

/** Part de la DA remplie (0 à 100) : couleurs, polices, logo, photos, esprit, ton, conseils. */
export function remplissageCharte(c: Charte, kinds: string[]) {
  const points = [c.couleurs.length > 0, !!(c.policeTitres || c.policeTextes), kinds.includes("logo") || !!c.lienLogos || !!c.lienDrive, kinds.includes("photo") || !!c.photoTexte || !!c.lienPhotos, !!c.espritTexte, !!c.ton, c.conseils.length > 0];
  return Math.round((points.filter(Boolean).length / points.length) * 100);
}

export async function chargerCharte(siteId: string) {
  return prisma.charte.upsert({ where: { siteId }, create: { siteId }, update: {}, include: { pieces: { orderBy: { createdAt: "asc" } } } });
}

/* ---------- Code DA : copier la DA d'un site et la coller sur un autre (ou la faire remplir par ChatGPT) ---------- */

const PREFIXE_CODE = "ACCO-DA1:";

/** Code compact d'une DA (texte seulement ; logo, polices et photos restent des fichiers à déposer). */
export function codeCharte(c: Charte): string {
  const octets = new TextEncoder().encode(JSON.stringify(nettoyerCharte(c)));
  let bin = "";
  for (const o of octets) bin += String.fromCharCode(o);
  return PREFIXE_CODE + btoa(bin);
}

/** Lit un code DA (ACCO-DA1:…) ou un JSON collé tel quel (réponse de ChatGPT, bloc ```json``` accepté). null si illisible. */
export function lireCodeCharte(texte: string): Charte | null {
  const t = texte.trim();
  try {
    if (t.startsWith(PREFIXE_CODE)) {
      const bin = atob(t.slice(PREFIXE_CODE.length).replace(/\s+/g, ""));
      return nettoyerCharte(JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (ch) => ch.charCodeAt(0)))));
    }
    const debut = t.indexOf("{"), fin = t.lastIndexOf("}");
    if (debut < 0 || fin <= debut) return null;
    const c = nettoyerCharte(JSON.parse(t.slice(debut, fin + 1)));
    return charteRenseignee(c) || c.ton || c.note ? c : null;
  } catch { return null; }
}

/** Prompt à coller dans ChatGPT pour qu'il remplisse la DA au bon format (sa réponse se colle ensuite dans « Coller une DA »). */
export function promptChatCharte(contexte: { client: string; site: string; secteur?: string | null; url?: string | null }, actuelle: Charte): string {
  const modele = {
    couleurs: [{ nom: "Vert végétal", hex: "#586b50", usage: "boutons, titres" }],
    policeTitres: "", policeTextes: "", policesNote: "",
    photoTexte: "",
    densite: "aere | equilibre | dense", formes: "arrondi | droit", mode: "clair | sombre | les-deux",
    espritTexte: "", adjectifs: ["", ""], ressenti: "",
    ton: "", privilegier: "", eviter: "",
    conseils: [{ titre: "", texte: "" }],
    note: "",
  };
  return `Tu es directeur artistique dans une agence web pour commerçants et artisans (ACCO). Rédige la charte graphique (DA) du client ci-dessous, en français, simple et concrète : elle sera lue par le client et utilisée pour créer ses visuels.

Client : ${contexte.client}
Site : ${contexte.site}${contexte.url ? ` (${contexte.url})` : ""}${contexte.secteur ? `\nActivité : ${contexte.secteur}` : ""}
${charteRenseignee(actuelle) ? `\nDA déjà commencée (garde ce qui est rempli, complète le reste) :\n${JSON.stringify(nettoyerCharte(actuelle), null, 2)}\n` : ""}
Règles :
- couleurs : 3 à 6 couleurs réellement utilisées, code hexadécimal #rrggbb, nom parlant, usage (boutons, titres, fonds…).
- policeTitres / policeTextes : noms exacts des polices (Google Fonts si possible) ; policesNote : graisses, où les trouver.
- photoTexte : une phrase sur l'univers photo.
- densite : "aere", "equilibre" ou "dense" ; formes : "arrondi" ou "droit" ; mode : "clair", "sombre" ou "les-deux".
- espritTexte : 1 à 2 phrases ; adjectifs : 4 à 6 mots ; ressenti : ce que ses clients doivent ressentir.
- ton : façon de communiquer ; privilegier : un exemple de phrase à écrire ; eviter : un exemple à ne pas écrire.
- conseils : 3 à 5 conseils concrets (titre court + texte d'une phrase).
- note : règles d'usage du logo et autres points utiles.

Réponds UNIQUEMENT avec le JSON, exactement dans ce format, sans texte autour :
${JSON.stringify(modele, null, 2)}`;
}
