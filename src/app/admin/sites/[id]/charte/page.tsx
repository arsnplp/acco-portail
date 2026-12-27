import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireTeam } from "@/lib/auth";
import { requireSiteAcces } from "@/lib/perimetre";
import { AdminPage } from "@/components/admin/page";
import { Badge } from "@/components/ui/badge";
import { charteRenseignee, lireCharte } from "@/lib/charte";
import { fmtDayTime } from "@/lib/crm";
import { EditeurCharte } from "./editeur";

export const metadata = { title: "Charte graphique" };

/** Charte (DA) du site : l'équipe note ce qui a été utilisé, dépose logo et polices, puis publie pour le client. */
export default async function CharteSitePage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireTeam();
  const { id } = await params;
  await requireSiteAcces(me, id);
  const site = await prisma.site.findUnique({ where: { id }, select: { id: true, name: true, client: { select: { id: true, name: true } }, charte: { select: { contenu: true, publieeAt: true } } } });
  if (!site) notFound();
  const c = lireCharte(site.charte?.contenu);
  const publieeAt = site.charte?.publieeAt;
  return (
    <AdminPage title={`Charte graphique · ${site.name}`} back={{ href: `/admin/sites/${id}`, label: site.name }} action={<Badge tone={publieeAt ? "green" : charteRenseignee(c) ? "yellow" : "neutral"}>{publieeAt ? "Publiée" : charteRenseignee(c) ? "À publier" : "À rédiger"}</Badge>}>
      <p className="-mt-3 text-sm text-text">{site.client.name}. Remplie à la main par l’équipe (rien n’est automatique), à la livraison : ce qui a réellement été utilisé sur le site. Le client n’a rien à saisir ; une fois publiée, il la retrouve dans Studio → Mon univers de marque, avec le logo et les polices à télécharger.{publieeAt ? ` Publiée le ${fmtDayTime(publieeAt)}.` : ""}</p>
      <EditeurCharte me={me} siteId={id} />
    </AdminPage>
  );
}
