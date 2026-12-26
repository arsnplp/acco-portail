import Link from "next/link";
import { AlertTriangleIcon, ArrowRightIcon, BellIcon, ListChecksIcon, PencilLineIcon, BotIcon, CalendarIcon, CreditCardIcon, FileSignatureIcon, FileTextIcon, GlobeIcon, HistoryIcon, LayersIcon, LockIcon, MailIcon, MapPinIcon, MessageSquareIcon, PhoneIcon, PlusIcon, StarIcon, UserCheckIcon, UsersIcon } from "lucide-react";
import { BoutonTrait, Panneau } from "@/components/ui/v55";
import { NoterEchange, TacheRapide } from "../apercu-forms";
import { TacheButtons } from "../forms";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SITE_STATUS, stepLabel } from "@/lib/labels";
import { fmtDate, fmtPrice } from "@/lib/format";
import { contactName, fmtDayTime, teamName } from "@/lib/crm";
import { CONTRAT_STATUT, MOYEN_PAIEMENT_LABEL } from "@/lib/contrats";
import { enBref } from "@/lib/en-bref";
import { timelineClient, CANAUX_CONTACT } from "@/lib/timeline";
import { JOURS_SANS_CONTACT } from "@/lib/alertes";
import { InfosForm, LegalForm, NoteInterneForm, SyntheseButton } from "../forms";
import { SuiviForm } from "../suivi-forms";
import { MODULES, SELECT_EQUIPE, estCommercial } from "@/lib/roles";
import { parisDay } from "@/lib/crm";
import { can } from "@/lib/permissions";
import { agitCommeReferent } from "@/lib/delegations";
import { lien, type Ctx } from "./ctx";
import { BoutonAppel } from "@/components/crm/bouton-appel";

/** Page principale (4.2) : identité, contacts, contrats, sites, référent, dernières interactions, alertes, finance, notes internes, En bref / synthèse IA. */
export async function Apercu({ clientId, me, finance, externe, ia }: Ctx & { ia: boolean }) {
  const now = new Date();
  const [client, bref, interactions, taches, rdvs, docsAttendus, commandes, modifs, notes, synthese, delegations] = await Promise.all([
    prisma.client.findUniqueOrThrow({ where: { id: clientId }, include: {
      sites: { orderBy: { createdAt: "asc" }, include: { developpeur: { select: { firstName: true, email: true } }, subscriptions: { where: { status: "ACTIF" }, select: { label: true } } } },
      contrats: { orderBy: { createdAt: "desc" }, select: { id: true, reference: true, titre: true, statut: true, formule: true, montantMensuelHt: true, montantPonctuelHt: true, moyenPaiement: true, signeAt: true, debutEngagement: true, finEngagement: true, preavisJours: true, reconductionMois: true, premierPaiementAt: true, impayeAt: true, regulariseAt: true, parentId: true, site: { select: { name: true } } } },
      contacts: { orderBy: [{ principal: "desc" }, { createdAt: "asc" }] },
      crmProspect: { select: { id: true, contacts: { orderBy: [{ principal: "desc" }, { createdAt: "asc" }] } } },
      commercial: { select: { id: true, firstName: true, email: true } },
    } }),
    enBref(clientId, { finance }),
    timelineClient(clientId, { canaux: CANAUX_CONTACT, limite: 6 }),
    prisma.tacheClient.findMany({ where: { clientId, statut: "A_FAIRE" }, orderBy: [{ echeance: { sort: "asc", nulls: "last" } }], take: 8, include: { responsable: { select: { firstName: true, email: true } } } }),
    prisma.rendezVous.findMany({ where: { clientId, resultat: "PREVU", debut: { gte: now } }, orderBy: { debut: "asc" }, take: 3 }),
    prisma.documentRequest.findMany({ where: { clientId, status: "EN_ATTENTE", direction: "VERS_CLIENT" }, include: { site: { select: { name: true } }, requester: { select: { firstName: true, email: true } } } }),
    prisma.order.findMany({ where: { clientId, status: "A_TRAITER" }, include: { offer: { select: { name: true } }, site: { select: { name: true } } } }),
    prisma.changeRequest.findMany({ where: { site: { clientId }, status: { in: ["RECUE", "A_VALIDER"] } }, include: { site: { select: { name: true } } }, take: 8 }),
    externe ? [] : prisma.echange.findMany({ where: { clientId, type: "NOTE", origine: "saisie" }, orderBy: { date: "desc" }, take: 5, include: { auteur: { select: { firstName: true, email: true } } } }),
    prisma.setting.findUnique({ where: { key: `synthese_client:${clientId}` } }),
    client_delegations(clientId),
  ]);
  const equipe = externe ? [] : await prisma.user.findMany({ where: { role: { in: MODULES.suivi } }, orderBy: { firstName: "asc" }, select: { id: true, firstName: true, ...SELECT_EQUIPE } });
  const peutAttribuer = !externe && (can(me, "attribuer") || (await agitCommeReferent(me.id, client)));
  const contacts = dedupe([...client.contacts, ...(client.crmProspect?.contacts ?? [])]);
  const synth = synthese ? (JSON.parse(synthese.value) as { texte: string; at: string; par: string }) : null;
  const alertes = [
    ...taches.filter((t) => t.echeance && t.echeance < now).map((t) => ({ tone: "pink" as const, texte: `Tâche en retard : ${t.titre}`, href: lien(clientId, "taches") })),
    ...(finance ? client.contrats.filter((c) => c.impayeAt && !c.regulariseAt).map((c) => ({ tone: "pink" as const, texte: `Impayé signalé sur ${c.reference}`, href: `/admin/contrats/${c.id}` })) : []),
    ...taches.filter((t) => t.type === "RDV_A_PLANIFIER").map((t) => ({ tone: "blue" as const, texte: `RDV à fixer : ${t.titre}`, href: lien(clientId, "taches") })),
    ...(externe ? [] : client.contrats.filter((c) => c.statut === "ENVOYE" || c.statut === "CONSULTE").map((c) => ({ tone: "blue" as const, texte: `Contrat ${c.reference} ${CONTRAT_STATUT[c.statut].label.toLowerCase()}, non signé`, href: `/admin/contrats/${c.id}` }))),
    ...(externe ? [] : client.contrats.filter((c) => c.statut === "SIGNE" && c.finEngagement && c.finEngagement > now && c.finEngagement.getTime() - now.getTime() < 90 * 86400_000).map((c) => ({ tone: "blue" as const, texte: `Échéance ${c.reference} le ${fmtDate(c.finEngagement!)} (préavis ${c.preavisJours} j)`, href: `/admin/contrats/${c.id}` }))),
    ...((bref.jours === null || bref.jours >= JOURS_SANS_CONTACT) && bref.rdvAVenir === 0 ? [{ tone: "pink" as const, texte: `Aucun échange depuis ${bref.jours === null ? "le début" : `${bref.jours} jours`}, pas de RDV prévu`, href: lien(clientId, "taches") }] : []),
  ];
  const demandes = [
    ...modifs.map((m) => ({ texte: `${m.title} (${m.site.name})`, etat: m.status === "A_VALIDER" ? "À valider" : "À traiter", href: "/admin/modifications" })),
    ...commandes.map((o) => ({ texte: `Commande : ${o.offer.name}${o.site ? ` pour ${o.site.name}` : ""}`, etat: "À traiter", href: "/admin/commandes" })),
    ...docsAttendus.map((d) => ({ texte: `Attendu du client : ${d.kind.toLowerCase()}${d.site ? ` (${d.site.name})` : ""}`, etat: "En attente", href: `/admin/clients/${clientId}/documents` })),
  ];
  const mensuel = client.contrats.filter((c) => c.statut === "SIGNE").reduce((a, c) => a + c.montantMensuelHt, 0);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)]">
      <div className="min-w-0">
        {/* 7. Alertes et actions nécessaires : en tête, priorité à ce qui est réellement à faire */}
        {alertes.length > 0 && (
          <section className="mb-5 rounded-[10px] border border-pink/30 bg-pink/5 p-4">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-text uppercase"><AlertTriangleIcon size={13} aria-hidden /> Actions nécessaires ({alertes.length})</p>
            <ul className="grid gap-1 sm:grid-cols-2">
              {alertes.map((a, i) => <li key={i}><Link href={a.href} className="flex items-start gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-surface-2"><span className={`mt-1.5 size-2 shrink-0 rounded-full bg-${a.tone}`} aria-hidden /><span className="text-text-strong">{a.texte}</span></Link></li>)}
            </ul>
          </section>
        )}

        <div className="grid gap-5 xl:grid-cols-2">
        {/* 2. Contacts */}
        <Panneau icon={UserCheckIcon} titre={<>Contacts ({contacts.length})</>} action={<BoutonTrait href={lien(clientId, "contacts")}>Gérer</BoutonTrait>} corps="px-6 py-2">
          {contacts.slice(0, 4).map((c) => {
            const nom = contactName(c) ?? "Contact";
            return (
              <div key={c.id} className="flex items-center gap-3 border-b border-border py-3 last:border-b-0">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[13px] font-bold text-title">{nom.split(/\s+/).slice(0, 2).map((x) => x[0]?.toUpperCase() ?? "").join("")}</span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate text-[14px] font-bold text-title">{nom}{c.principal && <StarIcon size={12} className="shrink-0 fill-yellow text-yellow" aria-label="Contact principal" />}</p>
                  <p className="truncate text-xs text-text">{[c.fonction, c.telephone, c.email].filter(Boolean).join(" · ") || "—"}</p>
                </div>
                {c.telephone && <BoutonAppel tel={c.telephone} className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border text-title hover:border-title"><PhoneIcon size={15} aria-label="Appeler" /></BoutonAppel>}
                {c.email && <a href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(c.email)}`} target="_blank" rel="noreferrer" aria-label="Écrire" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border text-title hover:border-title"><MailIcon size={15} /></a>}
              </div>
            );
          })}
          {contacts.length > 4 && <Link href={lien(clientId, "contacts")} className="block py-2 text-xs text-text hover:text-title">+ {contacts.length - 4} autre{contacts.length - 4 > 1 ? "s" : ""}</Link>}
          <Link href={lien(clientId, "contacts")} className="flex items-center gap-2 py-3 text-[13px] font-bold text-blue hover:underline"><PlusIcon size={15} /> {contacts.length ? "Ajouter un contact" : "Aucun interlocuteur : ajouter un contact"}</Link>
        </Panneau>
        {!externe && (
          <Panneau icon={PencilLineIcon} titre="Noter un échange" corps="px-6 py-4">
            <NoterEchange clientId={clientId} />
          </Panneau>
        )}
        </div>

        {/* Tâches et RDV (maquette) : à faire, RDV à venir, saisie rapide */}
        <Panneau className="mt-5" icon={ListChecksIcon} titre="Tâches et RDV" action={<BoutonTrait href={lien(clientId, "taches")}>Tout voir</BoutonTrait>} corps="px-6 py-2">
          {taches.length === 0 && rdvs.length === 0 && <p className="border-b border-border py-3 text-sm text-text">Rien à faire pour ce client.</p>}
          {taches.map((t) => {
            const retard = !!t.echeance && t.echeance < now;
            return (
              <div key={t.id} className="flex items-center gap-3 border-b border-border py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-bold text-title">{t.titre}</p>
                  <p className="truncate text-[11px] text-text">{t.responsable ? teamName(t.responsable) : "Sans responsable"}</p>
                </div>
                {t.echeance && <span className={`flex shrink-0 items-center gap-1 text-[11px] font-bold ${retard ? "text-pink" : "text-text"}`}><CalendarIcon size={13} aria-hidden /> {fmtDate(t.echeance)}</span>}
                <TacheButtons clientId={clientId} tacheId={t.id} />
              </div>
            );
          })}
          {rdvs.map((r) => (
            <Link key={r.id} href={lien(clientId, "taches")} className="flex items-center gap-3 border-b border-border py-3 hover:opacity-80">
              <CalendarIcon size={15} className="shrink-0 text-blue" aria-hidden />
              <p className="min-w-0 flex-1 truncate text-[13px] font-bold text-title">RDV{r.titre ? ` : ${r.titre}` : ""}</p>
              <span className="shrink-0 text-[11px] font-bold text-blue">{fmtDayTime(r.debut)}</span>
            </Link>
          ))}
          <TacheRapide clientId={clientId} optionsHref={lien(clientId, "taches")} />
          <div className="pb-2" />
        </Panneau>

        {/* Demandes du client : modifications, commandes, documents attendus */}
        <Panneau className="mt-5" icon={BellIcon} titre="Demandes du client" action={<BoutonTrait href={lien(clientId, "demandes")}>Tout voir</BoutonTrait>} corps="px-6 py-2">
          {demandes.length === 0 && <p className="border-b border-border py-3 text-sm text-text">Aucune demande en cours.</p>}
          {demandes.map((d, n) => (
            <Link key={n} href={d.href} className="flex items-center gap-3 border-b border-border py-3 hover:opacity-80">
              <p className="min-w-0 flex-1 truncate text-[13px] font-bold text-title">{d.texte}</p>
              <span className="shrink-0 text-[11px] text-text">{d.etat}</span>
            </Link>
          ))}
          <Link href={lien(clientId, "demandes")} className="flex items-center gap-2 py-3 text-[13px] font-bold text-blue hover:underline"><PlusIcon size={15} /> Ajouter une demande</Link>
        </Panneau>

        {/* 6. Dernières interactions */}
        <Panneau className="mt-5" icon={HistoryIcon} titre="Historique" action={<BoutonTrait href={lien(clientId, "activite")}>Tout voir</BoutonTrait>} corps="px-6 py-2">
          {interactions.length === 0 ? <p className="py-3 text-sm text-text">Aucun échange tracé (email, appel, RDV, compte rendu).</p> : interactions.map((i) => {
            const Icone = i.canal === "email" ? MailIcon : i.canal === "appel" ? PhoneIcon : i.canal === "rdv" ? CalendarIcon : MessageSquareIcon;
            return (
              <Link key={i.id} href={lien(clientId, i.canal === "email" ? "emails" : i.canal === "appel" ? "appels" : "activite")} className="flex items-start gap-3 border-b border-border py-3 last:border-b-0 hover:opacity-80">
                <Icone size={15} className="mt-0.5 shrink-0 text-text" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-bold text-title">{entites(i.titre)}</p>
                  <p className="truncate text-[11px] text-text">{fmtDayTime(i.date)}{i.auteur ? ` · ${i.auteur}` : ""}{i.contact ? ` · ${i.contact}` : ""}{i.texte ? ` · ${entites(i.texte).slice(0, 90)}` : ""}</p>
                </div>
              </Link>
            );
          })}
        </Panneau>

        {/* 1. Identité */}
        <Panneau className="mt-5" icon={UsersIcon} action={externe ? undefined : <InfosForm client={{ id: client.id, name: client.name, address: client.address, phone: client.phone, email: client.email, siren: client.siren, secteur: client.secteur }} />} titre={<>Identité</>} corps="space-y-2 px-6 py-4">
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {client.phone && <BoutonAppel tel={client.phone} className="flex items-center gap-1.5 text-title hover:underline"><PhoneIcon size={14} className="text-text" aria-hidden /> {client.phone}</BoutonAppel>}
            {client.email && <a href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(client.email)}`} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-title hover:underline"><MessageSquareIcon size={14} className="text-text" aria-hidden /> {client.email}</a>}
            {client.address && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(client.address)}`} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-text-strong hover:underline"><MapPinIcon size={14} className="text-text" aria-hidden /> {client.address}</a>}
            {client.siren && <span className="text-text">SIREN {client.siren}</span>}
            {client.gmbUrl && <a href={client.gmbUrl} target="_blank" rel="noreferrer" className="text-text-strong hover:underline">Fiche Google</a>}
            {client.sites.filter((s) => s.url).map((s) => <a key={s.id} href={s.url!} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-text-strong hover:underline"><GlobeIcon size={13} aria-hidden /> {s.url!.replace(/^https?:\/\//, "")}</a>)}
          </div>
          {!client.phone && !client.email && !client.address && <p className="text-xs text-muted">Coordonnées non renseignées.</p>}
        </Panneau>

        {/* 1 bis. Informations légales : base des contrats générés automatiquement. */}
        <Panneau className="mt-5" icon={FileSignatureIcon} action={externe ? undefined : <LegalForm client={{ id: client.id, siret: client.siret, siren: client.siren, formeJuridique: client.formeJuridique, tvaIntra: client.tvaIntra, rcsVille: client.rcsVille, capitalEuros: client.capitalEuros, representantNom: client.representantNom, representantFonction: client.representantFonction, address: client.address }} />} titre={<>Informations légales</>} corps="px-6 py-4">
          {(() => {
            const lignes = [
              client.formeJuridique && `${client.formeJuridique}${client.capitalEuros ? ` au capital de ${client.capitalEuros.toLocaleString("fr-FR")} €` : ""}`,
              client.siret ? `SIRET ${client.siret.replace(/(\d{3})(\d{3})(\d{3})(\d{5})/, "$1 $2 $3 $4")}` : client.siren ? `SIREN ${client.siren}` : null,
              client.rcsVille && `RCS ${client.rcsVille}`, client.tvaIntra && `TVA ${client.tvaIntra}`,
              client.representantNom && `Signataire : ${client.representantNom}${client.representantFonction ? `, ${client.representantFonction.toLowerCase()}` : ""}`,
              client.address && `Siège : ${client.address}`,
            ].filter(Boolean) as string[];
            const manque = [!client.siret && "SIRET", !client.formeJuridique && "forme juridique", !client.representantNom && "signataire", !client.address && "adresse du siège"].filter(Boolean) as string[];
            return (
              <>
                {lignes.length > 0 ? <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-text-strong">{lignes.map((l) => <li key={l}>{l}</li>)}</ul> : <p className="text-sm text-text">Aucune information légale renseignée.</p>}
                <p className="mt-2 text-xs text-muted">{manque.length ? `À compléter pour générer les contrats : ${manque.join(", ")}.` : "Complet : les contrats peuvent être générés avec ces informations."}</p>
              </>
            );
          })()}
        </Panneau>

        {/* 3. Abonnements et contrats : un ensemble, jamais une colonne unique */}
        {!externe && (
          <>
            <Panneau className="mt-5" icon={FileSignatureIcon} action={<BoutonTrait href={lien(clientId, "contrats")}>Tous les contrats</BoutonTrait>} titre={<>Contrats ({client.contrats.length})</>} corps="px-6 py-4">
            {client.contrats.length === 0 ? <p className="text-sm text-text">Aucun contrat. <Link href={`/admin/contrats/nouveau?client=${clientId}`} className="underline-offset-2 hover:underline">Nouveau contrat</Link></p> : (
              <div className="grid gap-2 sm:grid-cols-2">
                {client.contrats.slice(0, 4).map((c) => (
                  <Card key={c.id} href={`/admin/contrats/${c.id}`} className="py-3">
                    <div className="flex items-start justify-between gap-2"><p className="truncate font-semibold text-title">{c.reference}{c.parentId ? " (avenant)" : ""}</p><Badge tone={CONTRAT_STATUT[c.statut].tone}>{CONTRAT_STATUT[c.statut].label}</Badge></div>
                    <p className="truncate text-xs text-text">{c.titre}{c.site ? ` · ${c.site.name}` : ""}</p>
                    <p className="mt-1 text-sm text-text-strong">{c.formule ?? "—"}{finance ? ` · ${fmtPrice(c.montantMensuelHt)} HT / mois${c.montantPonctuelHt ? ` + ${fmtPrice(c.montantPonctuelHt)} ponctuel` : ""}` : ""}</p>
                    <p className="text-xs text-text">{c.signeAt ? `Signé le ${fmtDate(c.signeAt)}` : "Non signé"}{c.debutEngagement ? ` · du ${fmtDate(c.debutEngagement)}` : ""}{c.finEngagement ? ` au ${fmtDate(c.finEngagement)}` : ""}{c.finEngagement ? ` · reconduction ${c.reconductionMois} mois, préavis ${c.preavisJours} j` : ""}</p>
                  </Card>
                ))}
              </div>
            )}
            </Panneau>
          </>
        )}

      </div>

      <aside className="min-w-0 space-y-5">
        {/* Prestations du client : un bloc sombre par site (maquette), puis détail des sites, documents et nouveau contrat */}
        <section className="rounded-[10px] border border-border bg-surface p-4">
          <h2 className="mb-3 flex items-center gap-2 px-1 font-title text-[17px] font-extrabold tracking-[-0.035em] text-title"><LayersIcon size={18} strokeWidth={1.8} aria-hidden /> Prestations du client</h2>
          <div className="grid gap-2.5">
            {client.sites.map((s, n) => {
              const tuile = ["bg-[#2e6bff]", "bg-[#ef4444]", "bg-[#eab308]", "bg-[#22c55e]"][n % 4];
              const actif = s.status === "EN_LIGNE";
              return (
                <Link key={s.id} href={`/admin/sites/${s.id}`} className="group relative flex min-h-[96px] items-center gap-3 overflow-hidden rounded-[10px] bg-[#111] px-4 py-4 text-white" style={{ backgroundImage: "linear-gradient(90deg, #111 40%, rgba(17,17,17,.72)), url(/brand/v55/hero.jpg)", backgroundSize: "cover", backgroundPosition: "center" }}>
                  <span className={`flex size-11 shrink-0 items-center justify-center rounded-[10px] ${tuile}`}><GlobeIcon size={20} strokeWidth={1.8} aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-title text-[16px] font-extrabold tracking-[-0.03em]">{s.name}</span>
                    <span className="block truncate text-[11px] text-white/85">{s.status === "EN_CREATION" ? `Étape : ${stepLabel(s.projectStep)}` : s.url ?? SITE_STATUS[s.status].label}{s.developpeur ? ` · ${teamName(s.developpeur)}` : ""}</span>
                    {s.subscriptions.length > 0 && <span className="block truncate text-[11px] text-white/70">{s.subscriptions.map((x) => x.label).join(" · ")}</span>}
                  </span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${actif ? "bg-[#d3f4e0] text-[#0c7a3f]" : "bg-white/85 text-[#262626]"}`}>{actif ? "✓ En ligne" : SITE_STATUS[s.status].label}</span>
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white text-black transition-transform group-hover:translate-x-0.5"><ArrowRightIcon size={15} aria-hidden /></span>
                </Link>
              );
            })}
            {client.sites.length === 0 && <p className="px-1 text-sm text-text">Aucun site pour l’instant.</p>}
            <Link href={lien(clientId, "sites")} className="flex items-center gap-3 rounded-[10px] border border-border px-4 py-3.5 text-[14px] font-bold text-title hover:border-title"><GlobeIcon size={17} strokeWidth={1.7} aria-hidden /><span className="flex-1">Détail des sites</span><ArrowRightIcon size={15} aria-hidden /></Link>
            <Link href={`/admin/clients/${clientId}/documents`} className="flex items-center gap-3 rounded-[10px] border border-border px-4 py-3.5 text-[14px] font-bold text-title hover:border-title"><FileTextIcon size={17} strokeWidth={1.7} aria-hidden /><span className="flex-1">Documents</span><ArrowRightIcon size={15} aria-hidden /></Link>
            {!externe && <Link href={`/admin/contrats/nouveau?client=${clientId}`} className="flex items-center gap-3 rounded-[10px] border border-border px-4 py-3.5 text-[14px] font-bold text-title hover:border-title"><PlusIcon size={17} strokeWidth={1.7} aria-hidden /><span className="flex-1">Nouveau contrat</span><ArrowRightIcon size={15} aria-hidden /></Link>}
          </div>
        </section>

        {/* 10. En bref / synthèse IA */}
        <section className="rounded-[10px] border border-border bg-surface p-5">
          <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-text uppercase"><BotIcon size={13} aria-hidden /> En bref</p>
          <ul className="mt-2 space-y-1 text-sm text-text-strong">{bref.faits.map((f, i) => <li key={i}>{f}</li>)}</ul>
          {bref.alertes.length > 0 && <ul className="mt-2 space-y-1 text-sm text-pink">{bref.alertes.map((f, i) => <li key={i}>{f}</li>)}</ul>}
          {bref.opportunites.length > 0 && <ul className="mt-2 space-y-1 text-sm text-green">{bref.opportunites.map((f, i) => <li key={i}>{f}</li>)}</ul>}
          {ia && (
            <div className="mt-3 border-t border-border pt-3">
              {synth && <div className="mb-2 text-sm whitespace-pre-line text-text-strong">{synth.texte}<p className="mt-1 text-[11px] text-muted">Synthèse IA du {fmtDayTime(synth.at)} par {synth.par} : faits et hypothèses distingués, à relire.{interactions.some((i) => i.date > new Date(synth.at)) && <span className="text-yellow"> Des échanges plus récents existent : à actualiser.</span>}</p></div>}
              <SyntheseButton clientId={clientId} existe={!!synth} />
            </div>
          )}
        </section>

        {/* 5. Commercial référent */}
        <section className="rounded-[10px] border border-border bg-surface p-5 text-sm">
          <p className="text-xs font-semibold tracking-wide text-text uppercase">Référent</p>
          <p className="mt-1 font-semibold text-title">{client.commercial ? teamName(client.commercial) : "Personne"}</p>
          {client.commercial && <p className="text-xs text-text">{client.commercial.email}</p>}
          {delegations.map((d) => <p key={d.id} className="mt-1 text-xs text-violet">Délégué à {teamName(d.vers)} jusqu’au {fmtDate(d.fin)}{d.motif ? ` (${d.motif})` : ""}</p>)}
          <p className="mt-2 text-xs"><Link href={lien(clientId, "taches")} className="text-text hover:text-title">Tâches et RDV</Link>{!externe && <> · <Link href={lien(clientId, "contacts")} className="text-text hover:text-title">Réattribuer</Link></>}</p>
          {!externe && <div className="mt-3 border-t border-border pt-3"><SuiviForm client={{ id: client.id, formule: client.formule, engagementDebut: client.engagementDebut ? parisDay(client.engagementDebut) : "", engagementFin: client.engagementFin ? parisDay(client.engagementFin) : "", gmbUrl: client.gmbUrl, commercialId: client.commercialId, developpeurId: client.developpeurId, reference: client.reference }} commerciaux={equipe.filter(estCommercial).map((u) => ({ id: u.id, name: teamName(u) }))} devs={equipe.filter((u) => !estCommercial(u)).map((u) => ({ id: u.id, name: teamName(u) }))} peutAttribuer={peutAttribuer} /></div>}
        </section>

        {/* 8. Finance (V1 : saisie manuelle, droits) */}
        {finance && !externe && (
          <section className="rounded-[10px] border border-border bg-surface p-5 text-sm">
            <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-text uppercase"><CreditCardIcon size={13} aria-hidden /> Finance</p>
            <p className="mt-1 font-title text-xl font-extrabold text-title">{fmtPrice(mensuel)} <span className="text-xs font-normal text-text">HT / mois (contrats signés)</span></p>
            <ul className="mt-2 space-y-1 text-xs text-text">
              {client.contrats.filter((c) => c.statut === "SIGNE").map((c) => <li key={c.id}>{c.reference} · {c.moyenPaiement ? MOYEN_PAIEMENT_LABEL[c.moyenPaiement] : "moyen de paiement non précisé"} · {c.premierPaiementAt ? `1er paiement reçu le ${fmtDate(c.premierPaiementAt)}` : <span className="text-pink">1er paiement non reçu</span>}{c.impayeAt && !c.regulariseAt ? <span className="text-pink"> · impayé</span> : ""}</li>)}
              {client.contrats.filter((c) => c.statut === "SIGNE").length === 0 && <li>Aucun contrat signé.</li>}
            </ul>
            <p className="mt-2 text-[11px] text-muted">Les factures restent dans Pennylane.</p>
          </section>
        )}

        {/* 9. Notes internes */}
        {!externe && (
          <section className="rounded-[10px] border border-border bg-surface p-5 text-sm">
            <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-text uppercase"><LockIcon size={13} aria-hidden /> Notes internes</p>
            <ul className="mt-2 space-y-2">
              {notes.length === 0 && <li className="text-xs text-text">Aucune note. Visible de l’équipe seulement, jamais du client ni des prestataires.</li>}
              {notes.map((n) => <li key={n.id}><p className="whitespace-pre-line text-text-strong">{n.notes}</p><p className="text-[11px] text-muted">{fmtDayTime(n.date)}{n.auteur ? ` · ${teamName(n.auteur)}` : ""}</p></li>)}
            </ul>
            <NoteInterneForm clientId={clientId} />
          </section>
        )}
      </aside>
    </div>
  );
}

async function client_delegations(clientId: string) {
  const c = await prisma.client.findUnique({ where: { id: clientId }, select: { commercialId: true } });
  if (!c?.commercialId) return [];
  const now = new Date();
  return prisma.delegation.findMany({ where: { deId: c.commercialId, debut: { lte: now }, fin: { gte: now }, OR: [{ clientId: null }, { clientId }] }, include: { vers: { select: { firstName: true, email: true } } } });
}
export function dedupe<T extends { id: string }>(xs: T[]) { const seen = new Set<string>(); return xs.filter((x) => (seen.has(x.id) ? false : (seen.add(x.id), true))); }

/** Les extraits Gmail arrivent avec des entités HTML (&#39;, &amp;…) : on les affiche en clair. */
function entites(t: string) { return t.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&quot;/g, "\"").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&"); }
