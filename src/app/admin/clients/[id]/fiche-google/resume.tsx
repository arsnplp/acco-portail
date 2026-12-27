import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon, ArrowRightIcon, ExternalLinkIcon, MessageSquareIcon, NewspaperIcon, StarIcon, TargetIcon } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { teamName } from "@/lib/crm";
import { fmtDate } from "@/lib/format";
import { ACCES_LABEL, avisDuClient, lireFiche, noteFiche } from "@/lib/fiche-google";

const etoiles = (n: number | null) => (n === null ? "—" : n.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }));

function Case({ titre, valeur, sous, href }: { titre: string; valeur: React.ReactNode; sous?: React.ReactNode; href?: string }) {
  const corps = <><p className="text-[11px] font-bold tracking-[0.06em] text-[#626b7e] uppercase">{titre}</p><p className="mt-1.5 text-[22px] leading-tight font-extrabold tracking-[-0.5px]">{valeur}</p>{sous && <p className="mt-1 text-[12px] text-[#626b7e]">{sous}</p>}</>;
  return href ? <Link href={href} className="block rounded-[12px] border border-[#e0e4eb] p-4 hover:bg-[#f5f7fb]">{corps}</Link> : <div className="rounded-[12px] border border-[#e0e4eb] p-4">{corps}</div>;
}

/** Étape intermédiaire « Fiche Google » (clic sur la prestation de la fiche client) : l'essentiel en un coup d'œil pour le commercial. */
export async function FicheGoogleResume({ id }: { id: string }) {
  const client = await prisma.client.findUnique({ where: { id }, select: { id: true, name: true, gmbUrl: true, commercial: { select: { firstName: true, email: true } } } });
  if (!client) notFound();
  const [fiche, avis] = await Promise.all([lireFiche(id), avisDuClient(id)]);
  const note = noteFiche(fiche);
  const prestataire = fiche.prestataireId ? await prisma.user.findUnique({ where: { id: fiche.prestataireId }, select: { firstName: true, email: true } }) : null;
  const aFaire = fiche.publications.filter((p) => p.statut === "A_FAIRE").sort((a, b) => (a.prevueLe ?? "9").localeCompare(b.prevueLe ?? "9"));
  const debutMois = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const publieesMois = fiche.publications.filter((p) => p.statut === "PUBLIEE" && p.publieeLe && new Date(p.publieeLe) >= debutMois).length;
  const demandes = fiche.demandes.filter((d) => d.statut === "A_FAIRE").length;
  const details = `/admin/clients/${id}/fiche-google/details`;
  const ton = note >= 80 ? "bg-[#d7f5df] text-[#256a36]" : note >= 50 ? "bg-[#fff3d6] text-[#9a6b00]" : "bg-[#fde4e4] text-[#b73035]";

  return (
    <main className="fiche55 mx-auto w-full max-w-[1200px] flex-1 px-3 pb-11 sm:px-6">
      <Link href={`/admin/clients/${id}`} className="acco-subback"><ArrowLeftIcon size={17} aria-hidden /> Revenir à la fiche</Link>
      <h1 className="acco-subtitle">Fiche Google</h1>
      <p className="acco-subsub">{client.name} · Référent {client.commercial ? teamName(client.commercial) : "personne"}</p>

      <section className="acco-client-card mt-7">
        <div className="flex flex-wrap items-center gap-4 border-b border-[#edf0f4] p-5">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-[12px] bg-[#ef4444] text-white"><TargetIcon size={22} strokeWidth={1.8} aria-hidden /></span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[20px] font-extrabold tracking-[-0.4px]">{client.name}</h2>
            <p className="mt-0.5 text-[13px] text-[#626b7e]">{ACCES_LABEL[fiche.acces]} · {prestataire ? `Suivie par ${teamName(prestataire)}` : "Personne n’est assigné"}</p>
          </div>
          <span className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-extrabold ${ton}`}>Note de la fiche : {note} %</span>
        </div>
        <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <Case titre="Note Google" valeur={<span className="inline-flex items-center gap-1.5">{etoiles(avis.moyenne)} <StarIcon size={18} className="fill-[#eab308] text-[#eab308]" aria-hidden /></span>} sous={`${avis.total} avis${avis.synchroLe ? ` · à jour du ${fmtDate(avis.synchroLe)}` : ""}`} href={`${details}?onglet=avis`} />
          <Case titre="Avis sans réponse" valeur={avis.sansReponse} sous={<span className="inline-flex items-center gap-1"><MessageSquareIcon size={12} aria-hidden /> Réponses : {fiche.mode === "AUTO" ? "automatiques" : "manuelles"}</span>} href={`${details}?onglet=avis`} />
          <Case titre="Publications" valeur={`${publieesMois} ce mois`} sous={<span className="inline-flex items-center gap-1"><NewspaperIcon size={12} aria-hidden /> {aFaire.length} à faire{aFaire[0]?.prevueLe ? `, prochaine le ${fmtDate(new Date(aFaire[0].prevueLe))}` : ""}</span>} href={`${details}?onglet=publications`} />
          <Case titre="Demandes" valeur={demandes ? `${demandes} en cours` : "Aucune"} sous="Changements demandés sur la fiche" href={details} />
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-[#edf0f4] p-5">
          <Link href={details} className="acco-addbtn">Voir les détails de la fiche <ArrowRightIcon size={14} aria-hidden /></Link>
          {client.gmbUrl ? <a href={client.gmbUrl} target="_blank" rel="noreferrer" className="acco-minorlink">Ouvrir la fiche sur Google <ExternalLinkIcon size={13} aria-hidden /></a> : <Link href={`${details}?onglet=reglages`} className="acco-minorlink">Renseigner le lien de la fiche</Link>}
        </div>
      </section>
    </main>
  );
}
