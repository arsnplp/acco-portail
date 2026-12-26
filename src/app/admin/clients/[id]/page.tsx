import Link from "next/link";
import { notFound } from "next/navigation";
import { ArchiveIcon, EyeIcon, GlobeIcon, StarIcon, UsersRoundIcon } from "lucide-react";
import { ouvrirEspaceClient } from "@/app/apercu/actions";
import { prisma } from "@/lib/prisma";
import { requireTeam } from "@/lib/auth";
import { requireClientAcces } from "@/lib/perimetre";
import { can, estExterne } from "@/lib/permissions";
import { featureEnabled } from "@/lib/settings";
import { Badge } from "@/components/ui/badge";
import { LogoClient } from "@/components/ui/logo-client";
import { FORMULE } from "@/lib/labels";
import { teamName } from "@/lib/crm";
import { cn } from "@/lib/cn";
import { BackLink } from "@/components/ui/back-link";
import { ArchiverButton, LogoForm } from "./forms";
import { Apercu } from "./onglets/apercu";
import { CompteOnglet } from "./onglets/compte";
import { avisDemande } from "@/lib/mails-etape";
import { fmtDate } from "@/lib/format";
import { DemanderAvisBouton } from "./avis-bouton";
import { SitesOnglet } from "./onglets/sites";
import { ContratsOnglet } from "./onglets/contrats";
import { ContactsOnglet } from "./onglets/contacts";
import { ActiviteOnglet } from "./onglets/activite";
import { TachesOnglet } from "./onglets/taches";
import { DemandesOnglet } from "./onglets/demandes";
import { DocumentsOnglet } from "./onglets/documents";
import { IntelligenceOnglet } from "./onglets/intelligence";
import { SatisfactionOnglet } from "./onglets/satisfaction";
import { ONGLETS, type Onglet } from "./onglets/ctx";

/** Onglets en pastilles (charte V5.5) ; les autres apparaissent en liens discrets à droite. */
const PRINCIPAUX: readonly string[] = ["apercu", "contacts", "documents", "sites", "activite", "contrats", "intelligence"];

type SP = { acces?: string; onglet?: string; canal?: string; site?: string; qui?: string; periode?: string; contact?: string };

/**
 * Fiche client (section 4) : page principale récapitulative + onglets. Les externes n'y accèdent que pour les clients de
 * leurs projets ; finance et notes internes selon les droits.
 */
export default async function ClientDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const me = await requireTeam();
  const { id } = await params;
  const sp = await searchParams;
  await requireClientAcces(me, id);
  const client = await prisma.client.findUnique({
    where: { id },
    select: { id: true, name: true, secteur: true, statut: true, archivedAt: true, reference: true, formule: true, logoMiniPath: true, logoPath: true, phone: true, email: true, address: true, siren: true, gmbUrl: true, createdAt: true, commercialId: true, developpeurId: true, commercial: { select: { id: true, firstName: true, email: true } }, developpeur: { select: { id: true, firstName: true, email: true } }, _count: { select: { sites: true, contrats: true, contacts: true, memberships: true } } },
  });
  if (!client) notFound();
  const externe = estExterne(me);
  const ia = !externe && (await featureEnabled("feature_ai"));
  const onglets = ONGLETS.filter(([k]) => (k !== "intelligence" || ia) && !(externe && (k === "satisfaction" || k === "contrats" || k === "compte")));
  const onglet: Onglet = (onglets.some(([k]) => k === sp.onglet) ? sp.onglet : "apercu") as Onglet;
  const ctx = { clientId: client.id, me, finance: can(me, "finance"), externe, sp };
  const avis = externe ? null : await avisDemande(client.id);
  const drive = (await prisma.setting.findUnique({ where: { key: `drive_client:${client.id}` } }))?.value ?? null;

  return (
    <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 lg:px-8 lg:py-8">
      <BackLink fallback="/admin/clients" label="Clients" />
      {sp.acces === "envoye" && <p className="mt-3 rounded-card border border-green/40 bg-surface px-4 py-2 text-sm text-green">Client créé. Le mail « Espace client » est parti avec ses identifiants.</p>}
      {sp.acces === "pret" && <p className="mt-3 rounded-card border border-border bg-surface px-4 py-2 text-sm text-text-strong">Client créé. Son compte est prêt avec le mot de passe défini, aucun mail n’a été envoyé : transmettez-lui ses identifiants.</p>}
      {sp.acces === "echec" && <p className="mt-3 rounded-card border border-pink/40 bg-surface px-4 py-2 text-sm text-pink">Client créé et compte prêt, mais le mail avec ses identifiants n’est pas parti (détail dans l’onglet Activité). Transmettez-lui ses identifiants ou envoyez-lui le lien de connexion depuis l’onglet Compte.</p>}
      <header className="relative isolate mt-3 overflow-hidden rounded-[12px] border border-border px-5 py-7 lg:px-8 lg:py-9" style={{ background: "linear-gradient(100deg, var(--bg) 0%, var(--bg) 45%, var(--surface-2) 100%)" }}>
        <span aria-hidden className="absolute inset-y-0 left-[52%] -z-10 hidden w-5 -skew-x-[22deg] bg-[#6b8cff] md:block" />
        <div aria-hidden className="absolute inset-y-0 right-0 -z-20 hidden w-[42%] bg-cover bg-center opacity-35 md:block" style={{ backgroundImage: "linear-gradient(90deg, var(--surface-2) 0%, transparent 60%), url(/brand/v55/hero.jpg)" }} />
        <span aria-hidden className="acco-stripe absolute bottom-0 left-0 h-1 w-32" />
        <div className="flex flex-wrap items-start gap-4">
          <LogoForm clientId={client.id} logo={client.logoMiniPath} name={client.name} externe={externe} />
          <div className="min-w-0 flex-1">
            <h1 className="flex flex-wrap items-center gap-2 text-[clamp(32px,4vw,56px)] leading-[1.02] font-extrabold tracking-[-0.05em]">
              <span className="min-w-0 truncate">{client.name}</span>
              {client.statut === "ARCHIVE" && <Badge tone="neutral"><ArchiveIcon size={11} /> Archivé</Badge>}
              {client.statut === "SUSPENDU" && <Badge tone="pink">Suspendu</Badge>}
            </h1>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-text-strong">
              {client.reference && <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#111] px-4 text-[13px] font-bold text-white"><StarIcon size={12} className="fill-yellow text-yellow" aria-hidden /> Référence</span>}
              {client.formule && <Badge tone={FORMULE[client.formule].tone}>{FORMULE[client.formule].label}</Badge>}
              {!externe && <Link href={`/admin/clients/${client.id}?onglet=compte`}><Badge tone={client._count.memberships ? "green" : "pink"}>{client._count.memberships ? "Compte créé" : "Pas de compte"}</Badge></Link>}
              <span className="inline-flex items-center gap-1.5"><UsersRoundIcon size={15} aria-hidden /> Référent commercial : <b className="text-title">{client.commercial ? teamName(client.commercial) : "personne"}</b></span>
              <span className="inline-flex items-center gap-1.5"><GlobeIcon size={15} aria-hidden /> Référent Dev : <b className="text-title">{client.developpeur ? teamName(client.developpeur) : "personne"}</b></span>
              <form action={ouvrirEspaceClient.bind(null, client.id)}>
                <button type="submit" title="Ouvrir son espace tel qu’il le voit (bandeau « Revenir à la fiche » en haut pour sortir)"
                  className="inline-flex h-10 items-center gap-2 rounded-[8px] border border-title bg-bg px-4 text-[13px] font-bold text-title hover:bg-surface-2"><EyeIcon size={14} aria-hidden /> Se connecter à son espace</button>
              </form>
            </div>
            <p className="mt-3 text-xs text-text">
              {client.secteur ? <>{client.secteur} · </> : null}
              {client._count.sites} site{client._count.sites > 1 ? "s" : ""} · {client._count.contrats} contrat{client._count.contrats > 1 ? "s" : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!externe && <DemanderAvisBouton clientId={client.id} client={client.name} fait={avis?.statut === "FAIT" ? fmtDate(avis.faitAt ?? avis.createdAt) : null} enAttente={avis?.statut === "A_FAIRE"} />}
            {can(me, "archiver") && <ArchiverButton clientId={client.id} archive={client.statut === "ARCHIVE"} />}
          </div>
        </div>
      </header>

      <nav className="sticky top-[72px] z-10 -mx-4 mt-5 bg-bg/95 px-4 py-2.5 backdrop-blur" aria-label="Onglets de la fiche">
        <div className="flex items-center gap-3 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <ul className="flex gap-1">
            {onglets.filter(([k]) => PRINCIPAUX.includes(k)).map(([k, label]) => {
              const actif = onglet === k || (k === "activite" && (onglet === "emails" || onglet === "appels"));
              return (
                <li key={k} className="shrink-0">
                  <Link href={`/admin/clients/${client.id}${k === "apercu" ? "" : `?onglet=${k}`}`} className={cn("block rounded-full px-4 py-2 text-[13px] font-bold whitespace-nowrap", actif ? "bg-[#111] text-white" : "text-text hover:bg-surface-2 hover:text-title")}>{label}</Link>
                </li>
              );
            })}
          </ul>
          <ul className="ml-auto flex shrink-0 gap-3 text-[12px]">
            {onglets.filter(([k]) => !PRINCIPAUX.includes(k) && k !== "emails" && k !== "appels").map(([k, label]) => (
              <li key={k}><Link href={`/admin/clients/${client.id}?onglet=${k}`} className={cn("whitespace-nowrap hover:text-title", onglet === k ? "font-bold text-title underline underline-offset-4" : "text-text")}>{label}</Link></li>
            ))}
          </ul>
        </div>
      </nav>

      <div className="mt-5">
        {onglet === "apercu" && <Apercu {...ctx} ia={ia} />}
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
      </div>
    </main>
  );
}
