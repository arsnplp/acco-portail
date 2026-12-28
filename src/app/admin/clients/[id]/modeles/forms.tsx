"use client";

import { useActionState, useState, useTransition } from "react";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";
import { ajouterCreationEquipe, ajouterModelesEquipe, retirerModeleEquipe, type EtatModele } from "./actions";

export function AjoutModeles({ clientId }: { clientId: string }) {
  const [key, setKey] = useState(0);
  const [s, action, pending] = useActionState<EtatModele, FormData>(async (p, fd) => { const r = await ajouterModelesEquipe(clientId, p, fd); if (r.ok) setKey((k) => k + 1); return r; }, {});
  return (
    <form key={key} action={action} className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <input name="titre" placeholder="Nom du modèle (ex. Carrousel poire, Story pistache)" maxLength={80} className="min-w-[220px] flex-1 rounded-lg border border-border bg-bg px-3 py-2 text-sm text-title outline-none focus:border-title" />
        <input name="images" type="file" multiple required accept="image/png,image/jpeg,image/webp" className="text-xs text-text file:mr-2 file:rounded-md file:border-0 file:bg-border/60 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-title" />
        <Button type="submit" size="sm" disabled={pending}><PlusIcon size={14} /> {pending ? "Envoi…" : "Ajouter"}</Button>
      </div>
      {s.ok ? <p className="text-xs font-medium text-green">{s.ok}</p> : <FormError message={s.error} />}
    </form>
  );
}

export function RetirerModele({ clientId, id }: { clientId: string; id: string }) {
  const [pending, start] = useTransition();
  return <button type="button" disabled={pending} onClick={() => confirm("Retirer ce modèle de la collection du client ?") && start(() => retirerModeleEquipe(clientId, id))} aria-label="Retirer" className="rounded-md p-1.5 text-text hover:bg-border/50 hover:text-title disabled:opacity-50"><Trash2Icon size={14} /></button>;
}

export function AjouterCreation({ clientId, id }: { clientId: string; id: string }) {
  const [pending, start] = useTransition();
  return <button type="button" disabled={pending} onClick={() => start(() => ajouterCreationEquipe(clientId, id))} className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-title hover:bg-border/50 disabled:opacity-50"><PlusIcon size={13} /> {pending ? "Ajout…" : "Ajouter"}</button>;
}
