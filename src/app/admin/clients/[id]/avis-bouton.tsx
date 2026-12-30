"use client";

import { useState } from "react";
import { useApercuMail } from "@/components/admin/apercu-mail";
import { StarIcon } from "lucide-react";
import { demanderAvisAction } from "../actions";

/**
 * « Demander un avis » : envoie au client le mail « Demande d'avis » (lien vers la fiche Google). Entièrement manuel et une seule fois
 * par client : une fois la demande faite, le bouton laisse place à sa date.
 */
export function DemanderAvisBouton({ clientId, client, fait, enAttente }: { clientId: string; client: string; fait: string | null; enAttente: boolean }) {
  const { ouvrir, charge, erreur, fenetre } = useApercuMail();
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  if (fait || msg.ok) return <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-bg px-3 text-xs text-text"><StarIcon size={13} aria-hidden /> Avis demandé{fait ? ` le ${fait}` : ""}</span>;
  if (enAttente) return <a href={`/admin/clients/${clientId}?onglet=taches`} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-yellow/50 bg-bg px-3 text-xs text-yellow"><StarIcon size={13} aria-hidden /> Demande d’avis à envoyer (Tâches)</a>;
  return (
    <span className="flex flex-col items-end gap-1">
      <button type="button" disabled={charge} onClick={() => { setMsg({}); ouvrir({ kind: "avis", clientId }, async () => setMsg(await demanderAvisAction(clientId)), `Envoyer la demande d’avis à ${client}`); }}
        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-bg px-3 text-xs font-semibold text-title hover:border-text disabled:opacity-50"><StarIcon size={13} aria-hidden /> {charge ? "Préparation…" : "Demander un avis"}</button>
      {(msg.error ?? erreur) && <span role="alert" className="max-w-xs text-right text-xs text-pink">{msg.error ?? erreur}</span>}
      {fenetre}
    </span>
  );
}
