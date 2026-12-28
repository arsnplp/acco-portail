/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckIcon, DownloadIcon, LayoutTemplateIcon, PencilIcon, RefreshCwIcon } from "lucide-react";
import { requireClientContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Page } from "@/components/page";
import { BackLink } from "@/components/ui/back-link";
import { Badge } from "@/components/ui/badge";
import { SubmitButton } from "@/components/ui/submit-button";
import { Textarea } from "@/components/ui/field";
import { lireModeles, retoucheDeCreation } from "@/lib/modeles";
import { AutoRefresh } from "@/components/messages/auto-refresh";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { fmtDayTime } from "@/lib/crm";
import { lirePhotos, nettoyerBloquees, quotaStudio, studioIaActif, type BriefDA } from "@/lib/studio";
import { ajouterCreationAuxModeles, modifierCreation, refaireCreation } from "../../actions";
import { STATUT_CREATION } from "../statuts";

export const metadata = { title: "Ma création" };

const nomFichier = (titre: string, format: string) => `${format}-${titre}`.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) + ".jpg";

export default async function CreationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ quota?: string }> }) {
  const { client } = await requireClientContext();
  const { id } = await params;
  const { quota } = await searchParams;
  await nettoyerBloquees(client.id);
  const c = await prisma.studioCreation.findFirst({ where: { id, clientId: client.id } });
  if (!c) notFound();
  const st = STATUT_CREATION[c.statut];
  const admin = createSupabaseAdmin().storage.from("documents");
  const [voir, telecharger] = c.imagePath
    ? await Promise.all([admin.createSignedUrl(c.imagePath, 3600), admin.createSignedUrl(c.imagePath, 3600, { download: nomFichier(c.titre, c.format) })]).then(([a, b]) => [a.data?.signedUrl ?? null, b.data?.signedUrl ?? null])
    : [null, null];
  const photos = (await Promise.all(lirePhotos(c.photos).map(async (ph) => ({ nom: ph.nom, url: (await admin.createSignedUrl(ph.path, 3600)).data?.signedUrl ?? null })))).filter((ph): ph is { nom: string; url: string } => !!ph.url);
  const [actif, q, retouche, modeles] = await Promise.all([studioIaActif(), quotaStudio(client.id), retoucheDeCreation(c.id), lireModeles(client.id)]);
  const dansModeles = modeles.some((m) => m.creation === c.id);
  const peutRefaire = c.mode === "IA" && c.statut !== "EN_COURS" && actif && q.reste > 0;
  const peutModifier = peutRefaire && c.statut === "PRETE" && !!c.imagePath;
  const brief = c.brief as Partial<BriefDA> | null;
  const ratio = c.format === "Story" ? "aspect-[9/16]" : c.format === "Publication" ? "aspect-square" : "aspect-[1/1.414]";

  return (
    <Page className="pt-2">
      {c.statut === "EN_COURS" && <AutoRefresh seconds={4} />}
      <div className="mb-3"><BackLink fallback="/studio/historique" label="Mes créations" /></div>
      <div className="flex items-start justify-between gap-3">
        <h1 className="text-[28px] font-extrabold leading-tight tracking-[-0.03em] text-title">{c.titre}</h1>
        <Badge tone={st.tone}>{st.label}</Badge>
      </div>
      <p className="mt-1 text-sm text-text">{c.format} · {c.mode === "IA" ? "Générée avec ma DA" : "Demande à l’équipe"} · {fmtDayTime(c.createdAt)}</p>
      {retouche && <p className="mt-1 text-sm text-text">Modification de <Link href={`/studio/historique/${retouche.depuis}`} replace className="font-semibold text-title underline">la version précédente</Link> : « {retouche.demande} »</p>}

      {c.statut === "EN_COURS" && (
        <div className={`mt-4 flex ${ratio} max-h-[70vh] w-full flex-col items-center justify-center gap-3 rounded-[22px] bg-surface-2 p-6 text-center`}>
          <span className="size-8 animate-spin rounded-full border-[3px] border-title border-t-transparent" aria-hidden />
          <p className="font-semibold text-title">Votre visuel est en préparation…</p>
          <p className="text-sm text-text">Nous appliquons votre univers de marque. Comptez environ une minute : cette page se met à jour toute seule.</p>
        </div>
      )}

      {c.statut === "PRETE" && voir && (
        <>
          <img src={voir} alt={c.titre} className="mt-4 w-full rounded-[22px] shadow-[0_2px_14px_rgba(17,17,17,0.08)]" />
          {telecharger && <a href={telecharger} className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#111111] text-[15px] font-bold text-white"><DownloadIcon size={18} aria-hidden /> Télécharger l’image</a>}
          {dansModeles ? (
            <p className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-surface-2 text-[15px] font-bold text-title"><CheckIcon size={17} aria-hidden /> Dans mes modèles</p>
          ) : (
            <form action={ajouterCreationAuxModeles.bind(null, c.id)} className="mt-3">
              <SubmitButton className="h-12 w-full rounded-full border border-title bg-transparent text-[15px] font-bold text-title" pendingLabel="Ajout…"><LayoutTemplateIcon size={16} aria-hidden /> Ajouter à mes modèles</SubmitButton>
            </form>
          )}
        </>
      )}

      {c.statut === "ERREUR" && <p className="mt-4 rounded-[22px] bg-surface-2 p-4 text-sm text-text-strong">La création n’a pas pu aboutir. Relancez-la, ou envoyez la demande à votre équipe.</p>}
      {c.statut === "REFUSEE" && <p className="mt-4 rounded-[22px] bg-surface-2 p-4 text-sm text-text-strong">Nous ne pouvons pas réaliser ce visuel automatiquement{c.erreur ? ` : ${c.erreur}` : "."} Modifiez votre idée, ou confiez-la à votre équipe.</p>}
      {c.statut === "ENVOYEE" && <p className="mt-4 rounded-[22px] bg-[#d3f4e0] p-4 text-sm font-semibold text-[#0c7a3f]">Demande envoyée à votre équipe ACCO : elle revient vers vous par e-mail avec une proposition.</p>}

      {peutModifier && (
        <form action={modifierCreation.bind(null, c.id)} className="mt-3 rounded-[22px] bg-surface p-4 shadow-[0_2px_14px_rgba(17,17,17,0.05)]">
          <p className="flex items-center gap-2 text-[15px] font-bold text-title"><PencilIcon size={16} aria-hidden /> Modifier ce visuel</p>
          <p className="mt-0.5 text-sm text-text">On garde cette image et on change seulement ce que vous demandez.</p>
          <Textarea name="modification" required maxLength={600} placeholder="Ex. « Changer le titre en “Ouvert le dimanche” », « un fond plus clair », « enlever l’élément en bas à droite »" className="mt-3 min-h-20" />
          <SubmitButton className="mt-3 h-12 w-full rounded-full bg-[#111111] text-[15px] font-bold text-white" pendingLabel="Un instant…">Appliquer la modification</SubmitButton>
          <p className="mt-1.5 text-center text-xs text-text">Compte pour une création</p>
        </form>
      )}
      {peutRefaire && (
        <form action={refaireCreation.bind(null, c.id)} className="mt-3">
          <SubmitButton className="h-12 w-full rounded-full border border-title bg-transparent text-[15px] font-bold text-title" pendingLabel="Un instant…"><RefreshCwIcon size={16} aria-hidden /> Une autre proposition</SubmitButton>
          <p className="mt-1.5 text-center text-xs text-text">{q.reste} création{q.reste > 1 ? "s" : ""} restante{q.reste > 1 ? "s" : ""} ce mois-ci</p>
        </form>
      )}
      {quota && <p className="mt-3 text-center text-sm text-text">Vos {q.quota} créations du mois sont utilisées.</p>}

      <section className="mt-6 rounded-[22px] bg-surface p-4 shadow-[0_2px_14px_rgba(17,17,17,0.05)]">
        <p className="text-xs font-semibold uppercase tracking-[2px] text-text">Votre demande</p>
        <p className="mt-2 whitespace-pre-wrap text-sm text-text-strong">{c.idee}</p>
        {photos.length > 0 && (
          <>
            <p className="mt-3 text-sm text-text">Vos photos ({photos.length})</p>
            <ul className="mt-1.5 grid grid-cols-5 gap-2">{photos.map((ph, i) => <li key={i}><a href={ph.url} target="_blank" rel="noreferrer"><img src={ph.url} alt={`Photo ${i + 1} : ${ph.nom}`} className="aspect-square w-full rounded-lg border border-border object-cover" /></a></li>)}</ul>
          </>
        )}
        {brief?.titre && <p className="mt-3 text-sm text-text">Texte du visuel : <span className="font-semibold text-title">« {brief.titre} »</span>{brief.sous_titre ? ` · « ${brief.sous_titre} »` : ""}</p>}
      </section>
      <p className="mt-6 text-sm text-text"><Link href={`/studio/creer?format=${encodeURIComponent(c.format)}`} className="font-semibold text-title underline">Créer un autre visuel</Link></p>
    </Page>
  );
}
