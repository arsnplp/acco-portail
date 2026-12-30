"use client";

import { useState, useTransition } from "react";
import { SendIcon } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { apercuMail, type ApercuMail, type CibleMail } from "@/app/admin/mails/actions";

/** Fenêtre d'aperçu d'un mail : expéditeur, destinataire, objet, le mail tel qu'il sera reçu ; rien ne part avant « Confirmer et envoyer ». */
export function ApercuMailDialog({ apercu, onClose, onConfirm, envoi, libelle, retour = "Modifier avant d’envoyer" }: { apercu: ApercuMail; onClose: () => void; onConfirm: () => void; envoi: boolean; libelle?: string; retour?: string }) {
  return (
    <Dialog title="Aperçu du mail avant envoi" onClose={onClose} size="lg">
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-text">De</dt><dd className="font-medium text-title">{apercu.de}</dd>
        <dt className="text-text">À</dt><dd className="font-semibold text-title">{apercu.a}</dd>
        <dt className="text-text">Objet</dt><dd className="font-medium text-title">{apercu.objet}</dd>
      </dl>
      {apercu.lienPersonnel && <p className="mt-2 text-xs text-text">Le bouton du mail contiendra un lien de connexion personnel, créé au moment de l’envoi et valable 1 heure.</p>}
      {apercu.note && <p className="mt-2 text-xs text-text">{apercu.note}</p>}
      <iframe title="Aperçu du mail" srcDoc={apercu.html} sandbox="allow-same-origin" className="mt-3 h-[60vh] w-full rounded-card border border-border bg-white" />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={onConfirm} disabled={envoi} className="inline-flex h-10 items-center gap-2 rounded-card bg-title px-4 text-sm font-semibold text-bg hover:opacity-90 disabled:opacity-50"><SendIcon size={15} aria-hidden /> {envoi ? "Envoi…" : libelle ?? `Confirmer et envoyer à ${apercu.a}`}</button>
        <button type="button" onClick={onClose} className="h-10 px-3 text-sm text-text hover:text-title">{retour}</button>
      </div>
    </Dialog>
  );
}

/**
 * Aperçu avant envoi, pour n'importe quel bouton qui envoie un mail : `ouvrir(cible, envoyer)` charge le mail réel,
 * l'affiche, et n'appelle `envoyer` qu'après « Confirmer et envoyer ». Placer `fenetre` dans le rendu.
 */
export function useApercuMail() {
  const [etat, setEtat] = useState<{ apercu: ApercuMail; envoyer: () => unknown; libelle?: string } | null>(null);
  const [charge, startCharge] = useTransition();
  const [envoi, startEnvoi] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);
  const ouvrir = (cible: CibleMail, envoyer: () => unknown, libelle?: string) => startCharge(async () => {
    const a = await apercuMail(cible);
    if (a.error) { setErreur(a.error); return; }
    setErreur(null);
    setEtat({ apercu: a, envoyer, libelle });
  });
  const fenetre = etat && (
    <ApercuMailDialog apercu={etat.apercu} libelle={etat.libelle} envoi={envoi} onClose={() => setEtat(null)}
      onConfirm={() => startEnvoi(async () => { await etat.envoyer(); setEtat(null); })} />
  );
  return { ouvrir, charge, erreur, setErreur, fenetre };
}
