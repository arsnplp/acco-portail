"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import type { EchangeType } from "@prisma/client";
import { CalendarIcon, ExternalLinkIcon, FolderIcon, MailIcon, PencilIcon, PhoneIcon, PlusIcon } from "lucide-react";
import { FormError } from "@/components/ui/field";
import { cn } from "@/lib/cn";
import { creerTacheClientAction, enregistrerLienDrive, logClientEchange, type ActionState } from "../actions";

const TYPES: Array<[EchangeType, string, typeof PhoneIcon]> = [["APPEL", "Appel", PhoneIcon], ["MAIL", "Mail", MailIcon], ["RDV", "RDV", CalendarIcon]];
const champ = "h-11 rounded-[8px] border border-border bg-bg px-3.5 text-[13px] text-title outline-none placeholder:text-muted focus:border-title";

/** « Noter un échange » de la maquette : Appel / Mail / RDV puis le compte rendu (même action que l’onglet Activité). */
export function NoterEchange({ clientId }: { clientId: string }) {
  const [type, setType] = useState<EchangeType>("APPEL");
  const [key, setKey] = useState(0);
  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, fd) => { const r = await logClientEchange(clientId, prev, fd); if (!r.error) setKey((k) => k + 1); return r; }, {});
  return (
    <form key={key} action={action} className="space-y-3">
      <input type="hidden" name="type" value={type} />
      <div className="grid grid-cols-3 gap-2">
        {TYPES.map(([t, label, Icone]) => (
          <button key={t} type="button" onClick={() => setType(t)} aria-pressed={type === t}
            className={cn("flex h-10 items-center justify-center gap-1.5 rounded-[8px] border text-[13px] font-bold", type === t ? "border-blue/40 bg-blue/10 text-blue" : "border-border text-title hover:border-title")}>
            <Icone size={14} aria-hidden /> {label}
          </button>
        ))}
      </div>
      <div className="relative">
        <textarea name="notes" required rows={1} placeholder="Ajouter un compte rendu…" className={cn(champ, "min-h-11 w-full resize-y py-3 pr-11")} />
        <button type="submit" disabled={pending} aria-label="Enregistrer le compte rendu" className="absolute top-1.5 right-1.5 flex size-8 items-center justify-center rounded-[6px] text-blue hover:bg-blue/10 disabled:opacity-50"><PlusIcon size={18} /></button>
      </div>
      <FormError message={state.error} />
    </form>
  );
}

/** Saisie rapide d’une tâche (titre + date), le reste dans « Plus d’options » (onglet Tâches & RDV). */
export function TacheRapide({ clientId, optionsHref }: { clientId: string; optionsHref: string }) {
  const [key, setKey] = useState(0);
  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, fd) => { const r = await creerTacheClientAction(clientId, prev, fd); if (!r.error) setKey((k) => k + 1); return r; }, {});
  return (
    <form key={key} action={action} className="pt-3">
      <input type="hidden" name="type" value="AUTRE" />
      <div className="flex flex-wrap gap-2">
        <input name="titre" required placeholder="Saisir une tâche rapidement…" className={cn(champ, "min-w-[200px] flex-1")} />
        <input name="echeance" type="date" aria-label="Échéance" className={cn(champ, "w-[150px]")} />
        <button type="submit" disabled={pending} className="flex h-11 items-center gap-1.5 rounded-[8px] border border-blue/30 bg-blue/10 px-4 text-[13px] font-bold text-blue hover:bg-blue/15 disabled:opacity-50"><PlusIcon size={15} /> Ajouter</button>
      </div>
      <FormError message={state.error} />
      <Link href={optionsHref} className="mt-2 inline-block text-[11px] font-bold text-text hover:text-title">Plus d’options</Link>
    </form>
  );
}

/** Bouton « Documents » : ouvre le dossier Drive du client ; le lien se colle ici (crayon). */
export function DocumentsDrive({ clientId, url, modifiable }: { clientId: string; url: string | null; modifiable: boolean }) {
  const [edition, setEdition] = useState(false);
  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, fd) => { const r = await enregistrerLienDrive(clientId, prev, fd); if (!r.error) setEdition(false); return r; }, {});
  const ligne = "flex items-center gap-3 rounded-[10px] border border-border px-4 py-3.5 text-[14px] font-bold text-title";
  if (edition || (!url && modifiable)) {
    return (
      <form action={action} className="rounded-[10px] border border-border p-3">
        <p className="mb-2 flex items-center gap-2 text-[13px] font-bold text-title"><FolderIcon size={16} aria-hidden /> Dossier Drive du client</p>
        <div className="flex gap-2">
          <input name="url" type="url" defaultValue={url ?? ""} placeholder="https://drive.google.com/drive/folders/…" className={cn(champ, "min-w-0 flex-1")} />
          <button type="submit" disabled={pending} className="h-11 rounded-[8px] bg-title px-4 text-[13px] font-bold text-bg disabled:opacity-50">Enregistrer</button>
        </div>
        <FormError message={state.error} />
        {edition && <button type="button" onClick={() => setEdition(false)} className="mt-2 text-[11px] font-bold text-text hover:text-title">Annuler</button>}
      </form>
    );
  }
  if (!url) return <p className={cn(ligne, "font-normal text-text")}><FolderIcon size={17} aria-hidden /> Pas de dossier Drive renseigné.</p>;
  return (
    <div className="flex items-stretch gap-2">
      <a href={url} target="_blank" rel="noreferrer" className={cn(ligne, "flex-1 hover:border-title")}><FolderIcon size={17} strokeWidth={1.7} aria-hidden /><span className="flex-1">Documents</span><ExternalLinkIcon size={15} aria-hidden /></a>
      {modifiable && <button type="button" onClick={() => setEdition(true)} aria-label="Modifier le lien Drive" title="Modifier le lien Drive" className="flex w-12 items-center justify-center rounded-[10px] border border-border text-text hover:border-title hover:text-title"><PencilIcon size={15} /></button>}
    </div>
  );
}
