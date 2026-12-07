import { EtapeBanner } from "@/components/crm/etape-banner";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLinkIcon, MailIcon, MapPinIcon, PhoneIcon, SkipForwardIcon, SquareIcon, ZapIcon } from "lucide-react";
import { readSession, sessionQuery, sessionWhere } from "@/lib/crm-session";
import { NrpMeter } from "@/components/crm/nrp-meter";
import { LeadInfoButton } from "@/components/crm/lead-info";
import type { LeadRow } from "@/lib/leads/colonnes";
import { prisma } from "@/lib/prisma";
import { commerciaux } from "@/lib/commerciaux";
import { requireProspection } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { Badge } from "@/components/ui/badge";
import { Logo } from "@/components/crm/logo";
import { ETAPE_IMAGE, STATUT, contactName, fmtDayTime, fmtTime, logoUrl, relanceInfo, teamName, parisDay, todayBounds } from "@/lib/crm";
import { CONTRAT_STATUT } from "@/lib/contrats";
import { descriptionRdv } from "@/lib/rdv-modele";
import { FileSignatureIcon } from "lucide-react";
import { EchangeForm, ProspectForm, Contacts, Historique, AssignControl, RdvList } from "./forms";
import { BoutonAppel } from "@/components/crm/bouton-appel";
import { SignalerButton, SignalementsBanner } from "@/components/crm/signalement";
import { LiensPaiementButton } from "@/components/crm/liens-paiement";

import { Proposition } from "@/components/crm/proposition";
import { analyserCompteRendu, redigerProposition } from "./proposition-actions";

export const metadata = { title: "Fiche prospect" };

export default async function ProspectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireProspection();
  const { id } = await params;
  const sp = await searchParams;
  const sess = sp.session === "1" ? readSession(sp) : null;
  // Aucune synchronisation au chargement (00.8) : les appels et emails arrivent par les tâches planifiées, ou sur « Actualiser ».
  const sync = null as { errors: string[] } | null;
  const [p, team, cibles] = await Promise.all([
    prisma.prospect.findUnique({
      where: { id },
      include: {
        cible: true, commercial: { select: { id: true, firstName: true, email: true } }, client: { select: { id: true, name: true } },
        contacts: { orderBy: [{ principal: "desc" }, { createdAt: "asc" }] },
        echanges: { orderBy: { date: "desc" }, include: { auteur: { select: { firstName: true, email: true } } } },
        rendezVous: { orderBy: { debut: "desc" } },
        lead: { select: { listeId: true, donnees: true, liste: { select: { secteur: true, region: true, createdAt: true } } } },
      },
    }),
    commerciaux(),
    prisma.cible.findMany({ orderBy: { nom: "asc" }, select: { nom: true } }),
  ]);
  if (!p) notFound();
  // Échanges avec le client (historique importé, mails) une fois le prospect devenu client.
  const clientEchanges = p.clientId ? await prisma.echange.findMany({ where: { clientId: p.clientId, prospectId: null }, orderBy: { date: "desc" }, include: { auteur: { select: { firstName: true, email: true } } } }) : [];

  const principal = p.contacts[0];
  const name = contactName(principal);
  const phone = principal?.telephone ?? p.telephone;
  const email = p.contacts.find((c) => c.email)?.email;
  const logo = logoUrl(p.siteWeb);
  const r = relanceInfo(p.relanceAt);
  const remaining = sess ? await prisma.prospect.count({ where: sessionWhere(sess, me.id, todayBounds().start) }) : 0;
  const nrp = p.echanges.filter((e) => e.type === "NRP").length;
  const echanges = [...p.echanges, ...clientEchanges].sort((a, b) => b.date.getTime() - a.date.getTime());
  const contrats = await prisma.contrat.findMany({ where: { prospectId: p.id }, orderBy: { createdAt: "desc" }, select: { id: true, reference: true, titre: true, statut: true, signeAt: true } });
  // Signalements de la Direction non traités ; ceux adressés à l'utilisateur sont marqués lus à l'ouverture de la fiche.
  const direction = can(me, "pilotage");
  const signalements = await prisma.signalement.findMany({ where: { prospectId: p.id, traiteAt: null }, orderBy: { createdAt: "desc" }, include: { de: { select: { firstName: true, email: true } }, vers: { select: { firstName: true, email: true } } } });
  if (signalements.some((s) => s.versId === me.id && !s.luAt)) await prisma.signalement.updateMany({ where: { prospectId: p.id, versId: me.id, luAt: null }, data: { luAt: new Date() } });

  return (
    <main className="mx-auto max-w-[1600px] px-4 py-4 lg:px-8 lg:py-6">
      {/* Bandeau de l’étape où en est le prospect (téléphone : pleine largeur). */}
      {ETAPE_IMAGE[p.statut] && <EtapeBanner statut={p.statut} className="-mx-4 -mt-4 mb-4 h-28 sm:hidden" />}
      {/* Ordinateur : grand bandeau de l'étape. */}
      {ETAPE_IMAGE[p.statut] && <EtapeBanner grand statut={p.statut} className="mb-6 hidden h-44 rounded-2xl sm:flex lg:h-52" />}
      <SignalementsBanner meId={me.id} direction={direction} surligne={sp.signalement ?? null} items={signalements.map((s) => ({ id: s.id, message: s.message, createdAt: fmtDayTime(s.createdAt), de: s.de ? teamName(s.de) : null, vers: s.vers ? teamName(s.vers) : null, versId: s.versId }))} />
      {sess && (
        <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-card border border-yellow/40 bg-yellow/10 px-4 py-2.5 text-sm text-yellow">
          <ZapIcon size={16} aria-hidden />
          <span>Session « {STATUT[sess.statut].label} » · {remaining} fiche{remaining > 1 ? "s" : ""} restante{remaining > 1 ? "s" : ""}</span>
          <span className="hidden text-xs text-yellow/70 sm:inline">notez l’échange, la suivante s’ouvre toute seule</span>
          <span className="ml-auto flex items-center gap-4">
            <Link href={`/crm/session?${sessionQuery(sess, p.id)}`} className="flex items-center gap-1 font-semibold hover:underline"><SkipForwardIcon size={14} aria-hidden /> Passer</Link>
            <Link href="/crm/pipeline" className="flex items-center gap-1 text-yellow/80 hover:underline"><SquareIcon size={12} aria-hidden /> Arrêter</Link>
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-start gap-4">
        <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-surface text-base font-semibold text-text-strong">
          <Logo src={logo} name={p.societe} className="size-9" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl leading-tight">{name ?? p.societe}</h1>
          {name && <p className="truncate text-sm text-text">{p.societe}{principal?.fonction ? ` · ${principal.fonction}` : ""}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge tone={STATUT[p.statut].tone}>{STATUT[p.statut].label}</Badge>
            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${r.state === "late" ? "bg-pink/15 text-pink" : r.state === "today" ? "bg-yellow/15 text-yellow" : "bg-surface-2 text-text"}`}>Relance : {r.label}{p.rappelAt ? ` à ${fmtTime(p.rappelAt)}` : ""}</span>
            <NrpMeter n={nrp} className="rounded-full bg-surface-2 px-2.5 py-1" />
            {p.cible && <span className="text-xs text-text">{p.cible.nom}</span>}
            {p.client && <Link href={`/admin/clients/${p.client.id}`} className="text-xs text-green hover:underline">Client du portail</Link>}
          </div>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <LiensPaiementButton />
          {direction && <SignalerButton prospectId={p.id} commercial={p.commercial ? teamName(p.commercial) : null} />}
          <LeadInfoButton prospectId={p.id} coffre={direction} lead={p.lead ? { listeId: p.lead.listeId, liste: `${p.lead.liste.secteur} · ${p.lead.liste.region}`, generee: fmtDayTime(p.lead.liste.createdAt), donnees: p.lead.donnees as LeadRow } : p.infos ? { listeId: null, liste: null, generee: p.infosAt ? fmtDayTime(p.infosAt) : "", donnees: p.infos as LeadRow } : null} />
          {phone && <BoutonAppel tel={phone} className="flex h-11 flex-1 items-center justify-center gap-2 rounded-card bg-title px-4 text-sm font-semibold text-bg sm:flex-none"><PhoneIcon size={16} aria-hidden /> {phone}</BoutonAppel>}
          {/* Nouveau message Gmail dans un onglet (un lien mailto: ne fait rien sans logiciel de mail installé). */}
          {email && <a href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}`} target="_blank" rel="noreferrer" aria-label="Écrire un mail (Gmail)" title={`Écrire à ${email} avec Gmail`} className="flex size-11 items-center justify-center rounded-card border border-border text-text hover:text-title"><MailIcon size={17} /></a>}
          {p.siteWeb && <a href={p.siteWeb} target="_blank" rel="noreferrer" aria-label="Ouvrir le site" className="flex size-11 items-center justify-center rounded-card border border-border text-text hover:text-title"><ExternalLinkIcon size={17} /></a>}
          {p.adresse && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.adresse)}`} target="_blank" rel="noreferrer" aria-label="Itinéraire" className="flex size-11 items-center justify-center rounded-card border border-border text-text hover:text-title"><MapPinIcon size={17} /></a>}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-text">
        Suivi par <span className="font-semibold text-text-strong">{p.commercial ? teamName(p.commercial) : "personne"}</span>
        <AssignControl id={p.id} current={p.commercialId} meId={me.id} isAdmin={me.role === "ADMIN"} team={team.map((u) => ({ id: u.id, name: teamName(u) }))} />
        <span className="ml-auto flex flex-wrap items-center gap-2">
          {contrats.map((c) => <Link key={c.id} href={`/admin/contrats/${c.id}`} className="rounded-full border border-border px-2.5 py-1 text-xs text-title hover:border-text">{c.reference} · {CONTRAT_STATUT[c.statut].label}</Link>)}
          <Link href={`/admin/contrats/nouveau?prospect=${p.id}`} className="inline-flex h-8 items-center gap-1 rounded-full bg-title px-3 text-xs font-semibold text-bg"><FileSignatureIcon size={13} aria-hidden /> Nouveau contrat</Link>
        </span>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <EchangeForm prospectId={p.id} statut={p.statut} session={sess ? sessionQuery(sess) : ""} today={parisDay()} adresse={p.adresse}
            contacts={p.contacts.filter((c) => c.email).map((c, i) => ({ email: c.email!.toLowerCase(), nom: contactName(c) ?? c.email!, defaut: i === 0 }))}
            equipe={team.filter((u) => u.id !== (p.commercialId ?? me.id)).map((u) => ({ email: u.email.toLowerCase(), nom: teamName(u) }))}
            modele={await descriptionRdv({ prenom: principal?.prenom ?? "", societe: p.societe, commercial: teamName(p.commercial ?? me), lieu: "" })} />
          <Historique
            prospectId={p.id} meId={me.id} isAdmin={me.role === "ADMIN"}
            syncInfo={sync?.errors.length ? sync.errors.join(" ") : null}
            items={echanges.map((e) => ({ id: e.id, type: e.type, notes: e.notes, date: e.date.toISOString(), auteur: e.auteur ? teamName(e.auteur) : e.auteurNom, auteurId: e.auteurId, client: !e.prospectId, origine: e.origine, meta: e.meta }))}
          />
        </div>
        <div className="space-y-6">
          <Proposition societe={p.societe} analyserAction={analyserCompteRendu} redigerAction={redigerProposition} />
          <RdvList items={p.rendezVous.map((x) => ({ id: x.id, debut: x.debut.toISOString(), lieu: x.lieu, resultat: x.resultat, report: !!x.reportDeId }))} />
          <Contacts prospectId={p.id} contacts={p.contacts.map((c) => ({ id: c.id, prenom: c.prenom, nom: c.nom, fonction: c.fonction, email: c.email, telephone: c.telephone, principal: c.principal }))} />
          <ProspectForm
            p={{
              id: p.id, societe: p.societe, siren: p.siren, siret: p.siret, dirigeant: p.dirigeant, adresse: p.adresse, siteWeb: p.siteWeb, telephone: p.telephone,
              cible: p.cible?.nom ?? null, source: p.source, statut: p.statut, motifPerte: p.motifPerte, potentielEuros: p.potentielEuros, fraisCreationEuros: p.fraisCreationEuros,
              mensuelEuros: p.mensuelEuros, commercialId: p.commercialId, relance: p.relanceAt ? parisDay(p.relanceAt) : "", relanceHeure: p.rappelAt ? fmtTime(p.rappelAt) : "", isClient: !!p.clientId,
            }}
            team={team.map((u) => ({ id: u.id, name: teamName(u) }))}
            cibles={cibles.map((c) => c.nom)}
            canDelete={me.role === "ADMIN" && !p.clientId}
            isAdmin={me.role === "ADMIN"}
          />
        </div>
      </div>
    </main>
  );
}
