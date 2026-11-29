/* eslint-disable @next/next/no-img-element */
import { ArrowRightIcon, CheckIcon } from "lucide-react";
import { requireClientContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Page } from "@/components/page";
import { BackLink } from "@/components/ui/back-link";
import { SubmitButton } from "@/components/ui/submit-button";
import { CarteDa2 } from "@/components/client/da2-ui";
import { PRESTATIONS, PRESTATION_KEYS, POINT } from "@/lib/prestations";
import { servicesSouscrits } from "@/lib/services-client";
import { demanderPrestation } from "../actions";

export const metadata = { title: "Nos services" };

/** Accompagnement → Nos services : toutes les prestations ACCO, avec « Demander un devis » (une demande par prestation, transmise à l'équipe). */
export default async function ServicesAccoPage() {
  const { client } = await requireClientContext();
  const [demandees, souscrits, blog] = await Promise.all([
    prisma.demandeClient.findMany({ where: { clientId: client.id, kind: { startsWith: "prestation_" } }, select: { kind: true } }),
    servicesSouscrits(client.id),
    prisma.subscription.findMany({ where: { clientId: client.id, status: "ACTIF" }, select: { label: true, offer: { select: { name: true } } } }),
  ]);
  const deja = new Set(demandees.map((a) => a.kind.replace("prestation_", "")));
  const blogOn = blog.some((s) => /blog|article|contenu|rédac|redac/.test(`${s.label} ${s.offer?.name ?? ""}`.toLowerCase()));
  const inclus: Record<string, boolean> = { site: souscrits.site, google: souscrits.google, ads: souscrits.ads, blog: blogOn };

  return (
    <Page className="pt-2">
      <div className="relative -mx-4 overflow-hidden px-4 pb-2">
        <span aria-hidden className="absolute -right-16 -top-16 size-[150px] rounded-full bg-yellow" />
        <p className="relative flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[2.4px] text-text"><span className="size-2 rounded-full bg-green" /> Nos expertises</p>
        <h1 className="relative mt-2 text-[34px] font-extrabold leading-none tracking-[-0.03em] text-title">Aller plus loin.</h1>
        <p className="relative mt-3 max-w-[88%] text-[15px] leading-snug text-text">Toutes les prestations ACCO. Demandez un devis : votre conseiller vous répond par e-mail.</p>
        <div className="relative mb-2 mt-3"><BackLink fallback="/accompagnement" label="Accompagnement" /></div>
      </div>
      <div className="grid gap-3">
        {PRESTATION_KEYS.map((k) => { const p = PRESTATIONS[k]; const on = inclus[k]; const sent = deja.has(k); return (
          <CarteDa2 key={k} className="scroll-mt-4 p-3">
            <div id={k} className="flex items-stretch gap-3.5">
              <span className="relative w-[36%] shrink-0 self-stretch overflow-hidden rounded-[16px] bg-surface-2">
                <img src={`/prestations/${k}.jpg`} alt="" className="absolute inset-0 size-full object-cover" style={{ objectPosition: p.cadrage ?? "50% 50%" }} loading="lazy" />
                <span aria-hidden className={`absolute -bottom-7 -left-7 size-16 rounded-full ${POINT[p.couleur]}`} />
              </span>
              <div className="min-w-0 flex-1 py-1">
                <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[2.4px] text-text"><span className={`size-2 rounded-full ${POINT[p.couleur]}`} /> {on ? "Inclus" : "Aller plus loin"}</p>
                <h2 className="mt-1.5 text-[21px] font-extrabold leading-[1.15] tracking-[-0.02em] text-title">{p.titre}.</h2>
                <p className="mt-1 text-[13.5px] leading-snug text-text">{p.texte}</p>
                {on ? <p className="mt-3 flex items-center gap-1.5 text-[13px] font-bold text-green"><CheckIcon size={15} strokeWidth={2.5} /> Déjà en place</p>
                  : sent ? <p className="mt-3 flex items-center gap-1.5 text-[13px] font-bold text-green"><CheckIcon size={15} strokeWidth={2.5} /> Devis demandé, réponse par e-mail</p>
                  : <form action={demanderPrestation.bind(null, k)} className="mt-3"><SubmitButton pendingLabel="Envoi…" className="h-10 rounded-full! bg-[#111111] px-4 text-[13px] font-bold text-white">Demander un devis <ArrowRightIcon size={15} strokeWidth={2.4} /></SubmitButton></form>}
              </div>
            </div>
          </CarteDa2>
        ); })}
      </div>
    </Page>
  );
}
