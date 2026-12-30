import Link from "next/link";
import { chiffresReseaux, lireReseaux } from "@/lib/reseaux";
import { charteRenseignee, lireCharte } from "@/lib/charte";
import { Bascule } from "@/components/ui/onglets";
import { AlertTriangleIcon, ArrowRightIcon, BellIcon, CalendarIcon, CheckIcon, ClockIcon, GlobeIcon, LayersIcon, MailIcon, MessageSquareIcon, PencilIcon, PhoneIcon, PlusIcon, ServerIcon, StarIcon, TargetIcon, UsersIcon, XIcon } from "lucide-react";
import { DocumentsDrive, NoterEchange, TacheCase, TacheRapide } from "../apercu-forms";
import { prisma } from "@/lib/prisma";
import { SITE_STATUS, stepLabel } from "@/lib/labels";
import { fmtDate } from "@/lib/format";
import { contactName, fmtDayTime } from "@/lib/crm";
import { CONTRAT_STATUT } from "@/lib/contrats";
import { enBref } from "@/lib/en-bref";
import { timelineClient, CANAUX_CONTACT } from "@/lib/timeline";
import { JOURS_SANS_CONTACT } from "@/lib/alertes";
import { lien, type Ctx } from "./ctx";
import { avisDuClient, lireFiche, noteFiche } from "@/lib/fiche-google";
import { BoutonAppel } from "@/components/crm/bouton-appel";

const gmail = (email: string) => `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}`;

/** Vue d’ensemble de la fiche, à l’identique de la maquette V5.5 : contacts, échange, tâches et RDV, demandes, historique ; à droite les 4 prestations, Documents (Drive) et Nouveau contrat. */
export async function Apercu({ clientId, finance, externe, sp }: Ctx) {
  const now = new Date();
  const vueRdv = sp.vue === "rdv";
  const [client, bref, interactions, taches, rdvs, docsAttendus, commandes, modifs, abonnementsClient, driveSetting] = await Promise.all([
    prisma.client.findUniqueOrThrow({ where: { id: clientId }, include: {
      sites: { orderBy: { createdAt: "asc" }, select: { status: true, projectStep: true, charte: { select: { contenu: true, publieeAt: true } }, subscriptions: { where: { status: "ACTIF" }, select: { label: true, module: true } } } },
      contrats: { select: { id: true, reference: true, statut: true, finEngagement: true, preavisJours: true, impayeAt: true, regulariseAt: true } },
      contacts: { orderBy: [{ principal: "desc" }, { createdAt: "asc" }] },
      crmProspect: { select: { contacts: { orderBy: [{ principal: "desc" }, { createdAt: "asc" }] } } },
    } }),
    enBref(clientId, { finance }),
    timelineClient(clientId, { canaux: CANAUX_CONTACT, limite: 5 }),
    prisma.tacheClient.findMany({ where: { clientId, statut: "A_FAIRE" }, orderBy: [{ echeance: { sort: "asc", nulls: "last" } }], take: 6 }),
    prisma.rendezVous.findMany({ where: { clientId, resultat: "PREVU", debut: { gte: now } }, orderBy: { debut: "asc" }, take: 6 }),
    prisma.documentRequest.findMany({ where: { clientId, status: "EN_ATTENTE", direction: "VERS_CLIENT" }, include: { site: { select: { name: true } } } }),
    prisma.order.findMany({ where: { clientId, status: "A_TRAITER" }, include: { offer: { select: { name: true } }, site: { select: { name: true } } } }),
    prisma.changeRequest.findMany({ where: { site: { clientId }, status: { in: ["RECUE", "A_VALIDER"] } }, include: { site: { select: { name: true } } }, take: 8 }),
    prisma.subscription.findMany({ where: { clientId, siteId: null, status: "ACTIF" }, select: { label: true } }),
    prisma.setting.findUnique({ where: { key: `drive_client:${clientId}` } }),
  ]);
  const [ficheG, avisG] = await Promise.all([lireFiche(clientId), avisDuClient(clientId)]);
  const contacts = dedupe([...client.contacts, ...(client.crmProspect?.contacts ?? [])]);
  // Infos indispensables du client (pour l'appeler, lui écrire, créer son espace) : nom, téléphone, e-mail du contact principal, sinon de la fiche.
  const principal = contacts.find((c) => c.principal) ?? contacts[0] ?? null;
  const infos = [
    { label: "Nom", ok: !!(principal && (principal.prenom || principal.nom)) },
    { label: "Téléphone", ok: !!(principal?.telephone || client.phone) },
    { label: "E-mail", ok: !!(principal?.email || client.email) },
  ];
  const aCompleter = infos.filter((i) => !i.ok).map((i) => i.label.toLowerCase());

  const alertes = [
    ...taches.filter((t) => t.echeance && t.echeance < now).map((t) => ({ texte: `Tâche en retard : ${t.titre}`, href: lien(clientId, "taches") })),
    ...(finance ? client.contrats.filter((c) => c.impayeAt && !c.regulariseAt).map((c) => ({ texte: `Impayé signalé sur ${c.reference}`, href: `/admin/contrats/${c.id}` })) : []),
    ...taches.filter((t) => t.type === "RDV_A_PLANIFIER").map((t) => ({ texte: `RDV à fixer : ${t.titre}`, href: lien(clientId, "taches") })),
    ...(externe ? [] : client.contrats.filter((c) => c.statut === "ENVOYE" || c.statut === "CONSULTE").map((c) => ({ texte: `Contrat ${c.reference} ${CONTRAT_STATUT[c.statut].label.toLowerCase()}, non signé`, href: `/admin/contrats/${c.id}` }))),
    ...(externe ? [] : client.contrats.filter((c) => c.statut === "SIGNE" && c.finEngagement && c.finEngagement > now && c.finEngagement.getTime() - now.getTime() < 90 * 86400_000).map((c) => ({ texte: `Échéance ${c.reference} le ${fmtDate(c.finEngagement!)} (préavis ${c.preavisJours} j)`, href: `/admin/contrats/${c.id}` }))),
    ...((bref.jours === null || bref.jours >= JOURS_SANS_CONTACT) && bref.rdvAVenir === 0 ? [{ texte: `Aucun échange depuis ${bref.jours === null ? "le début" : `${bref.jours} jours`}, pas de RDV prévu`, href: lien(clientId, "taches") }] : []),
  ];

  // Les 4 prestations de la maquette : actives si le client y a souscrit, grisées « Non souscrit » sinon.
  const libelles = [...client.sites.flatMap((x) => x.subscriptions.map((a) => a.label)), ...abonnementsClient.map((a) => a.label)];
  const souscrit = (re: RegExp) => libelles.some((l) => re.test(l));
  const etapes = [...new Set(client.sites.map((x) => (x.status === "EN_CREATION" ? stepLabel(x.projectStep) : SITE_STATUS[x.status].label)))];
  const rs = chiffresReseaux(await lireReseaux(clientId));
  const daPubliee = client.sites.some((x) => x.charte?.publieeAt);
  const daCommencee = client.sites.some((x) => charteRenseignee(lireCharte(x.charte?.contenu)));
  const prestations = [
    { id: "web", nom: "Site web", icon: GlobeIcon, actif: client.sites.length > 0, href: `/admin/clients/${clientId}/site-web`,
      lignes: client.sites.length ? [`Statut${client.sites.length > 1 ? `s (${client.sites.length} sites)` : ""} : ${etapes.join(" / ")}`, `Modification en cours : ${modifs.length ? "Oui" : "Non"}`] : ["Aucun site"] },
    { id: "google", nom: "Fiche Google", icon: TargetIcon, actif: souscrit(/google|avis/i) || client.sites.some((x) => x.subscriptions.some((a) => a.module === "AVIS")), href: `/admin/clients/${clientId}/fiche-google`,
      lignes: [`Note de la fiche : ${noteFiche(ficheG)} %`, `Avis : ${avisG.moyenne === null ? "—" : `${avisG.moyenne.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} ★`} (${avisG.total})${avisG.sansReponse ? ` · ${avisG.sansReponse} sans réponse` : ""}`] },
    { id: "branding", nom: "Branding", icon: ServerIcon, actif: souscrit(/branding|identit|logo|charte/i), href: `/admin/clients/${clientId}/branding`, lignes: [`DA : ${daPubliee ? "publiée" : daCommencee ? "à publier" : client.sites.length ? "à rédiger" : "pas de site"}`, "Identité visuelle · Studio"] },
    { id: "social", nom: "Réseaux sociaux", icon: UsersIcon, actif: souscrit(/r[ée]seaux|community|social|instagram|facebook/i), href: `/admin/clients/${clientId}/reseaux`, lignes: [`Posts ce mois : ${rs.publiesMois}${rs.objectif ? ` / ${rs.objectif}` : ""}`, rs.aValider || rs.aModifier ? `${rs.aValider ? `${rs.aValider} à valider par le client` : ""}${rs.aValider && rs.aModifier ? " · " : ""}${rs.aModifier ? `${rs.aModifier} à modifier` : ""}` : "Community management"] },
  ];

  const demandes = [
    ...modifs.map((m) => ({ texte: `${m.title} (${m.site.name})`, etat: m.status === "A_VALIDER" ? "À valider" : "À traiter", href: "/admin/modifications" })),
    ...commandes.map((o) => ({ texte: `Commande : ${o.offer.name}${o.site ? ` pour ${o.site.name}` : ""}`, etat: "À traiter", href: "/admin/commandes" })),
    ...docsAttendus.map((d) => ({ texte: `Attendu du client : ${d.kind.toLowerCase()}${d.site ? ` (${d.site.name})` : ""}`, etat: "En attente", href: lien(clientId, "documents") })),
  ];
  const ici = `/admin/clients/${clientId}`;

  return (
    <div className="acco-client-columns">
      <div className="acco-client-left">
        {alertes.length > 0 && (
          <section className="acco-client-card alerts">
            <div className="acco-card-head"><span className="acco-title-icon"><AlertTriangleIcon size={20} aria-hidden /></span><h2>Actions nécessaires</h2></div>
            <div className="acco-card-body py-2">
              {alertes.map((a, i) => <Link key={i} href={a.href} className="acco-request-row last:border-b-0"><span>{a.texte}</span><ArrowRightIcon size={14} aria-hidden /></Link>)}
            </div>
          </section>
        )}

        <div className="acco-client-topgrid">
          <section className="acco-client-card contacts">
            <div className="acco-card-head"><span className="acco-title-icon"><UsersIcon size={22} aria-hidden /></span><h2>Contacts</h2>{contacts.length > 3 && <Link href={lien(clientId, "contacts")} className="acco-headlink">Tout voir <ArrowRightIcon size={14} /></Link>}</div>
            <div className="acco-card-body">
              <Link href={lien(clientId, "contacts")} className={`acco-infos${aCompleter.length ? " incomplet" : ""}`} title={aCompleter.length ? "Ajouter ou modifier le contact principal" : "Nom, téléphone et e-mail du contact principal renseignés"}>
                {infos.map((i) => <span key={i.label} className={i.ok ? "ok" : "manque"}>{i.ok ? <CheckIcon size={12} strokeWidth={3} aria-hidden /> : <XIcon size={12} strokeWidth={3} aria-hidden />}{i.label}</span>)}
                <em>{aCompleter.length ? `À compléter : ${aCompleter.join(", ")}` : "Infos complètes"}</em>
              </Link>
              {contacts.slice(0, 3).map((c) => {
                const nom = contactName(c) ?? "Contact";
                return (
                  <div key={c.id} className="acco-contact">
                    <span className="acco-initials">{nom.split(/\s+/).slice(0, 2).map((x) => x[0]?.toUpperCase() ?? "").join("")}</span>
                    <div className="acco-contact-label">
                      <b className="flex items-center gap-1">{nom}{c.principal && <StarIcon size={11} className="fill-[#eab308] text-[#eab308]" aria-label="Contact principal" />}</b>
                      {c.fonction && <small>{c.fonction}</small>}
                      <small>
                        {c.telephone ? <BoutonAppel tel={c.telephone} className="font-semibold text-[#20232b] hover:underline">{c.telephone}</BoutonAppel> : <Link href={lien(clientId, "contacts")} className="acco-manque">téléphone à compléter</Link>}
                        {" · "}
                        {c.email ? <a href={gmail(c.email)} target="_blank" rel="noreferrer">{c.email}</a> : <Link href={lien(clientId, "contacts")} className="acco-manque">e-mail à compléter</Link>}
                      </small>
                    </div>
                    <div className="acco-contact-actions">
                      {c.telephone && <BoutonAppel tel={c.telephone} className=""><PhoneIcon size={15} aria-label={`Appeler ${nom}`} /></BoutonAppel>}
                      {c.email && <a href={gmail(c.email)} target="_blank" rel="noreferrer" aria-label={`Écrire à ${nom}`}><MailIcon size={15} /></a>}
                    </div>
                  </div>
                );
              })}
              {contacts.length === 0 && <p className="acco-empty">Aucun interlocuteur.</p>}
              <Link href={lien(clientId, "contacts")} className="acco-textlink"><PlusIcon size={16} /> Ajouter un contact</Link>
            </div>
          </section>

          {!externe && (
            <section className="acco-client-card exchange">
              <div className="acco-card-head"><span className="acco-title-icon"><PencilIcon size={20} aria-hidden /></span><h2>Noter un échange</h2></div>
              <div className="acco-card-body"><NoterEchange clientId={clientId} /></div>
            </section>
          )}
        </div>

        <section className="acco-client-card tasks">
          <div className="acco-card-head">
            <span className="acco-title-icon"><CheckIcon size={20} aria-hidden /></span><h2>Tâches et RDV</h2>
            <Bascule className="ml-auto" label="Tâches ou RDV" items={[{ href: ici, label: "Tâches", actif: !vueRdv }, { href: `${ici}?vue=rdv`, label: "RDV", actif: vueRdv }]} />
          </div>
          <div className="acco-card-body">
            {!vueRdv && (taches.length === 0 ? <p className="acco-empty">Aucune tâche à faire.</p> : taches.map((t) => (
              <div key={t.id} className="acco-task-row">
                <TacheCase clientId={clientId} tacheId={t.id} />
                <span>{t.titre}</span>
                {t.echeance && <time className={t.echeance < now ? "" : "plus-tard"}><CalendarIcon size={14} aria-hidden /> {fmtDate(t.echeance)}</time>}
              </div>
            )))}
            {vueRdv && (rdvs.length === 0 ? <p className="acco-empty">Aucun RDV prévu.</p> : rdvs.map((r) => (
              <Link key={r.id} href={lien(clientId, "taches")} className="acco-task-row">
                <CalendarIcon size={16} className="text-[#2458f5]" aria-hidden />
                <span>{r.titre || "Rendez-vous"}</span>
                <time className="rdv">{fmtDayTime(r.debut)}</time>
              </Link>
            )))}
            <TacheRapide clientId={clientId} optionsHref={lien(clientId, "taches")} />
          </div>
        </section>

        <section className="acco-client-card requests">
          <div className="acco-card-head"><span className="acco-title-icon"><BellIcon size={20} aria-hidden /></span><h2>Demandes du client</h2><Link href={lien(clientId, "demandes")} className="acco-headlink">Tout voir <ArrowRightIcon size={14} /></Link></div>
          <div className="acco-card-body">
            {demandes.length === 0 && <p className="acco-empty">Aucune demande en cours.</p>}
            {demandes.map((d, n) => <Link key={n} href={d.href} className="acco-request-row"><span>{d.texte}</span><small>{d.etat}</small></Link>)}
            <Link href={lien(clientId, "demandes")} className="acco-minorlink"><PlusIcon size={16} /> Ajouter une demande</Link>
          </div>
        </section>

        <section className="acco-client-card history">
          <div className="acco-card-head"><span className="acco-title-icon"><ClockIcon size={20} aria-hidden /></span><h2>Historique</h2><Link href={lien(clientId, "activite")} className="acco-headlink">Tout voir <ArrowRightIcon size={14} /></Link></div>
          <div className="acco-card-body">
            {interactions.length === 0 && <p className="acco-empty">Aucun échange tracé (email, appel, RDV, compte rendu).</p>}
            {interactions.map((i) => {
              const Icone = i.canal === "email" ? MailIcon : i.canal === "appel" ? PhoneIcon : i.canal === "rdv" ? CalendarIcon : MessageSquareIcon;
              return (
                <Link key={i.id} href={lien(clientId, i.canal === "email" ? "emails" : i.canal === "appel" ? "appels" : "activite")} className="acco-history-row">
                  <span className="acco-history-dot"><Icone size={16} aria-hidden /></span>
                  <span>{entites(i.titre)}<small>{fmtDate(i.date)}{i.auteur ? ` · ${i.auteur}` : ""}{i.texte ? ` · ${entites(i.texte).slice(0, 90)}` : ""}</small></span>
                </Link>
              );
            })}
          </div>
        </section>
      </div>

      <aside className="acco-services-panel">
        <h2><LayersIcon size={24} strokeWidth={1.8} aria-hidden /> Prestations du client</h2>
        <div className="acco-service-list">
          {prestations.map((p) => (
            <Link key={p.id} href={p.href} className={`acco-service service-${p.id}${p.actif ? "" : " unsubscribed"}`}>
              <span className="acco-service-icon"><p.icon size={22} strokeWidth={1.8} aria-hidden /></span>
              <span className="acco-service-text">
                <strong>{p.nom}</strong>
                {p.id === "web" || p.id === "google" ? p.lignes.map((l) => <span key={l} className="acco-web-stat">{l}</span>) : p.lignes.map((l) => <small key={l}>{l}</small>)}
              </span>
              <span className={`acco-service-state${p.actif ? " on" : ""}`}>{p.actif ? <><CheckIcon size={10} className="mr-0.5 inline" strokeWidth={3} aria-hidden />Actif</> : <><XIcon size={10} className="mr-0.5 inline" strokeWidth={3} aria-hidden />Non souscrit</>}</span>
              <span className="acco-service-chevron"><ArrowRightIcon size={16} aria-hidden /></span>
            </Link>
          ))}
        </div>
        <DocumentsDrive clientId={clientId} url={driveSetting?.value ?? null} modifiable={!externe} />
        {!externe && <Link href={`/admin/contrats/nouveau?client=${clientId}`} className="acco-client-shortcut"><PlusIcon size={20} strokeWidth={1.7} aria-hidden /><span>Nouveau contrat</span><ArrowRightIcon size={18} aria-hidden /></Link>}
      </aside>
    </div>
  );
}

export function dedupe<T extends { id: string }>(xs: T[]) { const seen = new Set<string>(); return xs.filter((x) => (seen.has(x.id) ? false : (seen.add(x.id), true))); }

/** Les extraits Gmail arrivent avec des entités HTML (&#39;, &amp;…) : on les affiche en clair. */
function entites(t: string) { return t.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&quot;/g, "\"").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&"); }
