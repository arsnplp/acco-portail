import Link from "next/link";
import { AlertTriangleIcon, ArrowRightIcon, TargetIcon, BellIcon, ListChecksIcon, PencilLineIcon, BotIcon, CalendarIcon, CreditCardIcon, FileSignatureIcon, GlobeIcon, HistoryIcon, LayersIcon, LockIcon, MailIcon, MapPinIcon, MessageSquareIcon, PhoneIcon, PlusIcon, StarIcon, UserCheckIcon, UsersIcon } from "lucide-react";
import { BoutonTrait, Panneau } from "@/components/ui/v55";
import { DocumentsDrive, NoterEchange, TacheRapide } from "../apercu-forms";
import { TacheButtons } from "../forms";
import { prisma } from "@/lib/prisma";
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
      sites: { orderBy: { createdAt: "asc" }, include: { developpeur: { select: { firstName: true, email: true } }, subscriptions: { where: { status: "ACTIF" }, select: { label: true, module: true } } } },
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
  const abonnementsClient = await prisma.subscription.findMany({ where: { clientId, siteId: null, status: "ACTIF" }, select: { label: true } });
  const drive = (await prisma.setting.findUnique({ where: { key: `drive_client:${clientId}` } }))?.value ?? null;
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
  // Les 4 prestations de la maquette : actives si le client y a souscrit, grisées sinon (clic = proposer depuis Prestations & marketing).
  const libelles = [...client.sites.flatMap((x) => x.subscriptions.map((a) => a.label)), ...abonnementsClient.map((a) => a.label)];
  const souscrit = (re: RegExp) => libelles.some((l) => re.test(l));
  const etapes = [...new Set(client.sites.map((x) => (x.status === "EN_CREATION" ? stepLabel(x.projectStep) : SITE_STATUS[x.status].label)))];
  const ongletPresta = lien(clientId, "sites");
  const prestations = [
    { id: "web", nom: "Site web", icon: GlobeIcon, tuile: "bg-[#2e6bff]", image: "/brand/v55/web.jpg", actif: client.sites.length > 0,
      href: client.sites.length === 1 ? `/admin/sites/${client.sites[0].id}` : ongletPresta,
      lignes: client.sites.length ? [`Statut${client.sites.length > 1 ? `s (${client.sites.length} sites)` : ""} : ${etapes.join(" / ")}`, `Modification en cours : ${modifs.length ? "Oui" : "Non"}`] : ["Aucun site"] },
    { id: "google", nom: "Fiche Google", icon: TargetIcon, tuile: "bg-[#ef4444]", image: "/brand/v55/google.jpg", actif: souscrit(/google|avis/i) || client.sites.some((x) => x.subscriptions.some((a) => a.module === "AVIS")), href: ongletPresta, lignes: [] as string[] },
    { id: "branding", nom: "Branding", icon: LayersIcon, tuile: "bg-[#eab308]", image: "/brand/v55/branding.jpg", actif: souscrit(/branding|identit|logo|charte/i), href: ongletPresta, lignes: ["Identité visuelle · Studio"] },
    { id: "social", nom: "Réseaux sociaux", icon: UsersIcon, tuile: "bg-[#22c55e]", image: "/brand/v55/social.jpg", actif: souscrit(/r[ée]seaux|community|social|instagram|facebook/i), href: ongletPresta, lignes: ["Community management"] },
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
                  {c.fonction && <p className="truncate text-xs text-text">{c.fonction}</p>}
                  <div className="mt-0.5 flex flex-wrap gap-x-3 text-[13px]">
                    {c.telephone && <BoutonAppel tel={c.telephone} className="font-semibold text-title hover:underline">{c.telephone}</BoutonAppel>}
                    {c.email && <a href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(c.email)}`} target="_blank" rel="noreferrer" className="min-w-0 truncate text-blue hover:underline">{c.email}</a>}
                    {!c.telephone && !c.email && <span className="text-xs text-muted">Ni téléphone ni email</span>}
                  </div>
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

      </div>

      <aside className="min-w-0 space-y-5">
        {/* Prestations du client : un bloc sombre par site (maquette), puis détail des sites, documents et nouveau contrat */}
        <section className="rounded-[10px] border border-border bg-surface p-4">
          <h2 className="mb-3 flex items-center gap-2 px-1 font-title text-[17px] font-extrabold tracking-[-0.035em] text-title"><LayersIcon size={18} strokeWidth={1.8} aria-hidden /> Prestations du client</h2>
          <div className="grid gap-2.5">
            {prestations.map((p) => (
              <Link key={p.id} href={p.href} className={`group relative flex min-h-[100px] items-center gap-3.5 overflow-hidden rounded-[12px] px-4 py-4 text-white ${p.actif ? "bg-[#111]" : "bg-[#777]"}`} style={{ backgroundImage: p.actif ? `linear-gradient(90deg, #0b0b0c 38%, rgba(11,11,12,.55)), url(${p.image})` : `linear-gradient(90deg, rgba(110,110,110,.96) 40%, rgba(130,130,130,.8)), url(${p.image})`, backgroundSize: "cover", backgroundPosition: "center", filter: p.actif ? undefined : "grayscale(1)" }}>
                <span className={`flex size-12 shrink-0 items-center justify-center rounded-[10px] ${p.actif ? p.tuile : "bg-white/25"}`}><p.icon size={22} strokeWidth={1.8} aria-hidden /></span>
                <span className="min-w-0 flex-1">
                  <span className={`block font-title text-[17px] leading-tight font-extrabold tracking-[-0.03em] ${p.actif ? "" : "text-white/90"}`}>{p.nom}</span>
                  {p.lignes.map((l) => <span key={l} className={`block truncate text-[11px] ${p.actif ? "text-white/85" : "text-white/80"}`}>{l}</span>)}
                </span>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${p.actif ? "bg-[#d3f4e0] text-[#0c7a3f]" : "bg-white/80 text-[#8a8a8a]"}`}>{p.actif ? "✓ Actif" : "✕ Non souscrit"}</span>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-black transition-transform group-hover:translate-x-0.5"><ArrowRightIcon size={16} aria-hidden /></span>
              </Link>
            ))}
            <DocumentsDrive clientId={clientId} url={drive} modifiable={!externe} />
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
