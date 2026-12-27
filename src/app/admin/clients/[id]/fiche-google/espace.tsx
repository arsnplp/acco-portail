import Link from "next/link";
import { Onglets } from "@/components/ui/onglets";
import { notFound } from "next/navigation";
import { ArrowLeftIcon, BellIcon, CheckIcon, ClockIcon, ExternalLinkIcon, ListChecksIcon, MessageSquareIcon, NewspaperIcon, SettingsIcon, StarIcon } from "lucide-react";
import { prisma } from "@/lib/prisma";
import type { CurrentUser } from "@/lib/auth";
import { estExterne } from "@/lib/permissions";
import { teamName, fmtDayTime } from "@/lib/crm";
import { fmtDate } from "@/lib/format";
import { businessApiEnabled, getReviewsProvider } from "@/lib/reviews-provider";
import { ACCES_LABEL, CHECKLIST, avisDuClient, avisParMois, lireFiche, noteFiche } from "@/lib/fiche-google";
import { ActionsPublication, BasculeMode, BoutonSynchro, CaseChecklist, CaseDemande, FormReglages, NouvelleDemande, NouvellePublication, ReponseAvis } from "./forms";

const ONGLETS = [["demandes", "Demandes"], ["avis", "Avis"], ["optimisation", "Optimisation"], ["publications", "Publications"], ["historique", "Historique"], ["reglages", "Réglages"]] as const;
type O = (typeof ONGLETS)[number][0];

const virgule = (n: number | null) => (n === null ? "—" : n.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
const date = (iso?: string) => (iso ? fmtDate(new Date(iso)) : "");

function Carte({ icon: Icone, titre, action, className = "", children }: { icon: typeof StarIcon; titre: string; action?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={`acco-client-card ${className}`}>
      <div className="acco-card-head"><span className="acco-title-icon"><Icone size={20} aria-hidden /></span><h2>{titre}</h2>{action && <div className="ml-auto flex items-center gap-3">{action}</div>}</div>
      <div className="acco-card-body">{children}</div>
    </section>
  );
}

/** Espace de travail « Fiche Google » : ce dont a besoin celui qui gère la fiche, et rien d'autre (ni contrat ni facturation). */
export async function FicheGoogleEspace({ me, id, sp }: { me: CurrentUser; id: string; sp: { onglet?: string } }) {
  const client = await prisma.client.findUnique({ where: { id }, select: { id: true, name: true, gmbUrl: true } });
  if (!client) notFound();
  const onglet: O = (ONGLETS.some(([k]) => k === sp.onglet) ? sp.onglet : "demandes") as O;
  const [fiche, avis] = await Promise.all([lireFiche(id), avisDuClient(id)]);
  const note = noteFiche(fiche);
  const base = `/admin/clients/${id}/fiche-google/details`;

  return (
    <main className="fiche55 mx-auto w-full max-w-[1200px] flex-1 px-3 pb-11 sm:px-6">
      <Link href={`/admin/clients/${id}/fiche-google`} className="acco-subback"><ArrowLeftIcon size={17} aria-hidden /> Fiche Google</Link>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="acco-subtitle">{client.name}</h1>
          <p className="acco-subsub">Fiche Google · note de la fiche {note} % · {virgule(avis.moyenne)} ★ ({avis.total} avis)</p>
        </div>
        {client.gmbUrl && <a href={client.gmbUrl} target="_blank" rel="noreferrer" className="acco-portalbtn">Ouvrir sur Google <ExternalLinkIcon size={14} aria-hidden /></a>}
      </div>
      <Onglets label="Onglets de la fiche Google" items={ONGLETS.map(([k, l]) => ({ href: k === "demandes" ? base : `${base}?onglet=${k}`, label: <>{l}{k === "avis" && avis.sansReponse > 0 ? ` (${avis.sansReponse})` : ""}</>, actif: onglet === k }))} />

      {onglet === "demandes" && <Demandes clientId={id} fiche={fiche} />}
      {onglet === "avis" && <Avis clientId={id} fiche={fiche} avis={avis} />}
      {onglet === "optimisation" && (
        <Carte icon={ListChecksIcon} titre="Optimisation de la fiche" action={<span className="rounded-full bg-[#f0f3ff] px-3 py-1 text-[12px] font-extrabold text-[#2458f5]">{note} %</span>}>
          <div className="mb-3 h-2 overflow-hidden rounded-full bg-[#edf0f5]"><div className="h-full rounded-full bg-[#22a45b]" style={{ width: `${note}%` }} /></div>
          {CHECKLIST.map(([k, libelle]) => {
            const fait = fiche.checklist[k];
            return (
              <div key={k} className="acco-task-row">
                <CaseChecklist clientId={id} cle={k} fait={!!fait} />
                <span className={fait ? "text-[#626b7e] line-through decoration-[#c5cad3]" : ""}>{libelle}</span>
                {fait && <time className="plus-tard">{date(fait.at)}{fait.par ? ` · ${fait.par}` : ""}</time>}
              </div>
            );
          })}
          <p className="mt-3 text-[11px] text-[#788092]">La note de la fiche, visible par le commercial, est la part de cette liste cochée.</p>
        </Carte>
      )}
      {onglet === "publications" && <Publications clientId={id} fiche={fiche} />}
      {onglet === "historique" && <Historique fiche={fiche} avis={avis.avis} />}
      {onglet === "reglages" && <Reglages clientId={id} gmbUrl={client.gmbUrl} fiche={fiche} externe={estExterne(me)} locationId={avis.locationId} synchroLe={avis.synchroLe} />}
    </main>
  );
}

type Fiche = Awaited<ReturnType<typeof lireFiche>>;
type AvisClient = Awaited<ReturnType<typeof avisDuClient>>;

async function Demandes({ clientId, fiche }: { clientId: string; fiche: Fiche }) {
  const commandes = await prisma.order.findMany({ where: { clientId, status: "A_TRAITER" }, include: { offer: { select: { name: true } } } });
  const google = commandes.filter((o) => /google|avis|fiche/i.test(o.offer.name));
  const ouvertes = fiche.demandes.filter((d) => d.statut === "A_FAIRE");
  const faites = fiche.demandes.filter((d) => d.statut === "FAIT").slice(0, 10);
  return (
    <div className="acco-client-left">
      <Carte icon={BellIcon} titre="Demandes sur la fiche" className="requests">
        {ouvertes.length === 0 && google.length === 0 && <p className="acco-empty">Aucune demande en cours.</p>}
        {google.map((o) => <Link key={o.id} href="/admin/commandes" className="acco-request-row"><span>Commande : {o.offer.name}</span><small>À traiter</small></Link>)}
        {ouvertes.map((d) => <div key={d.id} className="acco-task-row"><CaseDemande clientId={clientId} id={d.id} fait={false} /><span>{d.titre}</span><time className="plus-tard">{date(d.at)}{d.par ? ` · ${d.par}` : ""}</time></div>)}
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

function Avis({ clientId, fiche, avis }: { clientId: string; fiche: Fiche; avis: AvisClient }) {
  const mois = avisParMois(avis.avis);
  const max = Math.max(1, ...mois.map((m) => m.nombre));
  const tries = [...avis.avis].sort((a, b) => Number(!!a.reply) - Number(!!b.reply) || b.publishedAt.getTime() - a.publishedAt.getTime());
  return (
    <div className="acco-client-columns">
      <div className="acco-client-left">
        <Carte icon={MessageSquareIcon} titre="Avis et réponses" className="exchange" action={avis.relie ? <BoutonSynchro clientId={clientId} /> : undefined}>
          {!avis.relie && <p className="acco-empty">La fiche Google n’est pas encore reliée : les avis ne remontent pas (voir Réglages).</p>}
          {avis.relie && tries.length === 0 && <p className="acco-empty">Aucun avis pour l’instant.</p>}
          {tries.map((r) => (
            <article key={r.id} className="border-b border-[#edeff2] py-3.5 last:border-b-0">
              <div className="flex items-center gap-2 text-[13px]">
                <b>{r.authorName}</b>
                <span className="text-[#eab308]" aria-label={`${r.rating} sur 5`}>{"★".repeat(r.rating)}<span className="text-[#d8dce4]">{"★".repeat(5 - r.rating)}</span></span>
                <span className="ml-auto text-[11px] text-[#788092]">{fmtDate(r.publishedAt)}</span>
              </div>
              {r.text && <p className="mt-1.5 text-[13px] leading-relaxed text-[#20232b]">{r.text}</p>}
              {r.reply ? (
                <div className="mt-2 rounded-[10px] border-l-[3px] border-[#22a45b] bg-[#f3fbf6] px-3 py-2 text-[12px]">
                  <p className="text-[10px] font-extrabold tracking-[0.06em] text-[#256a36] uppercase">Réponse{r.repliedAt ? ` du ${fmtDate(r.repliedAt)}` : ""}</p>
                  <p className="mt-1 whitespace-pre-line">{r.reply}</p>
                </div>
              ) : <ReponseAvis clientId={clientId} reviewId={r.id} suggestion={r.suggestedReply} />}
            </article>
          ))}
        </Carte>
      </div>
      <aside className="acco-client-left">
        <Carte icon={StarIcon} titre="En chiffres">
          <p className="text-[34px] leading-none font-extrabold tracking-[-1px]">{virgule(avis.moyenne)} <StarIcon size={24} className="inline fill-[#eab308] align-[-2px] text-[#eab308]" aria-hidden /></p>
          <p className="mt-1 text-[12px] text-[#626b7e]">{avis.total === 0 ? "Aucun avis pour l’instant" : `${avis.total} avis${avis.sansReponse ? ` · ${avis.sansReponse} sans réponse` : " · tous ont une réponse"}`}</p>
          <p className="mt-5 mb-2 text-[11px] font-bold tracking-[0.06em] text-[#626b7e] uppercase">Avis par mois</p>
          <div className="flex h-28 items-end gap-2">
            {mois.map((m) => (
              <div key={m.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="text-[10px] font-bold">{m.nombre || ""}</span>
                <div className="w-full max-w-9 rounded-t-[5px] bg-[#6b8cff]" style={{ height: `${Math.max(3, (m.nombre / max) * 80)}%` }} />
              </div>
            ))}
          </div>
          <div className="mt-1 flex gap-2">{mois.map((m) => <div key={m.label} className="flex-1 text-center"><p className="text-[10px] text-[#788092]">{m.label}</p><p className="text-[10px] font-bold">{m.moyenne ? `${virgule(m.moyenne)}★` : "—"}</p></div>)}</div>
        </Carte>
        <Carte icon={SettingsIcon} titre="Réponses" action={<BasculeMode clientId={clientId} mode={fiche.mode} />}>
          <p className="text-[12px] leading-relaxed text-[#626b7e]">{fiche.mode === "AUTO"
            ? "Mode automatique : chaque nouvel avis (moins de 30 jours) reçoit la réponse rédigée par l’IA, publiée sur Google dès la synchronisation. Tout est noté dans l’historique."
            : "Mode manuel : une réponse est proposée pour chaque avis ; elle est relue, modifiée si besoin, puis publiée ici."}</p>
        </Carte>
      </aside>
    </div>
  );
}

function Publications({ clientId, fiche }: { clientId: string; fiche: Fiche }) {
  const aFaire = fiche.publications.filter((p) => p.statut === "A_FAIRE").sort((a, b) => (a.prevueLe ?? "9").localeCompare(b.prevueLe ?? "9"));
  const publiees = fiche.publications.filter((p) => p.statut === "PUBLIEE").sort((a, b) => (b.publieeLe ?? "").localeCompare(a.publieeLe ?? ""));
  const auj = new Date().toISOString().slice(0, 10);
  return (
    <div className="acco-client-columns">
      <Carte icon={NewspaperIcon} titre="À publier" className="tasks">
        {aFaire.length === 0 && <p className="acco-empty">Rien de prévu.</p>}
        {aFaire.map((p) => (
          <div key={p.id} className="flex items-start gap-3 border-b border-[#edeff2] py-3">
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-bold">{p.titre}</p>
              {p.texte && <p className="mt-0.5 line-clamp-2 text-[12px] text-[#626b7e]">{p.texte}</p>}
              <p className={`mt-1 text-[11px] font-bold ${p.prevueLe && p.prevueLe < auj ? "text-[#b73035]" : "text-[#626b7e]"}`}>{p.prevueLe ? `Prévue le ${date(p.prevueLe)}` : "Sans date"}{p.par ? ` · ${p.par}` : ""}</p>
            </div>
            <ActionsPublication clientId={clientId} id={p.id} publiee={false} />
          </div>
        ))}
        <NouvellePublication clientId={clientId} />
      </Carte>
      <Carte icon={CheckIcon} titre="Publiées" className="history">
        {publiees.length === 0 && <p className="acco-empty">Aucune publication pour l’instant.</p>}
        {publiees.map((p) => (
          <div key={p.id} className="flex items-center gap-3 border-b border-[#edeff2] py-2.5 last:border-b-0">
            <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-bold">{p.titre}</p><p className="text-[11px] text-[#788092]">Publiée le {date(p.publieeLe)}</p></div>
            <ActionsPublication clientId={clientId} id={p.id} publiee />
          </div>
        ))}
      </Carte>
    </div>
  );
}

function Historique({ fiche, avis }: { fiche: Fiche; avis: AvisClient["avis"] }) {
  const lignes = [
    ...fiche.historique.map((e) => ({ at: new Date(e.at), texte: e.texte, par: e.par })),
    ...avis.map((r) => ({ at: r.publishedAt, texte: `Avis reçu : ${r.rating}/5 de ${r.authorName}`, par: undefined as string | undefined })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 150);
  return (
    <Carte icon={ClockIcon} titre="Historique de la fiche" className="history">
      {lignes.length === 0 && <p className="acco-empty">Rien pour l’instant.</p>}
      {lignes.map((l, i) => (
        <div key={i} className="acco-history-row">
          <span className="acco-history-dot">{l.texte.startsWith("Avis reçu") ? <StarIcon size={16} aria-hidden /> : <ClockIcon size={16} aria-hidden />}</span>
          <span>{l.texte}<small>{fmtDayTime(l.at)}{l.par ? ` · ${l.par}` : ""}</small></span>
        </div>
      ))}
    </Carte>
  );
}

async function Reglages({ clientId, gmbUrl, fiche, externe, locationId, synchroLe }: { clientId: string; gmbUrl: string | null; fiche: Fiche; externe: boolean; locationId: string | null; synchroLe: Date | null }) {
  const [api, membres] = await Promise.all([
    businessApiEnabled(),
    prisma.user.findMany({ where: { role: { not: "CLIENT" } }, orderBy: { firstName: "asc" }, select: { id: true, firstName: true, email: true, role: true } }),
  ]);
  // Fiches Google accessibles au compte Acco connecté (si l'API est branchée) : la fiche se choisit dans la liste.
  const fiches = api && !externe ? await ((await getReviewsProvider())?.listLocations().catch(() => []) ?? []) : [];
  return (
    <div className="acco-client-columns">
      <Carte icon={SettingsIcon} titre="Réglages de la fiche">
        {externe ? (
          <div className="space-y-1 text-[13px]"><p>{gmbUrl ? <a href={gmbUrl} target="_blank" rel="noreferrer" className="text-[#2458f5] hover:underline">{gmbUrl}</a> : "Lien de la fiche non renseigné."}</p><p>{ACCES_LABEL[fiche.acces]}</p></div>
        ) : (
          <FormReglages clientId={clientId} gmbUrl={gmbUrl} acces={fiche.acces} prestataireId={fiche.prestataireId} locationId={locationId} fiches={fiches.map((f) => ({ id: f.id, nom: `${f.title}${f.address ? ` · ${f.address}` : ""}` }))}
            membres={membres.map((m) => ({ id: m.id, nom: `${teamName(m)}${m.role === "EXPERT" ? " (prestataire)" : ""}` }))} />
        )}
      </Carte>
      <Carte icon={ExternalLinkIcon} titre="Connexion à Google">
        <p className="text-[13px]"><b>API Google Business Profile :</b> {api ? "activée" : "non activée (Paramètres → Connecteurs)"}</p>
        <p className="mt-2 text-[13px]"><b>Fiche reliée :</b> {locationId ? <span className="break-all">{fiches.find((f) => f.id === locationId)?.title ?? locationId}</span> : "aucune"}</p>
        <p className="mt-2 text-[13px]"><b>Dernière synchronisation :</b> {synchroLe ? fmtDayTime(synchroLe) : "jamais"}</p>
        <p className="mt-3 text-[11px] text-[#788092]">La fiche appartient au client, qu’il ait un site ou non. Une fois reliée, les avis remontent chaque jour et à la demande (onglet Avis).</p>
      </Carte>
    </div>
  );
}
