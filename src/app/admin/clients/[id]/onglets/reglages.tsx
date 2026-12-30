import Link from "next/link";
import { BotIcon, CreditCardIcon, FileSignatureIcon, GlobeIcon, LockIcon, MapPinIcon, MessageSquareIcon, PhoneIcon, UserCheckIcon, UsersIcon } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { fmtDate, fmtPrice } from "@/lib/format";
import { fmtDayTime, parisDay, teamName } from "@/lib/crm";
import { MOYEN_PAIEMENT_LABEL } from "@/lib/contrats";
import { enBref } from "@/lib/en-bref";
import { MODULES, SELECT_EQUIPE, estCommercial } from "@/lib/roles";
import { can } from "@/lib/permissions";
import { agitCommeReferent } from "@/lib/delegations";
import { avisDemande } from "@/lib/mails-etape";
import { timelineClient, CANAUX_CONTACT } from "@/lib/timeline";
import { BoutonAppel } from "@/components/crm/bouton-appel";
import { ArchiverButton, InfosForm, LegalForm, LogoForm, NoteInterneForm, SyntheseButton } from "../forms";
import { SuiviForm } from "../suivi-forms";
import { DemanderAvisBouton } from "../avis-bouton";
import { lien, type Ctx } from "./ctx";

function Carte({ icon: Icone, titre, action, children, className = "" }: { icon: typeof UsersIcon; titre: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`acco-client-card ${className}`}>
      <div className="acco-card-head"><span className="acco-title-icon"><Icone size={20} aria-hidden /></span><h2>{titre}</h2>{action && <div className="acco-head-action ml-auto">{action}</div>}</div>
      <div className="acco-card-body text-[13px]">{children}</div>
    </section>
  );
}

/** Réglages du client (roue crantée de la maquette) : tout ce qui n’est pas dans la vue d’ensemble. */
export async function ReglagesOnglet({ clientId, me, finance, externe, ia }: Ctx & { ia: boolean }) {
  const now = new Date();
  const [client, bref, notes, synthese, avis, interactions] = await Promise.all([
    prisma.client.findUniqueOrThrow({ where: { id: clientId }, include: {
      sites: { select: { id: true, url: true } },
      contrats: { where: { statut: "SIGNE" }, select: { id: true, reference: true, montantMensuelHt: true, moyenPaiement: true, premierPaiementAt: true, impayeAt: true, regulariseAt: true } },
      commercial: { select: { id: true, firstName: true, email: true } },
    } }),
    enBref(clientId, { finance }),
    externe ? [] : prisma.echange.findMany({ where: { clientId, type: "NOTE", origine: "saisie" }, orderBy: { date: "desc" }, take: 5, include: { auteur: { select: { firstName: true, email: true } } } }),
    prisma.setting.findUnique({ where: { key: `synthese_client:${clientId}` } }),
    externe ? null : avisDemande(clientId),
    timelineClient(clientId, { canaux: CANAUX_CONTACT, limite: 1 }),
  ]);
  const delegations = client.commercialId ? await prisma.delegation.findMany({ where: { deId: client.commercialId, debut: { lte: now }, fin: { gte: now }, OR: [{ clientId: null }, { clientId }] }, include: { vers: { select: { firstName: true, email: true } } } }) : [];
  const equipe = externe ? [] : await prisma.user.findMany({ where: { role: { in: MODULES.suivi } }, orderBy: { firstName: "asc" }, select: { id: true, firstName: true, ...SELECT_EQUIPE } });
  const peutAttribuer = !externe && (can(me, "attribuer") || (await agitCommeReferent(me.id, client)));
  const synth = synthese ? (JSON.parse(synthese.value) as { texte: string; at: string; par: string }) : null;
  const mensuel = client.contrats.reduce((a, c) => a + c.montantMensuelHt, 0);

  return (
    <div className="acco-client-columns">
      <div className="acco-client-left">
        <Carte icon={UsersIcon} titre="Identité" action={externe ? undefined : <InfosForm client={{ id: client.id, name: client.name, address: client.address, phone: client.phone, email: client.email, siren: client.siren, secteur: client.secteur }} />}>
          <div className="flex items-center gap-4">
            <LogoForm clientId={client.id} logo={client.logoMiniPath} name={client.name} externe={externe} />
            <div className="flex flex-wrap gap-x-5 gap-y-1">
              {client.secteur && <span>{client.secteur}</span>}
              {client.phone && <BoutonAppel tel={client.phone} className="flex items-center gap-1.5 font-semibold hover:underline"><PhoneIcon size={14} aria-hidden /> {client.phone}</BoutonAppel>}
              {client.email && <a href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(client.email)}`} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 hover:underline"><MessageSquareIcon size={14} aria-hidden /> {client.email}</a>}
              {client.address && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(client.address)}`} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 hover:underline"><MapPinIcon size={14} aria-hidden /> {client.address}</a>}
              {client.gmbUrl && <a href={client.gmbUrl} target="_blank" rel="noreferrer" className="hover:underline">Fiche Google</a>}
              {client.sites.filter((s) => s.url).map((s) => <a key={s.id} href={s.url!} target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:underline"><GlobeIcon size={13} aria-hidden /> {s.url!.replace(/^https?:\/\//, "")}</a>)}
              {!client.phone && !client.email && !client.address && <span className="text-[#788092]">Coordonnées non renseignées.</span>}
            </div>
          </div>
        </Carte>

        <Carte icon={FileSignatureIcon} titre="Informations légales" action={externe ? undefined : <LegalForm client={{ id: client.id, siret: client.siret, siren: client.siren, formeJuridique: client.formeJuridique, tvaIntra: client.tvaIntra, rcsVille: client.rcsVille, capitalEuros: client.capitalEuros, representantNom: client.representantNom, representantFonction: client.representantFonction, address: client.address }} />}>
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
                {lignes.length > 0 ? <ul className="flex flex-wrap gap-x-5 gap-y-1">{lignes.map((l) => <li key={l}>{l}</li>)}</ul> : <p className="text-[#788092]">Aucune information légale renseignée.</p>}
                <p className="mt-2 text-[11px] text-[#788092]">{manque.length ? `À compléter pour générer les contrats : ${manque.join(", ")}.` : "Complet : les contrats peuvent être générés avec ces informations."}</p>
              </>
            );
          })()}
        </Carte>

        {!externe && (
          <Carte icon={LockIcon} titre="Notes internes">
            <ul className="space-y-2">
              {notes.length === 0 && <li className="text-[#788092]">Aucune note. Visible de l’équipe seulement, jamais du client ni des prestataires.</li>}
              {notes.map((n) => <li key={n.id}><p className="whitespace-pre-line">{n.notes}</p><p className="text-[11px] text-[#788092]">{fmtDayTime(n.date)}{n.auteur ? ` · ${teamName(n.auteur)}` : ""}</p></li>)}
            </ul>
            <NoteInterneForm clientId={clientId} />
          </Carte>
        )}
      </div>

      <div className="acco-client-left">
        <Carte icon={UserCheckIcon} titre="Référents et suivi">
          <p className="font-bold">{client.commercial ? teamName(client.commercial) : "Pas de référent commercial"}</p>
          {client.commercial && <p className="text-[11px] text-[#788092]">{client.commercial.email}</p>}
          {delegations.map((d) => <p key={d.id} className="mt-1 text-[11px] text-[#2458f5]">Délégué à {teamName(d.vers)} jusqu’au {fmtDate(d.fin)}{d.motif ? ` (${d.motif})` : ""}</p>)}
          {!externe && <div className="mt-3 border-t border-[#edf0f4] pt-3"><SuiviForm client={{ id: client.id, formule: client.formule, engagementDebut: client.engagementDebut ? parisDay(client.engagementDebut) : "", engagementFin: client.engagementFin ? parisDay(client.engagementFin) : "", gmbUrl: client.gmbUrl, commercialId: client.commercialId, developpeurId: client.developpeurId, reference: client.reference }} commerciaux={equipe.filter(estCommercial).map((u) => ({ id: u.id, name: teamName(u) }))} devs={equipe.filter((u) => !estCommercial(u)).map((u) => ({ id: u.id, name: teamName(u) }))} peutAttribuer={peutAttribuer} /></div>}
        </Carte>

        <Carte icon={BotIcon} titre="En bref">
          <ul className="space-y-1">{bref.faits.map((f, i) => <li key={i}>{f}</li>)}</ul>
          {bref.alertes.length > 0 && <ul className="mt-2 space-y-1 text-[#b73035]">{bref.alertes.map((f, i) => <li key={i}>{f}</li>)}</ul>}
          {bref.opportunites.length > 0 && <ul className="mt-2 space-y-1 text-[#256a36]">{bref.opportunites.map((f, i) => <li key={i}>{f}</li>)}</ul>}
          {ia && (
            <div className="mt-3 border-t border-[#edf0f4] pt-3">
              {synth && <div className="mb-2 whitespace-pre-line">{synth.texte}<p className="mt-1 text-[11px] text-[#788092]">Synthèse IA du {fmtDayTime(synth.at)} par {synth.par} : faits et hypothèses distingués, à relire.{interactions.some((i) => i.date > new Date(synth.at)) && <span className="text-[#b58400]"> Des échanges plus récents existent : à actualiser.</span>}</p></div>}
              <SyntheseButton clientId={clientId} existe={!!synth} />
            </div>
          )}
        </Carte>

        {finance && !externe && (
          <Carte icon={CreditCardIcon} titre="Finance">
            <p className="text-[20px] font-extrabold">{fmtPrice(mensuel)} <span className="text-[11px] font-normal text-[#788092]">HT / mois (contrats signés)</span></p>
            <ul className="mt-2 space-y-1 text-[12px]">
              {client.contrats.map((c) => <li key={c.id}>{c.reference} · {c.moyenPaiement ? MOYEN_PAIEMENT_LABEL[c.moyenPaiement] : "moyen de paiement non précisé"} · {c.premierPaiementAt ? `1er paiement reçu le ${fmtDate(c.premierPaiementAt)}` : <span className="text-[#b73035]">1er paiement non reçu</span>}{c.impayeAt && !c.regulariseAt ? <span className="text-[#b73035]"> · impayé</span> : ""}</li>)}
              {client.contrats.length === 0 && <li className="text-[#788092]">Aucun contrat signé.</li>}
            </ul>
            <p className="mt-2 text-[11px] text-[#788092]">Les factures restent dans Pennylane. <Link href={lien(clientId, "contrats")} className="font-bold text-[#2458f5] hover:underline">Facturation</Link></p>
          </Carte>
        )}

        {!externe && (
          <Carte icon={UsersIcon} titre="Compte et actions">
            <div className="flex flex-wrap items-center gap-2">
              <Link href={lien(clientId, "compte")} className="acco-addbtn">Compte de connexion du client</Link>
              <Link href={lien(clientId, "satisfaction")} className="acco-addbtn">Satisfaction</Link>
              <DemanderAvisBouton clientId={client.id} client={client.name} fait={avis?.statut === "FAIT" ? fmtDate(avis.faitAt ?? avis.createdAt) : null} enAttente={avis?.statut === "A_FAIRE"} />
              {can(me, "archiver") && <ArchiverButton clientId={client.id} archive={client.statut === "ARCHIVE"} />}
            </div>
          </Carte>
        )}
      </div>
    </div>
  );
}
