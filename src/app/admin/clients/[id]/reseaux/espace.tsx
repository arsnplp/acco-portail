/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon, BellIcon, CalendarIcon, CheckIcon, ClockIcon, MessageSquareIcon, PlusIcon, SettingsIcon, type LucideIcon } from "lucide-react";
import { prisma } from "@/lib/prisma";
import type { CurrentUser } from "@/lib/auth";
import { estExterne } from "@/lib/permissions";
import { teamName, fmtDayTime } from "@/lib/crm";
import { fmtDate } from "@/lib/format";
import { signedUrl } from "@/lib/storage";
import { Onglets } from "@/components/ui/onglets";
import { ACCES_RESEAUX_LABEL, RESEAU_LABEL, RESEAUX, STATUT_POST, chiffresReseaux, lireReseaux, type EspaceReseaux, type Post, type Reseau } from "@/lib/reseaux";
import { ActionsPost, CaseDemande, FormPost, FormReglages, NouvelleDemande } from "./forms";

const ONGLETS = [["demandes", "Demandes"], ["planning", "Planning"], ["historique", "Historique"], ["reglages", "Réglages"]] as const;
type O = (typeof ONGLETS)[number][0];
const date = (iso?: string) => (iso ? fmtDate(new Date(iso)) : "");

function Carte({ icon: Icone, titre, action, className = "", children }: { icon: LucideIcon; titre: string; action?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={`acco-client-card ${className}`}>
      <div className="acco-card-head"><span className="acco-title-icon"><Icone size={20} aria-hidden /></span><h2>{titre}</h2>{action && <div className="ml-auto flex items-center gap-3">{action}</div>}</div>
      <div className="acco-card-body">{children}</div>
    </section>
  );
}

/** Espace de travail « Réseaux sociaux » : ce dont a besoin celui qui gère les réseaux du client (ni contrat ni facturation). */
export async function ReseauxEspace({ me, id, sp }: { me: CurrentUser; id: string; sp: { onglet?: string } }) {
  const client = await prisma.client.findUnique({ where: { id }, select: { id: true, name: true } });
  if (!client) notFound();
  const onglet: O = (ONGLETS.some(([k]) => k === sp.onglet) ? sp.onglet : "demandes") as O;
  const e = await lireReseaux(id);
  const ch = chiffresReseaux(e);
  const base = `/admin/clients/${id}/reseaux/details`;
  const attente = ch.aValider + ch.aModifier;

  return (
    <main className="fiche55 mx-auto w-full max-w-[1200px] flex-1 px-3 pb-11 sm:px-6">
      <Link href={`/admin/clients/${id}/reseaux`} className="acco-subback"><ArrowLeftIcon size={17} aria-hidden /> Réseaux sociaux</Link>
      <h1 className="acco-subtitle">{client.name}</h1>
      <p className="acco-subsub">Réseaux sociaux · ce mois {ch.publiesMois}{ch.objectif ? ` / ${ch.objectif}` : ""} post{ch.publiesMois > 1 ? "s" : ""} publié{ch.publiesMois > 1 ? "s" : ""}{RESEAUX.some(([k]) => e.comptes[k]) ? ` · ${RESEAUX.filter(([k]) => e.comptes[k]).map(([, l]) => l).join(", ")}` : ""}</p>
      <Onglets label="Onglets des réseaux sociaux" items={ONGLETS.map(([k, l]) => ({ href: k === "demandes" ? base : `${base}?onglet=${k}`, label: <>{l}{k === "planning" && attente > 0 ? ` (${attente})` : k === "demandes" && ch.demandes > 0 ? ` (${ch.demandes})` : ""}</>, actif: onglet === k }))} />

      {onglet === "demandes" && <Demandes clientId={id} e={e} />}
      {onglet === "planning" && <Planning clientId={id} e={e} />}
      {onglet === "historique" && <Historique e={e} />}
      {onglet === "reglages" && <Reglages clientId={id} e={e} externe={estExterne(me)} />}
    </main>
  );
}

function Demandes({ clientId, e }: { clientId: string; e: EspaceReseaux }) {
  const ouvertes = e.demandes.filter((d) => d.statut === "A_FAIRE");
  const faites = e.demandes.filter((d) => d.statut === "FAIT").slice(0, 10);
  return (
    <div className="acco-client-left">
      <Carte icon={BellIcon} titre="Demandes du client" className="requests">
        {ouvertes.length === 0 && <p className="acco-empty">Aucune demande en cours.</p>}
        {ouvertes.map((d) => <div key={d.id} className="acco-task-row"><CaseDemande clientId={clientId} id={d.id} fait={false} /><span>{d.titre}{d.duClient && <b className="ml-2 rounded-full bg-[#f0f3ff] px-2 py-0.5 text-[10px] text-[#2458f5]">du client</b>}</span><time className="plus-tard">{date(d.at)}{d.par ? ` · ${d.par}` : ""}</time></div>)}
        <NouvelleDemande clientId={clientId} />
      </Carte>
      {faites.length > 0 && (
        <Carte icon={CheckIcon} titre="Demandes traitées" className="history">
          {faites.map((d) => <div key={d.id} className="acco-task-row"><CaseDemande clientId={clientId} id={d.id} fait /><span className="text-[#626b7e]">{d.titre}</span><time className="plus-tard">{date(d.faitLe)}</time></div>)}
        </Carte>
      )}
    </div>
  );
}

async function Vignette({ post }: { post: Post }) {
  if (!post.visuel) return <div className="flex size-20 shrink-0 items-center justify-center rounded-[10px] bg-[#f3f5f9] text-[10px] font-bold text-[#9aa1ae]">Sans visuel</div>;
  const url = await signedUrl("documents", post.visuel.path, 3600);
  if (!url) return <div className="size-20 shrink-0 rounded-[10px] bg-[#f3f5f9]" />;
  return post.visuel.type.startsWith("video/")
    ? <video src={url} className="size-20 shrink-0 rounded-[10px] object-cover" muted />
    : <a href={url} target="_blank" rel="noreferrer" className="shrink-0"><img src={url} alt={post.visuel.nom} className="size-20 rounded-[10px] object-cover" /></a>;
}

function Puces({ reseaux }: { reseaux: Reseau[] }) {
  return <>{reseaux.map((r) => <span key={r} className="rounded-full border border-[#e0e4eb] px-2 py-0.5 text-[10px] font-bold">{RESEAU_LABEL[r]}</span>)}</>;
}

async function Planning({ clientId, e }: { clientId: string; e: EspaceReseaux }) {
  const creations = await prisma.studioCreation.findMany({ where: { clientId, statut: "PRETE", imagePath: { not: null } }, orderBy: { createdAt: "desc" }, take: 30, select: { id: true, titre: true } });
  const ordre: Record<string, number> = { A_MODIFIER: 0, A_PREPARER: 1, A_VALIDER: 2, PRET: 3 };
  const aVenir = e.posts.filter((p) => p.statut !== "PUBLIE").sort((a, b) => (a.prevuLe ?? "9").localeCompare(b.prevuLe ?? "9") || ordre[a.statut] - ordre[b.statut]);
  const publies = e.posts.filter((p) => p.statut === "PUBLIE").sort((a, b) => (b.publieLe ?? "").localeCompare(a.publieLe ?? "")).slice(0, 30);
  const auj = new Date().toISOString().slice(0, 10);
  const parDefaut = RESEAUX.filter(([k]) => e.comptes[k]).map(([k]) => k);
  return (
    <div className="acco-client-columns">
      <div className="acco-client-left">
        <Carte icon={CalendarIcon} titre="À venir" className="tasks">
          {aVenir.length === 0 && <p className="acco-empty">Aucun post prévu.</p>}
          {aVenir.map((p) => (
            <article key={p.id} className="border-b border-[#edeff2] py-3.5 last:border-b-0">
              <div className="flex gap-3">
                <Vignette post={p} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${STATUT_POST[p.statut].cls}`}>{STATUT_POST[p.statut].label}</span>
                    <Puces reseaux={p.reseaux} />
                    <span className={`ml-auto text-[11px] font-bold ${p.prevuLe && p.prevuLe < auj ? "text-[#b73035]" : "text-[#626b7e]"}`}>{p.prevuLe ? `Prévu le ${date(p.prevuLe)}` : "Sans date"}</span>
                  </div>
                  <p className="mt-1.5 line-clamp-3 text-[13px] leading-relaxed whitespace-pre-line">{p.texte}</p>
                  {p.statut === "A_MODIFIER" && p.commentaireClient && <p className="mt-2 rounded-[10px] border-l-[3px] border-[#b73035] bg-[#fdf3f3] px-3 py-2 text-[12px]"><b className="inline-flex items-center gap-1"><MessageSquareIcon size={12} aria-hidden /> Le client :</b> {p.commentaireClient}</p>}
                  <div className="mt-2"><ActionsPost clientId={clientId} post={p} validationClient={e.validationClient} /></div>
                  <details className="mt-2"><summary className="cursor-pointer text-[11px] font-bold text-[#2458f5]">Modifier le post</summary><FormPost clientId={clientId} post={p} creations={creations} reseauxParDefaut={parDefaut} /></details>
                </div>
              </div>
            </article>
          ))}
        </Carte>
        <Carte icon={PlusIcon} titre="Nouveau post">
          <FormPost clientId={clientId} creations={creations} reseauxParDefaut={parDefaut} />
          <p className="mt-3 text-[11px] text-[#788092]">{e.validationClient ? "Une fois prêt, « Envoyer au client » : il le valide ou demande une modification depuis son espace." : "La validation du client est désactivée (Réglages) : un post prêt se publie directement."} Les posts se publient à la main sur les réseaux, puis se marquent « publiés » ici.</p>
        </Carte>
      </div>
      <aside className="acco-client-left">
        <Carte icon={CheckIcon} titre="Publiés" className="history">
          {publies.length === 0 && <p className="acco-empty">Aucun post publié pour l’instant.</p>}
          {publies.map((p) => (
            <div key={p.id} className="flex items-start gap-3 border-b border-[#edeff2] py-2.5 last:border-b-0">
              <div className="min-w-0 flex-1"><p className="line-clamp-2 text-[13px] font-bold">{p.texte}</p><p className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-[#788092]">Publié le {date(p.publieLe)} <Puces reseaux={p.reseaux} /></p></div>
              <ActionsPost clientId={clientId} post={p} validationClient={e.validationClient} />
            </div>
          ))}
        </Carte>
      </aside>
    </div>
  );
}

function Historique({ e }: { e: EspaceReseaux }) {
  return (
    <Carte icon={ClockIcon} titre="Historique des réseaux" className="history">
      {e.historique.length === 0 && <p className="acco-empty">Rien pour l’instant.</p>}
      {e.historique.slice(0, 150).map((l, i) => (
        <div key={i} className="acco-history-row">
          <span className="acco-history-dot"><ClockIcon size={16} aria-hidden /></span>
          <span>{l.texte}<small>{fmtDayTime(new Date(l.at))}{l.par ? ` · ${l.par}` : ""}</small></span>
        </div>
      ))}
    </Carte>
  );
}

async function Reglages({ clientId, e, externe }: { clientId: string; e: EspaceReseaux; externe: boolean }) {
  const membres = await prisma.user.findMany({ where: { role: { not: "CLIENT" } }, orderBy: { firstName: "asc" }, select: { id: true, firstName: true, email: true, role: true } });
  return (
    <Carte icon={SettingsIcon} titre="Réglages des réseaux">
      {externe ? (
        <div className="space-y-1 text-[13px]">
          {RESEAUX.filter(([k]) => e.comptes[k]).map(([k, l]) => <p key={k}>{l} : <a href={e.comptes[k]} target="_blank" rel="noreferrer" className="text-[#2458f5] hover:underline">{e.comptes[k]}</a></p>)}
          <p>{ACCES_RESEAUX_LABEL[e.acces]}</p>
          <p>{e.rythme ? `${e.rythme} posts prévus par mois` : "Rythme non défini"} · {e.validationClient ? "le client valide les posts" : "sans validation du client"}</p>
        </div>
      ) : (
        <FormReglages clientId={clientId} comptes={e.comptes} acces={e.acces} rythme={e.rythme} validationClient={e.validationClient} prestataireId={e.prestataireId}
          membres={membres.map((m) => ({ id: m.id, nom: `${teamName(m)}${m.role === "EXPERT" ? " (prestataire)" : ""}` }))} />
      )}
    </Carte>
  );
}
