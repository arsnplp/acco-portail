"use client";

import { useState } from "react";
import { EyeIcon } from "lucide-react";
import { envoyerMailTacheAction } from "@/app/admin/taches/actions";
import { useApercuMail } from "@/components/admin/apercu-mail";

/** Tâche « Envoyer le mail … » (mail d'étape en attente) : aperçu du mail tel que le client le recevra, puis envoi à la confirmation. */
export function BoutonMailEtape({ tacheId }: { tacheId: string }) {
  const { ouvrir, charge, erreur, fenetre } = useApercuMail();
  const [r, setR] = useState<{ ok?: string; error?: string }>({});
  const envoyer = async () => setR(await envoyerMailTacheAction(tacheId).catch(() => ({ error: "Le mail n’est pas parti (erreur réseau). Réessayez." })));
  const msg = r.error ?? erreur;
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <button type="button" disabled={charge || !!r.ok} onClick={() => { setR({}); ouvrir({ kind: "tache", tacheId }, envoyer); }}
        className="flex h-8 items-center gap-1.5 rounded-full bg-title px-3 text-xs font-semibold text-bg disabled:opacity-50"><EyeIcon size={13} aria-hidden /> {r.ok ? "Mail envoyé" : charge ? "Préparation…" : r.error ? "Réessayer l’envoi" : "Voir et envoyer le mail"}</button>
      {r.ok && <span className="basis-full text-xs text-green">{r.ok}</span>}
      {msg && <span role="alert" className="basis-full text-xs text-pink">{msg}</span>}
      {fenetre}
    </span>
  );
}
