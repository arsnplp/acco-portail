import { PaletteIcon, PaperclipIcon } from "lucide-react";
import { prisma } from "@/lib/prisma";
import type { CurrentUser } from "@/lib/auth";
import { estExterne } from "@/lib/permissions";
import { SectionTitle } from "@/components/ui/card";
import { chargerCharte, charteRenseignee, lireCharte, PIECE_KINDS } from "@/lib/charte";
import { signedUrl } from "@/lib/storage";
import { RecapCharte } from "@/components/charte/recap";
import { CharteSiteForm, DepotPieceCharte, PublierCharteButton, SupprimerPieceCharteButton } from "./form";

/** Éditeur de la DA d'un site (rédaction, fichiers, aperçu client) : utilisé dans l'espace site (Charte) et dans l'espace Branding du client. */
export async function EditeurCharte({ me, siteId }: { me: CurrentUser; siteId: string }) {
  const site = await prisma.site.findUniqueOrThrow({ where: { id: siteId }, select: { id: true, name: true, url: true, client: { select: { name: true, secteur: true } } } });
  const charte = await chargerCharte(siteId);
  const c = lireCharte(charte.contenu);
  const externe = estExterne(me);
  const pieces = await Promise.all(charte.pieces.map(async (p) => ({ ...p, url: await signedUrl("site-assets", p.storagePath, 3600), image: /^image\//.test(p.contentType ?? ""), action: externe ? undefined : <SupprimerPieceCharteButton siteId={siteId} id={p.id} /> })));
  return (
    <>
      {!externe && <div className="mt-3"><PublierCharteButton siteId={siteId} publiee={!!charte.publieeAt} /></div>}
      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <SectionTitle icon={PaletteIcon}>Rédaction</SectionTitle>
          <CharteSiteForm key={siteId} siteId={siteId} init={c} contexte={{ client: site.client.name, site: site.name, secteur: site.client.secteur, url: site.url }} />
          <SectionTitle icon={PaperclipIcon}>Fichiers ({pieces.length})</SectionTitle>
          <div className="grid gap-3 rounded-card border border-border bg-surface p-4">
            <DepotPieceCharte siteId={siteId} kind="logo" label="Logo (toutes les versions : couleur, blanc, noir, icône)" accept="image/*,.pdf,.svg,.ai,.eps,.zip" />
            <DepotPieceCharte siteId={siteId} kind="police" label="Polices (fichiers)" accept=".ttf,.otf,.woff,.woff2,.zip,font/*" />
            <DepotPieceCharte siteId={siteId} kind="photo" label="Photos du site (univers photographique, 3 à 6 images)" accept="image/*" />
            <DepotPieceCharte siteId={siteId} kind="autre" label="Autre (PDF de charte, icônes…)" accept="*/*" />
          </div>
          {pieces.length > 0 && <ul className="mt-3 grid gap-2">{pieces.map((p) => <li key={p.id} className="flex items-center gap-3 rounded-card border border-border bg-surface p-2"><span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border text-[10px] font-semibold uppercase text-text">{p.fileName.split(".").pop()?.slice(0, 4)}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-title">{p.fileName}</p><p className="text-[11px] text-text">{PIECE_KINDS[p.kind] ?? p.kind} · {Math.round(p.sizeBytes / 1024)} Ko</p></div>{p.url && <a href={p.url} target="_blank" rel="noreferrer" className="text-xs text-title underline-offset-2 hover:underline">Voir</a>}{p.action}</li>)}</ul>}
        </div>
        <div>
          <SectionTitle>Ce que verra le client</SectionTitle>
          {charteRenseignee(c) || pieces.length > 0 ? <div className="grid gap-6"><div><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text">Mon identité visuelle</p><RecapCharte c={c} pieces={pieces.map((p) => ({ ...p, action: undefined }))} volet="identite" /></div><div><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text">Mon esprit de marque & conseils</p><RecapCharte c={c} pieces={[]} volet="esprit" /></div></div> : <p className="text-sm text-text">Rien de renseigné pour l’instant.</p>}
        </div>
      </div>
    </>
  );
}
