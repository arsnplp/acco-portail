import Link from "next/link";
import { InboxIcon } from "lucide-react";
import { requireTeam } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/cn";
import { SectionTitle } from "@/components/ui/card";
import { DemandesListe } from "@/components/admin/demandes-liste";

export const metadata = { title: "Demandes des clients" };

const VUES = [["a_traiter", "À rappeler"], ["en_cours", "En cours"], ["traitees", "Traitées"], ["toutes", "Toutes"]] as const;
type Vue = (typeof VUES)[number][0];

/** Admin → Demandes : tout ce que les clients demandent depuis leur espace (services, blog, créations, devis, rendez-vous). Le commercial rappelle, note, marque traitée. */
export default async function DemandesPage({ searchParams }: { searchParams: Promise<{ vue?: string; moi?: string }> }) {
  const me = await requireTeam();
  const sp = await searchParams;
  const vue = (VUES.some(([v]) => v === sp.vue) ? sp.vue : "a_traiter") as Vue;
  const moi = sp.moi === "1";
  const where = {
    ...(vue === "a_traiter" ? { statut: "A_TRAITER" as const } : vue === "en_cours" ? { statut: "EN_COURS" as const } : vue === "traitees" ? { statut: "TRAITEE" as const } : {}),
    ...(moi ? { client: { commercialId: me.id } } : {}),
  };
  const [items, compteurs] = await Promise.all([
    prisma.demandeClient.findMany({
      where, orderBy: [{ createdAt: "desc" }], take: 200,
      include: { client: { select: { id: true, name: true, logoMiniPath: true, phone: true, email: true } }, user: { select: { firstName: true, lastName: true, email: true } }, traitePar: { select: { firstName: true, email: true } } },
    }),
    prisma.demandeClient.groupBy({ by: ["statut"], _count: true, where: moi ? { client: { commercialId: me.id } } : {} }),
  ]);
  const n = (s: string) => compteurs.find((c) => c.statut === s)?._count ?? 0;
  const lien = (v: Vue, m = moi) => `/admin/demandes?vue=${v}${m ? "&moi=1" : ""}`;

  return (
    <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 lg:px-8">
      <SectionTitle icon={InboxIcon}>Demandes des clients</SectionTitle>
      <p className="-mt-2 mb-4 text-sm text-text">Ce que les clients demandent depuis leur espace : services, blog, créations, devis, rendez-vous. À rappeler vite, puis marquer traitée.</p>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-full border border-border bg-surface p-1">
          {VUES.map(([v, l]) => <Link key={v} href={lien(v)} className={cn("rounded-full px-3 py-1.5 text-sm font-medium", vue === v ? "bg-title text-bg" : "text-text hover:text-title")}>{l}{v === "a_traiter" && n("A_TRAITER") ? ` (${n("A_TRAITER")})` : v === "en_cours" && n("EN_COURS") ? ` (${n("EN_COURS")})` : ""}</Link>)}
        </div>
        <Link href={lien(vue, !moi)} className={cn("rounded-full border px-3 py-1.5 text-sm font-medium", moi ? "border-title bg-title text-bg" : "border-border text-text hover:text-title")}>Mes clients seulement</Link>
      </div>
      <DemandesListe items={items} vide={vue === "a_traiter" ? "Rien à rappeler, tout est pris en charge." : "Aucune demande dans cette vue."} />
    </main>
  );
}
