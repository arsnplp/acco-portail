import Link from "next/link";
import { notFound } from "next/navigation";
/* eslint-disable @next/next/no-img-element */
import { ArrowLeftIcon, ExternalLinkIcon, LayoutTemplateIcon, PaletteIcon, SparklesIcon } from "lucide-react";
import { prisma } from "@/lib/prisma";
import type { CurrentUser } from "@/lib/auth";
import { teamName } from "@/lib/crm";
import { fmtDate } from "@/lib/format";
import { charteRenseignee, lireCharte, remplissageCharte } from "@/lib/charte";
import { quotaStudio } from "@/lib/studio";
import { Bascule, Onglets } from "@/components/ui/onglets";
import { modelesAvecApercu } from "@/lib/modeles";
import { AjoutModeles, AjouterCreation, RetirerModele } from "./modeles-forms";
import { signedUrl } from "@/lib/storage";
import { EditeurCharte } from "@/app/admin/sites/[id]/charte/editeur";

function Case({ titre, valeur, sous }: { titre: string; valeur: React.ReactNode; sous?: React.ReactNode }) {
  return <div className="rounded-[12px] border border-[#e0e4eb] p-4"><p className="text-[11px] font-bold tracking-[0.06em] text-[#626b7e] uppercase">{titre}</p><div className="mt-1.5 text-[22px] leading-tight font-extrabold tracking-[-0.5px]">{valeur}</div>{sous && <p className="mt-1 text-[12px] text-[#626b7e]">{sous}</p>}</div>;
}

/** Espace Branding (clic sur la prestation de la fiche client) : on choisit le site, sa DA s'affiche et se modifie ici ; c'est elle que le client voit dans son Studio. */
export async function EspaceBranding({ me, id, siteChoisi, vue }: { me: CurrentUser; id: string; siteChoisi?: string; vue?: string }) {
  const client = await prisma.client.findUnique({ where: { id }, select: { id: true, name: true, commercial: { select: { firstName: true, email: true } }, sites: { orderBy: { createdAt: "asc" }, select: { id: true, name: true, charte: { select: { contenu: true, publieeAt: true, pieces: { select: { kind: true } } } } } } } });
  if (!client) notFound();
  const site = client.sites.find((s) => s.id === siteChoisi) ?? client.sites.find((s) => s.charte?.publieeAt) ?? client.sites[0];
  const base = `/admin/clients/${id}/branding`;
  const [quota, creations, derniere, modeles, pretes] = await Promise.all([
    quotaStudio(id),
    prisma.studioCreation.count({ where: { clientId: id } }),
    prisma.studioCreation.findFirst({ where: { clientId: id }, orderBy: { createdAt: "desc" }, select: { titre: true, createdAt: true } }),
    modelesAvecApercu(id),
    prisma.studioCreation.findMany({ where: { clientId: id, statut: "PRETE", imagePath: { not: null } }, orderBy: { createdAt: "desc" }, take: 24, select: { id: true, titre: true, format: true, imagePath: true, createdAt: true } }),
  ]);
  const c = lireCharte(site?.charte?.contenu);
  const kinds = site?.charte?.pieces.map((p) => p.kind) ?? [];
  const note = remplissageCharte(c, kinds);
  const publiee = site?.charte?.publieeAt;
  const etat = publiee ? { label: `Publiée le ${fmtDate(publiee)}`, cls: "bg-[#d7f5df] text-[#256a36]" } : charteRenseignee(c) ? { label: "À publier", cls: "bg-[#fff3d6] text-[#9a6b00]" } : { label: "À rédiger", cls: "bg-[#fde4e4] text-[#b73035]" };

  return (
    <main className="fiche55 mx-auto w-full max-w-[1200px] flex-1 px-3 pb-11 sm:px-6">
      <Link href={`/admin/clients/${id}`} className="acco-subback"><ArrowLeftIcon size={17} aria-hidden /> Revenir à la fiche</Link>
      <h1 className="acco-subtitle">Branding</h1>
      <p className="acco-subsub">{client.name} · Référent {client.commercial ? teamName(client.commercial) : "personne"}</p>
      <Onglets label="Sections du branding" items={[{ href: base, label: "DA", actif: vue !== "modeles" }, { href: `${base}?vue=modeles`, label: `Modèles du Studio (${modeles.length})`, actif: vue === "modeles" }]} />
      {vue === "modeles" ? <Modeles clientId={id} modeles={modeles} creations={vue === "modeles" ? await Promise.all(pretes.filter((p) => !modeles.some((m) => m.creation === p.id)).map(async (p) => ({ ...p, url: await signedUrl("documents", p.imagePath!, 3600) }))) : []} /> : <>

      {!site ? (
        <section className="acco-client-card mt-7 p-5">
          <p className="text-[14px] text-[#626b7e]">La DA se rattache à un site, et ce client n’en a pas encore. Créez-le dans <Link href={`/admin/clients/${id}?onglet=sites`} className="acco-textlink">Prestations & marketing</Link>, puis revenez ici pour rédiger sa DA.</p>
        </section>
      ) : (
        <>
          {client.sites.length > 1 && <Bascule className="mt-6" label="Site dont on modifie la DA" items={client.sites.map((s) => ({ href: `${base}?site=${s.id}`, label: <>{s.name}{s.charte?.publieeAt ? " ✓" : ""}</>, actif: s.id === site.id }))} />}
          <section className="acco-client-card mt-7">
            <div className="flex flex-wrap items-center gap-4 border-b border-[#edf0f4] p-5">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-[12px] bg-[#eab308] text-white"><PaletteIcon size={22} strokeWidth={1.8} aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <h2 className="text-[20px] font-extrabold tracking-[-0.4px]">DA de {site.name}</h2>
                <p className="mt-0.5 text-[13px] text-[#626b7e]">C’est celle que le client voit dans son espace (Studio → Mon univers de marque) et que le Studio applique à ses créations.</p>
              </div>
              <span className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-extrabold ${etat.cls}`}>{etat.label}</span>
            </div>
            <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4">
              <Case titre="DA remplie" valeur={`${note} %`} sous="Couleurs, polices, logo, photos, esprit, ton, conseils" />
              <Case titre="Couleurs" valeur={c.couleurs.length ? <span className="flex flex-wrap gap-1.5 pt-1">{c.couleurs.map((k) => <span key={k.hex + k.nom} title={`${k.nom} ${k.hex}`} className="size-6 rounded-full border border-[#e0e4eb]" style={{ background: k.hex }} />)}</span> : "—"} sous={c.couleurs.length ? `${c.couleurs.length} couleur${c.couleurs.length > 1 ? "s" : ""}` : "Aucune couleur"} />
              <Case titre="Polices" valeur={<span className="text-[16px]">{c.policeTitres || c.policeTextes ? [c.policeTitres, c.policeTextes].filter(Boolean).join(" / ") : "—"}</span>} sous={kinds.includes("logo") ? "Logo déposé" : "Pas de logo déposé"} />
              <Case titre="Studio" valeur={`${quota.utilise} / ${quota.quota}`} sous={<span className="inline-flex items-center gap-1"><SparklesIcon size={12} aria-hidden /> générations ce mois · {creations} au total{derniere ? `, dernière le ${fmtDate(derniere.createdAt)}` : ""}</span>} />
            </div>
            {publiee && <div className="border-t border-[#edf0f4] px-5 py-4"><Link href={`/studio/marque/${site.id}`} className="acco-minorlink">Voir comme le client <ExternalLinkIcon size={13} aria-hidden /></Link></div>}
          </section>
          <EditeurCharte me={me} siteId={site.id} />
        </>
      )}
      </>}
    </main>
  );
}

type ModeleApercu = Awaited<ReturnType<typeof modelesAvecApercu>>[number];

/** Modèles du Studio : images de référence que le client peut choisir dans Créer ; le visuel généré reprend le modèle, adapté à sa demande. */
function Modeles({ clientId, modeles, creations }: { clientId: string; modeles: ModeleApercu[]; creations: { id: string; titre: string; format: string; url: string | null; createdAt: Date }[] }) {
  return (
    <section className="acco-client-card mt-7">
      <div className="acco-card-head"><span className="acco-title-icon"><LayoutTemplateIcon size={20} aria-hidden /></span><h2>Modèles du Studio</h2></div>
      <div className="acco-card-body">
        <p className="mb-3 text-[12px] text-[#626b7e]">Déposez des visuels de référence (posts, stories, flyers réussis). Le client les retrouve dans Studio → Créer : s’il en choisit un, le visuel généré reprend sa mise en page et son style, adaptés à sa demande. Il peut aussi ajouter les siens.</p>
        <AjoutModeles clientId={clientId} />
        {modeles.length === 0 ? <p className="acco-empty mt-4">Aucun modèle pour l’instant.</p> : (
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {modeles.map((m) => (
              <li key={m.id} className="overflow-hidden rounded-[12px] border border-[#e0e4eb]">
                {m.url ? <a href={m.url} target="_blank" rel="noreferrer"><img src={m.url} alt={m.titre} className="aspect-[4/5] w-full bg-[#f3f5f9] object-cover" /></a> : <div className="aspect-[4/5] bg-[#f3f5f9]" />}
                <div className="flex items-start gap-2 p-2.5">
                  <div className="min-w-0 flex-1"><p className="truncate text-[12px] font-bold">{m.titre}</p><p className="text-[10px] text-[#788092]">{m.ajoutePar === "client" ? "Ajouté par le client" : "Ajouté par l’équipe"}{m.par ? ` · ${m.par}` : ""} · {fmtDate(new Date(m.creeLe))}</p></div>
                  <RetirerModele clientId={clientId} id={m.id} />
                </div>
              </li>
            ))}
          </ul>
        )}
        {creations.length > 0 && (
          <>
            <p className="mt-6 text-[13px] font-bold">Depuis ses créations du Studio</p>
            <p className="mb-3 text-[12px] text-[#626b7e]">Un visuel réussi ? Ajoutez-le aux modèles en un clic, sans le télécharger.</p>
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {creations.map((c) => (
                <li key={c.id} className="overflow-hidden rounded-[12px] border border-[#e0e4eb]">
                  {c.url ? <img src={c.url} alt={c.titre} className="aspect-square w-full bg-[#f3f5f9] object-cover" /> : <div className="aspect-square bg-[#f3f5f9]" />}
                  <div className="p-2"><p className="truncate text-[11px] font-bold">{c.titre}</p><p className="text-[10px] text-[#788092]">{c.format} · {fmtDate(c.createdAt)}</p><div className="mt-1.5"><AjouterCreation clientId={clientId} id={c.id} /></div></div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
