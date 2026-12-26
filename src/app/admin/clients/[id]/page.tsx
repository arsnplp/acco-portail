import Link from "next/link";
import { notFound } from "next/navigation";
import { ArchiveIcon, EyeIcon, StarIcon } from "lucide-react";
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

  return (
    <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 lg:px-8 lg:py-8">
      <BackLink fallback="/admin/clients" label="Clients" />
      {sp.acces === "envoye" && <p className="mt-3 rounded-card border border-green/40 bg-surface px-4 py-2 text-sm text-green">Client créé. Le mail « Espace client » est parti avec ses identifiants.</p>}
      {sp.acces === "pret" && <p className="mt-3 rounded-card border border-border bg-surface px-4 py-2 text-sm text-text-strong">Client créé. Son compte est prêt avec le mot de passe défini, aucun mail n’a été envoyé : transmettez-lui ses identifiants.</p>}
      {sp.acces === "echec" && <p className="mt-3 rounded-card border border-pink/40 bg-surface px-4 py-2 text-sm text-pink">Client créé et compte prêt, mais le mail avec ses identifiants n’est pas parti (détail dans l’onglet Activité). Transmettez-lui ses identifiants ou envoyez-lui le lien de connexion depuis l’onglet Compte.</p>}
      <header className="relative isolate mt-3 flex flex-wrap items-start gap-4 overflow-hidden rounded-card border border-border bg-bg px-5 py-6 lg:px-7 lg:py-8">
        <div aria-hidden className="absolute inset-y-0 right-0 -z-10 hidden w-[55%] bg-cover bg-center md:block" style={{ backgroundImage: "linear-gradient(90deg, var(--bg) 0%, color-mix(in srgb, var(--bg) 55%, transparent) 40%, transparent 80%), url(/brand/v55/hero.jpg)" }} />
        <span aria-hidden className="acco-stripe absolute bottom-0 left-0 h-1 w-32" />
        <LogoForm clientId={client.id} logo={client.logoMiniPath} name={client.name} externe={externe} />
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-2 text-[clamp(28px,3.4vw,48px)] leading-[1.05] tracking-[-0.05em]">
            {client.reference && <StarIcon size={18} className="shrink-0 fill-yellow text-yellow" aria-label="Client référence" />}
            <span className="min-w-0 truncate">{client.name}</span>
            {client.formule && <Badge tone={FORMULE[client.formule].tone}>{FORMULE[client.formule].label}</Badge>}
            {client.statut === "ARCHIVE" && <Badge tone="neutral"><ArchiveIcon size={11} /> Archivé</Badge>}
            {client.statut === "SUSPENDU" && <Badge tone="pink">Suspendu</Badge>}
            {!externe && <Link href={`/admin/clients/${client.id}?onglet=compte`}><Badge tone={client._count.memberships ? "green" : "pink"}>{client._count.memberships ? "Compte créé" : "Pas de compte"}</Badge></Link>}
          </h1>
          <p className="mt-1 text-sm text-text">
            {client.secteur ? <>{client.secteur} · </> : null}
            Référent <span className="font-semibold text-text-strong">{client.commercial ? teamName(client.commercial) : "personne"}</span>
            {client.developpeur && <> · développeur <span className="font-semibold text-text-strong">{teamName(client.developpeur)}</span></>}
            {" · "}{client._count.sites} site{client._count.sites > 1 ? "s" : ""} · {client._count.contrats} contrat{client._count.contrats > 1 ? "s" : ""}
          </p>
        </div>
        <form action={ouvrirEspaceClient.bind(null, client.id)}>
          <button type="submit" title="Ouvrir son espace tel qu’il le voit (bandeau « Revenir à la fiche » en haut pour sortir)"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-bg px-3 text-xs font-semibold text-title hover:border-text"><EyeIcon size={13} aria-hidden /> Voir son espace</button>
        </form>
        {!externe && <DemanderAvisBouton clientId={client.id} client={client.name} fait={avis?.statut === "FAIT" ? fmtDate(avis.faitAt ?? avis.createdAt) : null} enAttente={avis?.statut === "A_FAIRE"} />}
        {can(me, "archiver") && <ArchiverButton clientId={client.id} archive={client.statut === "ARCHIVE"} />}
      </header>

      <nav className="sticky top-14 z-10 -mx-4 mt-5 border-b border-border bg-bg/95 px-4 backdrop-blur" aria-label="Onglets de la fiche">
        <ul className="flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {onglets.map(([k, label]) => (
            <li key={k} className="shrink-0">
              <Link href={`/admin/clients/${client.id}${k === "apercu" ? "" : `?onglet=${k}`}`} className={cn("-mb-px block border-b-2 px-2.5 py-2.5 text-sm", onglet === k ? "border-title font-semibold text-title" : "border-transparent text-text hover:text-title")}>{label}</Link>
            </li>
          ))}
        </ul>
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
        {onglet === "documents" && <DocumentsOnglet {...ctx} />}
        {onglet === "intelligence" && ia && <IntelligenceOnglet {...ctx} />}
        {onglet === "satisfaction" && !externe && <SatisfactionOnglet {...ctx} />}
      </div>
    </main>
  );
}
