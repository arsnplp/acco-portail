"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { SendIcon, Trash2Icon, RotateCwIcon, UploadIcon } from "lucide-react";
import { Field, FormError, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { assignLeadList, createLeadList, deleteLead, deleteLeadList, importLeadList, retryLeadList, sendListToProspects, type LeadState } from "./actions";

export function GenerateForm({ team, meId, isAdmin }: { team: { id: string; name: string }[]; meId: string; isAdmin: boolean }) {
  const [state, action] = useActionState<LeadState, FormData>(createLeadList, {});
  const [n, setN] = useState(20);
  return (
    <form action={action} className="space-y-4 rounded-card border border-border bg-surface p-4">
      <div>
        <div className="mb-2 flex items-baseline justify-between"><span className="text-sm font-medium text-text-strong">Nombre de leads</span><span className="font-title text-2xl font-extrabold tabular-nums text-title">{n}</span></div>
        <input type="range" name="nombre" min={1} max={50} value={n} onChange={(e) => setN(Number(e.target.value))} className="w-full accent-white" aria-label="Nombre de leads (1 à 50)" />
        <div className="flex justify-between text-[11px] text-muted"><span>1</span><span>25</span><span>50</span></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Secteur d’activité"><Input name="secteur" required minLength={3} placeholder="esthéticienne, auto-école, coach sportif…" /></Field>
        <Field label="Région ou villes"><Input name="region" required minLength={3} placeholder="Aix-en-Provence et Marseille" /></Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Site web">
          <Select name="site" defaultValue="">
            <option value="">Avec ou sans site</option>
            <option value="SANS">Sans site uniquement</option>
            <option value="AVEC">Avec site uniquement</option>
          </Select>
        </Field>
        <label className="flex items-center gap-3 rounded-card border border-border px-4 py-3 sm:mt-7">
          <input type="checkbox" name="mobile" className="size-4 accent-white" />
          <span className="text-sm text-text-strong">Numéros mobiles uniquement <span className="text-text">(06 / 07)</span></span>
        </label>
      </div>
      <Field label="Attribuer la liste à">
        <Select name="commercialId" defaultValue="">
          <option value="">Personne pour l’instant</option>
          {(isAdmin ? team : team.filter((u) => u.id === meId)).map((u) => <option key={u.id} value={u.id}>{u.id === meId ? `Moi (${u.name})` : u.name}</option>)}
        </Select>
      </Field>
      <FormError message={state.error} />
      {state.ok && <p className="text-sm text-green">{state.ok}</p>}
      <SubmitButton className="w-full" pendingLabel="Lancement…">Générer la liste</SubmitButton>
      <p className="text-xs text-muted">Recherche sur le web (fiches Google, Planity, Pages Jaunes…), vérification au registre officiel des entreprises et audit du site. Les entreprises déjà dans le CRM, le portail ou le coffre sont écartées.</p>
    </form>
  );
}

export function ImportForm({ team, meId, isAdmin }: { team: { id: string; name: string }[]; meId: string; isAdmin: boolean }) {
  const [state, action] = useActionState<LeadState, FormData>(importLeadList, {});
  const [fichier, setFichier] = useState<string>("");
  return (
    <form action={action} className="space-y-4 rounded-card border border-border bg-surface p-4">
      <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-card border border-dashed border-border px-4 py-8 text-center hover:border-text">
        <UploadIcon size={22} className="text-text" aria-hidden />
        <span className="text-sm font-semibold text-title">{fichier || "Choisir mon fichier"}</span>
        <span className="text-xs text-text">Excel (.xlsx) ou CSV · une entreprise par ligne, les titres des colonnes sur la première ligne</span>
        <input type="file" name="fichier" required accept=".xlsx,.csv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" className="sr-only" onChange={(e) => setFichier(e.target.files?.[0]?.name ?? "")} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Secteur d’activité (nom de la liste)"><Input name="nom" required minLength={2} placeholder="esthéticienne, salon de coiffure…" /></Field>
        <Field label="Région ou villes" hint="facultatif"><Input name="region" placeholder="Aix-en-Provence et Marseille" /></Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Attribuer la liste à">
          <Select name="commercialId" defaultValue="">
            <option value="">Personne pour l’instant</option>
            {(isAdmin ? team : team.filter((u) => u.id === meId)).map((u) => <option key={u.id} value={u.id}>{u.id === meId ? `Moi (${u.name})` : u.name}</option>)}
          </Select>
        </Field>
        <label className="flex items-center gap-3 rounded-card border border-border px-4 py-3 sm:mt-7">
          <input type="checkbox" name="doublons" defaultChecked className="size-4 accent-white" />
          <span className="text-sm text-text-strong">Écarter ceux déjà dans le CRM ou le coffre</span>
        </label>
      </div>
      <FormError message={state.error} />
      {state.ok && <p className="text-sm text-green">{state.ok} {state.id && <Link href={`/crm/leads/${state.id}`} className="font-semibold underline">Voir la liste</Link>}</p>}
      <SubmitButton className="w-full" pendingLabel="Import…">Importer ma liste</SubmitButton>
      <p className="text-xs text-muted">Colonnes reconnues automatiquement : Entreprise (ou Société, Nom, Raison sociale), Téléphone (ou Tel, Portable, Mobile), Ville, Adresse, Email, Site web, Dirigeant (ou Gérant, Contact), SIREN, Note et avis Google… Les autres colonnes sont ignorées. La liste arrive dans le coffre, prête à être envoyée dans « À contacter ».</p>
    </form>
  );
}

export function ListActions({ id, statut, restants, commercialId, team, meId, isAdmin, canDelete }: { id: string; statut: string; restants: number; commercialId: string | null; team: { id: string; name: string }[]; meId: string; isAdmin: boolean; canDelete: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<LeadState>({});
  const router = useRouter();
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {restants > 0 && statut !== "GENERATION" && (
          <button type="button" disabled={pending} onClick={() => confirm(`Envoyer ${restants} lead${restants > 1 ? "s" : ""} dans « À contacter » ?`) && start(async () => { setMsg(await sendListToProspects(id)); router.refresh(); })}
            className="flex h-10 items-center gap-2 rounded-card bg-title px-4 text-sm font-semibold text-bg hover:bg-text-strong disabled:opacity-50">
            <SendIcon size={15} aria-hidden /> {pending ? "Envoi…" : `Envoyer ${restants} lead${restants > 1 ? "s" : ""} dans À contacter`}
          </button>
        )}
        {statut === "ERREUR" && <button type="button" disabled={pending} onClick={() => start(() => retryLeadList(id))} className="flex h-10 items-center gap-2 rounded-card border border-border px-4 text-sm text-title hover:border-text"><RotateCwIcon size={15} aria-hidden /> Relancer la génération</button>}
        <select value={commercialId ?? ""} disabled={pending || (!isAdmin && !!commercialId && commercialId !== meId)} onChange={(e) => start(() => assignLeadList(id, e.target.value || null))} aria-label="Attribuer la liste" className="h-10 rounded-card border border-border bg-surface px-3 text-sm text-text-strong">
          <option value="">Non attribuée</option>
          {(isAdmin ? team : team.filter((u) => u.id === meId || u.id === commercialId)).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
        <a href={`/crm/leads/${id}/export`} className="flex h-10 items-center rounded-card border border-border px-4 text-sm text-title hover:border-text">Télécharger (Excel)</a>
        {canDelete && <button type="button" disabled={pending} onClick={() => confirm("Supprimer cette liste du coffre ? Les prospects déjà envoyés restent dans le CRM.") && start(async () => { await deleteLeadList(id); router.push("/crm/leads"); })} className="ml-auto flex h-10 items-center gap-1.5 px-2 text-sm text-text hover:text-pink"><Trash2Icon size={14} aria-hidden /> Supprimer</button>}
      </div>
      {msg.ok && <p className="text-sm text-green">{msg.ok}</p>}
      <FormError message={msg.error} />
    </div>
  );
}

export function DeleteLeadButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return <button type="button" disabled={pending} onClick={() => start(() => deleteLead(id))} aria-label="Retirer ce lead de la liste" className="text-muted hover:text-pink disabled:opacity-50"><Trash2Icon size={14} /></button>;
}

export function DeleteListButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button type="button" disabled={pending} onClick={() => confirm("Supprimer cette liste du coffre ? Les prospects déjà envoyés restent dans le CRM.") && start(async () => { await deleteLeadList(id); router.refresh(); })}
      aria-label="Supprimer la liste" title="Supprimer la liste" className="flex size-10 shrink-0 items-center justify-center rounded-card border border-border text-text hover:border-pink hover:text-pink disabled:opacity-50">
      <Trash2Icon size={15} />
    </button>
  );
}
