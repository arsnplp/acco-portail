import { PaletteIcon } from "lucide-react";
import { prisma } from "@/lib/prisma";
import type { CurrentUser } from "@/lib/auth";
import { estExterne } from "@/lib/permissions";
import { SectionTitle } from "@/components/ui/card";
import { chargerCharte, charteRenseignee, lireCharte } from "@/lib/charte";
import { signedUrl } from "@/lib/storage";
import { RecapCharte } from "@/components/charte/recap";
import { CharteSiteForm, PublierCharteButton } from "./form";

/** Éditeur de la DA d'un site (rédaction, fichiers, aperçu client) : utilisé dans l'espace site (Charte) et dans l'espace Branding du client. */
export async function EditeurCharte({ me, siteId }: { me: CurrentUser; siteId: string }) {
  const site = await prisma.site.findUniqueOrThrow({ where: { id: siteId }, select: { id: true, name: true, url: true, client: { select: { name: true, secteur: true, logoPath: true } } } });
  const charte = await chargerCharte(siteId);
  const c = lireCharte(charte.contenu);
  const externe = estExterne(me);
  // Fichiers déjà déposés (anciennes DA) : encore montrés dans l'aperçu ; sinon le logo de la fiche client. Les fichiers de marque sont sur Drive.
  const pieces = await Promise.all(charte.pieces.map(async (p) => ({ ...p, url: await signedUrl("site-assets", p.storagePath, 3600), image: /^image\//.test(p.contentType ?? "") })));
  const logoUrl = site.client.logoPath ? await signedUrl("documents", site.client.logoPath, 3600) : null;
  return (
    <>
      {!externe && <div className="mt-3"><PublierCharteButton siteId={siteId} publiee={!!charte.publieeAt} /></div>}
      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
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
