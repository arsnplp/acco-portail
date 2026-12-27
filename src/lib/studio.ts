/**
 * Studio → Créer : génération d'un visuel avec la DA du client (OpenAI).
 * 1. Un « directeur artistique » (modèle texte) transforme la demande + la charte en brief de graphiste (JSON).
 * 2. Le modèle image produit le visuel à partir de ce brief + règles du format + règles anti-cliché IA.
 *    Si le client a joint des photos (5 au plus), le directeur artistique les voit et le visuel est construit à partir d'elles.
 * 3. L'app recadre au format final et colle le vrai logo du client dans la zone laissée libre (l'IA ne dessine jamais le logo).
 */
import sharp from "sharp";
import { prisma } from "@/lib/prisma";
import { featureEnabled, getSecret } from "@/lib/settings";
import { lireCharte, lab, DENSITES, FORMES, MODES, type Charte } from "@/lib/charte";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { modeleDeCreation, retoucheDeCreation } from "@/lib/modeles";

// ─── Formats ────────────────────────────────────────────────

export type FormatStudio = "Publication" | "Flyer" | "Affiche" | "Story";

type DefFormat = { dimensions: string; usage: string; en: string; taille: "1024x1024" | "1024x1536"; final: [number, number]; regles: string };

export const FORMATS_STUDIO: Record<FormatStudio, DefFormat> = {
  Publication: { dimensions: "carré 1080 × 1080", usage: "réseaux sociaux (Instagram, Facebook)", en: "square social media post", taille: "1024x1024", final: [1080, 1080],
    regles: "FORMAT RULES: square Instagram/Facebook post. The headline must stay readable at small size in a feed. Keep all text inside the central 80% of the canvas." },
  Story: { dimensions: "vertical 1080 × 1920", usage: "story Instagram / Facebook", en: "full-screen vertical story (9:16)", taille: "1024x1536", final: [1080, 1920],
    regles: "FORMAT RULES: full-screen vertical story. Keep the top 14% and the bottom 20% free of text (app interface). Text centered or in the upper third. The left and right 8% may be cropped: keep text and key subject away from the side edges." },
  Flyer: { dimensions: "A5 vertical", usage: "impression (flyer A5 recto)", en: "printed A5 flyer, portrait", taille: "1024x1536", final: [1240, 1748],
    regles: "FORMAT RULES: printed A5 flyer, portrait. 5% safety margin on all sides, nothing important near the edges. Subtle paper-like texture on flat color areas, print-ready look." },
  Affiche: { dimensions: "A4 vertical", usage: "impression (affiche A4)", en: "printed A4 poster, portrait", taille: "1024x1536", final: [1654, 2339],
    regles: "FORMAT RULES: printed A4 poster, readable from 3 meters. Very large headline (at least 25% of the height), strong contrast. 5% safety margin on all sides." },
};
export const estFormat = (f: string): f is FormatStudio => f in FORMATS_STUDIO;

// ─── Réglages (Paramètres → Studio) ─────────────────────────

export const STUDIO_DEFAUTS = { quota: 15, modeleTexte: "gpt-5.5", modeleImage: "gpt-image-2", qualite: "high" } as const;

export async function reglagesStudio() {
  const rows = await prisma.setting.findMany({ where: { key: { in: ["studio_quota_mensuel", "studio_modele_texte", "studio_modele_image", "studio_qualite"] } } });
  const get = (k: string) => rows.find((r) => r.key === k)?.value?.trim() || "";
  const quota = Number.parseInt(get("studio_quota_mensuel"), 10);
  const qualite = get("studio_qualite");
  return {
    quota: Number.isFinite(quota) && quota >= 0 ? quota : STUDIO_DEFAUTS.quota,
    modeleTexte: get("studio_modele_texte") || STUDIO_DEFAUTS.modeleTexte,
    modeleImage: get("studio_modele_image") || STUDIO_DEFAUTS.modeleImage,
    qualite: ["low", "medium", "high"].includes(qualite) ? qualite : STUDIO_DEFAUTS.qualite,
  };
}

export const studioIaActif = () => featureEnabled("feature_studio_ia");

/** Générations IA du mois en cours pour ce client (les erreurs et refus ne comptent pas). */
export async function quotaStudio(clientId: string) {
  const { quota } = await reglagesStudio();
  const debut = new Date(); debut.setDate(1); debut.setHours(0, 0, 0, 0);
  const utilise = await prisma.studioCreation.count({ where: { clientId, mode: "IA", statut: { in: ["EN_COURS", "PRETE"] }, createdAt: { gte: debut } } });
  return { quota, utilise, reste: Math.max(0, quota - utilise) };
}

// ─── Prompts ────────────────────────────────────────────────

export type BriefDA = { titre: string; sous_titre: string; composition: string; photo: string; couleurs: { dominante: string; secondaire: string; accent: string }; typo: string; zone_logo: string };
export type ContexteClient = { nom: string; secteur: string; ville: string; charte: Charte };

/** Photo jointe par le client à sa demande (bucket documents). */
export type PhotoJointe = { path: string; nom: string; type: string };
export const MAX_PHOTOS_STUDIO = 5;
/** Lecture tolérante de la colonne `photos` (JSON). */
export function lirePhotos(raw: unknown): PhotoJointe[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((x): x is PhotoJointe => !!x && typeof x.path === "string" && !!x.path).slice(0, MAX_PHOTOS_STUDIO).map((x) => ({ path: x.path, nom: typeof x.nom === "string" ? x.nom : "photo", type: typeof x.type === "string" ? x.type : "image/jpeg" }));
}

const COIN_LOGO = "haut gauche";
const vide = (v: string, defaut = "non précisé") => v.trim() || defaut;

/** `modele` : modèle choisi par le client (image de référence jointe en premier, avant ses photos). */
export function promptDirecteurArtistique(c: ContexteClient, format: FormatStudio, titre: string, idee: string, nbPhotos = 0, modele: { titre: string } | null = null) {
  const f = FORMATS_STUDIO[format];
  const ch = c.charte;
  const couleurs = ch.couleurs.length ? ch.couleurs.map((x) => `${x.nom} ${x.hex}${x.usage ? ` (${x.usage})` : ""}`).join(", ") : "aucune couleur définie";
  const system = `Tu es directeur artistique senior dans une agence de design graphique française. Tu travailles pour des commerces et artisans locaux. Ton travail : transformer la demande d'un client en un brief de création précis, que tu confies ensuite à un illustrateur-photographe (un modèle de génération d'image). Le résultat doit avoir l'air conçu par un graphiste humain talentueux, jamais généré par une IA.

TES RÈGLES
1. Fidélité à la marque : n'utilise que les couleurs de la charte (2 ou 3 au maximum sur un même visuel, dont une dominante). Si la charte est vide, choisis une palette sobre de 2 couleurs cohérente avec l'activité, jamais de dégradé.
2. Un seul message par visuel. Titre de 2 à 6 mots maximum, percutant, en français correct (accents, espaces insécables avant « ! ? : »). Un sous-titre facultatif de 12 mots maximum. Aucune autre phrase. Pas d'emoji, pas de hashtag sur le visuel.
3. Écris les textes toi-même à partir de l'idée du client, dans le ton de la marque. N'invente jamais de prix, de date, de pourcentage, d'adresse ou de numéro qui ne sont pas dans la demande.
4. Composition de graphiste : grille claire, une hiérarchie évidente (titre > image > info), de vraies marges, un point focal unique. Choisis une composition précise parmi : photo pleine page avec bloc de texte en aplat ; split image/couleur ; typographie dominante sur aplat avec petit visuel ; cadrage serré produit sur fond uni.
5. Photo : décris-la comme un vrai photographe (sujet précis lié à l'activité, lieu crédible, lumière naturelle ou de studio, cadrage, focale, imperfections réelles). Des gens ordinaires et crédibles, des produits réels, un lieu qui ressemble à un commerce de ${vide(c.ville, "France")}.
6. Réserve une zone vide, nette et unie pour le logo (coin ${COIN_LOGO}, environ 12 % de la largeur). Ne décris jamais le logo : il sera ajouté ensuite.
7. Si la demande sort de l'activité du client, est trompeuse, illégale, vise une personne réelle ou utilise une marque qui n'est pas la sienne, réponds uniquement {"refus": "<raison courte, en français, adressée au client>"}.

RÉPONDS UNIQUEMENT EN JSON :
{
  "titre": "...",
  "sous_titre": "... ou vide",
  "composition": "description précise de la mise en page, avec les positions (en anglais)",
  "photo": "brief photographe précis (en anglais)",
  "couleurs": { "dominante": "#hex", "secondaire": "#hex", "accent": "#hex ou vide" },
  "typo": "style des titres en mots simples, en anglais (ex. very bold geometric sans-serif)",
  "zone_logo": "top left"
}`;
  const user = `CLIENT
- Enseigne : ${c.nom}
- Activité : ${vide(c.secteur)}
- Ville : ${vide(c.ville)}

IDENTITÉ DE MARQUE (à respecter strictement)
- Couleurs : ${couleurs}
- Police des titres : ${vide(ch.policeTitres)} · Police des textes : ${vide(ch.policeTextes)}
- Univers photo : ${vide(ch.photoTexte)}
- Style : densité ${vide(lab(DENSITES, ch.densite))}, formes ${vide(lab(FORMES, ch.formes))}, mode ${vide(lab(MODES, ch.mode))}
- Esprit de marque : ${vide(ch.espritTexte)} · Adjectifs : ${ch.adjectifs.join(", ") || "non précisé"}
- Ce que les clients doivent ressentir : ${vide(ch.ressenti)}
- Ton : ${vide(ch.ton)} · À privilégier : ${vide(ch.privilegier)} · À éviter : ${vide(ch.eviter)}
- Règles d'usage : ${vide(ch.note, "aucune")}

FORMAT : ${format} (${f.dimensions}, ${f.usage})

DEMANDE DU CLIENT
Titre : ${titre}
Idée : ${idee}${modele ? `

MODÈLE À REPRENDRE (prioritaire sur ta règle 4 de composition)
Le client a choisi dans sa collection le modèle « ${modele.titre} » : c'est la PREMIÈRE image jointe ci-dessous${nbPhotos ? ", avant ses photos" : ""}. Le visuel doit reprendre ce modèle, adapté à sa demande, en restant fidèle au modèle.
- Garde sa mise en page : grille, emplacement et taille du titre, des blocs de texte et de l'image, marges, hiérarchie, équilibre des pleins et des vides.
- Garde son style graphique : aplats, formes, cadres, traitement de la typographie, ambiance et type d'image (photo détourée, pleine page, illustration…).
- Adapte seulement le contenu : les textes (écris ceux de la demande, ne recopie jamais le texte du modèle), le sujet de l'image selon la demande${nbPhotos ? " et les photos du client" : ""}, et les proportions au format ${format}.
- Couleurs : garde celles du modèle si elles sont dans la charte ; sinon, remplace chacune par la couleur de la charte la plus proche.
- Dans "composition", décris précisément (en anglais) la mise en page du modèle à reproduire, élément par élément, avec les positions. Ne propose pas une autre composition.
- Le logo est ajouté ensuite en haut à gauche : si le modèle place un logo ailleurs, laisse cette zone sans logo.` : ""}${nbPhotos ? `

PHOTOS DU CLIENT
Le client a joint ${nbPhotos} photo${nbPhotos > 1 ? "s" : ""} (ci-dessous, ${modele ? "après le modèle, " : ""}dans l'ordre : Photo 1${nbPhotos > 1 ? `, Photo 2${nbPhotos > 2 ? "…" : ""}` : ""}). Ce sont ses vrais produits, son vrai lieu ou sa vraie équipe : le visuel doit être construit avec elles, sans inventer un autre sujet.
- Regarde-les avant de choisir la composition : elle doit mettre en valeur ce qu'elles montrent réellement.
- Dans "photo", indique en anglais quelle photo sert de sujet principal ("Photo 1"…), ce qu'elle montre, et comment l'utiliser (cadrage, détourage ou fond conservé, lumière à harmoniser). Les autres photos peuvent servir d'éléments secondaires ou être laissées de côté si elles n'apportent rien.
- Le sujet doit rester fidèle : même produit, mêmes formes, mêmes couleurs, mêmes détails. Seuls le cadrage, la lumière et le décor autour peuvent être améliorés.
- Si une photo montre une personne, elle reste telle quelle : ne décris jamais un visage différent.` : ""}`;
  return { system, user };
}

const HEX = /^#[0-9a-fA-F]{6}$/;

export function promptImage(b: BriefDA, format: FormatStudio, nbPhotos = 0, avecModele = false) {
  const f = FORMATS_STUDIO[format];
  const cols = [`dominant ${b.couleurs.dominante}`, HEX.test(b.couleurs.secondaire) ? `secondary ${b.couleurs.secondaire}` : "", HEX.test(b.couleurs.accent) ? `accent ${b.couleurs.accent}` : ""].filter(Boolean).join(", ");
  return `Professional graphic design for a local French business, ${f.en}.
Designed by an experienced human graphic designer — editorial, intentional, print-quality.

LAYOUT: ${b.composition}
PHOTOGRAPHY: ${b.photo}${avecModele ? `
REFERENCE TEMPLATE: the FIRST attached image is the design template chosen by the client. Reproduce it faithfully: same layout and grid, same placement and scale of the headline, text blocks and image, same margins, same graphic style (flat color areas, shapes, frames, type treatment) and the same mood. Only adapt the content: the headline and subline below replace the template text, the subject follows the request${nbPhotos ? " and the client photos" : ""}, the proportions fit the ${f.en} format, and colors stay within the palette below. Never copy the template's text, logo, brand mark or watermark.` : ""}${nbPhotos ? `
CLIENT PHOTOS: ${nbPhotos} real photo${nbPhotos > 1 ? "s are" : " is"} attached${avecModele ? " after the template" : ""}, in order (Photo 1${nbPhotos > 1 ? ", Photo 2…" : ""}). Build the design from them: the subject shown must stay the same real product, place or person — same shape, colors, textures and details. Do not replace it with a generated look-alike, do not alter faces. You may recrop, clean the background, extend the scene and harmonize the light so it fits the layout.` : ""}
COLOR PALETTE (use only these, flat solid colors): ${cols}.
TYPOGRAPHY: ${b.typo}. Render this exact French text, spelled exactly, nothing else:
- Headline: "${b.titre}"${b.sous_titre ? `\n- Subline: "${b.sous_titre}"` : ""}
LOGO AREA: leave a clean empty flat area in the top left corner${format === "Story" ? ", just below the top 14%" : ""} (about 12% of the width). Do not draw any logo, brand mark or watermark.

${f.regles}

STRICT STYLE RULES — must not look AI-generated:
- No glossy plastic skin, no airbrushed faces, no uncanny symmetrical smiles, no stock-photo poses.
- No lens flares, no light rays, no bokeh orbs, no glow, no sparkles, no particles, no floating objects.
- No purple/blue neon gradients, no orange-teal cinematic grading, no HDR, no oversaturation.
- No 3D renders, no clay/plastic look, no isometric illustrations, no abstract swirls or blobs.
- No extra text, no fake letters, no gibberish, no lorem ipsum, no captions other than the ones given.
- No busy background: one focal point, generous negative space, aligned on a clear grid.
- Real-world imperfections: natural light, real textures (wood, paper, fabric, flour, metal), real proportions, correct hands.
- Photography looks like a real shoot with a 35–50 mm lens, natural color, slight film grain.`;
}

/** Lecture tolérante de la réponse du directeur artistique. */
export function lireBrief(raw: unknown): BriefDA | { refus: string } {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  if (typeof o.refus === "string" && o.refus.trim()) return { refus: o.refus.trim().slice(0, 300) };
  const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const c = (o.couleurs && typeof o.couleurs === "object" ? o.couleurs : {}) as Record<string, unknown>;
  const titre = s(o.titre, 80);
  if (!titre) throw new Error("brief sans titre");
  return {
    titre, sous_titre: s(o.sous_titre, 140), composition: s(o.composition, 1500), photo: s(o.photo, 1500),
    couleurs: { dominante: HEX.test(s(c.dominante, 7)) ? s(c.dominante, 7) : "#111111", secondaire: s(c.secondaire, 7), accent: s(c.accent, 7) },
    typo: s(o.typo, 200) || "very bold geometric sans-serif", zone_logo: "top left",
  };
}

// ─── OpenAI ─────────────────────────────────────────────────

async function openai(path: string, body: unknown) {
  const key = await getSecret("openai_api_key");
  if (!key) throw new Error("Clé OpenAI absente");
  const res = await fetch(`https://api.openai.com/v1/${path}`, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(240_000) });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new Error(`OpenAI ${res.status} : ${((json.error as { message?: string })?.message ?? "erreur").slice(0, 300)}`);
  return json;
}

/** Appel en formulaire (multipart) : nécessaire pour envoyer des images à modifier. */
async function openaiFormulaire(path: string, form: FormData) {
  const key = await getSecret("openai_api_key");
  if (!key) throw new Error("Clé OpenAI absente");
  const res = await fetch(`https://api.openai.com/v1/${path}`, { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form, signal: AbortSignal.timeout(300_000) });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new Error(`OpenAI ${res.status} : ${((json.error as { message?: string })?.message ?? "erreur").slice(0, 300)}`);
  return json;
}

/** Photos du client prêtes pour l'IA : redressées (orientation du téléphone), 1536 px au plus, en JPEG. Une photo illisible est ignorée. */
export async function preparerPhotos(originaux: (Buffer | null)[]): Promise<Buffer[]> {
  const pretes: Buffer[] = [];
  for (const o of originaux) {
    if (!o) continue;
    try { pretes.push(await sharp(o).rotate().resize({ width: 1536, height: 1536, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer()); } catch { /* format non lu par sharp : on s'en passe */ }
  }
  return pretes;
}

async function briefDirecteurArtistique(c: ContexteClient, format: FormatStudio, titre: string, idee: string, modele: string, photos: Buffer[] = [], gabarit: { titre: string; image: Buffer } | null = null) {
  const { system, user } = promptDirecteurArtistique(c, format, titre, idee, photos.length, gabarit);
  // Avec un modèle ou des photos : le directeur artistique les regarde (entrée image du modèle texte), le modèle en premier.
  const images = gabarit ? [gabarit.image, ...photos] : photos;
  const contenu = images.length ? [{ type: "text", text: user }, ...images.map((ph) => ({ type: "image_url", image_url: { url: `data:image/jpeg;base64,${ph.toString("base64")}` } }))] : user;
  const r = await openai("chat/completions", { model: modele, response_format: { type: "json_object" }, max_completion_tokens: 6000, messages: [{ role: "system", content: system }, { role: "user", content: contenu }] });
  const texte = ((r.choices as { message?: { content?: string } }[])?.[0]?.message?.content ?? "").trim();
  return lireBrief(JSON.parse(texte));
}

async function genererImage(prompt: string, format: FormatStudio, modele: string, qualite: string, photos: Buffer[] = []) {
  let r: Record<string, unknown>;
  if (photos.length) {
    // Avec des photos du client : le visuel est produit à partir d'elles (images/edits, plusieurs images de référence).
    const form = new FormData();
    form.set("model", modele); form.set("prompt", prompt); form.set("size", FORMATS_STUDIO[format].taille); form.set("quality", qualite); form.set("n", "1");
    photos.forEach((ph, i) => form.append("image[]", new Blob([new Uint8Array(ph)], { type: "image/jpeg" }), `photo-${i + 1}.jpg`));
    r = await openaiFormulaire("images/edits", form);
  } else r = await openai("images/generations", { model: modele, prompt, size: FORMATS_STUDIO[format].taille, quality: qualite, n: 1 });
  const b64 = (r.data as { b64_json?: string }[])?.[0]?.b64_json;
  if (!b64) throw new Error("OpenAI n'a pas renvoyé d'image");
  return Buffer.from(b64, "base64");
}

// ─── Image finale : format exact + logo ─────────────────────

async function telecharger(bucket: string, path: string) {
  const { data, error } = await createSupabaseAdmin().storage.from(bucket).download(path);
  if (error || !data) return null;
  return Buffer.from(await data.arrayBuffer());
}

export type Logos = { fonce: Buffer | null; clair: Buffer | null };

/** Une version claire du logo se reconnaît à son nom de fichier (blanc, white, clair, négatif, light). */
export const estLogoClair = (nom: string) => /blanc|white|clair|negati|n[ée]gati|light|inverse/i.test(nom.normalize("NFD").replace(/[\u0300-\u036f]/g, ""));

/** Logos du client : ceux de la charte du site (version normale + version claire s'il y en a une), sinon celui de la fiche client. */
async function logosClient(clientId: string, siteId: string | null): Promise<Logos> {
  if (siteId) {
    // Préférence : PNG ou SVG (fond transparent), puis WebP, puis JPEG.
    const ORDRE = ["image/png", "image/svg+xml", "image/webp", "image/jpeg"];
    const pieces = (await prisma.chartePiece.findMany({ where: { kind: "logo", charte: { siteId }, contentType: { in: ORDRE } }, orderBy: { createdAt: "asc" } }))
      .sort((a, b) => ORDRE.indexOf(a.contentType ?? "") - ORDRE.indexOf(b.contentType ?? ""));
    const normal = pieces.find((p) => !estLogoClair(p.fileName)) ?? null;
    const clair = pieces.find((p) => estLogoClair(p.fileName)) ?? null;
    if (normal || clair) {
      return { fonce: normal ? await telecharger("site-assets", normal.storagePath) : null, clair: clair ? await telecharger("site-assets", clair.storagePath) : null };
    }
  }
  const client = await prisma.client.findUnique({ where: { id: clientId }, select: { logoPath: true } });
  return { fonce: client?.logoPath ? await telecharger("documents", client.logoPath) : null, clair: null };
}

/** Luminance moyenne (0 à 1) d'une zone de l'image. */
async function luminance(img: Buffer, zone: { left: number; top: number; width: number; height: number }) {
  const { channels } = await sharp(img).extract(zone).removeAlpha().stats();
  const [r, g, b] = channels.map((c) => c.mean / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export async function composerFinal(image: Buffer, format: FormatStudio, logos: Logos | null) {
  const [w, h] = FORMATS_STUDIO[format].final;
  const base = await sharp(image).resize(w, h, { fit: "cover", position: "centre" }).toBuffer();
  let img = sharp(base);
  if (logos && (logos.fonce || logos.clair)) {
    const largeur = Math.round(w * 0.12), marge = Math.round(w * 0.05);
    // Story : sous la barre d'interface d'Instagram (14 % du haut).
    const haut = format === "Story" ? Math.round(h * 0.15) : marge;
    // Zone foncée → version claire du logo (si elle existe) ; zone claire → version normale.
    const fond = await luminance(base, { left: marge, top: haut, width: largeur, height: Math.round(h * 0.06) });
    const choisi = (fond < 0.45 ? logos.clair ?? logos.fonce : logos.fonce ?? logos.clair)!;
    const l = await sharp(choisi, { density: 300 }).resize({ width: largeur, height: Math.round(h * 0.1), fit: "inside", withoutEnlargement: false }).png().toBuffer();
    img = sharp(base).composite([{ input: l, top: haut, left: marge }]);
  }
  return img.jpeg({ quality: 92, mozjpeg: true }).toBuffer();
}

// ─── Génération complète (tâche de fond) ────────────────────

const ville = (adresse: string | null) => adresse?.match(/\d{5}\s+([^,\n]+)/)?.[1]?.trim() ?? "";

/** Retouche : consigne pour modifier une image existante sans la refaire (une seule modification, tout le reste identique). */
export function promptRetouche(demande: string, avecLogo = false) {
  return [
    "EDIT THIS IMAGE. It is a finished social-media visual made for a French bakery client. Return the SAME image with ONE change only.",
    `THE CHANGE (written by the client, in French): «${demande}»`,
    "Apply exactly this change and nothing else. Keep everything that is not concerned by the change strictly identical: layout and composition, framing, colors and background, typography and every text (same words, same spelling, same accents, same position, same size), photos, products, lighting, textures, margins.",
    "If the change asks for new or different text, write it in French with correct spelling and accents, in the same typeface and style as the existing texts.",
    avecLogo
      ? "The round logo badge in the top-left corner must stay exactly where it is, unchanged; never redraw, move or add a logo."
      : "The top-left corner is reserved for the brand logo, which is added afterwards: keep that area as it is, and never draw or add any logo.",
    "Do not add watermarks, borders, extra text or extra elements that were not asked for.",
  ].join("\n");
}

/** Génère une retouche : repart de l'image source (version sans logo si elle existe), applique la modification, remet le logo. */
async function genererRetouche(cr: { id: string; clientId: string; siteId: string | null; format: FormatStudio }, retouche: { source: string; demande: string }) {
  const r = await reglagesStudio();
  const brut = await telecharger("documents", retouche.source.replace(/\.jpg$/, "-brut.jpg"));
  const [image] = await preparerPhotos([brut ?? (await telecharger("documents", retouche.source))]);
  if (!image) throw new Error("Image d'origine introuvable");
  const brute = await genererImage(promptRetouche(retouche.demande, !brut), cr.format, r.modeleImage, r.qualite, [image]);
  return { brute, finale: await composerFinal(brute, cr.format, await logosClient(cr.clientId, cr.siteId)) };
}

async function enregistrerImages(cr: { id: string; clientId: string }, brute: Buffer, finale: Buffer) {
  const path = `studio/${cr.clientId}/${cr.id}.jpg`;
  const bucket = createSupabaseAdmin().storage.from("documents");
  const { error } = await bucket.upload(path, finale, { contentType: "image/jpeg", upsert: true });
  if (error) throw new Error(error.message);
  // Version sans logo, gardée pour les retouches (on retouche l'image brute puis on remet le logo une seule fois).
  await bucket.upload(path.replace(/\.jpg$/, "-brut.jpg"), await sharp(brute).jpeg({ quality: 90 }).toBuffer(), { contentType: "image/jpeg", upsert: true }).catch(() => null);
  return path;
}

export async function genererCreation(creationId: string) {
  const cr = await prisma.studioCreation.findUniqueOrThrow({ where: { id: creationId }, include: { client: { select: { id: true, name: true, secteur: true, address: true } } } });
  if (!estFormat(cr.format)) throw new Error("format inconnu");
  try {
    const retouche = await retoucheDeCreation(cr.id);
    if (retouche) {
      const { brute, finale } = await genererRetouche({ ...cr, format: cr.format }, retouche);
      const path = await enregistrerImages(cr, brute, finale);
      await prisma.studioCreation.update({ where: { id: cr.id }, data: { statut: "PRETE", imagePath: path, erreur: null } });
      return;
    }
    const r = await reglagesStudio();
    const charte = cr.siteId ? lireCharte((await prisma.charte.findFirst({ where: { siteId: cr.siteId, publieeAt: { not: null } }, select: { contenu: true } }))?.contenu) : lireCharte(null);
    const photos = await preparerPhotos(await Promise.all(lirePhotos(cr.photos).map((ph) => telecharger("documents", ph.path))));
    // Modèle choisi par le client : image de référence, toujours en première position.
    const modele = await modeleDeCreation(cr.id);
    const imageModele = modele ? (await preparerPhotos([await telecharger("documents", modele.path)]))[0] ?? null : null;
    const gabarit = modele && imageModele ? { titre: modele.titre, image: imageModele } : null;
    const brief = await briefDirecteurArtistique({ nom: cr.client.name, secteur: cr.client.secteur ?? "", ville: ville(cr.client.address), charte }, cr.format, cr.titre, cr.idee, r.modeleTexte, photos, gabarit);
    if ("refus" in brief) {
      await prisma.studioCreation.update({ where: { id: cr.id }, data: { statut: "REFUSEE", erreur: brief.refus, brief } });
      return;
    }
    await prisma.studioCreation.update({ where: { id: cr.id }, data: { brief } });
    const brute = await genererImage(promptImage(brief, cr.format, photos.length, !!gabarit), cr.format, r.modeleImage, r.qualite, gabarit ? [gabarit.image, ...photos] : photos);
    const finale = await composerFinal(brute, cr.format, await logosClient(cr.clientId, cr.siteId));
    const path = await enregistrerImages(cr, brute, finale);
    await prisma.studioCreation.update({ where: { id: cr.id }, data: { statut: "PRETE", imagePath: path, erreur: null } });
  } catch (e) {
    console.warn("[studio] génération impossible :", (e as Error).message);
    await prisma.studioCreation.update({ where: { id: cr.id }, data: { statut: "ERREUR", erreur: (e as Error).message.slice(0, 500) } });
  }
}

/** Création restée « en cours » trop longtemps (serveur redémarré pendant la génération) : passée en erreur. */
export async function nettoyerBloquees(clientId: string) {
  await prisma.studioCreation.updateMany({ where: { clientId, mode: "IA", statut: "EN_COURS", updatedAt: { lt: new Date(Date.now() - 10 * 60_000) } }, data: { statut: "ERREUR", erreur: "Génération interrompue, relancez-la." } });
}
