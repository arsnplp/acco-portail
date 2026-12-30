/**
 * Mails d'étape aux clients (gabarits de Bilel, src/lib/emails/acco.ts) : à chaque étape, soit le mail part tout seul,
 * soit une tâche « Envoyer le mail » attend un clic. Le choix se fait mail par mail dans Paramètres → Mails aux clients.
 * Aucune table en plus : la tâche (TacheClient, type EMAIL, source « mail:<type>:<objet> ») sert de file d'attente et de trace.
 */
import { prisma } from "@/lib/prisma";
import { sendEmail, appUrl } from "@/lib/email";
import { sendPushToUser } from "@/lib/push";
import { logActivite } from "@/lib/activite";
import { LIEN_AVIS_DEFAUT, MAILS_ETAPE, estMailEtape, rendreMailEtape, type MailEtape, type VarsMail } from "@/lib/emails/acco";

/** Mails réglables (automatique ou sur clic). « Espace client » part toujours sur une action explicite : pas d'interrupteur. */
export const MAILS_REGLABLES = ["bienvenue", "maquette", "site_pret", "modif_finie", "rdv_confirmation", "demande_avis"] as const satisfies readonly MailEtape[];
/**
 * Mails avec un interrupteur dans Paramètres. « Maquette prête » n'en a pas : il part quand on confirme l'envoi de la maquette (fenêtre à la
 * dernière validation interne). « Demande d'avis » non plus : entièrement manuel, bouton « Demander un avis » sur la fiche du client, une seule fois par client.
 */
export const MAILS_A_INTERRUPTEUR = MAILS_REGLABLES.filter((t) => t !== "maquette" && t !== "demande_avis");
export type MailReglable = (typeof MAILS_REGLABLES)[number];
/** Une seule fois par objet (un client, un site, un RDV) ; les autres peuvent repartir (modification rouverte puis refaite). */
const UNE_FOIS: MailReglable[] = ["bienvenue", "maquette", "site_pret", "rdv_confirmation", "demande_avis"];
/** Préférence du client respectée en plus de « recevoir les emails » (les autres mails sont des confirmations). */
const PREF: Partial<Record<MailReglable, "changes">> = { maquette: "changes", site_pret: "changes", modif_finie: "changes" };

export const cleAuto = (t: MailReglable) => `mail_auto_${t}`;
export const sourceMail = (t: MailReglable, objetId: string) => `mail:${t}:${objetId}`;
export function lireSource(source: string | null | undefined): { type: MailReglable; objetId: string } | null {
  const m = /^mail:([a-z_]+):(.+)$/.exec(source ?? "");
  return m && estMailEtape(m[1]) && (MAILS_REGLABLES as readonly string[]).includes(m[1]) ? { type: m[1] as MailReglable, objetId: m[2] } : null;
}

/** Réglages : pour chaque mail, automatique (true) ou sur clic (false). */
export async function reglagesMails(): Promise<Record<MailReglable, boolean>> {
  const rows = await prisma.setting.findMany({ where: { key: { in: MAILS_REGLABLES.map(cleAuto) } } });
  const lus = new Map(rows.map((r) => [r.key, r.value === "true"]));
  return Object.fromEntries(MAILS_REGLABLES.map((t) => [t, lus.get(cleAuto(t)) ?? MAILS_ETAPE[t].defautAuto])) as Record<MailReglable, boolean>;
}

/** userId : qui a franchi l'étape (auteur) ; responsableId : à qui revient la tâche si le mail attend un clic (défaut : l'auteur, sinon le référent du client). */
export type ContexteMail = { clientId: string; siteId?: string | null; objetId: string; userId?: string | null; responsableId?: string | null };

/** Destinataires : les membres de l'espace client (selon leurs préférences) ; à défaut le contact principal, sinon l'email de la fiche. */
export async function destinatairesMail(clientId: string, type: MailReglable): Promise<{ email: string; prenom: string | null }[]> {
  const membres = await prisma.clientMembership.findMany({ where: { clientId }, include: { user: { include: { notificationPref: true } } } });
  if (membres.length) {
    const pref = PREF[type];
    return membres.filter(({ user }) => { const n = user.notificationPref; return !n || (n.emailEnabled && (!pref || n[pref])); }).map(({ user }) => ({ email: user.email, prenom: user.firstName }));
  }
  const contact = await prisma.prospectContact.findFirst({ where: { OR: [{ clientId }, { prospect: { clientId } }], email: { not: null } }, orderBy: [{ principal: "desc" }, { createdAt: "asc" }], select: { email: true, prenom: true } });
  if (contact?.email) return [{ email: contact.email.toLowerCase(), prenom: contact.prenom }];
  const client = await prisma.client.findUnique({ where: { id: clientId }, select: { email: true } });
  return client?.email ? [{ email: client.email.toLowerCase(), prenom: null }] : [];
}

const TZ = "Europe/Paris";
/** Variables du gabarit (hors prénom du destinataire), ou la raison pour laquelle le mail ne peut pas partir. */
export async function varsMail(type: MailReglable, ctx: ContexteMail): Promise<{ vars: VarsMail } | { erreur: string }> {
  const client = await prisma.client.findUnique({ where: { id: ctx.clientId }, select: { commercial: { select: { firstName: true } } } });
  if (!client) return { erreur: "Client introuvable." };
  const conseiller = client.commercial?.firstName ?? null;
  const site = ctx.siteId ? await prisma.site.findUnique({ where: { id: ctx.siteId }, select: { id: true, url: true, version: true } }) : null;
  switch (type) {
    case "bienvenue": return { vars: { conseiller } };
    case "maquette": return site ? { vars: { conseiller, lien: appUrl(`/sites/${site.id}`), version: site.version } } : { erreur: "Site introuvable." };
    case "site_pret": return site ? { vars: { conseiller, lien: site.url || appUrl(`/sites/${site.id}`) } } : { erreur: "Site introuvable." };
    case "modif_finie": return site ? { vars: { conseiller, lien: appUrl(`/sites/${site.id}/modifications/${ctx.objetId}`) } } : { erreur: "Site introuvable." };
    case "demande_avis": return { vars: { conseiller, lien: (await prisma.setting.findUnique({ where: { key: "google_review_url" } }))?.value?.trim() || LIEN_AVIS_DEFAUT } };
    case "rdv_confirmation": {
      const rdv = await prisma.rendezVous.findFirst({ where: { id: ctx.objetId, clientId: ctx.clientId }, include: { commercial: { select: { firstName: true } } } });
      if (!rdv) return { erreur: "Rendez-vous introuvable." };
      if (rdv.resultat !== "PREVU") return { erreur: "Ce rendez-vous n’est plus prévu (annulé ou déjà tenu)." };
      if (rdv.debut.getTime() < Date.now()) return { erreur: "Ce rendez-vous est déjà passé." };
      const date = new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(rdv.debut);
      const heure = new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(rdv.debut).replace(":", "h");
      const lieu = rdv.meetUrl ? `Visioconférence Google Meet : ${rdv.meetUrl}` : rdv.lieu || (rdv.meet ? "Visioconférence (le lien vous sera communiqué)" : "À confirmer avec votre conseiller");
      return { vars: { conseiller: rdv.commercial?.firstName ?? conseiller, lien: appUrl("/accompagnement"), rdv: { date, heure, lieu, objet: rdv.titre || "Rendez-vous de suivi" } } };
    }
  }
}

/** Aperçu exact d'un mail d'étape, sans rien envoyer : destinataires, objet, mail rendu pour le premier destinataire. */
export async function apercuMailEtape(type: MailReglable, ctx: ContexteMail): Promise<{ a: string[]; objet: string; html: string } | { erreur: string }> {
  const v = await varsMail(type, ctx);
  if ("erreur" in v) return v;
  const dest = await destinatairesMail(ctx.clientId, type);
  if (!dest.length) return { erreur: "Aucun destinataire : ajoutez un contact avec un email sur la fiche du client (ou le client a coupé ses emails)." };
  const m = rendreMailEtape(type, { ...v.vars, prenom: dest[0].prenom });
  return { a: dest.map((d) => d.email), objet: m.subject, html: m.html };
}

/** Envoie le mail à chaque destinataire (un mail par personne, prénom personnalisé). Ne lève jamais. */
export async function envoyerMailEtape(type: MailReglable, ctx: ContexteMail): Promise<{ envoyes: string[]; erreur?: string }> {
  try {
    const v = await varsMail(type, ctx);
    if ("erreur" in v) return { envoyes: [], erreur: v.erreur };
    const dest = await destinatairesMail(ctx.clientId, type);
    if (!dest.length) return { envoyes: [], erreur: "Aucun destinataire : ajoutez un contact avec un email sur la fiche du client (ou le client a coupé ses emails)." };
    const envoyes: string[] = [];
    let erreur: string | undefined;
    for (const d of dest) {
      const mail = rendreMailEtape(type, { ...v.vars, prenom: d.prenom });
      const r = await sendEmail({ to: d.email, subject: mail.subject, html: mail.html, text: mail.text });
      if (r.sent) envoyes.push(d.email);
      else erreur = "error" in r && r.error ? `Resend : ${r.error}` : "Clé Resend absente : renseignez-la dans Paramètres → Clés API.";
    }
    return { envoyes, erreur: envoyes.length ? undefined : erreur };
  } catch (e) {
    return { envoyes: [], erreur: (e as Error).message };
  }
}

/**
 * Appelée à chaque étape. Mail en automatique : il part, et une tâche « faite » en garde la trace.
 * Sinon (ou si l'envoi automatique échoue) : une tâche « Envoyer le mail » attend un clic. Ne lève jamais : l'étape n'est jamais bloquée par un mail.
 */
export async function declencherMailEtape(type: MailReglable, ctx: ContexteMail, opts: { confirme?: boolean; attendre?: boolean } = {}): Promise<"envoye" | "a_envoyer" | "deja" | "erreur"> {
  try {
    const source = sourceMail(type, ctx.objetId);
    const deja = await prisma.tacheClient.findFirst({ where: { clientId: ctx.clientId, source, ...(UNE_FOIS.includes(type) ? {} : { statut: "A_FAIRE" }) }, select: { id: true } });
    if (deja) return "deja";
    const { label } = MAILS_ETAPE[type];
    const [auto, client, site] = await Promise.all([
      // confirme : une personne vient de valider l'envoi dans une fenêtre, il part quel que soit l'interrupteur ; attendre : elle a choisi de ne pas l'envoyer maintenant.
      opts.confirme ? true : opts.attendre ? false : reglagesMails().then((r) => r[type]),
      prisma.client.findUnique({ where: { id: ctx.clientId }, select: { name: true, commercialId: true } }),
      ctx.siteId ? prisma.site.findUnique({ where: { id: ctx.siteId }, select: { name: true } }) : null,
    ]);
    if (!client) return "erreur";
    const cible = site?.name && site.name !== client.name ? ` · ${site.name}` : "";
    const responsableId = ctx.responsableId ?? ctx.userId ?? client.commercialId ?? null;
    const base = { clientId: ctx.clientId, siteId: ctx.siteId ?? null, type: "EMAIL" as const, source, responsableId, createdById: ctx.userId ?? null };
    let echec: string | undefined;
    if (auto) {
      const r = await envoyerMailEtape(type, ctx);
      if (r.envoyes.length) {
        await prisma.tacheClient.create({ data: { ...base, titre: `Mail « ${label} » envoyé${opts.confirme ? "" : " automatiquement"}${cible}`, description: `À ${r.envoyes.join(", ")}`, statut: "FAIT", faitAt: new Date() } });
        await logActivite({ kind: "email", texte: `Mail « ${label} » envoyé${opts.confirme ? "" : " automatiquement"} à ${client.name} (${r.envoyes.join(", ")})`, href: `/admin/clients/${ctx.clientId}?onglet=taches`, userId: ctx.userId, clientId: ctx.clientId, siteId: ctx.siteId });
        return "envoye";
      }
      echec = r.erreur;
    }
    const tache = await prisma.tacheClient.create({ data: { ...base, titre: `Envoyer le mail « ${label} »${cible}`, description: echec ? `L’envoi n’a pas abouti : ${echec}` : "Mail prêt : un clic sur « Envoyer » le fait partir.", echeance: new Date() } });
    if (responsableId && (echec || responsableId !== ctx.userId)) await sendPushToUser(responsableId, { title: `Mail à envoyer : ${label}`, body: client.name, url: appUrl(`/admin/clients/${ctx.clientId}?onglet=taches`), tag: `tache-${tache.id}` }).catch(() => null);
    return "a_envoyer";
  } catch (e) {
    console.warn("[mail-etape]", type, (e as Error).message);
    return "erreur";
  }
}

/** Clic « Envoyer » sur une tâche de mail : envoie, clôt la tâche, journalise. */
export async function envoyerMailTache(tacheId: string, user: { id: string; firstName: string | null; email: string }): Promise<{ ok: string } | { error: string }> {
  const t = await prisma.tacheClient.findUnique({ where: { id: tacheId }, include: { client: { select: { name: true } } } });
  const src = lireSource(t?.source);
  if (!t || !src) return { error: "Cette tâche n’est pas un mail à envoyer." };
  // Verrou : la tâche passe « faite » avant l'envoi, pour qu'un double clic n'envoie jamais deux fois.
  const pris = await prisma.tacheClient.updateMany({ where: { id: t.id, statut: "A_FAIRE" }, data: { statut: "FAIT", faitAt: new Date() } });
  if (!pris.count) return { error: "Ce mail a déjà été traité." };
  const r = await envoyerMailEtape(src.type, { clientId: t.clientId, siteId: t.siteId, objetId: src.objetId, userId: user.id });
  const { label } = MAILS_ETAPE[src.type];
  if (!r.envoyes.length) {
    await prisma.tacheClient.update({ where: { id: t.id }, data: { statut: "A_FAIRE", faitAt: null, description: `Dernier essai : ${r.erreur ?? "échec"}` } });
    return { error: r.erreur ?? "Le mail n’est pas parti." };
  }
  await prisma.tacheClient.update({ where: { id: t.id }, data: { titre: t.titre.replace(/^Envoyer le mail/, "Mail envoyé :"), description: `À ${r.envoyes.join(", ")} par ${user.firstName || user.email.split("@")[0]}` } });
  await logActivite({ kind: "email", texte: `Mail « ${label} » envoyé à ${t.client.name} (${r.envoyes.join(", ")})`, href: `/admin/clients/${t.clientId}?onglet=taches`, userId: user.id, clientId: t.clientId, siteId: t.siteId });
  return { ok: `Mail envoyé à ${r.envoyes.join(", ")}.` };
}

/** Demande d'avis déjà faite (ou en attente d'envoi) pour ce client ? Une seule par client, pour ne jamais le relancer. */
export async function avisDemande(clientId: string) {
  return prisma.tacheClient.findFirst({ where: { clientId, source: sourceMail("demande_avis", clientId) }, select: { id: true, statut: true, faitAt: true, createdAt: true } });
}

/** Bouton « Demander un avis » de la fiche client : envoie le mail « Demande d'avis » tout de suite, une seule fois par client. */
export async function demanderAvis(clientId: string, userId: string): Promise<{ ok: string } | { error: string }> {
  if (await avisDemande(clientId)) return { error: "Un avis a déjà été demandé à ce client : une seule demande par client." };
  const r = await declencherMailEtape("demande_avis", { clientId, objetId: clientId, userId }, { confirme: true });
  if (r === "envoye") return { ok: "Demande d’avis envoyée." };
  if (r === "a_envoyer") return { error: "Le mail n’est pas parti (détail dans la tâche « Envoyer le mail » de l’onglet Tâches & RDV). Vous pourrez l’envoyer de là." };
  return { error: r === "deja" ? "Un avis a déjà été demandé à ce client." : "Le mail n’a pas pu être préparé." };
}
