import { featureEnabled, getSecret } from "@/lib/settings";

/** Vérifie le jeton Cloudflare Turnstile. Fonction désactivée ou sans clé : on accepte. */
export async function verifyTurnstile(token: string | null, ip?: string | null) {
  if (!(await featureEnabled("feature_turnstile"))) return { ok: true as const, skipped: true as const };
  const secret = (await getSecret("turnstile_secret_key"))!;
  if (!token) return { ok: false as const, reason: "captcha manquant" };
  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
    const json = (await res.json()) as { success: boolean };
    return json.success ? { ok: true as const, skipped: false as const } : { ok: false as const, reason: "captcha refusé" };
  } catch {
    return { ok: false as const, reason: "captcha indisponible" };
  }
}

/** Anti-rafale en mémoire : max N envois par clé sur une fenêtre glissante. */
const hits = new Map<string, number[]>();
export function rateLimit(key: string, max = 5, windowMs = 10 * 60_000) {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (v.every((t) => now - t > windowMs)) hits.delete(k);
  return list.length <= max;
}

export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

// ─────────────────────────────────────────────────────────────
// Lecture souple d'un formulaire quelconque
// ─────────────────────────────────────────────────────────────

/** Clé comparable : minuscules, sans accents ni ponctuation (« Votre_Téléphone » → « votretelephone »). */
export const cleChamp = (k: string) => k.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

const ALIAS = {
  name: ["name", "nom", "fullname", "nomcomplet", "nomprenom", "prenomnom", "votrenom", "yourname", "contactname", "nometprenom", "prenometnom", "identite"],
  prenom: ["prenom", "firstname", "votreprenom", "givenname", "fname"],
  nomFamille: ["lastname", "nomdefamille", "familyname", "surname", "lname"],
  email: ["email", "mail", "emailaddress", "adresseemail", "adressemail", "courriel", "votreemail", "votremail", "youremail", "replyto"],
  phone: ["phone", "tel", "telephone", "tlphone", "mobile", "portable", "numero", "numerodetelephone", "phonenumber", "gsm", "votretelephone", "yourphone", "cellulaire"],
  message: ["message", "msg", "messages", "votremessage", "yourmessage", "commentaire", "commentaires", "comment", "comments", "description", "details", "detail", "precisions", "contenu", "texte", "text", "body", "remarque", "remarques", "besoin", "votrebesoin", "demande", "votredemande", "question", "projet", "votreprojet", "informations"],
  type: ["type", "formulaire", "form", "formname", "formtype", "typedemande", "typededemande", "objet", "sujet", "subject", "motif", "subjectline"],
  pageUrl: ["pageurl", "page", "url", "source", "provenance", "referrer", "referer"],
} as const;

/** Champs techniques jamais affichés (anti-spam, jetons, boutons, redirections des services de formulaires). */
const TECHNIQUES = new Set(["website", "cfturnstileresponse", "grecaptcharesponse", "hcaptcharesponse", "recaptcha", "token", "csrf", "csrftoken", "authenticitytoken", "nonce", "submit", "envoyer", "send", "action", "redirect", "next", "subjectprefix", "honeypot", "botfield", "gotcha", "consent", "rgpd", "accepte", "acceptecgu", "privacy", "formid", "wpcf7", "wpcf7version", "wpcf7locale", "wpcf7unittag", "wpcf7containerpost", "wpcf7postsessionhash"]);

const PIEGES = ["website", "honeypot", "botfield", "gotcha"];
const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RE_TEL = /^\+?[\d\s().-]{8,20}$/;

/** « date_souhaitee » / « dateSouhaitee » → « Date souhaitee » */
export const libelleChamp = (k: string) => {
  const t = k.replace(/^_+|\[\]$/g, "").replace(/([a-z])([A-Z])/g, (_, a: string, b: string) => `${a} ${b.toLowerCase()}`).replace(/[_\-.]+/g, " ").trim();
  return t ? t[0].toUpperCase() + t.slice(1) : k;
};

export type FormulaireLu = { name: string; email: string | null; phone: string | null; type: string | null; message: string; pageUrl: string | null; champs: { label: string; valeur: string }[]; piege: boolean; turnstile: string | null; redirection: string | null };

/**
 * Lit n'importe quel formulaire : reconnaît nom, email, téléphone, message et type quel que soit le nom des champs
 * (nom/prenom, tel, courriel, commentaire…), et garde tous les autres champs (date, adresse, prestation…) tels quels.
 * Entrée : paires [clé, valeur] dans l'ordre du formulaire (une clé peut revenir : cases à cocher).
 */
export function lireFormulaire(paires: [string, unknown][]): FormulaireLu {
  const vus = new Map<string, { cle: string; valeurs: string[] }>();
  for (const [cle, v] of paires.slice(0, 200)) {
    if (v == null || (typeof v === "object" && !Array.isArray(v) && typeof (v as Blob).arrayBuffer === "function")) continue; // fichiers ignorés
    const valeurs = (Array.isArray(v) ? v : [v]).map((x) => (typeof x === "object" ? JSON.stringify(x) : String(x)).trim().slice(0, 5000));
    const k = cle.slice(0, 80);
    const e = vus.get(k) ?? { cle: k, valeurs: [] };
    e.valeurs.push(...valeurs);
    vus.set(k, e);
  }
  const entrees = [...vus.values()].map((e) => ({ cle: e.cle, n: cleChamp(e.cle), valeur: e.valeurs.filter(Boolean).join(", ") }));
  const pris = new Set<string>();
  const prendre = (alias: readonly string[]) => {
    for (const a of alias) { const e = entrees.find((x) => x.n === a && !pris.has(x.cle) && x.valeur); if (e) { pris.add(e.cle); return e.valeur; } }
    return null;
  };
  const piege = entrees.some((e) => PIEGES.includes(e.n) && e.valeur !== "");
  const turnstile = entrees.find((e) => e.n === "cfturnstileresponse")?.valeur || null;
  const redirection = entrees.find((e) => ["redirect", "next", "redirection", "redirecturl"].includes(e.n))?.valeur || null;

  const prenom = prendre(ALIAS.prenom), nomFamille = prendre(ALIAS.nomFamille);
  let name = prendre(ALIAS.name);
  if (name && prenom && !name.toLowerCase().includes(prenom.toLowerCase())) name = `${prenom} ${name}`;
  name ??= [prenom, nomFamille].filter(Boolean).join(" ") || null;
  let email = prendre(ALIAS.email);
  let phone = prendre(ALIAS.phone);
  const message = prendre(ALIAS.message) ?? "";
  const type = prendre(ALIAS.type);
  const pageUrl = prendre(ALIAS.pageUrl);

  const reste = entrees.filter((e) => !pris.has(e.cle) && !TECHNIQUES.has(e.n) && !e.cle.startsWith("_") && !e.n.startsWith("wpcf7") && e.valeur !== "");
  // Champs aux noms inconnus : on repère quand même un email ou un téléphone à leur contenu.
  if (!email) { const e = reste.find((x) => RE_EMAIL.test(x.valeur)); if (e) { email = e.valeur; pris.add(e.cle); } }
  if (!phone) { const e = reste.find((x) => !pris.has(x.cle) && RE_TEL.test(x.valeur) && x.valeur.replace(/\D/g, "").length >= 9); if (e) { phone = e.valeur; pris.add(e.cle); } }
  const champs = reste.filter((e) => !pris.has(e.cle)).slice(0, 50).map((e) => ({ label: libelleChamp(e.cle).slice(0, 80), valeur: e.valeur }));

  return { name: (name || email || phone || "Visiteur du site").slice(0, 120), email: email && RE_EMAIL.test(email) ? email.slice(0, 200) : null, phone: phone?.slice(0, 40) ?? null, type: type?.slice(0, 60) ?? null, message: message.slice(0, 5000), pageUrl: pageUrl?.slice(0, 500) ?? null, champs, piege, turnstile, redirection: redirection?.slice(0, 500) ?? null };
}

/** Un formulaire sans rien d'exploitable (ni contact, ni message, ni autre champ) est refusé. */
export const formulaireVide = (f: FormulaireLu) => !f.email && !f.phone && !f.message && f.champs.length === 0 && f.name === "Visiteur du site";

/** Résumé court pour les notifications : le message, sinon les premiers champs. */
export const resumeFormulaire = (f: { message: string; champs: { label: string; valeur: string }[] }, max = 120) =>
  (f.message || f.champs.map((c) => `${c.label} : ${c.valeur}`).join(" · ")).slice(0, max);
