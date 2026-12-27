"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import type { EchangeType } from "@prisma/client";
import { ArrowRightIcon, CalendarIcon, FileTextIcon, MailIcon, PencilIcon, PhoneIcon, PlusIcon } from "lucide-react";
import { FormError } from "@/components/ui/field";
import { creerTacheClientAction, enregistrerLienDrive, logClientEchange, terminerTacheAction, type ActionState } from "../actions";

const TYPES: Array<[EchangeType, string, typeof PhoneIcon]> = [["APPEL", "Appel", PhoneIcon], ["MAIL", "Mail", MailIcon], ["RDV", "RDV", CalendarIcon]];

/** « Noter un échange » de la maquette : Appel / Mail / RDV puis le compte rendu (même action que l’onglet Activité). */
export function NoterEchange({ clientId }: { clientId: string }) {
  const [type, setType] = useState<EchangeType>("APPEL");
  const [key, setKey] = useState(0);
  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, fd) => { const r = await logClientEchange(clientId, prev, fd); if (!r.error) setKey((k) => k + 1); return r; }, {});
  return (
    <form key={key} action={action}>
      <input type="hidden" name="type" value={type} />
      <div className="acco-type-buttons">
        {TYPES.map(([t, label, Icone]) => (
          <button key={t} type="button" onClick={() => setType(t)} aria-pressed={type === t} className={type === t ? "chosen" : ""}>
            <Icone size={15} aria-hidden /> {label}
          </button>
        ))}
      </div>
      <div className="acco-quickform">
        <input name="notes" required placeholder="Ajouter un compte rendu…" aria-label="Compte rendu de l’échange" />
        <button type="submit" disabled={pending} title="Enregistrer l’échange" aria-label="Enregistrer l’échange"><PlusIcon size={18} /></button>
      </div>
      <FormError message={state.error} />
    </form>
  );
}

/** Case à cocher de la maquette : marque la tâche faite. */
export function TacheCase({ clientId, tacheId }: { clientId: string; tacheId: string }) {
  const [pending, start] = useTransition();
  return <button type="button" className="acco-checkbox disabled:opacity-40" disabled={pending} title="Marquer terminée" aria-label="Marquer terminée" onClick={() => start(() => terminerTacheAction(clientId, tacheId, "FAIT"))} />;
}

/** Saisie rapide d’une tâche (titre + date), le reste dans « Plus d’options » (onglet Tâches & RDV). */
export function TacheRapide({ clientId, optionsHref }: { clientId: string; optionsHref: string }) {
  const [key, setKey] = useState(0);
  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, fd) => { const r = await creerTacheClientAction(clientId, prev, fd); if (!r.error) setKey((k) => k + 1); return r; }, {});
  return (
    <>
      <form key={key} action={action} className="acco-quicktask">
        <input type="hidden" name="type" value="AUTRE" />
        <input type="text" name="titre" required placeholder="Saisir une tâche rapidement…" aria-label="Nouvelle tâche" />
        <input type="date" name="echeance" aria-label="Échéance" defaultValue={new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" })} />
        <button type="submit" disabled={pending} className="acco-addbtn disabled:opacity-50"><PlusIcon size={15} /> Ajouter</button>
      </form>
      <FormError message={state.error} />
      <Link href={optionsHref} className="acco-minorlink">Plus d’options</Link>
    </>
  );
}

/** Bouton « Documents » : ouvre le dossier Drive du client ; le lien se colle ici (crayon). */
export function DocumentsDrive({ clientId, url, modifiable }: { clientId: string; url: string | null; modifiable: boolean }) {
  const [edition, setEdition] = useState(false);
  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, fd) => { const r = await enregistrerLienDrive(clientId, prev, fd); if (!r.error) setEdition(false); return r; }, {});
  if (edition || (!url && modifiable)) {
    return (
      <form action={action} className="acco-drive-form">
        <p className="mb-2.5 flex items-center gap-3 text-[15px] font-extrabold text-[#16181c]"><FileTextIcon size={20} strokeWidth={1.7} aria-hidden /> Documents <span className="text-[11px] font-medium text-[#788092]">lien du dossier Drive du client</span></p>
        <div className="flex gap-2">
          <input name="url" type="url" defaultValue={url ?? ""} placeholder="https://drive.google.com/drive/folders/…" />
          <button type="submit" disabled={pending} className="acco-addbtn disabled:opacity-50">Enregistrer</button>
        </div>
        <FormError message={state.error} />
        {edition && <button type="button" onClick={() => setEdition(false)} className="acco-minorlink">Annuler</button>}
      </form>
    );
  }
  if (!url) return <p className="acco-client-shortcut font-medium text-[#788092]"><FileTextIcon size={20} strokeWidth={1.7} aria-hidden /><span>Documents : dossier Drive non renseigné</span></p>;
  return (
    <div className="flex gap-2">
      <a href={url} target="_blank" rel="noreferrer" className="acco-client-shortcut"><FileTextIcon size={20} strokeWidth={1.7} aria-hidden /><span>Documents</span><ArrowRightIcon size={18} aria-hidden /></a>
      {modifiable && <button type="button" onClick={() => setEdition(true)} aria-label="Modifier le lien Drive" title="Modifier le lien Drive" className="acco-shortcut-edit"><PencilIcon size={15} /></button>}
    </div>
  );
}
