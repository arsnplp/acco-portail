import Link from "next/link";
import { Globe, Inbox, Star, Tag } from "lucide-react";
import { requireClientContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Page } from "@/components/page";
import { MoreList } from "@/components/ui/more-list";
import { Card } from "@/components/ui/card";
import { Empty } from "@/components/ui/empty";
import { Badge } from "@/components/ui/badge";
import { SubmitButton } from "@/components/ui/submit-button";
import { fmtPrice, fmtDateShort, addDays, weekIndex } from "@/lib/format";
import { EnablePush } from "@/components/push/enable-push";
import { HeroStudio, CarteImage } from "@/components/client/vitrines";
import { HeroAccueil, CarteParrainage, Raccourci, LigneSite, TitreDa2, CarteActu, type StatsAccueil } from "@/components/client/accueil-da2";
import { pendingReviewPrompt } from "@/lib/review-prompt";
import { activePromo } from "@/lib/offers";
import { PROJECT_STEPS } from "@/lib/labels";
import { conseilsPourClient } from "@/lib/conseils";
import { answerReviewPrompt } from "./actions";
import type { NotificationKind } from "@prisma/client";
import { BookOpen, UsersRound, MessageCircleQuestionMark, GlobeIcon, LifeBuoyIcon } from "lucide-react";
import { InboxIcon, CircleCheckIcon, TrendingUpIcon, MessageSquareIcon, PartyPopperIcon, PuzzleIcon, GiftIcon, TriangleAlertIcon, FileTextIcon, UploadIcon, StarIcon, type LucideIcon } from "lucide-react";

const KIND_ICON: Record<NotificationKind, LucideIcon> = {
  DEMANDE_CONTACT: InboxIcon, NOUVEL_AVIS: StarIcon, MODIFICATION_TERMINEE: CircleCheckIcon, RECAP_MENSUEL: TrendingUpIcon, MESSAGE_EQUIPE: MessageSquareIcon,
  SITE_EN_LIGNE: PartyPopperIcon, COMMANDE_VALIDEE: PuzzleIcon, RECOMPENSE_PARRAINAGE: GiftIcon, ALERTE_SITE: TriangleAlertIcon, DOCUMENT_DISPONIBLE: FileTextIcon, DOCUMENT_DEMANDE: UploadIcon, MAQUETTE_DISPONIBLE: GlobeIcon, DIFFICULTE: LifeBuoyIcon,
};

/** Date courte façon maquette : « 22 nov. » */
const dateCourte = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short" }).format(d);

export default async function AccueilPage() {
  const { user, client } = await requireClientContext();
  const [sites, notifications, prompt, reviewUrl, offers, subs, recentReferral] = await Promise.all([
    prisma.site.findMany({ where: { clientId: client.id }, orderBy: { createdAt: "asc" } }),
    prisma.notification.findMany({ where: { clientId: client.id }, orderBy: { createdAt: "desc" }, take: 30, include: { site: { select: { name: true } } } }),
    pendingReviewPrompt(client.id),
    prisma.setting.findUnique({ where: { key: "google_review_url" } }),
    prisma.offer.findMany({ where: { isArchived: false }, include: { promotions: true } }),
    prisma.subscription.findMany({ where: { clientId: client.id, status: "ACTIF" }, select: { offerId: true, module: true } }),
    prisma.referral.findFirst({ where: { referrerClientId: client.id, createdAt: { gte: addDays(-90) } } }),
  ]);
  const [rdvs, docsAttendus, demandes, contrats, briefs] = await Promise.all([
    prisma.rendezVous.findMany({ where: { clientId: client.id, resultat: "PREVU", debut: { gte: new Date() } }, orderBy: { debut: "asc" }, take: 3, select: { id: true, titre: true, debut: true, lieu: true, meetUrl: true } }),
    prisma.documentRequest.count({ where: { clientId: client.id, status: "EN_ATTENTE", direction: "VERS_CLIENT" } }),
    prisma.changeRequest.count({ where: { site: { clientId: client.id }, status: { not: "TERMINEE" } } }),
    prisma.contrat.findMany({ where: { clientId: client.id, statut: "SIGNE" }, orderBy: { signeAt: "desc" }, select: { id: true, reference: true, titre: true, signeAt: true } }),
    prisma.brief.findMany({ where: { site: { clientId: client.id, status: "EN_CREATION" }, etat: { in: ["EN_COURS", "ATTENDU_CLIENT"] } }, select: { siteId: true, site: { select: { name: true } } } }),
  ]);
  const [difficultesOuvertes, nbConseils] = await Promise.all([prisma.difficulte.count({ where: { clientId: client.id, statut: { not: "RESOLUE" } } }), conseilsPourClient(client.id).then((c) => c.length)]);
  const aFaire = [
    ...briefs.map((b) => ({ href: `/sites/${b.siteId}/brief`, texte: `Compléter le brief de ${b.site.name}` })),
    ...(docsAttendus ? [{ href: "/compte/documents", texte: `${docsAttendus} document${docsAttendus > 1 ? "s" : ""} à nous envoyer` }] : []),
    ...sites.filter((s) => s.status === "EN_CREATION" && s.maquetteEnvoyeeAt && (s.projectStep === "VALIDER_MAQUETTE" || s.projectStep === "VALIDER_MODIFICATION")).map((s) => ({ href: `/sites/${s.id}`, texte: `Donner votre avis sur la maquette de ${s.name}` })),
  ];
  const unreadIds = notifications.filter((n) => !n.readAt).map((n) => n.id);
  if (unreadIds.length) await prisma.notification.updateMany({ where: { id: { in: unreadIds } }, data: { readAt: new Date() } });

  // Une seule sollicitation : avis sur Acco (après un moment positif) > promo en cours > parrainage, en alternant promo / parrainage une semaine sur deux.
  const promo = offers.map((o) => ({ o, p: activePromo(o) })).filter(({ o, p }) => p && !subs.some((s) => s.offerId === o.id || (o.module !== "NONE" && s.module === o.module)))[0] ?? null;
  const week = weekIndex();
  const showReferral = !recentReferral && (!promo || week % 2 === 1);
  // Heure de Paris (le serveur de production est en UTC) : « Bonjour » jusqu’à 18 h, « Bonsoir » ensuite.
  const hour = Number(new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "numeric", hour12: false }).format(new Date()));
  // Chiffres du site principal (affichés à la place de la carte notifications une fois celles-ci activées) :
  // visites et apparitions Google du dernier mois connu, avis des 30 derniers jours, chacun comparé à la période précédente.
  const statsAccueil = await chiffresAccueil(sites[0]?.id ?? null);

  return (
    <Page className="pt-0">
      <HeroAccueil prenom={user.firstName} salutation={hour < 18 ? "Bonjour" : "Bonsoir"} />
      <EnablePush da2 stats={statsAccueil} />

      {prompt && reviewUrl?.value && (
        <Card className="mb-4 rounded-[22px] border-0 shadow-[0_2px_14px_rgba(17,17,17,0.05)]">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#fdf0c2] text-[#8a6a00]"><Star size={18} /></span>
            <div className="min-w-0 flex-1">
              <p className="font-bold text-title">Content·e de votre site ?</p>
              <p className="mt-1 text-sm text-text">Un avis sur notre fiche Google nous aide énormément. Ça prend une minute, merci !</p>
              <div className="mt-3 flex gap-2">
                <form action={answerReviewPrompt.bind(null, prompt.id, "click")}><SubmitButton size="sm" pendingLabel="…" className="rounded-full"><Star size={14} /> Laisser un avis</SubmitButton></form>
                <form action={answerReviewPrompt.bind(null, prompt.id, "later")}><SubmitButton size="sm" variant="ghost" pendingLabel="…" className="rounded-full">Plus tard</SubmitButton></form>
              </div>
            </div>
          </div>
        </Card>
      )}

      <CarteParrainage />

      {promo && !showReferral && (
        <Card href={`/offres#${promo.o.slug}`} className="mb-5 flex items-center gap-3 rounded-[22px] border-0 shadow-[0_2px_14px_rgba(17,17,17,0.05)]">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#fdf0c2] text-[#8a6a00]"><Tag size={18} /></span>
          <div className="min-w-0">
            <p className="font-bold text-title">{promo.o.name} : {promo.p!.promo.label.toLowerCase()}</p>
            <p className="text-sm text-text"><span className="line-through">{fmtPrice(promo.o.priceCents)}</span> {fmtPrice(promo.p!.price)}{promo.o.billing === "MENSUEL" ? " / mois" : ""} jusqu’au {fmtDateShort(promo.p!.promo.endsAt)}</p>
          </div>
        </Card>
      )}

      {(aFaire.length > 0 || rdvs.length > 0) && (
        <>
          <TitreDa2>À faire et à venir</TitreDa2>
          <div className="grid gap-2">
            {aFaire.map((a) => <Card key={a.href + a.texte} href={a.href} className="rounded-[18px] border-0 py-3 text-sm font-semibold text-title shadow-[0_2px_14px_rgba(17,17,17,0.05)]">{a.texte}</Card>)}
            {rdvs.map((r) => <Card key={r.id} className="rounded-[18px] border-0 py-3 shadow-[0_2px_14px_rgba(17,17,17,0.05)]"><p className="text-sm font-semibold text-title">Rendez-vous {fmtDateShort(r.debut)} à {new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }).format(r.debut)}{r.titre ? ` · ${r.titre}` : ""}</p><p className="text-xs text-text">{r.lieu ?? ""}{r.meetUrl ? <> · <a href={r.meetUrl} target="_blank" rel="noreferrer" className="underline">Google Meet</a></> : null}</p></Card>)}
          </div>
        </>
      )}

      <div className="grid grid-cols-3 gap-2">
        <Raccourci href="/conseils" icon={BookOpen} titre="Conseils" texte={nbConseils ? `${nbConseils} action${nbConseils > 1 ? "s" : ""} et bonnes pratiques.` : "Nos astuces et bonnes pratiques."} couleur="bg-blue" />
        <Raccourci href="/accompagnement" icon={UsersRound} titre="Mon conseiller" texte="Échangez avec votre référent ACCO." couleur="bg-pink" />
        <Raccourci href="/difficultes" icon={MessageCircleQuestionMark} titre="Un souci ?" texte={difficultesOuvertes ? `${difficultesOuvertes} en cours. Une question, un besoin d’aide ?` : "Une question, un besoin d’aide ?"} couleur="bg-green" />
      </div>

      <TitreDa2 lien="Voir tous mes sites" href="/services">Vos sites</TitreDa2>
      <div className="grid gap-3">
        {sites.map((s) => (
          <LigneSite key={s.id} href={`/sites/${s.id}`} nom={s.name} tone={s.status === "EN_LIGNE" ? "green" : "yellow"} etat={s.status === "EN_LIGNE" ? (demandes ? `En ligne · ${demandes}` : "En ligne") : (PROJECT_STEPS.find((p) => p.key === s.projectStep)?.client ?? "En création")} />
        ))}
        {sites.length === 0 && <Empty icon={Globe} title="Aucun site pour le moment" />}
      </div>

      <HeroStudio />

      {contrats.length > 0 && (
        <>
          <TitreDa2>Vos contrats</TitreDa2>
          <div className="grid gap-2">{contrats.map((c) => <Card key={c.id} href="/compte/documents" className="flex items-center justify-between rounded-[18px] border-0 py-3 shadow-[0_2px_14px_rgba(17,17,17,0.05)]"><div><p className="text-sm font-semibold text-title">{c.titre}</p><p className="text-xs text-text">{c.reference}{c.signeAt ? ` · signé le ${fmtDateShort(c.signeAt)}` : ""}</p></div><Badge tone="green">Signé</Badge></Card>)}</div>
        </>
      )}

      <TitreDa2 id="quoi-de-neuf" grand>Quoi de neuf</TitreDa2>
      {notifications.length === 0 ? (
        <Empty icon={Inbox} title="Rien de nouveau" text="Les demandes de clients, avis, modifications terminées et récaps apparaîtront ici." />
      ) : (
        <MoreList title="Quoi de neuf" limit={4} className="grid gap-3" buttonClassName="mx-auto mt-1 inline-flex h-10 items-center justify-center rounded-full bg-surface px-5 text-[13px] font-bold text-title shadow-[0_2px_14px_rgba(17,17,17,0.05)]" items={notifications.map((n, i) => (
            <CarteActu key={n.id} href={n.href ?? undefined} icon={KIND_ICON[n.kind]} titre={n.title} texte={n.body} site={n.site?.name} date={dateCourte(n.createdAt)} index={i} nonLue={unreadIds.includes(n.id)} alerte={n.kind === "ALERTE_SITE"} />
          ))} />
      )}

      <TitreDa2>Pour votre entreprise.</TitreDa2>
      <div className="grid gap-3">
        <CarteImage image="season" couleur="bg-green" surtitre="Conseil de saison" titre="Préparez les fêtes." texte="Créez une publication pour présenter vos offres de fin d’année." href="/studio/creer?format=Publication&titre=Offres%20de%20fin%20d%E2%80%99ann%C3%A9e" lien="Créer un visuel" />
        <CarteImage image="journal" couleur="bg-blue" surtitre="Le journal ACCO" titre="Comment apparaître sur Google près de chez vous ?" texte="Un conseil à lire en 5 minutes." href="https://acco-lab.fr" lien="Découvrir le blog ACCO" externe />
      </div>
      <p className="mt-6 text-center text-xs text-muted"><Link href="/compte/recommandations" className="underline-offset-2 hover:underline">Recommander Acco</Link> · <Link href="/offres" className="underline-offset-2 hover:underline">Voir les offres</Link></p>
    </Page>
  );
}

const evol = (cur: number, prev: number | null | undefined) => (prev == null || prev === 0 ? null : Math.round(((cur - prev) / prev) * 100));

async function chiffresAccueil(siteId: string | null): Promise<StatsAccueil | null> {
  if (!siteId) return null;
  const [stats, avis30, avis60] = await Promise.all([
    prisma.searchStatsMonthly.findMany({ where: { siteId }, orderBy: [{ year: "desc" }, { month: "desc" }], take: 2 }),
    prisma.review.count({ where: { siteId, publishedAt: { gte: addDays(-30) } } }),
    prisma.review.count({ where: { siteId, publishedAt: { gte: addDays(-60), lt: addDays(-30) } } }),
  ]);
  const [cur, prev] = stats;
  if (!cur) return null;
  return { visites: cur.clicks, impressions: cur.impressions, avis: avis30, dVisites: evol(cur.clicks, prev?.clicks), dImpressions: evol(cur.impressions, prev?.impressions), dAvis: avis30 - avis60 === 0 && avis60 === 0 ? null : avis30 - avis60, hrefResultats: `/sites/${siteId}/resultats`, hrefAvis: `/sites/${siteId}/avis` };
}
