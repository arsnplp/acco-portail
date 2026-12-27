import { CheckIcon, PaletteIcon } from "lucide-react";
import { requireClientSite } from "@/lib/sites";
import { prisma } from "@/lib/prisma";
import { Page } from "@/components/page";
import { BackLink } from "@/components/ui/back-link";
import { Empty } from "@/components/ui/empty";
import { lireCharte } from "@/lib/charte";
import { signedUrl } from "@/lib/storage";
import { RecapCharte, VoletsCharte, type VoletCharte } from "@/components/charte/recap";

export const metadata = { title: "Votre DA" };

/** Studio → Mon univers de marque → un site : la DA rédigée par l'équipe à la livraison, en lecture seule. */
export default async function DaStudioPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ v?: string }> }) {
  const { id } = await params;
  const volet: VoletCharte = (await searchParams).v === "esprit" ? "esprit" : "identite";
  const { site, apercu } = await requireClientSite(id);
  const charte = await prisma.charte.findUnique({ where: { siteId: site.id }, include: { pieces: { orderBy: { createdAt: "asc" } } } });
  const client = await prisma.client.findUnique({ where: { id: site.clientId }, select: { logoPath: true } });
  const logoUrl = charte?.publieeAt && client?.logoPath ? await signedUrl("documents", client.logoPath, 3600) : null;
  const pieces = charte?.publieeAt ? await Promise.all(charte.pieces.map(async (p) => ({ ...p, url: await signedUrl("site-assets", p.storagePath, 3600), image: /^image\//.test(p.contentType ?? "") }))) : [];
  return (
    <Page className="pt-2">
      <div className="relative -mx-4 overflow-hidden px-4 pb-1">
        <span aria-hidden className="absolute -right-20 top-[168px] size-[150px] rounded-full bg-yellow" />
        <h1 className="relative text-[28px] font-extrabold leading-tight tracking-[-0.03em] text-title">Mon univers de marque.</h1>
        <p className="relative mt-2 max-w-[80%] text-[15px] leading-snug text-text">Votre identité, votre façon de communiquer et les conseils de votre équipe ACCO.</p>
        <div className="relative mb-3 mt-3"><BackLink fallback="/studio" label="Studio" /></div>
        {apercu && <a href={`/admin/sites/${site.id}/charte`} className="relative mb-3 inline-flex items-center gap-2 rounded-full bg-title px-3.5 py-2 text-[13px] font-bold text-bg"><PaletteIcon size={15} /> Modifier cette DA (équipe)</a>}
        {charte?.publieeAt && <p className="relative mb-4 inline-flex items-center gap-2 rounded-full bg-[#d3f4e0] px-3.5 py-2 text-[14px] font-bold text-[#0c7a3f]"><CheckIcon size={16} strokeWidth={2.5} /> Identité validée par ACCO</p>}
        {charte?.publieeAt && <div className="relative"><VoletsCharte base={`/studio/marque/${site.id}`} volet={volet} /></div>}
      </div>
      {!charte?.publieeAt ? <Empty icon={PaletteIcon} title="Votre DA arrive" text="À la livraison de votre site, vous retrouverez ici sa charte graphique : couleurs, polices, logo, liens vers vos fichiers de marque et conseils pour rester cohérent partout." /> : (
        <RecapCharte c={lireCharte(charte.contenu)} pieces={pieces} logoUrl={logoUrl} volet={volet} />
      )}
    </Page>
  );
}
