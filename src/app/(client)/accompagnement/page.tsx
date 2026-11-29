/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ArrowRightIcon, ArrowUpRightIcon, CalendarPlusIcon, CheckIcon, FileTextIcon, HistoryIcon, LifeBuoyIcon, LightbulbIcon, MailIcon, PencilLineIcon, UploadIcon } from "lucide-react";
import { requireClientContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Page } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { fmtDateShort } from "@/lib/format";
import { servicesSouscrits, SERVICES, type ServiceKey } from "@/lib/services-client";
import { PRESTATIONS, PRESTATIONS_EN_AVANT, POINT } from "@/lib/prestations";
import { BannierePhoto } from "@/components/client/banniere-photo";
import { CarteDa2, LigneDa2 } from "@/components/client/da2-ui";
import { SubmitButton } from "@/components/ui/submit-button";
import { demanderPrestation } from "./actions";

export const metadata = { title: "Accompagnement" };

/** Visuels des prestations mises en avant. */
const IMAGES_SERVICES: Partial<Record<string, string>> = { strategy: "/studio/offre-marketing.jpg", photo: "/studio/offre-photo.jpg" };

const Ligne = ({ href, icon, titre, texte, badge }: { href: string; icon: React.ComponentProps<typeof LigneDa2>["icon"]; titre: string; texte: string; badge?: React.ReactNode }) => (
  <div className="relative">{badge && <span className="absolute right-12 top-1/2 z-10 -translate-y-1/2">{badge}</span>}<LigneDa2 href={href} icon={icon} titre={titre} texte={texte} /></div>
);

/** Accompagnement : le conseiller, l'abonnement, les demandes, le travail réalisé et toutes les prestations (remplace l'onglet Messages, maquette V3 ; plus de chat : les échanges sont les e-mails). */
export default async function AccompagnementPage() {
  const { client } = await requireClientContext();
  const [c, souscrits, subs, contrats, sites, modifs, difficultes, rdv, demandees] = await Promise.all([
    prisma.client.findUnique({ where: { id: client.id }, select: { commercial: { select: { firstName: true, lastName: true, avatarUrl: true, email: true } }, developpeur: { select: { firstName: true, lastName: true, avatarUrl: true, email: true } } } }),
    servicesSouscrits(client.id),
    prisma.subscription.findMany({ where: { clientId: client.id, status: "ACTIF" }, select: { id: true, label: true, offer: { select: { name: true } } } }),
    prisma.contrat.findMany({ where: { clientId: client.id, statut: "SIGNE" }, orderBy: { signeAt: "desc" }, take: 3, select: { id: true, titre: true, signeAt: true } }),
    prisma.site.findMany({ where: { clientId: client.id }, orderBy: { createdAt: "asc" }, select: { id: true, name: true } }),
    prisma.changeRequest.count({ where: { site: { clientId: client.id }, status: { not: "TERMINEE" } } }),
    prisma.difficulte.count({ where: { clientId: client.id, statut: { not: "RESOLUE" } } }),
    prisma.rendezVous.findFirst({ where: { clientId: client.id, resultat: "PREVU", debut: { gte: new Date() } }, orderBy: { debut: "asc" }, select: { debut: true, titre: true, meetUrl: true } }),
    prisma.demandeClient.findMany({ where: { clientId: client.id, kind: { startsWith: "prestation_" } }, select: { kind: true } }),
  ]);
  const devisDemandes = new Set(demandees.map((d) => d.kind.replace("prestation_", "")));
  const conseiller = c?.commercial ?? c?.developpeur ?? null;
  const nom = conseiller ? `${conseiller.firstName ?? ""} ${conseiller.lastName ?? ""}`.trim() : "";
  /** « Nous écrire » : toujours vers Bilel. */
  const email = "bilel@acco-lab.fr";
  const inclus = (Object.keys(SERVICES) as ServiceKey[]).filter((k) => souscrits[k]).map((k) => SERVICES[k].label);
  const abonnements = subs.map((s) => s.offer?.name ?? s.label).filter(Boolean);
  const hrefModif = sites.length === 1 ? `/sites/${sites[0].id}/modifications/nouvelle` : "/services";
  const hrefSuiviModifs = sites.length === 1 ? `/sites/${sites[0].id}/modifications` : "/services";
  const demandes = modifs + difficultes;

  return (
    <Page>
      <BannierePhoto image="accompagnement" surtitre="ACCO à vos côtés" titre={<>Vous n’êtes<br />pas seul.</>} souligne texte="Un interlocuteur, une équipe et un accompagnement sur la durée." index="ACCO / Accompagnement" />

      <CarteDa2 className="mb-3 p-4">
        <div className="flex items-center gap-4">
          <span className="flex size-[72px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#ece7e1]">
            {conseiller?.avatarUrl ? <img src={conseiller.avatarUrl} alt="" className="size-full object-cover" /> : <img src="/bannieres/equipe-acco.png" alt="" className="size-[108%] max-w-none object-cover" />}
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[2.4px] text-text">{nom ? "Votre conseiller dédié" : "Votre équipe ACCO"}</p>
            <h2 className="mt-1 text-[26px] font-extrabold leading-tight tracking-[-0.02em] text-title">{nom || "L’équipe ACCO"}.</h2>
            <p className="text-[15px] leading-snug text-text">Un interlocuteur pour vos projets digitaux.</p>
          </div>
        </div>
        {rdv && <p className="mt-3 rounded-[14px] bg-surface-2 px-3 py-2 text-sm text-title">Prochain rendez-vous : {fmtDateShort(rdv.debut)} à {new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }).format(rdv.debut)}{rdv.titre ? ` · ${rdv.titre}` : ""}{rdv.meetUrl ? <> · <a href={rdv.meetUrl} target="_blank" rel="noreferrer" className="underline">Google Meet</a></> : null}</p>}
        <div className="mt-4 flex gap-2">
          <Link href="/accompagnement/rendez-vous" className="inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#111111] px-3 text-[13px] font-bold text-white"><CalendarPlusIcon size={16} strokeWidth={2} className="shrink-0" /> Prendre rendez-vous</Link>
          <a href={`mailto:${email}`} className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-surface px-3 text-[13px] font-bold text-title"><MailIcon size={16} strokeWidth={2} /> Nous écrire</a>
        </div>
      </CarteDa2>

      <CarteDa2 className="mb-6 p-4">
        <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[2.4px] text-text"><span className="size-2 rounded-full bg-green" /> Votre accompagnement</p>
        <h2 className="mt-2 text-[26px] font-extrabold leading-tight tracking-[-0.02em] text-title">{abonnements[0] ?? (inclus.length ? "Votre abonnement" : "Pas encore d’abonnement actif")}.</h2>
        <p className="text-[15px] text-text">{inclus.length ? `${inclus.join(" · ")}${inclus.includes("Site") ? " · suivi technique" : ""}` : "Dès qu’un service est actif, il apparaît ici."}</p>
        {abonnements.length > 1 && <div className="mt-2 flex flex-wrap gap-1.5">{abonnements.map((a, i) => <Badge key={i} tone="green">{a}</Badge>)}</div>}
        {contrats.length > 0 && <ul className="mt-3 divide-y divide-border text-sm">{contrats.map((k) => <li key={k.id} className="flex items-center justify-between py-1.5"><span className="truncate text-title">{k.titre}</span><span className="shrink-0 text-xs text-text">{k.signeAt ? `signé le ${fmtDateShort(k.signeAt)}` : "signé"}</span></li>)}</ul>}
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-[13px] font-bold text-title">
          <Link href="/services" className="flex items-center gap-1 border-b-2 border-title pb-0.5">Voir mes services <ArrowUpRightIcon size={15} strokeWidth={2.4} /></Link>
          <Link href="/compte/documents" className="flex items-center gap-1 border-b-2 border-title pb-0.5">Contrats et documents <ArrowUpRightIcon size={15} strokeWidth={2.4} /></Link>
        </div>
      </CarteDa2>

      <h2 className="mb-3 text-[28px] font-extrabold tracking-[-0.03em] text-title">Mes demandes.</h2>
      <div className="mb-6 grid gap-3">
        {sites.length > 0 && <Ligne href={hrefModif} icon={PencilLineIcon} titre="Modifier mon site" texte="Transmettez votre besoin, nous nous occupons du reste." />}
        <Ligne href={modifs ? hrefSuiviModifs : "/difficultes"} icon={LifeBuoyIcon} titre="Mes demandes en cours" texte={demandes ? `${modifs ? `${modifs} modification${modifs > 1 ? "s" : ""}` : ""}${modifs && difficultes ? " · " : ""}${difficultes ? `${difficultes} difficulté${difficultes > 1 ? "s" : ""}` : ""} à suivre` : "Aucune demande en cours. Un souci ? Signalez-le ici."} badge={demandes ? <Badge tone="yellow">{demandes}</Badge> : undefined} />
        <Ligne href="/accompagnement/echanges" icon={MailIcon} titre="Mes échanges" texte="Les e-mails échangés avec votre équipe." />
        <Ligne href="/compte/documents" icon={UploadIcon} titre="Transmettre un document" texte="Envoyez une ressource à votre conseiller." />
      </div>

      <h2 className="mb-3 text-[28px] font-extrabold tracking-[-0.03em] text-title">Notre travail pour vous.</h2>
      <div className="mb-6 grid gap-3">
        <Ligne href="/historique" icon={HistoryIcon} titre="Interventions ACCO" texte="Tout ce que nous avons fait pour vous, mois par mois." />
        <Ligne href="/conseils" icon={LightbulbIcon} titre="Nos conseils" texte="Vos prochaines actions pour faire venir des clients." />
      </div>

      <div className="mb-4 flex items-start justify-between gap-3">
        <h2 className="relative text-[28px] font-extrabold tracking-[-0.03em] text-title">Nos services.<span aria-hidden className="absolute -bottom-2 left-4 block h-[5px] w-[60px] rounded-full bg-yellow [transform:rotate(-4deg)]" /></h2>
        <Link href="/accompagnement/services" className="mt-2 flex shrink-0 items-center gap-1 text-[14px] text-text">Tous nos services <ArrowUpRightIcon size={15} strokeWidth={2} /></Link>
      </div>
      <div className="grid gap-3">
        {PRESTATIONS_EN_AVANT.map((k) => { const p = PRESTATIONS[k]; return (
          <CarteDa2 key={k} className="p-3">
            <div className="flex items-stretch gap-3.5">
              <span className="relative w-[36%] shrink-0 overflow-hidden rounded-[16px]">
                <img src={IMAGES_SERVICES[k] ?? "/studio/offre-marketing.jpg"} alt="" className="size-full object-cover" loading="lazy" />
                <span aria-hidden className={`absolute -bottom-7 -left-7 size-16 rounded-full ${p.couleur === "green" ? "bg-green" : p.couleur === "blue" ? "bg-blue" : p.couleur === "pink" ? "bg-pink" : "bg-yellow"}`} />
              </span>
              <div className="min-w-0 flex-1 py-1">
                <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[2.4px] text-text"><span className={`size-2 rounded-full ${POINT[p.couleur]}`} /> Aller plus loin</p>
                <h3 className="mt-1.5 text-[21px] font-extrabold leading-[1.15] tracking-[-0.02em] text-title">{p.titre}.</h3>
                <p className="mt-1 text-[13.5px] leading-snug text-text">{p.texte}</p>
                {devisDemandes.has(k)
                  ? <p className="mt-3 flex items-center gap-1.5 text-[13px] font-bold text-green"><CheckIcon size={15} strokeWidth={2.5} /> Devis demandé, réponse par e-mail</p>
                  : <form action={demanderPrestation.bind(null, k)} className="mt-3"><SubmitButton pendingLabel="Envoi…" className="h-10 rounded-full! bg-[#111111] px-4 text-[13px] font-bold text-white">Demander un devis <ArrowRightIcon size={15} strokeWidth={2.4} /></SubmitButton></form>}
              </div>
            </div>
          </CarteDa2>
        ); })}
      </div>
      <Link href="/accompagnement/services" className="mt-3 inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-full border border-border bg-surface text-[16px] font-bold text-title"><FileTextIcon size={20} strokeWidth={2} /> Explorer tous les services</Link>
    </Page>
  );
}
