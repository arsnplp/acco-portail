/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { modelesAvecApercu } from "@/lib/modeles";
import { requireClientContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { quotaStudio, studioIaActif } from "@/lib/studio";
import { Page } from "@/components/page";
import { BackLink } from "@/components/ui/back-link";
import { CreerForm } from "./form";
import { QuotaStudio } from "../quota";

export const metadata = { title: "Créer" };

/** Studio / Création : choisir un format, décrire l'idée, l'équipe réalise dans l'univers de marque. */
export default async function CreerPage({ searchParams }: { searchParams?: Promise<{ format?: string; titre?: string }> }) {
  const { client } = await requireClientContext();
  const sp = (await searchParams) ?? {};
  const [actif, q, marques, modeles] = await Promise.all([
    studioIaActif(),
    quotaStudio(client.id),
    prisma.site.findMany({ where: { clientId: client.id, charte: { publieeAt: { not: null } } }, orderBy: { createdAt: "asc" }, select: { id: true, name: true } }),
    modelesAvecApercu(client.id),
  ]);
  return (
    <Page className="pt-2">
      <h1 className="text-[34px] font-extrabold leading-none tracking-[-0.03em] text-title"><span className="bg-[linear-gradient(transparent_62%,#fdefb4_62%)] pr-1">À vous de créer.</span></h1>
      <p className="mt-3 text-[16px] leading-snug text-text">Votre identité est appliquée automatiquement à vos créations.</p>
      <div className="mb-4 mt-3"><BackLink fallback="/studio" label="Studio" /></div>

      {/* Bandeau photo : texte dans un encart noir, sous-titre, photo de la cliente à droite. */}
      <section className="relative mb-4 h-[250px] overflow-hidden rounded-[22px] bg-[#111111] text-white">
        <img src="/studio/creer-hero.jpg" alt="" aria-hidden className="absolute inset-0 size-full object-cover object-[78%_40%]" />
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,0,0,.45)_0%,rgba(0,0,0,.15)_55%,rgba(0,0,0,0)_100%)]" />
        <div className="relative flex h-full max-w-[66%] flex-col justify-end p-4">
          <p className="inline-block w-fit rounded-[14px] bg-[#111111]/90 px-3.5 py-3 text-[18px] font-extrabold leading-[1.2]">Tout ce dont vous avez besoin, adapté à <span className="bg-[linear-gradient(transparent_70%,#eab308_70%)]">votre univers.</span></p>
          <span aria-hidden className="mt-3 block h-[3px] w-6 rounded-full bg-yellow" />
          <p className="mt-2 text-[12px] leading-snug text-white/90">Des formats prêts à personnaliser pour valoriser votre activité locale.</p>
        </div>
      </section>

      <div className="mb-4"><QuotaStudio clientId={client.id} /></div>
      <CreerForm formatInitial={sp.format ?? null} titreInitial={sp.titre ?? ""} ia={{ actif, reste: q.reste, quota: q.quota }} marques={marques} modeles={modeles.map((m) => ({ id: m.id, titre: m.titre, url: m.url, ajoutePar: m.ajoutePar }))} />
      <p className="mt-6 text-sm text-text"><Link href="/studio/historique" className="font-semibold text-title underline">Mon historique de créations</Link> · Des réseaux à animer ? <Link href="/offres" className="underline">Voir nos services</Link>.</p>
    </Page>
  );
}
