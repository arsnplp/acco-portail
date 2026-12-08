"use client";

import { useState, useTransition } from "react";
import { SendIcon } from "lucide-react";
import { envoyerMailTacheAction } from "@/app/admin/taches/actions";

/** Tâche « Envoyer le mail … » (mail d'étape en attente) : aperçu du mail tel que le client le recevra, puis envoi en un clic. */
export function BoutonMailEtape({ tacheId }: { tacheId: string }) {
  const [pending, start] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <a href={`/admin/mails/apercu?tache=${tacheId}`} target="_blank" rel="noopener" className="flex h-8 items-center rounded-full border border-border px-3 text-xs text-text hover:text-title">Aperçu</a>
      <button type="button" disabled={pending} onClick={() => start(async () => { const r = await envoyerMailTacheAction(tacheId); setErreur(r.error ?? null); })}
        className="flex h-8 items-center gap-1.5 rounded-full bg-title px-3 text-xs font-semibold text-bg disabled:opacity-50"><SendIcon size={13} aria-hidden /> {pending ? "Envoi…" : "Envoyer le mail"}</button>
      {erreur && <span className="basis-full text-xs text-pink">{erreur}</span>}
    </span>
  );
}
