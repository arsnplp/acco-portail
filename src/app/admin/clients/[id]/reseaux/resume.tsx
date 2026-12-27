import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon, ArrowRightIcon, CalendarIcon, ExternalLinkIcon, UsersIcon } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { teamName } from "@/lib/crm";
import { fmtDate } from "@/lib/format";
import { ACCES_RESEAUX_LABEL, RESEAUX, chiffresReseaux, extrait, lireReseaux } from "@/lib/reseaux";

function Case({ titre, valeur, sous, href }: { titre: string; valeur: React.ReactNode; sous?: React.ReactNode; href: string }) {
  return <Link href={href} className="block rounded-[12px] border border-[#e0e4eb] p-4 hover:bg-[#f5f7fb]"><p className="text-[11px] font-bold tracking-[0.06em] text-[#626b7e] uppercase">{titre}</p><p className="mt-1.5 text-[22px] leading-tight font-extrabold tracking-[-0.5px]">{valeur}</p>{sous && <p className="mt-1 text-[12px] text-[#626b7e]">{sous}</p>}</Link>;
}

/** Étape intermédiaire « Réseaux sociaux » (clic sur la prestation de la fiche client) : l'essentiel en un coup d'œil pour le commercial. */
export async function ReseauxResume({ id }: { id: string }) {
  const client = await prisma.client.findUnique({ where: { id }, select: { id: true, name: true, commercial: { select: { firstName: true, email: true } } } });
  if (!client) notFound();
  const e = await lireReseaux(id);
  const ch = chiffresReseaux(e);
  const gere = e.prestataireId ? await prisma.user.findUnique({ where: { id: e.prestataireId }, select: { firstName: true, email: true } }) : null;
  const details = `/admin/clients/${id}/reseaux/details`;
  const comptes = RESEAUX.filter(([k]) => e.comptes[k]);
  const ton = !ch.objectif ? "bg-[#eef0f4] text-[#4b5263]" : ch.publiesMois >= ch.objectif ? "bg-[#d7f5df] text-[#256a36]" : "bg-[#fff3d6] text-[#9a6b00]";

  return (
    <main className="fiche55 mx-auto w-full max-w-[1200px] flex-1 px-3 pb-11 sm:px-6">
      <Link href={`/admin/clients/${id}`} className="acco-subback"><ArrowLeftIcon size={17} aria-hidden /> Revenir à la fiche</Link>
      <h1 className="acco-subtitle">Réseaux sociaux</h1>
      <p className="acco-subsub">{client.name} · Référent {client.commercial ? teamName(client.commercial) : "personne"}</p>

      <section className="acco-client-card mt-7">
        <div className="flex flex-wrap items-center gap-4 border-b border-[#edf0f4] p-5">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-[12px] bg-[#22a45b] text-white"><UsersIcon size={22} strokeWidth={1.8} aria-hidden /></span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[20px] font-extrabold tracking-[-0.4px]">{client.name}</h2>
            <p className="mt-0.5 text-[13px] text-[#626b7e]">{ACCES_RESEAUX_LABEL[e.acces]} · {gere ? `Géré par ${teamName(gere)}` : "Personne n’est assigné"} · {e.validationClient ? "le client valide les posts" : "sans validation du client"}</p>
          </div>
          <span className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-extrabold ${ton}`}>Ce mois : {ch.publiesMois}{ch.objectif ? ` / ${ch.objectif}` : ""} post{ch.publiesMois > 1 ? "s" : ""}</span>
        </div>
        <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <Case titre="Réseaux gérés" valeur={comptes.length || "—"} sous={comptes.length ? comptes.map(([, l]) => l).join(", ") : "Aucun compte renseigné"} href={`${details}?onglet=reglages`} />
          <Case titre="Prochain post" valeur={ch.prochain?.prevuLe ? fmtDate(new Date(ch.prochain.prevuLe)) : ch.prochain ? "Sans date" : "Rien de prévu"} sous={ch.prochain ? <span className="inline-flex items-center gap-1"><CalendarIcon size={12} aria-hidden /> {extrait(ch.prochain.texte, 40)}</span> : "Planning vide"} href={`${details}?onglet=planning`} />
          <Case titre="Côté client" valeur={ch.aValider ? `${ch.aValider} à valider` : ch.aModifier ? `${ch.aModifier} à modifier` : "Rien en attente"} sous={ch.aValider && ch.aModifier ? `${ch.aModifier} modification${ch.aModifier > 1 ? "s" : ""} demandée${ch.aModifier > 1 ? "s" : ""}` : e.validationClient ? "Posts envoyés pour validation" : "Validation désactivée"} href={`${details}?onglet=planning`} />
          <Case titre="Demandes" valeur={ch.demandes ? `${ch.demandes} en cours` : "Aucune"} sous="Ce que le client veut voir passer" href={details} />
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-[#edf0f4] p-5">
          <Link href={details} className="acco-addbtn">Voir les détails <ArrowRightIcon size={14} aria-hidden /></Link>
          {comptes.map(([k, l]) => <a key={k} href={e.comptes[k]} target="_blank" rel="noreferrer" className="acco-minorlink">{l} <ExternalLinkIcon size={13} aria-hidden /></a>)}
        </div>
      </section>
    </main>
  );
}
