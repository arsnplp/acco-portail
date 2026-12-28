"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireCoffre } from "@/lib/auth";
import { generateLeadList } from "@/lib/leads/generate";
import type { Prisma } from "@prisma/client";
import type { LeadRow } from "@/lib/leads/colonnes";
import { convertirLignes, lireCsv, lireXlsx, MAX_LIGNES } from "@/lib/leads/import";
import { formatTel, hostOf, nettoyerNom, normName, normPhone, parisDay, parisMidnight } from "@/lib/crm";

export type LeadState = { error?: string; ok?: string; id?: string };

function refresh(id?: string) {
  revalidatePath("/crm/leads");
  if (id) revalidatePath(`/crm/leads/${id}`);
}

/** Lance la génération d'une liste (elle tourne en arrière-plan, 2 à 5 minutes). */
export async function createLeadList(_prev: LeadState, f: FormData): Promise<LeadState> {
  const me = await requireCoffre();
  const demande = Math.round(Number(f.get("nombre")));
  const secteur = String(f.get("secteur") ?? "").trim();
  const region = String(f.get("region") ?? "").trim();
  if (!Number.isFinite(demande) || demande < 1 || demande > 50) return { error: "Choisissez un nombre de leads entre 1 et 50." };
  if (secteur.length < 3) return { error: "Indiquez le secteur d’activité (ex. esthéticienne, auto-école)." };
  if (region.length < 3) return { error: "Indiquez la région ou les villes (ex. Aix-en-Provence et Marseille)." };
  const wanted = String(f.get("commercialId") ?? "");
  const commercialId = me.role === "ADMIN" ? wanted || null : wanted === me.id ? me.id : null;
  const enCours = await prisma.leadListe.count({ where: { statut: "GENERATION", createdAt: { gte: new Date(Date.now() - 20 * 60_000) } } });
  if (enCours >= 3) return { error: "Trois listes sont déjà en cours de génération. Attendez qu’une se termine." };
  const filtreSite = ["SANS", "AVEC"].includes(String(f.get("site"))) ? String(f.get("site")) : null;
  const mobileSeul = f.get("mobile") === "on";
  const liste = await prisma.leadListe.create({ data: { secteur, region, demande, commercialId, auteurId: me.id, mobileSeul, filtreSite } });
  after(() => generateLeadList(liste.id));
  refresh();
  return { ok: `Génération lancée : ${demande} lead${demande > 1 ? "s" : ""} ${secteur} · ${region}. Comptez 2 à 5 minutes, la liste apparaît dans le coffre.` };
}

/** Importe une liste à soi (Excel ou CSV) dans le coffre : prête tout de suite, sans recherche ni coût. */
export async function importLeadList(_prev: LeadState, f: FormData): Promise<LeadState> {
  const me = await requireCoffre();
  const fichier = f.get("fichier");
  const secteur = String(f.get("nom") ?? "").trim().slice(0, 80);
  const region = String(f.get("region") ?? "").trim().slice(0, 120);
  if (!(fichier instanceof File) || fichier.size === 0) return { error: "Choisissez le fichier de votre liste (Excel ou CSV)." };
  if (fichier.size > 10 * 1024 * 1024) return { error: "Fichier trop lourd (10 Mo au maximum)." };
  if (secteur.length < 2) return { error: "Donnez un nom à la liste (ex. « Coiffeurs salon de Lyon »)." };
  const ext = fichier.name.toLowerCase().split(".").pop();
  if (!["xlsx", "csv", "txt"].includes(ext ?? "")) return { error: "Format non pris en charge : enregistrez votre fichier en Excel (.xlsx) ou en CSV." };

  let rows: string[][];
  try { rows = ext === "xlsx" ? await lireXlsx(await fichier.arrayBuffer()) : lireCsv(new TextDecoder("utf-8").decode(await fichier.arrayBuffer())); }
  catch { return { error: "Impossible de lire ce fichier. Vérifiez qu’il s’ouvre bien dans Excel, puis réessayez." }; }
  const { lignes, reconnues, sansNom } = convertirLignes(rows, `Import (${fichier.name})`);
  if (!lignes.length) return { error: "Aucune entreprise trouvée : la première ligne doit contenir les titres des colonnes (Entreprise, Téléphone, Ville…)." };
  if (lignes.length > MAX_LIGNES) return { error: `Liste trop longue (${lignes.length} lignes) : ${MAX_LIGNES} au maximum par import, découpez le fichier.` };

  // Doublons : déjà dans le CRM, le portail ou le coffre, ou deux fois dans le fichier.
  const ecarter = f.get("doublons") === "on";
  const [prospects, contacts, clients, leads] = ecarter ? await Promise.all([
    prisma.prospect.findMany({ select: { societe: true, telephone: true, siteWeb: true, siren: true } }),
    prisma.prospectContact.findMany({ where: { telephone: { not: null } }, select: { telephone: true } }),
    prisma.client.findMany({ select: { name: true, phone: true } }),
    prisma.lead.findMany({ select: { entreprise: true, telephone: true, siteWeb: true, siren: true } }),
  ]) : [[], [], [], []];
  const phones = new Set([...prospects.map((p) => p.telephone), ...contacts.map((c) => c.telephone), ...clients.map((c) => c.phone), ...leads.map((l) => l.telephone)].map(normPhone).filter(Boolean));
  const hosts = new Set([...prospects.map((p) => hostOf(p.siteWeb)), ...leads.map((l) => hostOf(l.siteWeb))].filter(Boolean));
  const sirens = new Set([...prospects.map((p) => p.siren), ...leads.map((l) => l.siren)].filter(Boolean));
  const noms = new Set([...prospects.map((p) => p.societe), ...clients.map((c) => c.name), ...leads.map((l) => l.entreprise)].map(normName));
  const vus = new Set<string>();
  const garde: LeadRow[] = [];
  let ecartes = 0;
  for (const d of lignes) {
    const nom = normName(String(d.Entreprise)), tel = normPhone(d["Téléphone"] as string), h = hostOf(d["Site web"] as string), siren = (d.SIREN as string) ?? null;
    const cleFichier = `${nom}|${tel ?? normName(String(d.Ville ?? d.Adresse ?? ""))}`;
    if (vus.has(cleFichier) || (ecarter && ((tel && phones.has(tel)) || (h && hosts.has(h)) || (siren && sirens.has(siren)) || (!tel && noms.has(nom))))) { ecartes++; continue; }
    vus.add(cleFichier);
    garde.push(d);
  }
  if (!garde.length) return { error: `Les ${lignes.length} entreprises du fichier sont déjà dans le CRM, le portail ou le coffre : rien à importer.` };

  const sansTel = garde.filter((d) => !normPhone(d["Téléphone"] as string)).length;
  const wanted = String(f.get("commercialId") ?? "");
  const commercialId = me.role === "ADMIN" ? wanted || null : wanted === me.id ? me.id : null;
  const message = `Importée (${fichier.name}) : ${garde.length} lead${garde.length > 1 ? "s" : ""}${ecartes ? `, ${ecartes} doublon${ecartes > 1 ? "s" : ""} écarté${ecartes > 1 ? "s" : ""}` : ""}${sansTel ? `, dont ${sansTel} sans téléphone (non envoyable${sansTel > 1 ? "s" : ""} dans le CRM)` : ""}.`;
  const liste = await prisma.leadListe.create({
    data: {
      secteur, region, demande: garde.length, obtenus: garde.length, ecartes, statut: "PRETE", message, commercialId, auteurId: me.id,
      leads: { create: garde.map((d) => ({ entreprise: String(d.Entreprise).slice(0, 200), telephone: (d["Téléphone"] as string) ?? null, siteWeb: (d["Site web"] as string) ?? null, siren: (d.SIREN as string) ?? null, ville: (d.Ville as string) ?? null, score: typeof d.Score === "number" ? Math.round(d.Score) : null, donnees: d as Prisma.InputJsonValue })) },
    },
  });
  refresh(liste.id);
  const nonLues = sansNom ? ` ${sansNom} ligne${sansNom > 1 ? "s" : ""} sans nom d’entreprise ignorée${sansNom > 1 ? "s" : ""}.` : "";
  return { ok: `${message.replace(/^Importée \([^)]*\) : /, "Liste importée : ")}${nonLues} Colonnes reconnues : ${reconnues.join(", ")}.`, id: liste.id };
}

export async function retryLeadList(id: string) {
  await requireCoffre();
  const l = await prisma.leadListe.update({ where: { id }, data: { statut: "GENERATION", erreur: null, message: null } });
  after(() => generateLeadList(l.id));
  refresh(id);
}

export async function assignLeadList(id: string, commercialId: string | null) {
  const me = await requireCoffre();
  if (me.role !== "ADMIN" && commercialId && commercialId !== me.id) return;
  await prisma.leadListe.update({ where: { id }, data: { commercialId: commercialId || null } });
  refresh(id);
}

export async function deleteLead(id: string) {
  await requireCoffre();
  const l = await prisma.lead.findUnique({ where: { id } });
  if (!l || l.prospectId) return;
  await prisma.$transaction([prisma.lead.delete({ where: { id } }), prisma.leadListe.update({ where: { id: l.listeId }, data: { obtenus: { decrement: 1 } } })]);
  refresh(l.listeId);
}

export async function deleteLeadList(id: string) {
  const me = await requireCoffre();
  const l = await prisma.leadListe.findUnique({ where: { id }, include: { _count: { select: { leads: { where: { prospectId: { not: null } } } } } } });
  if (!l || (me.role !== "ADMIN" && l.auteurId !== me.id)) return;
  await prisma.leadListe.delete({ where: { id } }); // les prospects déjà créés restent dans le CRM
  refresh();
}

/** « VENTRE (MONTEIRO) Laetitia » → nom VENTRE, prénom Laetitia. */
function splitDirigeant(s: string | null) {
  if (!s) return null;
  const clean = s.replace(/\([^)]*\)/g, " ").split("/")[0].replace(/\s+/g, " ").trim();
  const words = clean.split(" ");
  const nom = words.filter((w) => w.length > 1 && w === w.toUpperCase()).join(" ");
  const prenom = words.filter((w) => w !== w.toUpperCase())[0] ?? null;
  return nom || prenom ? { nom: nettoyerNom(nom || null), prenom: nettoyerNom(prenom) } : null;
}

/** Envoie les leads de la liste dans « À contacter » (en sautant ceux déjà présents dans le CRM). */
export async function sendListToProspects(id: string): Promise<LeadState> {
  const me = await requireCoffre();
  const liste = await prisma.leadListe.findUnique({ where: { id }, include: { leads: { where: { prospectId: null } } } });
  if (!liste) return { error: "Liste introuvable." };
  if (liste.statut === "GENERATION") return { error: "La liste est encore en cours de génération." };

  const existants = await prisma.prospect.findMany({ select: { id: true, societe: true, telephone: true, siren: true, siteWeb: true } });
  const phones = new Set(existants.map((p) => normPhone(p.telephone)).filter(Boolean));
  const sirens = new Set(existants.map((p) => p.siren).filter(Boolean));
  const hosts = new Set(existants.map((p) => hostOf(p.siteWeb)).filter(Boolean));
  const noms = new Set(existants.map((p) => normName(p.societe)));
  const cible = liste.secteur.charAt(0).toUpperCase() + liste.secteur.slice(1).toLowerCase();
  const cibleRow = (await prisma.cible.findMany()).find((c) => normName(c.nom) === normName(cible)) ?? (await prisma.cible.create({ data: { nom: cible } }));
  const relanceAt = parisMidnight(parisDay());

  let crees = 0, sautes = 0;
  for (const lead of liste.leads) {
    const d = lead.donnees as LeadRow;
    const tel = normPhone(lead.telephone);
    if (!tel) { sautes++; continue; } // sans numéro : inutilisable en prospection téléphonique
    if ((tel && phones.has(tel)) || (lead.siren && sirens.has(lead.siren)) || (hostOf(lead.siteWeb) && hosts.has(hostOf(lead.siteWeb))) || noms.has(normName(lead.entreprise))) { sautes++; continue; }
    const dir = splitDirigeant((d.Dirigeant as string) ?? null);
    const resume = [
      String(d._source ?? "").startsWith("Import") ? `Lead importé (${[liste.secteur, liste.region].filter(Boolean).join(" · ")})${d.Score != null ? ` : score ${d.Score}` : ""}` : `Lead généré (${liste.secteur} · ${liste.region}) : score ${d.Score ?? "?"}`,
      d["Note Google"] ? `note Google ${d["Note Google"]} (${d["Avis Google"] ?? 0} avis)` : null,
      d["Faiblesses SEO"] ? `à noter : ${d["Faiblesses SEO"]}` : null,
      d._source ? `source : ${d._source}` : null,
    ].filter(Boolean).join(" · ");
    const p = await prisma.prospect.create({
      data: {
        societe: lead.entreprise, telephone: formatTel(lead.telephone), siteWeb: lead.siteWeb, siren: lead.siren, siret: (d.SIRET as string) ?? null,
        dirigeant: (d.Dirigeant as string) ?? null, adresse: (d.Adresse as string) ?? lead.ville, cibleId: cibleRow.id, source: "COLD_CALL",
        statut: "A_CONTACTER", commercialId: liste.commercialId, relanceAt,
        contacts: dir ? { create: { prenom: dir.prenom, nom: dir.nom, fonction: (d["Rôle"] as string) ?? null, telephone: formatTel(lead.telephone), email: (d.Email as string) ?? null, principal: true } } : undefined,
        echanges: { create: { type: "NOTE", notes: resume, auteurId: me.id, origine: "lead" } },
      },
    });
    await prisma.lead.update({ where: { id: lead.id }, data: { prospectId: p.id } });
    if (tel) phones.add(tel);
    noms.add(normName(lead.entreprise));
    crees++;
  }
  await prisma.leadListe.update({ where: { id }, data: { statut: "UTILISEE", utiliseeAt: new Date() } });
  refresh(id);
  revalidatePath("/crm/pipeline");
  return { ok: `${crees} lead${crees > 1 ? "s" : ""} ajouté${crees > 1 ? "s" : ""} dans « À contacter »${sautes ? `, ${sautes} ignoré${sautes > 1 ? "s" : ""} (déjà dans le CRM ou sans numéro)` : ""}.` };
}
