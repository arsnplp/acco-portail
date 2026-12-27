import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireTeam } from "@/lib/auth";
import { estExterne } from "@/lib/permissions";
import { whereClientsPour, whereSitesPour } from "@/lib/perimetre";
import { Badge } from "@/components/ui/badge";
import { LogoClient } from "@/components/ui/logo-client";
import { addDays, fmtDate, daysUntil } from "@/lib/format";
import { fmtDayTime, teamName, todayBounds } from "@/lib/crm";
import { PROJECT_STEPS } from "@/lib/labels";
import { clientsAvecRdvAVenir, derniersContacts, JOURS_SANS_CONTACT } from "@/lib/alertes";
import { etatProduction } from "@/lib/production";
import { cn } from "@/lib/cn";
import { BellIcon, FactoryIcon, FileTextIcon, GlobeIcon, ListChecksIcon, PlusIcon, ScrollTextIcon, TargetIcon, UsersRoundIcon } from "lucide-react";
import { BandeauInfo, BoutonTrait, Chiffre, Panneau, Raccourci } from "@/components/ui/v55";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "Suivi client" };

/**
 * Tableau d'accueil commercial (2.3) : compteurs + listes concrètes + liens directs. Commun à tous les commerciaux,
 * limité par défaut à « ma responsabilité » avec accès à tout ; chaque élément pointe vers l'objet réel.
 */
export default async function SuiviPage({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const me = await requireTeam();
  const sp = await searchParams;
  const externe = estExterne(me);
  const moi = sp.vue !== "tous" && !externe;
  const whereClient = moi ? { OR: [{ commercialId: me.id }, { developpeurId: me.id }, { sites: { some: { developpeurId: me.id } } }] } : whereClientsPour(me);
  const now = new Date();
  const in90 = addDays(90);
  const [sites, rdvAPlanifier, clients, commandes, demandes, parrainages, docs, taches, echeances] = await Promise.all([
    prisma.site.findMany({ where: { status: "EN_CREATION", ...whereSitesPour(me), ...(moi ? { client: whereClient } : {}) }, orderBy: [{ etapeAt: "asc" }], select: { id: true, name: true, projectStep: true, version: true, deadlineV1: true, deadlineV2: true, deadlineLivraison: true, client: { select: { id: true, name: true, logoMiniPath: true, commercial: { select: { firstName: true, email: true } } } }, developpeur: { select: { firstName: true, email: true } } } }),
    prisma.tacheClient.findMany({ where: { statut: "A_FAIRE", type: "RDV_A_PLANIFIER", client: whereClient, ...(moi ? { OR: [{ responsableId: me.id }, { responsableId: null }] } : {}) }, orderBy: { createdAt: "desc" }, take: 20, include: { client: { select: { id: true, name: true, logoMiniPath: true } }, site: { select: { name: true } } } }),
    prisma.client.findMany({ where: { archivedAt: null, ...whereClient }, select: { id: true, name: true, logoMiniPath: true, createdAt: true, commercial: { select: { firstName: true, email: true } } } }),
    prisma.order.findMany({ where: { status: "A_TRAITER", client: whereClient }, orderBy: { createdAt: "desc" }, take: 20, include: { client: { select: { id: true, name: true, logoMiniPath: true } }, offer: { select: { name: true } }, site: { select: { name: true } } } }),
    prisma.changeRequest.findMany({ where: { status: { in: ["RECUE", "A_VALIDER"] }, site: { client: whereClient, ...whereSitesPour(me) } }, orderBy: { createdAt: "desc" }, take: 20, include: { site: { select: { id: true, name: true, client: { select: { id: true, name: true, logoMiniPath: true } } } } } }),
    externe ? [] : prisma.referral.findMany({ where: { status: { in: ["ENVOYEE", "CONTACTEE"] }, referrer: whereClient }, orderBy: { createdAt: "desc" }, take: 20, include: { referrer: { select: { id: true, name: true, logoMiniPath: true } }, referred: { select: { id: true, name: true } } } }),
    prisma.documentRequest.findMany({ where: { status: "EN_ATTENTE", direction: "VERS_CLIENT", client: whereClient }, orderBy: { createdAt: "asc" }, take: 30, include: { client: { select: { id: true, name: true, logoMiniPath: true } }, site: { select: { name: true } }, requester: { select: { firstName: true, email: true } } } }),
    prisma.tacheClient.findMany({ where: { statut: "A_FAIRE", type: { not: "RDV_A_PLANIFIER" }, client: whereClient, ...(moi ? { responsableId: me.id } : {}) }, orderBy: [{ echeance: { sort: "asc", nulls: "last" } }], take: 30, include: { client: { select: { id: true, name: true, logoMiniPath: true } }, responsable: { select: { firstName: true, email: true } } } }),
    externe ? [] : prisma.contrat.findMany({ where: { statut: "SIGNE", finEngagement: { gte: now, lte: in90 }, client: whereClient }, orderBy: { finEngagement: "asc" }, include: { client: { select: { id: true, name: true, logoMiniPath: true } } } }),
  ]);
  const etats = await Promise.all(sites.map((s) => etatProduction(s.id)));
  const [contacts, rdvs] = await Promise.all([derniersContacts(clients.map((c) => c.id)), clientsAvecRdvAVenir(clients.map((c) => c.id))]);
  const { end } = todayBounds();
  const sansContact = clients.map((c) => ({ c, j: Math.floor((end.getTime() - (contacts.get(c.id) ?? c.createdAt).getTime()) / 86400_000), jamais: !contacts.get(c.id) })).filter((x) => x.j >= JOURS_SANS_CONTACT && !rdvs.has(x.c.id)).sort((a, b) => b.j - a.j);
  const retard = taches.filter((t) => t.echeance && t.echeance < now).length;
  const C = ({ c, children, href }: { c: { id: string; name: string; logoMiniPath: string | null }; children: React.ReactNode; href?: string }) => (
    <div className="flex items-center gap-3 border-b border-border py-3.5 last:border-b-0">
      <LogoClient id={c.id} name={c.name} logo={c.logoMiniPath} size={36} />
      <Link href={href ?? `/admin/clients/${c.id}`} className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 [&>p:first-child]:text-[14px] [&>p:first-child]:font-bold"><div className="min-w-0 flex-1 basis-60">{children}</div></Link>
      <BoutonTrait href={href ?? `/admin/clients/${c.id}`}>Voir</BoutonTrait>
    </div>
  );
  /** Ordre fixé par la Direction ; les sections vides passent sous celles qui ont des éléments, sans changer leur ordre relatif. */
  const sections = [
    { key: "sites", n: sites.length, el: (
      <Panneau sousTitre="Projets, étapes, responsable et prochain jalon" action={<BoutonTrait href="/admin/production">Kanban</BoutonTrait>} titre={<>Sites en cours de création ({sites.length})</>} corps="px-6 py-1">
          <div>{sites.map((s, i) => { const step = PROJECT_STEPS.find((p) => p.key === s.projectStep)!; const dl = s[step.deadline]; const e = etats[i]; return (
            <C key={s.id} c={s.client} href={`/admin/sites/${s.id}`}><p className="truncate text-sm font-semibold text-title">{s.name} <span className="font-normal text-text">· {step.label} · V{s.version}</span></p><p className="truncate text-xs text-text">{s.client.name} · réf. {s.client.commercial ? teamName(s.client.commercial) : "—"} · dev {s.developpeur ? teamName(s.developpeur) : "—"}{dl ? ` · ${step.deadline === "deadlineV1" ? "V1" : step.deadline === "deadlineV2" ? "V2" : "livraison"} le ${fmtDate(dl)}${dl < now ? " (retard)" : ""}` : ""}</p>{e.blocages.length > 0 && <p className="truncate text-xs text-pink">{e.blocages[0]}</p>}{e.actions.length > 0 && <p className="truncate text-xs text-blue">→ {e.actions[0]}</p>}</C>
          ); })}{sites.length === 0 && <p className="text-sm text-text">Aucun site en création.</p>}</div>
      </Panneau>
    ) },
    { key: "rdv", n: rdvAPlanifier.length, el: (
      <Panneau sousTitre="Maquettes, modifications finalisées et livraisons" action={<BoutonTrait href="/admin/taches?type=RDV_A_PLANIFIER">Toutes</BoutonTrait>} titre={<>Rendez-vous à planifier ({rdvAPlanifier.length})</>} corps="px-6 py-1">
          <div>{rdvAPlanifier.map((t) => <C key={t.id} c={t.client} href={`/admin/clients/${t.client.id}?onglet=taches`}><p className="truncate text-sm font-semibold text-title">{t.titre}</p><p className="truncate text-xs text-text">{t.client.name}{t.site ? ` · ${t.site.name}` : ""} · {fmtDayTime(t.createdAt)}{t.source ? ` · ${t.source}` : ""} · fixer le RDV depuis la fiche</p></C>)}{rdvAPlanifier.length === 0 && <p className="text-sm text-text">Rien à planifier : maquettes et versions prêtes apparaissent ici.</p>}</div>
      </Panneau>
    ) },
    { key: "taches", n: taches.length, el: (
      <Panneau sousTitre="Tâches d’après-vente et relances, par échéance" action={<BoutonTrait href="/admin/taches">Toutes</BoutonTrait>} titre={<>Tâches et relances prioritaires ({taches.length})</>} corps="px-6 py-1">
          <div>{taches.slice(0, 12).map((t) => <C key={t.id} c={t.client} href={`/admin/clients/${t.client.id}?onglet=taches`}><p className="truncate text-sm font-semibold text-title">{t.titre}</p><p className={cn("text-xs", t.echeance && t.echeance < now ? "text-pink" : "text-text")}>{t.client.name} · {t.echeance ? `${t.echeance < now ? "en retard · " : ""}${fmtDate(t.echeance)}` : "sans échéance"} · {t.responsable ? teamName(t.responsable) : "sans responsable"}</p></C>)}{taches.length === 0 && <p className="text-sm text-text">Aucune tâche en attente.</p>}</div>
      </Panneau>
    ) },
    { key: "commandes", n: commandes.length + demandes.length, el: (
      <Panneau sousTitre="Interventions et demandes des clients" action={<BoutonTrait href="/admin/clients?alerte=demandes">Tout voir</BoutonTrait>} titre={<>Commandes et demandes à traiter ({commandes.length + demandes.length})</>} corps="px-6 py-1">
          <div>{commandes.map((o) => <C key={o.id} c={o.client} href="/admin/commandes"><p className="truncate text-sm font-semibold text-title">Commande : {o.offer.name}{o.site ? ` pour ${o.site.name}` : ""}</p><p className="text-xs text-text">{o.client.name} · {fmtDayTime(o.createdAt)}</p></C>)}{demandes.map((d) => <C key={d.id} c={d.site.client} href="/admin/modifications"><p className="truncate text-sm font-semibold text-title">Modification : {d.title}</p><p className="text-xs text-text">{d.site.client.name} · {d.site.name} · {fmtDayTime(d.createdAt)}</p></C>)}{commandes.length + demandes.length === 0 && <p className="text-sm text-text">Rien à traiter.</p>}</div>
      </Panneau>
    ) },
    { key: "parrainages", n: parrainages.length, el: externe ? null : (
      <Panneau sousTitre="Filleuls à appeler" action={<BoutonTrait href="/admin/recommandations">Toutes</BoutonTrait>} titre={<>Parrainages à qualifier ({parrainages.length})</>} corps="px-6 py-1">
          <div>{parrainages.map((r) => <C key={r.id} c={r.referrer} href="/admin/recommandations"><p className="truncate text-sm font-semibold text-title">{r.contactName ?? "Contact"} <Badge tone={r.status === "ENVOYEE" ? "blue" : "yellow"}>{r.status === "ENVOYEE" ? "à qualifier" : "contacté"}</Badge></p><p className="text-xs text-text">parrain : {r.referrer.name}{r.referred ? ` · prospect : ${r.referred.name}` : ""} · {fmtDate(r.createdAt)}</p></C>)}{parrainages.length === 0 && <p className="text-sm text-text">Aucune recommandation en attente.</p>}</div>
      </Panneau>
    ) },
    { key: "docs", n: docs.length, el: (
      <Panneau sousTitre="Documents à récupérer auprès des clients" action={<BoutonTrait href="/admin/clients?alerte=docs">Tout voir</BoutonTrait>} titre={<>Documents attendus du client ({docs.length})</>} corps="px-6 py-1">
          <div>{docs.map((d) => <C key={d.id} c={d.client} href={`/admin/clients/${d.client.id}/documents`}><p className="truncate text-sm font-semibold text-title">{d.kind.toLowerCase()}{d.site ? ` · ${d.site.name}` : ""}{d.message ? ` · ${d.message}` : ""}</p><p className="text-xs text-text">{d.client.name} · demandé le {fmtDate(d.createdAt)}{d.requester ? ` par ${teamName(d.requester)}` : ""} · non reçu</p></C>)}{docs.length === 0 && <p className="text-sm text-text">Rien d’attendu.</p>}</div>
      </Panneau>
    ) },
    { key: "sansContact", n: sansContact.length, el: (
      <Panneau sousTitre="Sans rendez-vous futur connu · règle métier de suivi" action={<BoutonTrait href="/admin/clients?alerte=60j">Voir</BoutonTrait>} titre={<>Sans échange depuis {JOURS_SANS_CONTACT} jours ({sansContact.length})</>} corps="px-6 py-1">
          <div>{sansContact.slice(0, 12).map(({ c, j, jamais }) => <C key={c.id} c={c}><p className="truncate text-sm font-semibold text-title">{c.name}</p><p className="text-xs text-pink">{jamais ? `aucun échange tracé · client depuis ${j} j` : `dernier échange il y a ${j} j`}{c.commercial ? ` · ${teamName(c.commercial)}` : ""}</p></C>)}{sansContact.length === 0 && <p className="text-sm text-text">Tous les clients ont eu un échange récent ou un RDV prévu.</p>}</div>
      </Panneau>
    ) },
    { key: "echeances", n: echeances.length, el: externe ? null : (
      <Panneau sousTitre="Fins d’engagement et préavis" titre={<>Échéances contractuelles sous 90 jours ({echeances.length})</>} corps="px-6 py-1">
          <div>{echeances.map((c) => <C key={c.id} c={c.client!} href={`/admin/contrats/${c.id}`}><p className="truncate text-sm font-semibold text-title">{c.client!.name} · {c.reference}</p><p className="text-xs text-text">fin le {fmtDate(c.finEngagement!)} · préavis {c.preavisJours} j</p><Badge tone={daysUntil(c.finEngagement!) <= 30 ? "pink" : "yellow"}>dans {daysUntil(c.finEngagement!)} j</Badge></C>)}{echeances.length === 0 && <p className="text-sm text-text">Aucune échéance sous 90 jours.</p>}</div>
      </Panneau>
    ) },
  ].filter((s) => s.el);
  const ordonnees = [...sections.filter((s) => s.n > 0), ...sections.filter((s) => s.n === 0)];
  const raccourcis = [
    ...(externe ? [] : [{ href: "/admin/offres", icon: TargetIcon, titre: "Prestations & Marketing", detail: "Missions, Google, réseaux sociaux" }]),
    { href: "/admin/blog", icon: FileTextIcon, titre: "Articles de blog", detail: "Briefs, rédaction et validations" },
    externe ? { href: "/admin/modifications", icon: BellIcon, titre: "Modifications", detail: "Demandes de modification des sites" } : { href: "/admin/demandes", icon: BellIcon, titre: "Demandes clients", detail: "À traiter et à attribuer" },
    ...(externe ? [] : [{ href: "/admin/contrats", icon: ScrollTextIcon, titre: "Contrats & devis", detail: "Documents et signatures" }]),
    { href: "/admin/clients", icon: GlobeIcon, titre: "Espace client", detail: "Parcours client et suivi" },
  ];
  return (
    <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 lg:px-10 lg:py-7">
      <PageHeader titre={<>Bonjour{me.firstName ? ` ${me.firstName}` : ""} 👋</>} sousTitre="Voici ce qui nécessite votre attention aujourd’hui." photo="dashboard" sombre
        actions={!externe && <><Button href="/admin/taches" size="sm" className="!rounded-[8px] !bg-white !text-black"><PlusIcon size={15} /> Nouvelle tâche</Button><Button href="/admin/contrats/nouveau" size="sm" className="!rounded-[8px] !bg-white !text-black">Nouveau contrat</Button></>} />

      <div className="mt-8 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">{raccourcis.map((r) => <Raccourci key={r.href} {...r} />)}</div>

      <div className="mt-7">
        <BandeauInfo action={!externe && <div className="flex rounded-full border border-border bg-bg p-0.5"><Link replace href="/admin/suivi" className={cn("rounded-full px-3 py-1", moi ? "bg-title font-bold text-bg" : "text-text hover:text-title")}>Ma responsabilité</Link><Link replace href="/admin/suivi?vue=tous" className={cn("rounded-full px-3 py-1", !moi ? "bg-title font-bold text-bg" : "text-text hover:text-title")}>Tous les clients</Link></div>}>
          Vue <strong className="mx-1 text-title">{moi ? "Ma responsabilité" : externe ? "Mes projets" : "Tous les clients"}</strong> · {clients.length} client{clients.length > 1 ? "s" : ""} · les chiffres viennent des objets réels (sites, tâches, demandes, contrats), chaque ligne ouvre le dossier concerné.
        </BandeauInfo>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Chiffre libelle="Clients actifs" valeur={clients.length} detail={moi ? "Dans ma responsabilité" : "Portefeuille ACCO LAB"} icon={UsersRoundIcon} href="/admin/clients" />
        <Chiffre libelle="Sites en production" valeur={sites.length} detail="Réalisations à suivre" icon={FactoryIcon} href="/admin/production" />
        <Chiffre libelle="Demandes ouvertes" valeur={commandes.length + demandes.length} detail="Commandes et demandes à traiter" icon={BellIcon} href={externe ? "/admin/modifications" : "/admin/demandes"} />
        <Chiffre libelle="Tâches à faire" valeur={taches.length} detail={retard ? `dont ${retard} en retard` : `${rdvAPlanifier.length} RDV à planifier · ${docs.length} document${docs.length > 1 ? "s" : ""} attendu${docs.length > 1 ? "s" : ""}`} icon={ListChecksIcon} href="/admin/taches" alerte={retard > 0} />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        {ordonnees.map((s) => <div key={s.key} className="min-w-0">{s.el}</div>)}
      </div>
    </main>
  );
}
