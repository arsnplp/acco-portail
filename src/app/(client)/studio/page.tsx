/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { requireClientContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Page } from "@/components/page";
import { Art, type ArtKind } from "./art";
import { QuotaStudio } from "./quota";
import { lireReseaux } from "@/lib/reseaux";

export const metadata = { title: "Studio" };

const ENTREES: { kind: ArtKind; titre: string; texte: string; href: string; image?: string; etiquetteDansImage?: boolean }[] = [
  { kind: "brand", titre: "Mon univers de marque", texte: "Votre identité visuelle, votre logo et votre ton.", href: "/studio/marque", image: "/studio/marque.jpg" },
  { kind: "create", titre: "Créer", texte: "Flyers, affiches et publications à votre image.", href: "/studio/creer", image: "/studio/creer.jpg" },
  { kind: "library", titre: "Ma bibliothèque", texte: "Photos, ressources et créations enregistrées.", href: "/studio/bibliotheque", image: "/studio/bibliotheque.jpg", etiquetteDansImage: true },
  { kind: "strategy", titre: "Ma stratégie", texte: "Votre clientèle, votre positionnement et vos idées marketing.", href: "/studio/strategie", image: "/studio/strategie.jpg", etiquetteDansImage: true },
];

/** Studio ACCO : la marque, la création, la bibliothèque et la stratégie du client (maquette V3). */
export default async function StudioPage() {
  const { client } = await requireClientContext();
  const reseaux = await lireReseaux(client.id);
  const aValider = reseaux.posts.filter((p) => p.statut === "A_VALIDER").length;
  const offres = await prisma.offer.findMany({ where: { isArchived: false }, orderBy: { order: "asc" }, take: 2, select: { id: true, name: true, benefit: true, slug: true } });
  return (
    <Page className="pt-2">
      <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[3px] text-title"><span className="size-2.5 rounded-full bg-yellow" aria-hidden /> Studio ACCO</p>
      <h1 className="mt-3 text-[27px] font-extrabold leading-tight tracking-[-0.03em] text-title">Votre marque. Votre créativité.</h1>
      <p className="mt-2 text-[16px] leading-snug text-text">Tout ce dont {client.name} a besoin pour communiquer avec cohérence.</p>
      <div className="mt-5"><QuotaStudio clientId={client.id} lien /></div>
      {aValider > 0 && <Link href="/studio/reseaux" className="mt-4 flex items-center justify-between gap-3 rounded-[18px] bg-title px-4 py-3.5 text-bg"><span><span className="block text-[15px] font-extrabold">{aValider > 1 ? `${aValider} posts attendent votre validation` : "Un post attend votre validation"}</span><span className="text-[13px] text-bg/75">Relisez-le et validez-le avant publication.</span></span><span className="shrink-0 text-[15px] font-bold">Voir ↗</span></Link>}
      {aValider === 0 && reseaux.posts.length > 0 && <Link href="/studio/reseaux" className="mt-4 block text-[14px] font-semibold text-title underline underline-offset-4">Mes réseaux sociaux : publications prévues et publiées ↗</Link>}
      <div className="mt-4 grid gap-4">
        {ENTREES.map((e, i) => (
          <Link key={e.href} href={e.href} className="block rounded-[22px] bg-surface p-2.5 pb-4 shadow-[0_2px_14px_rgba(17,17,17,0.05)]">
            {e.image ? (
              <div className="relative overflow-hidden rounded-[16px]">
                <img src={e.image} alt="" className={e.etiquetteDansImage ? "aspect-[3/1] w-full object-cover" : "aspect-[2.45/1] w-full object-cover"} loading={i === 0 ? "eager" : "lazy"} />
                {!e.etiquetteDansImage && <span className="absolute left-3 top-2.5 text-[11px] font-semibold uppercase tracking-[3px] text-white drop-shadow">Studio / 0{i + 1}</span>}
              </div>
            ) : (
              <Art kind={e.kind} label={`Studio / 0${i + 1}`} />
            )}
            <h2 className="mt-3 px-1 text-[26px] font-extrabold leading-tight tracking-[-0.02em] text-title">{e.titre}.</h2>
            <p className="mt-1 px-1 text-[15px] leading-snug text-text">{e.texte}</p>
            <p className="mt-3 px-1 text-[17px] font-bold text-title"><span className="border-b-2 border-title pb-0.5">Explorer ↗</span></p>
          </Link>
        ))}
      </div>
      <section className="mt-8">
        <div className="mb-3 flex items-baseline justify-between gap-3"><h2 className="whitespace-nowrap text-[20px] font-extrabold text-title">Envie d’aller plus loin ?</h2><Link href="/offres" className="shrink-0 whitespace-nowrap text-[13px] text-text underline underline-offset-4">Tous nos services ↗</Link></div>
        <div className="grid gap-3">
          {offres.map((o, i) => (
            <Link key={o.id} href={`/offres#${o.slug}`} className="flex items-center gap-3.5 rounded-[22px] bg-surface p-3 shadow-[0_2px_14px_rgba(17,17,17,0.05)]">
              <img src={/fiche/i.test(o.name) ? "/studio/offre-fiche.jpg" : /avis|plaquette/i.test(o.name) ? "/studio/offre-plaquette.jpg" : i === 0 ? "/studio/offre-plaquette.jpg" : "/studio/offre-fiche.jpg"} alt="" className="aspect-square w-[38%] shrink-0 rounded-[16px] object-cover" loading="lazy" />
              <div className="min-w-0 py-1"><p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[2.4px] text-title"><span className="size-2 rounded-full bg-green" aria-hidden /> Aller plus loin</p><h3 className="mt-1.5 text-[19px] font-extrabold leading-tight tracking-[-0.02em] text-title">{o.name}.</h3><p className="mt-1 text-[13px] leading-snug text-text">{o.benefit}</p><p className="mt-2.5 text-[14px] font-bold text-title"><span className="border-b-2 border-title pb-0.5">Découvrir la prestation ↗</span></p></div>
            </Link>
          ))}
        </div>
      </section>
    </Page>
  );
}
