/**
 * Import d'une liste de leads à soi (Excel .xlsx ou .csv) dans le coffre.
 * Les colonnes sont reconnues par leur nom, avec ou sans accents et sous plusieurs appellations
 * (« Société », « Nom », « Raison sociale »… → Entreprise ; « Tel », « Portable »… → Téléphone).
 * Aucun prospect n'est créé : la liste arrive dans le coffre, prête à être envoyée dans « À contacter ».
 */
import ExcelJS from "exceljs";
import { COLONNES, type Colonne, type LeadRow } from "./colonnes";

export const MAX_LIGNES = 2000;

const cle = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Autres noms possibles de chaque colonne (déjà sans accents ni majuscules). */
const SYNONYMES: Partial<Record<Colonne, string[]>> = {
  Entreprise: ["societe", "nom", "nom entreprise", "nom de l entreprise", "nom societe", "raison sociale", "enseigne", "denomination", "etablissement", "commerce", "company", "business", "name", "titre", "title"],
  Secteur: ["activite", "secteur d activite", "categorie", "category", "metier", "type"],
  Ville: ["commune", "localite", "city", "code postal ville", "cp ville"],
  Adresse: ["adresse postale", "adresse complete", "address", "rue"],
  "Téléphone": ["tel", "telephone", "tel fixe", "telephone fixe", "portable", "mobile", "tel mobile", "telephone mobile", "numero", "numero de telephone", "phone", "phone number", "telephone 1"],
  Email: ["e mail", "mail", "adresse mail", "adresse email", "courriel"],
  "Site web": ["site", "site internet", "url", "website", "web", "lien site"],
  Dirigeant: ["gerant", "contact", "nom du contact", "nom contact", "responsable", "proprietaire", "dirigeant nom"],
  "Rôle": ["role", "fonction", "poste", "qualite"],
  "Note Google": ["note", "rating", "note moyenne"],
  "Avis Google": ["avis", "nombre d avis", "nb avis", "reviews", "nombre avis"],
  "Fiche Google": ["lien google", "google maps", "lien maps", "url google", "maps", "lien fiche google"],
  "Autre téléphone": ["telephone 2", "tel 2", "autre tel", "second telephone"],
};

const INDEX = new Map<string, Colonne>();
for (const c of COLONNES) INDEX.set(cle(c), c);
for (const [c, noms] of Object.entries(SYNONYMES) as [Colonne, string[]][]) for (const n of noms) if (!INDEX.has(n)) INDEX.set(n, c);

/** La colonne de l'appli qui correspond à un en-tête du fichier, ou null si elle n'est pas reconnue. */
export const colonnePour = (entete: string): Colonne | null => INDEX.get(cle(entete)) ?? null;

/** CSV séparé par « ; » (Excel français), « , » ou tabulation : le séparateur est deviné sur la première ligne. */
export function lireCsv(text: string): string[][] {
  const t = text.replace(/^﻿/, "");
  const premiere = t.split(/\r?\n/, 1)[0] ?? "";
  const sep = [";", ",", "\t"].map((s) => ({ s, n: premiere.split(s).length })).sort((a, b) => b.n - a.n)[0].s;
  const rows: string[][] = [];
  let row: string[] = [], f = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === sep) { row.push(f); f = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; row.push(f); rows.push(row); row = []; f = ""; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
}

function texteCellule(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toLocaleDateString("fr-FR");
  if (typeof v === "object") {
    if ("text" in v && typeof v.text === "string") return v.text; // lien hypertexte
    if ("hyperlink" in v && typeof v.hyperlink === "string") return v.hyperlink;
    if ("richText" in v) return v.richText.map((r) => r.text).join("");
    if ("result" in v) return texteCellule(v.result as ExcelJS.CellValue); // formule
    return "";
  }
  return String(v);
}

/** Première feuille d'un fichier Excel, en lignes de texte. */
export async function lireXlsx(buf: ArrayBuffer): Promise<string[][]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  const ws = wb.worksheets.find((w) => w.actualRowCount > 0);
  if (!ws) return [];
  const rows: string[][] = [];
  ws.eachRow({ includeEmpty: false }, (r) => {
    const vals: string[] = [];
    r.eachCell({ includeEmpty: true }, (c, col) => { vals[col - 1] = texteCellule(c.value); });
    rows.push(Array.from(vals, (v) => v ?? ""));
  });
  return rows;
}

export type Lecture = { lignes: LeadRow[]; reconnues: Colonne[]; ignorees: string[]; sansNom: number };

const nombre = (v: string) => { const x = Number(v.replace(/\s/g, "").replace(",", ".")); return v.trim() !== "" && Number.isFinite(x) ? x : null; };
const NUMERIQUES = new Set<Colonne>(["Note Google", "Avis Google", "Score", "Score SEO", "Vitesse mobile", "Vitesse desktop", "Établissements (total)", "Établissements ouverts", "Fiabilité identité"]);

/**
 * Transforme les lignes brutes (la première = les en-têtes) en leads au format de l'appli.
 * Une ligne sans nom d'entreprise est ignorée. Si aucune colonne « Entreprise » n'est reconnue, la première colonne non reconnue en tient lieu.
 */
export function convertirLignes(rows: string[][], source: string): Lecture {
  const nonVides = rows.filter((r) => r.some((x) => x && x.trim()));
  const [entetes = [], ...corps] = nonVides;
  const cols = entetes.map((h) => colonnePour(h ?? ""));
  if (!cols.includes("Entreprise")) { const libre = cols.findIndex((c) => c === null); if (libre !== -1) cols[libre] = "Entreprise"; }
  const reconnues = [...new Set(cols.filter((c): c is Colonne => !!c))];
  const ignorees = entetes.filter((h, i) => h?.trim() && !cols[i]).map((h) => h.trim());
  const lignes: LeadRow[] = [];
  let sansNom = 0;
  for (const r of corps) {
    const d: LeadRow = {};
    cols.forEach((c, i) => {
      const v = (r[i] ?? "").trim();
      if (!c || !v || d[c]) return; // la première colonne remplie l'emporte (ex. « Tel » puis « Portable »)
      d[c] = NUMERIQUES.has(c) ? nombre(v) ?? v : v;
    });
    const nom = typeof d.Entreprise === "string" ? d.Entreprise.trim() : "";
    if (!nom) { sansNom++; continue; }
    if (d["Site web"] && typeof d["Site web"] === "string" && !/^https?:\/\//i.test(d["Site web"]) && /\.[a-z]{2,}/i.test(d["Site web"])) d["Site web"] = `https://${d["Site web"]}`;
    d._source = source;
    d._presence = d["Site web"] ? null : "sans site";
    lignes.push(d);
  }
  return { lignes, reconnues, ignorees, sansNom };
}
