/* eslint-disable @next/next/no-img-element */
import { ImageIcon, PaletteIcon } from "lucide-react";
import { prisma } from "@/lib/prisma";
import type { CurrentUser } from "@/lib/auth";
import { estExterne } from "@/lib/permissions";
import { SectionTitle } from "@/components/ui/card";
import { chargerCharte, charteRenseignee, lireCharte } from "@/lib/charte";
import { signedUrl } from "@/lib/storage";
import { RecapCharte } from "@/components/charte/recap";
import { CharteSiteForm, PublierCharteButton, SupprimerPieceCharteButton } from "./form";
import { LogoForm } from "@/app/admin/clients/[id]/forms";

/** Éditeur de la DA d'un site (rédaction, fichiers, aperçu client) : utilisé dans l'espace site (Charte) et dans l'espace Branding du client. */
export async function EditeurCharte({ me, siteId }: { me: CurrentUser; siteId: string }) {
  const site = await prisma.site.findUniqueOrThrow({ where: { id: siteId }, select: { id: true, name: true, url: true, client: { select: { id: true, name: true, secteur: true, logoPath: true, logoMiniPath: true } } } });
  const charte = await chargerCharte(siteId);
  const c = lireCharte(charte.contenu);
  const externe = estExterne(me);
  // Fichiers déjà déposés (anciennes DA) : encore montrés dans l'aperçu ; sinon le logo de la fiche client. Les fichiers de marque sont sur Drive.
  const pieces = await Promise.all(charte.pieces.map(async (p) => ({ ...p, url: await signedUrl("site-assets", p.storagePath, 3600), image: /^image\//.test(p.contentType ?? "") })));
  const logosDA = pieces.filter((p) => p.kind === "logo" && p.image);
  const logoUrl = site.client.logoPath ? await signedUrl("documents", site.client.logoPath, 3600) : null;
  return (
    <>
      {!externe && <div className="mt-3"><PublierCharteButton siteId={siteId} publiee={!!charte.publieeAt} /></div>}
      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <SectionTitle icon={ImageIcon}>Logo</SectionTitle>
          <section className="mb-5 rounded-card border border-border bg-surface p-4">
            <div className="flex flex-wrap items-center gap-4">
              <LogoForm clientId={site.client.id} logo={site.client.logoMiniPath} name={site.client.name} externe={externe} />
              <p className="min-w-0 flex-1 text-xs text-text">Logo de la fiche client{externe ? "" : " : cliquez sur l’icône pour le changer"}. Il s’affiche dans la DA et le Studio le pose sur les créations, sauf si une version propre à la DA est déposée ci-dessous.</p>
            </div>
            {logosDA.length > 0 && (
              <div className="mt-3 border-t border-border pt-3">
                <p className="mb-2 text-xs font-semibold text-text-strong">Versions propres à la DA (utilisées en priorité ; une version « blanc » sert sur fond foncé)</p>
                <ul className="flex flex-wrap gap-2">{logosDA.map((p) => <li key={p.id} className="flex items-center gap-2 rounded-card border border-border p-1.5 pr-2">{p.url && <img src={p.url} alt="" className="size-12 rounded-lg bg-[repeating-conic-gradient(#8883_0_25%,transparent_0_50%)] bg-[length:12px_12px] object-contain" />}<span className="max-w-[160px] truncate text-xs text-title">{p.fileName}</span>{!externe && <SupprimerPieceCharteButton siteId={siteId} id={p.id} />}</li>)}</ul>
              </div>
            )}
          </section>
          <SectionTitle icon={PaletteIcon}>Rédaction</SectionTitle>
          <CharteSiteForm key={siteId} siteId={siteId} init={c} contexte={{ client: site.client.name, site: site.name, secteur: site.client.secteur, url: site.url }} />
        </div>
        <div>
          <SectionTitle>Ce que verra le client</SectionTitle>
          {charteRenseignee(c) || pieces.length > 0 || logoUrl ? <div className="grid gap-6"><div><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text">Mon identité visuelle</p><RecapCharte c={c} pieces={pieces} logoUrl={logoUrl} volet="identite" /></div><div><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text">Mon esprit de marque & conseils</p><RecapCharte c={c} pieces={[]} volet="esprit" /></div></div> : <p className="text-sm text-text">Rien de renseigné pour l’instant.</p>}
        </div>
      </div>
    </>
  );
}
