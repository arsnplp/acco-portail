/**
 * Mails d'étape envoyés aux clients, d'après les gabarits préparés par Bilel (déc. 2026).
 * Les sept gabarits partagent la même coque (visuel en tête, texte, pied noir) : seuls le visuel, le texte et le bouton changent.
 * Tableaux et styles en ligne uniquement, comme les gabarits d'origine. Différence voulue : le bloc central est fluide (100 %, 600 px au plus)
 * au lieu d'une largeur fixe de 600 px corrigée par une media query, que l'app Gmail ignore sur certains téléphones (mail trop large, texte minuscule). Aucun accès à la base ici : tout est testable.
 */
const APP = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
/** Dossier des images des gabarits. Par défaut celles du gabarit d'origine ; pour les héberger soi-même, déposer les fichiers (mêmes noms) et renseigner EMAIL_IMAGES_URL. */
const IMG = (process.env.EMAIL_IMAGES_URL ?? "https://rlccb9rwiznmtayvgbysqlqosyimerlqev1nlxn9-lc.canva-cdn.email").replace(/\/+$/, "");
/** Lien « Laisser un avis » du gabarit, utilisé tant que Paramètres → Agence n'en donne pas un autre. */
export const LIEN_AVIS_DEFAUT = "https://g.page/r/CdnNUtVaUvqxEAE/review";

export type VarsMail = {
  prenom?: string | null; // prénom du destinataire
  conseiller?: string | null; // prénom du conseiller (référent du client)
  lien?: string | null; // cible du bouton
  version?: number; // maquette : V1, V2…
  note?: string | null; // petite précision sous le bouton (lien de connexion valable 1 h…)
  identifiants?: { email: string; motDePasse: string } | null; // espace client : accès créé avec un mot de passe défini par l'équipe
  rdv?: { date: string; heure: string; lieu: string; objet: string };
};

type Bloc =
  | { t: "p"; texte: string }
  | { t: "puces"; items: string[] }
  | { t: "infos"; lignes: Array<[string, string]> }
  | { t: "bouton"; label: string; href: string; couleur: string; hauteur?: number }
  | { t: "note"; texte: string };

type Gabarit = { label: string; quand: string; sujet: string; visuel: string; defautAuto: boolean; blocs: (v: VarsMail) => Bloc[]; fin: string };

const p = (texte: string): Bloc => ({ t: "p", texte });

/**
 * Les sept mails. `defautAuto` : ce qui part déjà tout seul aujourd'hui reste automatique ; les nouveaux envois attendent un clic
 * tant qu'ils ne sont pas activés dans Paramètres. « Espace client » n'a pas d'interrupteur : il part quand on crée l'accès.
 */
export const MAILS_ETAPE = {
  bienvenue: {
    label: "Bienvenue", quand: "À la signature du premier contrat d’un client", sujet: "Bienvenue chez ACCO", visuel: "e05c8e031dd0e441079564a59aaa175c.jpg", defautAuto: false, fin: "À très bientôt,",
    blocs: (v) => [
      p("Merci pour votre confiance !"),
      p("Nous sommes ravis de vous accompagner dans le développement de votre entreprise et de contribuer à votre visibilité."),
      p("Désormais, toute une équipe est à vos côtés pour vous conseiller, vous accompagner et faire avancer vos projets."),
      p(v.conseiller ? `Votre conseiller, ${v.conseiller}, restera votre interlocuteur privilégié tout au long de notre collaboration.` : "Votre conseiller restera votre interlocuteur privilégié tout au long de notre collaboration."),
      p("Nous avons hâte de commencer cette aventure à vos côtés."),
    ],
  },
  espace_client: {
    label: "Espace client", quand: "Quand vous créez l’accès d’un contact et lui envoyez son lien de connexion", sujet: "Votre espace client ACCO est disponible", visuel: "f5a06722d17ef9c807a02e4ba0b18326.jpg", defautAuto: true, fin: "À très bientôt,",
    blocs: (v) => [
      p("Votre espace client ACCO est désormais disponible !"),
      p("Pensé pour vous simplifier le quotidien, il vous permet de retrouver toutes vos informations au même endroit :"),
      { t: "puces", items: ["Suivre votre projet et votre visibilité en ligne.", "Retrouver vos prestations, contrats et documents.", "Échanger avec notre équipe et demander un rendez-vous.", "Découvrir nos conseils et les solutions pour développer votre activité."] },
      p("Nous vous invitons à découvrir votre espace dès maintenant."),
      ...(v.identifiants ? [p("Voici vos identifiants de connexion :"), { t: "infos", lignes: [["Adresse e-mail", v.identifiants.email], ["Mot de passe provisoire", v.identifiants.motDePasse]] } as Bloc] : []),
      { t: "bouton", label: "Accéder à mon espace ↗\uFE0E", href: v.lien || APP, couleur: "#eab308", hauteur: 9 },
      ...(v.note ? [{ t: "note", texte: v.note } as Bloc] : []),
      p("Notre équipe reste à votre disposition pour vous accompagner dans sa prise en main."),
    ],
  },
  maquette: {
    label: "Maquette prête", quand: "Quand le dernier validateur interne (Bilel ou Arsène) confirme l’envoi dans la fenêtre qui s’ouvre, ou au clic « Envoyer maquette » sur la fiche du site", sujet: "La première version de votre site est prête", visuel: "571cc2033e3a117da82ad86143f2530c.jpg", defautAuto: true, fin: "À très bientôt,",
    blocs: (v) => [
      p(`Nous avons le plaisir de vous annoncer que ${(v.version ?? 1) > 1 ? "la nouvelle version" : "la première version"} de votre site internet est prête !`),
      p("Notre équipe a travaillé sur sa conception en tenant compte de votre identité, de votre activité et des objectifs définis ensemble."),
      p("Nous vous invitons à découvrir votre maquette dès maintenant."),
      { t: "bouton", label: "Découvrir ma maquette ↗\uFE0E", href: v.lien || APP, couleur: "#ef4444" },
      p("Lors de votre prochain rendez-vous, votre conseiller vous présentera notre travail, recueillera vos impressions et fera le point avec vous sur les éventuels ajustements à apporter."),
      p("Nous avons hâte de connaître votre avis !"),
    ],
  },
  site_pret: {
    label: "Site en ligne", quand: "Quand un site passe « En ligne ». Depuis la zone Livré du tableau Production, une fenêtre demande s’il faut l’envoyer ; l’interrupteur ne joue que pour un passage en ligne depuis la fiche du site", sujet: "Votre site internet est en ligne", visuel: "15d4ae96a484a233cbb3e7f6cfe33680.jpg", defautAuto: false, fin: "À très bientôt,",
    blocs: (v) => [
      p("Ça y est, votre site internet est officiellement en ligne !"),
      p("Votre entreprise dispose désormais d'une vitrine digitale à la hauteur de votre savoir-faire, pensée pour valoriser votre activité et renforcer votre visibilité."),
      { t: "bouton", label: "Découvrir mon site internet ↗\uFE0E", href: v.lien || APP, couleur: "#22c55e" },
      p("Cette mise en ligne marque une nouvelle étape dans le développement de votre entreprise, mais notre travail ne s'arrête pas là."),
      p("Notre équipe reste à vos côtés pour assurer le suivi de votre site, le faire évoluer et vous accompagner dans vos prochains projets."),
      p("Merci de nous avoir fait confiance pour cette belle réalisation."),
    ],
  },
  modif_finie: {
    label: "Modification terminée", quand: "Quand une demande de modification passe en « Terminée »", sujet: "Vos modifications sont en ligne", visuel: "b215f22d1185e43fc9a029ebfea13ecb.jpg", defautAuto: true, fin: "À très bientôt,",
    blocs: (v) => [
      p("Nous vous confirmons que les modifications demandées sur votre site internet ont été réalisées par notre équipe."),
      p("Vous pouvez dès maintenant découvrir le résultat et retrouver le détail de notre intervention dans votre espace client ACCO."),
      { t: "bouton", label: "Consulter ma demande →", href: v.lien || APP, couleur: "#eab308" },
      p("Nous espérons que ces modifications répondent à vos attentes."),
      p("Votre activité évolue, et votre site internet doit pouvoir évoluer avec elle. Notre équipe reste à votre disposition pour vous accompagner dans vos prochains besoins."),
    ],
  },
  rdv_confirmation: {
    label: "Confirmation de rendez-vous", quand: "Quand vous fixez un rendez-vous avec un client (fiche client → Tâches & RDV)", sujet: "Confirmation de votre rendez-vous", visuel: "48f51818509ec9888bf45fdcd6f11f63.jpg", defautAuto: false, fin: "Au plaisir de vous retrouver prochainement,",
    blocs: (v) => [
      p(`Nous vous confirmons votre prochain rendez-vous avec ${v.conseiller || "votre conseiller ACCO"}.`),
      p("Voici les informations relatives à notre rencontre :"),
      { t: "infos", lignes: [["Date", v.rdv?.date ?? ""], ["Heure", v.rdv?.heure ?? ""], ["Lieu", v.rdv?.lieu ?? ""], ["Objet du rendez-vous", v.rdv?.objet ?? ""]] },
      p("Vous pouvez retrouver les informations de votre rendez-vous directement dans votre espace client ACCO."),
      { t: "bouton", label: "Consulter mon RDV →", href: v.lien || APP, couleur: "#22c55e" },
      p("En cas d'indisponibilité ou de changement, nous vous invitons à prévenir votre conseiller."),
    ],
  },
  demande_avis: {
    label: "Demande d’avis", quand: "Uniquement au clic sur « Demander un avis », sur la fiche du client. Une seule demande par client, jamais automatique", sujet: "Votre avis compte pour nous", visuel: "996a8032e0577bd47c9c4657e823f252.jpg", defautAuto: false, fin: "Au plaisir de poursuivre notre collaboration,",
    blocs: (v) => [
      p("Depuis le début de notre collaboration, notre ambition est de vous offrir un accompagnement à la hauteur de vos attentes."),
      p("Aujourd'hui, nous aimerions connaître votre ressenti."),
      p("Votre avis est précieux : il nous permet de continuer à améliorer nos services et aide d'autres entrepreneurs à découvrir notre travail."),
      p("Si vous souhaitez partager votre expérience avec ACCO, nous vous invitons à laisser un avis sur notre fiche Google."),
      { t: "bouton", label: "Laisser un avis →", href: v.lien || LIEN_AVIS_DEFAUT, couleur: "#6b8cff" },
      p("Merci pour votre temps et pour la confiance que vous nous accordez."),
    ],
  },
} satisfies Record<string, Gabarit>;

export type MailEtape = keyof typeof MAILS_ETAPE;
export const estMailEtape = (t: string): t is MailEtape => t in MAILS_ETAPE;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// ─── Morceaux du gabarit ───────────────────────────────────────
const TD = "font-size:16px;white-space:pre-wrap;text-align:left;padding:0px 24px 16px;line-height:1.4;mso-line-height-alt:22.4px";
const ligne = (html: string, style = TD) => `<tr><td dir="ltr" style="${style}">${html}<br></td></tr>`;

function blocHtml(b: Bloc): string {
  switch (b.t) {
    case "p": return ligne(esc(b.texte));
    case "note": return ligne(esc(b.texte), "font-size:13px;color:#71717a;white-space:pre-wrap;text-align:left;padding:0px 24px 16px;line-height:1.4;mso-line-height-alt:18.2px");
    case "infos": return ligne(b.lignes.filter(([, val]) => val).map(([k, val]) => `<span style="font-weight:700;white-space:pre-wrap">${esc(k)} :</span><span style="white-space:pre-wrap"> ${esc(val)}</span>`).join("<br>"));
    case "puces":
      return b.items.map((it, i) => `<tr><td dir="ltr" style="font-size:16px;text-align:left;padding:0px 24px${i === b.items.length - 1 ? " 16px" : ""};line-height:1.4;mso-line-height-alt:22.4px"><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%"><tbody><tr><td width="18" valign="top" style="width:18px;font-size:16px;color:#000;line-height:1.4">•</td><td valign="top" style="font-size:16px;color:#000;line-height:1.4">${esc(it)}</td></tr></tbody></table></td></tr>`).join("");
    case "bouton": {
      const h = b.hauteur ?? 10;
      return `<tr><td style="padding:0px 24px 16px"><table cellpadding="0" cellspacing="0" border="0" style="width:100%"><tbody><tr><td align="left"><!--[if mso]><table cellpadding="0" cellspacing="0" border="0" width="240" style="width:240px"><tbody><tr><td><![endif]--><table cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:240px"><tbody><tr><td style="width:100%"><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;max-width:100%;border-collapse:separate;border-spacing:0"><tbody><tr><td bgcolor="${b.couleur}" style="background-color:${b.couleur};border-radius:25px;mso-border-alt:none"><a href="${esc(b.href)}" target="_blank" rel="noopener" style="color:#000000;text-decoration:none;display:block;padding-top:${h}px;padding-bottom:${h}px;padding-left:8px;padding-right:8px;text-align:center;font-family:Arial, Helvetica, sans-serif;font-size:16px;font-weight:700;letter-spacing:0.03em;line-height:23.8px;box-sizing:border-box;mso-line-height-rule:exactly"><span style="word-break:break-word;line-height:23.8px;color:#000000">${esc(b.label)}</span></a></td></tr></tbody></table></td></tr></tbody></table><!--[if mso]></td></tr></tbody></table><![endif]--></td></tr></tbody></table></td></tr>`;
    }
  }
}

function blocTexte(b: Bloc): string {
  switch (b.t) {
    case "p": case "note": return b.texte;
    case "infos": return b.lignes.filter(([, val]) => val).map(([k, val]) => `${k} : ${val}`).join("\n");
    case "puces": return b.items.map((it) => `• ${it}`).join("\n");
    case "bouton": return `${b.label.replace(/\s*[↗→]\s*$/, "")} : ${b.href}`;
  }
}

const TABLE_TEXTE = `<table align="center" width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation" style="color:#000;font-style:normal;font-weight:normal;font-size:16px;line-height:1.4;letter-spacing:0;text-align:left;direction:ltr;border-collapse:collapse;font-family:Arial, Helvetica, sans-serif;white-space:normal;word-wrap:break-word;word-break:break-word">`;

const ENTETE = `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd"><html xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office"><head><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta http-equiv="Content-Type" content="text/html; charset=UTF-8"><meta name="format-detection" content="telephone=no, date=no, address=no, email=no"><meta name="x-apple-disable-message-reformatting"><style>body{margin:0;padding:0}table{mso-table-lspace:0;mso-table-rspace:0}p,span,h1,h2,h3,h4,h5,h6{margin:0;padding:0}p{line-height:inherit}a[x-apple-data-detectors]{color:inherit!important;text-decoration:inherit!important}#MessageViewBody a{color:inherit;text-decoration:none}img+div{display:none}</style><!--[if mso]><div><noscript><xml><w:WordDocument xmlns:w="urn:schemas-microsoft-com:office:word"><w:DontUseAdvancedTypographyReadingMail/></w:WordDocument><o:OfficeDocumentSettings><o:AllowPNG/><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript></div><![endif]--><!--[if !mso]><!--><style>@media (max-width:450px){.l0-c0,.l0-c1,.l0-c2{display:block!important;width:100%!important}.l0-s0,.l0-s1{display:block!important;width:auto!important;height:26px;font-size:0}}</style><!--<![endif]--><style>@media(max-width:550px){.ers-fs-187{font-size:17.4px!important}}</style></head><body style="width:100%;-webkit-text-size-adjust:100%;text-size-adjust:100%;background-color:#f0f1f5;margin:0;padding:0"><table width="100%" border="0" cellpadding="0" cellspacing="0" bgcolor="#f0f1f5" style="background-color:#f0f1f5"><tbody><tr><td style="background-color:#f0f1f5"><!--[if mso]><center><table align="center" border="0" cellpadding="0" cellspacing="0" width="600"><tbody><tr><td><![endif]--><table align="center" width="600" border="0" cellpadding="0" cellspacing="0" role="presentation" class="ecw" style="width:100%;max-width:600px;min-height:600px;margin:0 auto;background-color:#ffffff"><tbody><tr><td style="vertical-align:top"></td></tr><tr><td style="vertical-align:top;padding:0px 0px 0px 0px"><table align="center" width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation"><tbody><tr><td style="vertical-align:top">${TABLE_TEXTE}<tbody>`;

/**
 * Les visuels sont exportés avec le haut arrondi, et le blanc autour de l'arrondi fait partie de l'image : en mode sombre il ressort.
 * On arrondit donc l'image elle-même un peu plus large que l'arrondi dessiné (en %, pour suivre la largeur de l'écran), ce qui masque ces coins.
 * Sans effet sur les messageries qui ignorent border-radius (Outlook sur PC) : les coins y restent visibles.
 */
const ARRONDI = "5% 5% 0 0 / 5.5% 5.5% 0 0";
// Visuel collé au bord haut du mail (pas de marge au-dessus) : rien ne dépasse autour, en clair comme en sombre.
const visuel = (fichier: string) => `<tr><td style="padding:0px 0px 16px"><table cellpadding="0" cellspacing="0" border="0" style="width:100%"><tbody><tr><td align="center"><table cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px"><tbody><tr><td style="width:100%"><img src="${IMG}/${fichier}" width="600" alt="ACCO" style="display:block;width:100%;max-width:600px;height:auto;border-radius:${ARRONDI}"></td></tr></tbody></table></td></tr></tbody></table></td></tr>`;

const icone = (href: string | null, fichier: string, w: number, h: number, alt: string, dernier = false) => {
  const img = `<table cellpadding="0" cellspacing="0" border="0" style="width:100%"><tbody><tr><td align="left"><!--[if mso]><table cellpadding="0" cellspacing="0" border="0" width="${w}" style="width:${w}px"><tbody><tr><td><![endif]--><table cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:${w}px"><tbody><tr><td style="width:100%"><img src="${IMG}/${fichier}" width="${w}" height="${h}" alt="${alt}" style="display:block;width:${w}px;height:auto;max-width:100%"></td></tr></tbody></table><!--[if mso]></td></tr></tbody></table><![endif]--></td></tr></tbody></table>`;
  return `<tr><td${dernier ? "" : ' style="padding:0px 0px 16px"'}>${href ? `<a href="${href}" target="_blank" rel="noopener nofollow" style="display:block;text-decoration:none;border:none;outline:none" aria-label="${alt}">${img}</a>` : img}</td></tr>`;
};
const PIED_TXT = "color:#ffffff;font-size:13.3px;white-space:pre-wrap;text-align:right;padding:0px 0px 16px;line-height:19.2px;mso-line-height-alt:19.2px";
const COL = "box-sizing:border-box;vertical-align:top;border-top-left-radius:0;border-top-right-radius:0;border-bottom-left-radius:0;border-bottom-right-radius:0";
const colonne = (cls: string, largeur: string, lignes: string) => `<td width="${largeur}" class="${cls}" style="width:${largeur};${COL}"><table border="0" cellpadding="0" cellspacing="0" style="border-spacing:0px;border-collapse:separate;width:100%;table-layout:fixed"><tbody><tr><td>${TABLE_TEXTE}<tbody>${lignes}</tbody></table></td></tr></tbody></table></td>`;
const VIDE = `<tr><td dir="ltr" style="font-size:13.3px;white-space:pre-wrap;text-align:left;padding:0px 0px 16px;line-height:19.2px;mso-line-height-alt:19.2px;text-decoration:none">&nbsp;</td></tr>`;

/** Pied noir du gabarit : préférences, logo, réseaux, adresse. « Afficher dans le navigateur » n'existe pas ici : la ligne est retirée. */
const PIED = `<tr><td style="padding:0px 0px 24px"><table border="0" cellpadding="0" cellspacing="0" class="layout-0" align="center" style="display:table;border-spacing:0px;border-collapse:separate;width:100%;max-width:100%;table-layout:fixed;margin:0 auto;background-color:#000000;border-top-left-radius:20px;border-top-right-radius:20px;border-bottom-left-radius:20px;border-bottom-right-radius:20px"><tbody><tr><td style="text-align:center;padding:16px 24px"><table border="0" cellpadding="0" cellspacing="0" style="border-spacing:0px;border-collapse:separate;width:100%;max-width:552px;table-layout:fixed;margin:0 auto"><tbody><tr>${
  colonne("l0-c0", "34.36%", `${VIDE}<tr><td dir="ltr" style="color:#ffffff;font-size:13.3px;letter-spacing:-0.0025em;text-align:left;padding:0px 0px 16px;line-height:19.2px;mso-line-height-alt:19.2px"><a href="${APP}/compte" target="_blank" rel="noopener nofollow" style="color:#ffffff;text-decoration:inherit"><span style="text-decoration:underline;white-space:pre-wrap">Mettre à jour vos préférences</span></a><br></td></tr>${icone("https://acco-lab.fr", "48aad800aa3c92e865dae7c0ab43ae70.png", 106, 41, "ACCO", true)}`)
}<td width="26" class="l0-s0" style="width:26px;box-sizing:border-box;font-size:0">&nbsp;</td>${
  colonne("l0-c1", "12.74%", `${VIDE}${icone("https://www.linkedin.com/company/acco-lab", "33ddeee2d8530c99a6b9359c512f0c84.png", 26, 22, "LinkedIn")}${icone("https://www.instagram.com/bilelacco/", "409f4ad1f8042d74ae5c6d6c0b8cd2c5.png", 23, 23, "Instagram")}${icone(null, "dbb400aa693757198e35cb0ce48957ad.png", 23, 23, "", true)}`)
}<td width="26" class="l0-s1" style="width:26px;box-sizing:border-box;font-size:0">&nbsp;</td>${
  colonne("l0-c2", "43.48%", `${VIDE}<tr><td dir="ltr" style="${PIED_TXT}">1140 rue André Ampère, <br>Bâtiment C Actimart, <br></td></tr><tr><td dir="ltr" style="${PIED_TXT}">13290 Aix en Provence<br></td></tr><tr><td dir="ltr" style="${PIED_TXT}">© ACCO LAB<br></td></tr>`)
}</tr></tbody></table></td></tr></tbody></table></td></tr>`;

const FIN = `</tbody></table></td></tr></tbody></table></td></tr><tr><td height="100%" style="height:100%;font-size:0;line-height:0" aria-hidden="true">&nbsp;</td></tr></tbody></table><!--[if mso]></td></tr></tbody></table></center><![endif]--></td></tr></tbody></table></body></html>`;

/** Rend un mail d'étape : objet, HTML (gabarit complet) et version texte. */
export function rendreMailEtape(type: MailEtape, vars: VarsMail = {}): { subject: string; html: string; text: string } {
  const g: Gabarit = MAILS_ETAPE[type];
  const prenom = vars.prenom?.trim();
  const bonjour = prenom ? `Bonjour ${prenom},` : "Bonjour,";
  const blocs = g.blocs(vars);
  const subject = type === "maquette" && (vars.version ?? 1) > 1 ? "La nouvelle version de votre site est prête" : g.sujet;
  const html = ENTETE + visuel(g.visuel)
    + `<tr><td dir="ltr" class="ers-fs-187" style="font-size:18.7px;text-align:left;padding:0px 24px 16px;line-height:1.4;mso-line-height-alt:26.2px"><span style="font-weight:700;white-space:pre-wrap">${esc(bonjour)}</span><br></td></tr>`
    + blocs.map(blocHtml).join("")
    + ligne(esc(g.fin)) + ligne("L'équipe ACCO", `font-size:16px;font-weight:700;white-space:pre-wrap;text-align:left;padding:0px 24px 16px;line-height:1.4;mso-line-height-alt:22.4px`)
    + `<tr><td dir="ltr" style="${TD};text-decoration:none">&nbsp;</td></tr>`
    + PIED + FIN;
  const text = [bonjour, ...blocs.map(blocTexte), g.fin, "L'équipe ACCO"].join("\n\n");
  return { subject, html, text };
}

/** Valeurs d'exemple pour l'aperçu et le mail de test. */
export function varsExemple(type: MailEtape): VarsMail {
  return {
    prenom: "Camille", conseiller: "Bilel", version: 1,
    lien: type === "demande_avis" ? LIEN_AVIS_DEFAUT : type === "site_pret" ? "https://acco-lab.fr" : APP,
    note: type === "espace_client" ? "Ce bouton est valable 1 heure : il vous connecte et vous demande de choisir votre mot de passe." : null,
    rdv: { date: "mardi 15 décembre 2026", heure: "14h30", lieu: "Visioconférence Google Meet", objet: "Présentation de la maquette" },
  };
}
