import Link from "next/link";
import { Onglets } from "@/components/ui/onglets";
import { notFound } from "next/navigation";
import { ArrowLeftIcon, GlobeIcon, LinkIcon, SettingsIcon, StarIcon, UsersIcon } from "lucide-react";
import { ouvrirEspaceClient } from "@/app/apercu/actions";
import { prisma } from "@/lib/prisma";
import type { CurrentUser } from "@/lib/auth";
import { can, estExterne } from "@/lib/permissions";
import { featureEnabled } from "@/lib/settings";
import { FORMULE } from "@/lib/labels";
import { teamName } from "@/lib/crm";
import { Apercu } from "./onglets/apercu";
import { CompteOnglet } from "./onglets/compte";
import { SitesOnglet } from "./onglets/sites";
import { ContratsOnglet } from "./onglets/contrats";
import { ContactsOnglet } from "./onglets/contacts";
import { ActiviteOnglet } from "./onglets/activite";
import { TachesOnglet } from "./onglets/taches";
import { DemandesOnglet } from "./onglets/demandes";
import { DocumentsOnglet } from "./onglets/documents";
import { IntelligenceOnglet } from "./onglets/intelligence";
import { SatisfactionOnglet } from "./onglets/satisfaction";
import { ReglagesOnglet } from "./onglets/reglages";
import { ONGLETS, lien, type Onglet } from "./onglets/ctx";
import { ETAT_ESPACE, etatEspaceClient } from "@/lib/espace-client";
import { fmtDate } from "@/lib/format";

export type FicheSP = { acces?: string; onglet?: string; canal?: string; site?: string; qui?: string; periode?: string; contact?: string; vue?: string };

/**
 * Fiche client, à l’identique de la maquette V5.5 : en-tête photo (retour, nom, offre, référents, « Se connecter à son espace »,
 * roue crantée = réglages) puis la vue d’ensemble sans onglets. Les sous-pages (« Tout voir », réglages…) affichent
 * « Revenir à la fiche », leur titre et les onglets soulignés.
 */
export async function FicheClient({ me, id, sp }: { me: CurrentUser; id: string; sp: FicheSP }) {
  const client = await prisma.client.findUnique({
    where: { id },
    select: { id: true, name: true, statut: true, reference: true, formule: true, commercial: { select: { firstName: true, email: true } }, developpeur: { select: { firstName: true, email: true } } },
  });
  if (!client) notFound();
  const externe = estExterne(me);
  const ia = !externe && (await featureEnabled("feature_ai"));
  const onglets = ONGLETS.filter(([k]) => (k !== "intelligence" || ia) && !(externe && (k === "satisfaction" || k === "contrats" || k === "compte")));
  const onglet: Onglet = (onglets.some(([k]) => k === sp.onglet) ? sp.onglet : "apercu") as Onglet;
  const ctx = { clientId: client.id, me, finance: can(me, "finance"), externe, sp };
  const drive = onglet === "documents" ? ((await prisma.setting.findUnique({ where: { key: `drive_client:${client.id}` } }))?.value ?? null) : null;
  const espace = onglet === "apercu" && !externe ? await etatEspaceClient(client.id) : null;
  const dernierMail = espace?.comptes.reduce<Date | null>((a, c) => (c.mailEnvoyeLe && (!a || c.mailEnvoyeLe > a) ? c.mailEnvoyeLe : a), null) ?? null;
  const commercial = client.commercial ? teamName(client.commercial) : "personne";
  const dev = client.developpeur ? teamName(client.developpeur) : "personne";

  const contenu = (
    <>
      {onglet === "apercu" && <Apercu {...ctx} />}
      {onglet === "compte" && !externe && <CompteOnglet {...ctx} />}
      {onglet === "sites" && <SitesOnglet {...ctx} />}
      {onglet === "contrats" && !externe && <ContratsOnglet {...ctx} />}
      {onglet === "contacts" && <ContactsOnglet {...ctx} />}
      {(onglet === "activite" || onglet === "emails" || onglet === "appels") && <ActiviteOnglet {...ctx} mode={onglet} />}
      {onglet === "taches" && <TachesOnglet {...ctx} />}
      {onglet === "demandes" && <DemandesOnglet {...ctx} />}
      {onglet === "documents" && <DocumentsOnglet {...ctx} drive={drive} />}
      {onglet === "intelligence" && ia && <IntelligenceOnglet {...ctx} />}
      {onglet === "satisfaction" && !externe && <SatisfactionOnglet {...ctx} />}
      {onglet === "reglages" && <ReglagesOnglet {...ctx} ia={ia} />}
    </>
  );

  return (
    <main className="fiche55 mx-auto w-full flex-1 px-3 pb-11 sm:px-6">
      {sp.acces === "envoye" && <p className="mt-3 rounded-[10px] border border-[#d6ecdf] bg-[#f3fbf6] px-4 py-2 text-sm text-[#256a36]">Client créé. Le mail « Espace client » est parti avec ses identifiants.</p>}
      {sp.acces === "pret" && <p className="mt-3 rounded-[10px] border border-[#e0e4eb] px-4 py-2 text-sm">Client créé. Son compte est prêt avec le mot de passe défini, aucun mail n’a été envoyé : transmettez-lui ses identifiants.</p>}
      {sp.acces === "echec" && <p className="mt-3 rounded-[10px] border border-[#f3c9c9] bg-[#fffafa] px-4 py-2 text-sm text-[#b73035]">Client créé et compte prêt, mais le mail avec ses identifiants n’est pas parti (détail dans l’onglet Historique). Transmettez-lui ses identifiants ou envoyez-lui le lien de connexion depuis Réglages du client → Compte.</p>}

      {onglet === "apercu" ? (
        <>
          <div className="acco-hero">
            <Link href="/admin/clients" className="acco-back"><ArrowLeftIcon size={15} aria-hidden /> Retour au suivi</Link>
            <Link href={lien(client.id, "reglages")} className="acco-gear" aria-label="Réglages du client" title="Réglages du client (identité, infos légales, référents, notes, compte…)"><SettingsIcon size={18} /></Link>
            <h1 title={client.name}>{client.name}</h1>
            <div className="acco-meta">
              {client.formule && <span className="acco-offer">{FORMULE[client.formule].label}</span>}
              {client.reference && <span className="acco-offer inline-flex items-center gap-1.5"><StarIcon size={12} className="fill-[#eab308] text-[#eab308]" aria-hidden /> Référence</span>}
              {client.statut === "ARCHIVE" && <span className="acco-offer bg-[#72757d]!">Archivé</span>}
              {client.statut === "SUSPENDU" && <span className="acco-offer bg-[#ef4444]!">Suspendu</span>}
              <span className="acco-ref"><UsersIcon size={16} aria-hidden /> Référent commercial : <b>{commercial}</b></span>
              <span className="acco-ref"><GlobeIcon size={16} aria-hidden /> Référent Dev : <b>{dev}</b></span>
              {espace && (
                <Link href={lien(client.id, "compte")} className="acco-espace" data-ton={ETAT_ESPACE[espace.etat].ton} title="Comptes de l’espace client : créer l’accès, envoyer ou renvoyer le mail, voir les connexions">
                  <i aria-hidden /> {espace.etat === "AUCUN" ? "Pas d’espace client · Envoyer l’accès" : ETAT_ESPACE[espace.etat].label}
                  {espace.etat === "INVITE" && <small>{espace.comptes.some((c) => c.echecEnvoi) ? "envoi du mail échoué" : espace.comptes.some((c) => c.livraison?.ton === "red") ? "mail rejeté, à vérifier" : espace.comptes.some((c) => c.livraison?.ton === "green") ? `mail reçu${dernierMail ? ` (envoyé le ${fmtDate(dernierMail)})` : ""}` : dernierMail ? `mail envoyé le ${fmtDate(dernierMail)}` : espace.comptes.some((c) => c.derniereTentative) ? "envoi non confirmé" : "aucun mail envoyé"}</small>}
                </Link>
              )}
              <form action={ouvrirEspaceClient.bind(null, client.id)}>
                <button type="submit" className="acco-portalbtn" title="Ouvrir son espace tel qu’il le voit (bandeau « Revenir à la fiche » en haut pour sortir)"><LinkIcon size={15} aria-hidden /> Se connecter à son espace</button>
              </form>
            </div>
          </div>
          {contenu}
        </>
      ) : (
        <>
          <Link href={`/admin/clients/${client.id}`} className="acco-subback"><ArrowLeftIcon size={17} aria-hidden /> Revenir à la fiche</Link>
          <h1 className="acco-subtitle">{onglets.find(([k]) => k === onglet)?.[1]}</h1>
          <p className="acco-subsub">{client.name} · Référent {commercial}</p>
          <Onglets label="Sections de la fiche" items={onglets.map(([k, label]) => ({ href: k === "apercu" ? `/admin/clients/${client.id}` : lien(client.id, k), label, actif: onglet === k }))} />
          {contenu}
        </>
      )}
    </main>
  );
}
