/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { modelesAvecApercu } from "@/lib/modeles";
import { ExternalLinkIcon, FolderIcon, FolderOpenIcon } from "lucide-react";
import { requireClientContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Page } from "@/components/page";
import { BackLink } from "@/components/ui/back-link";
import { Empty } from "@/components/ui/empty";
import { signedUrl } from "@/lib/storage";
import { fmtDate } from "@/lib/format";
import { lireCharte } from "@/lib/charte";

export const metadata = { title: "Ma bibliothèque" };

/** Studio / Ressources : logos et fichiers de marque (DA des sites) + documents déposés. */
export default async function BibliothequePage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const { client } = await requireClientContext();
  const { f } = await searchParams;
  const [chartes, docs, creations, modeles] = await Promise.all([
    prisma.charte.findMany({ where: { site: { clientId: client.id }, publieeAt: { not: null } }, orderBy: { createdAt: "asc" }, select: { contenu: true, site: { select: { name: true } } } }),
    prisma.document.findMany({ where: { clientId: client.id, kind: { in: ["AUTRE", "BRIEF"] } }, orderBy: { createdAt: "desc" }, take: 30 }),
    prisma.studioCreation.findMany({ where: { clientId: client.id, statut: "PRETE", imagePath: { not: null } }, orderBy: { createdAt: "desc" }, take: 60 }),
    modelesAvecApercu(client.id),
  ]);
  const items: { id: string; nom: string; cat: string; sous: string; url: string | null; image: boolean; lien?: string }[] = [
    ...(await Promise.all(creations.map(async (c) => ({ id: c.id, nom: c.titre, cat: "Créations", sous: `${c.format} · ${fmtDate(c.createdAt)}`, url: await signedUrl("documents", c.imagePath!, 3600), image: true, lien: `/studio/historique/${c.id}` })))),
    ...modeles.map((m) => ({ id: m.id, nom: m.titre, cat: "Modèles", sous: `Modèle · ${m.ajoutePar === "client" ? "ajouté par vous" : "par votre équipe"}`, url: m.url, image: true, lien: "/studio/creer" })),
    ...(await Promise.all(docs.map(async (d) => ({ id: d.id, nom: d.title, cat: "Documents", sous: fmtDate(d.createdAt), url: await signedUrl("documents", d.storagePath, 3600), image: /\.(png|jpe?g|webp|gif)$/i.test(d.fileName) })))),
  ];
  const cats = ["Tout", "Créations", "Modèles", "Documents"];
  const filtre = f && cats.includes(f) ? f : "Tout";
  // Logos, photos et polices se téléchargent depuis Drive (liens de la DA), pas depuis l'app.
  const drives = chartes.map((ch) => ({ site: ch.site.name, c: lireCharte(ch.contenu) })).map(({ site, c }) => ({ site, liens: ([["Dossier de la marque", c.lienDrive], ["Logos", c.lienLogos], ["Photos", c.lienPhotos]] as const).filter(([, l]) => l) })).filter((d) => d.liens.length);
  const visibles = items.filter((i) => filtre === "Tout" || i.cat === filtre);
  return (
    <Page title="Ma bibliothèque." subtitle="Vos ressources au même endroit, prêtes à être utilisées.">
      <div className="-mt-4 mb-4"><BackLink fallback="/studio" label="Studio" /></div>
      {drives.length > 0 && (
        <section className="mb-5 rounded-card border border-border bg-surface p-4">
          <p className="flex items-center gap-2 text-[15px] font-bold text-title"><FolderIcon size={17} aria-hidden /> Mes fichiers de marque</p>
          <p className="mt-0.5 text-[13px] text-text">Logo, photos et fichiers de marque, à télécharger depuis votre dossier Drive.</p>
          {drives.map((d) => <div key={d.site} className="mt-3">{drives.length > 1 && <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-text">{d.site}</p>}<div className="flex flex-wrap gap-2">{d.liens.map(([l, href]) => <a key={l} href={href} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-title px-3.5 text-[12px] font-bold text-bg">{l} <ExternalLinkIcon size={12} aria-hidden /></a>)}</div></div>)}
        </section>
      )}
      <div className="mb-4 flex flex-wrap gap-2">{cats.map((c) => <Link key={c} href={c === "Tout" ? "/studio/bibliotheque" : `/studio/bibliotheque?f=${c}`} className={`rounded-full border px-4 py-2 text-sm font-medium ${filtre === c ? "border-title bg-title text-bg" : "border-border text-text"}`}>{c}</Link>)}</div>
      {visibles.length === 0 ? <Empty icon={FolderOpenIcon} title="Rien pour l’instant" text="Vos créations du Studio et les documents partagés par votre équipe apparaîtront ici." /> : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {visibles.map((i) => (
            <a key={i.id} href={i.lien ?? i.url ?? "#"} {...(i.lien ? {} : { target: "_blank", rel: "noreferrer" })} className="rounded-card border border-border bg-surface p-3 transition-colors hover:border-text">
              <div className="flex h-28 items-center justify-center rounded-lg bg-[repeating-conic-gradient(#8883_0_25%,transparent_0_50%)] bg-[length:16px_16px]">{i.image && i.url ? <img src={i.url} alt="" className="max-h-24 max-w-full object-contain" /> : <span className="text-xs font-semibold uppercase text-text">{i.nom.split(".").pop()?.slice(0, 4)}</span>}</div>
              <p className="mt-2 truncate text-sm font-semibold text-title">{i.nom}</p>
              <p className="truncate text-[11px] text-text">{i.sous}</p>
            </a>
          ))}
        </div>
      )}
      <p className="mt-6 text-sm text-text">Toutes vos demandes au Studio : <Link href="/studio/historique" className="underline">Mes créations</Link>. Vos contrats et devis sont dans <Link href="/compte/documents" className="underline">Mon compte → Documents</Link>.</p>
    </Page>
  );
}
