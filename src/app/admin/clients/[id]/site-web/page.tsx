import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRightIcon, ClipboardListIcon, ExternalLinkIcon, GlobeIcon, PlusIcon } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireTeam } from "@/lib/auth";
import { requireClientAcces } from "@/lib/perimetre";
import { estExterne } from "@/lib/permissions";
import { AdminPage } from "@/components/admin/page";
import { stepLabel } from "@/lib/labels";
import { teamName } from "@/lib/crm";
import { fmtDate } from "@/lib/format";

export const metadata = { title: "Site web" };

const BRIEF = { EN_COURS: "Brief en cours", ATTENDU_CLIENT: "Brief : attendu du client", COMPLET: "Brief complet, à valider", VALIDE: "Brief validé" } as const;

/** Étape intermédiaire « Site web » (clic sur la prestation de la fiche) : aperçu rapide de chaque site pour les commerciaux, puis le détail du dossier. */
export default async function SiteWebClientPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireTeam();
  const { id } = await params;
  await requireClientAcces(me, id);
  const client = await prisma.client.findUnique({
    where: { id },
    select: {
      id: true, name: true,
      sites: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true, name: true, url: true, previewUrl: true, status: true, projectStep: true, launchedAt: true, version: true,
          developpeur: { select: { firstName: true, email: true } },
          brief: { select: { etat: true } },
          _count: { select: { changeRequests: { where: { status: { not: "TERMINEE" } } } } },
        },
      },
    },
  });
  if (!client) notFound();
  const externe = estExterne(me);

  return (
    <AdminPage title="Site web" subtitle={<>Projets web et SEO · {client.name}</>} back={{ href: `/admin/clients/${client.id}`, label: "Retour à la fiche" }}>
      <section className="space-y-3 rounded-[12px] border border-border bg-surface p-5">
        {client.sites.length === 0 && <p className="text-sm text-text">Aucun site pour ce client.</p>}
        {client.sites.map((s) => {
          // Statut lisible : les étapes du pipe de production, puis « Livré » ; une modification ouverte prime sur un site en ligne.
          const statut = s.status === "SUSPENDU" ? { label: "Suspendu", ton: "bg-pink/10 text-pink" }
            : s.status === "EN_LIGNE" ? (s._count.changeRequests > 0 ? { label: "Modification en cours", ton: "bg-yellow/15 text-yellow" } : { label: "Livré · en ligne", ton: "bg-green/15 text-green" })
            : { label: stepLabel(s.projectStep), ton: "bg-blue/10 text-blue" };
          const lien = s.status === "EN_LIGNE" ? s.url : s.previewUrl ?? s.url;
          return (
            <article key={s.id} className="rounded-[10px] border border-border bg-bg p-5">
              <div className="flex flex-wrap items-start gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-[10px] bg-[#2e6bff] text-white"><GlobeIcon size={20} strokeWidth={1.8} aria-hidden /></span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-title text-[19px] font-extrabold tracking-[-0.03em] text-title">{s.name} <span className="text-[12px] font-normal text-text">V{s.version}</span></h2>
                  <p className="mt-0.5 text-[13px] text-text-strong">{s.developpeur ? teamName(s.developpeur) : "Sans développeur"}{s.launchedAt ? ` · en ligne depuis le ${fmtDate(s.launchedAt)}` : ""}</p>
                </div>
                <span className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-bold ${statut.ton}`}>{statut.label}</span>
              </div>
              <dl className="mt-4 grid gap-3 text-[13px] sm:grid-cols-3">
                <div>
                  <dt className="text-[11px] font-bold tracking-[0.06em] text-text uppercase">{s.status === "EN_LIGNE" || !s.previewUrl ? "Adresse" : "Adresse temporaire"}</dt>
                  <dd className="mt-1 truncate">{lien ? <a href={lien} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-blue hover:underline">{lien.replace(/^https?:\/\//, "")} <ExternalLinkIcon size={12} aria-hidden /></a> : <span className="text-muted">Pas encore d’adresse</span>}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-bold tracking-[0.06em] text-text uppercase">Modifications</dt>
                  <dd className="mt-1 font-semibold text-title">{s._count.changeRequests ? `${s._count.changeRequests} en cours` : "Aucune en cours"}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-bold tracking-[0.06em] text-text uppercase">Brief</dt>
                  <dd className="mt-1"><Link href={`/admin/sites/${s.id}/brief`} className="inline-flex items-center gap-1 font-semibold text-blue hover:underline"><ClipboardListIcon size={13} aria-hidden /> {s.brief ? BRIEF[s.brief.etat] : "Commencer le brief"}</Link></dd>
                </div>
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href={`/admin/sites/${s.id}`} className="inline-flex h-10 items-center gap-2 rounded-[8px] bg-blue/10 px-4 text-[13px] font-bold text-blue hover:bg-blue/15">Voir les détails du dossier <ArrowRightIcon size={14} aria-hidden /></Link>
              </div>
            </article>
          );
        })}
        {!externe && (
          <Link href={`/admin/contrats/nouveau?client=${client.id}`} className="inline-flex h-11 items-center gap-2 rounded-[8px] border border-border px-4 text-[13px] font-bold text-title hover:border-title"><PlusIcon size={15} aria-hidden /> Nouveau contrat</Link>
        )}
      </section>
    </AdminPage>
  );
}
