"use client";

import { useActionState, useState, useTransition } from "react";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { FormError } from "@/components/ui/field";
import { ajouterCreationEquipe, ajouterModelesEquipe, retirerModeleEquipe, type EtatModele } from "./actions";

export function AjoutModeles({ clientId }: { clientId: string }) {
  const [key, setKey] = useState(0);
  const [s, action, pending] = useActionState<EtatModele, FormData>(async (p, fd) => { const r = await ajouterModelesEquipe(clientId, p, fd); if (r.ok) setKey((k) => k + 1); return r; }, {});
  return (
    <form key={key} action={action} className="space-y-2">
      <div className="flex flex-wrap items-end gap-2">
        <input name="titre" placeholder="Nom du modèle (ex. Carrousel poire, Story pistache)" maxLength={80} className="min-w-[220px] flex-1 rounded-[9px] border border-[#dee1ea] bg-white px-3 py-2.5 text-[12px] outline-none focus:border-[#2458f5]" />
        <input name="images" type="file" multiple required accept="image/png,image/jpeg,image/webp" className="text-[11px] file:mr-2 file:rounded-[7px] file:border-0 file:bg-[#f0f3ff] file:px-3 file:py-1.5 file:text-[11px] file:font-bold file:text-[#2458f5]" />
        <button type="submit" disabled={pending} className="acco-addbtn disabled:opacity-50"><PlusIcon size={15} /> {pending ? "Envoi…" : "Ajouter"}</button>
      </div>
      {s.ok ? <p className="text-[11px] font-bold text-[#256a36]">{s.ok}</p> : <FormError message={s.error} />}
    </form>
  );
}

export function RetirerModele({ clientId, id }: { clientId: string; id: string }) {
  const [pending, start] = useTransition();
  return <button type="button" disabled={pending} onClick={() => confirm("Retirer ce modèle de la collection du client ?") && start(() => retirerModeleEquipe(clientId, id))} aria-label="Retirer" className="acco-shortcut-edit mt-0 size-8 w-8 rounded-full"><Trash2Icon size={14} /></button>;
}

export function AjouterCreation({ clientId, id }: { clientId: string; id: string }) {
  const [pending, start] = useTransition();
  return <button type="button" disabled={pending} onClick={() => start(() => ajouterCreationEquipe(clientId, id))} className="acco-headlink disabled:opacity-50"><PlusIcon size={13} /> {pending ? "Ajout…" : "Ajouter"}</button>;
}
