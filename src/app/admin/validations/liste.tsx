"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { CheckIcon, SendIcon, XIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { deciderValidation, infoValidationMaquette } from "./actions";
import { useApercuMail } from "@/components/admin/apercu-mail";

export type ValidationItem = {
  id: string; label: string; commentaire: string | null; createdAt: string; assigne: string; pourAutrui: boolean; maquette?: boolean;
  contexte: { href: string; texte: string } | null;
};
type InfoMaquette = Extract<Awaited<ReturnType<typeof infoValidationMaquette>>, { maquette: true }>;

/**
 * Liste des validations en attente, décidées en un clic (Valider) ou avec un motif (Refuser).
 * Maquette : pas de validation technique (côté développeur) sans lien de prévisualisation ; à la dernière validation interne, une fenêtre demande s'il faut
 * envoyer la maquette au client maintenant (lien visible dans son espace + mail « Maquette prête »).
 */
export function ValidationsEnAttente({ items, compact = false }: { items: ValidationItem[]; compact?: boolean }) {
  const [pending, start] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);
  const [faites, setFaites] = useState<string[]>([]);
  const [fenetre, setFenetre] = useState<{ id: string; info: InfoMaquette } | null>(null);
  const mail = useApercuMail();
  const restantes = items.filter((i) => !faites.includes(i.id));
  if (restantes.length === 0 && !fenetre) return <p className="rounded-card border border-border bg-surface px-4 py-3 text-sm text-text">Rien en attente de votre validation.</p>;
  const envoyer = (id: string, statut: "VALIDEE" | "REFUSEE", motif: string | null, envoyerMaquette = false) => start(async () => {
    const r = await deciderValidation(id, statut, motif, envoyerMaquette);
    setFenetre(null);
    if ("error" in r) setErreur(r.error ?? null); else { setErreur(null); setFaites((f) => [...f, id]); }
  });
  const decider = (v: ValidationItem, statut: "VALIDEE" | "REFUSEE") => {
    if (statut === "REFUSEE") {
      const motif = window.prompt("Motif du refus (visible du demandeur) :");
      if (motif === null) return;
      return envoyer(v.id, statut, motif);
    }
    if (!v.maquette) return envoyer(v.id, statut, null);
    start(async () => {
      const info = await infoValidationMaquette(v.id);
      if (info.maquette && (info.lienManquant || info.dernier)) setFenetre({ id: v.id, info });
      else envoyer(v.id, statut, null);
    });
  };
  const f = fenetre?.info;
  return (
    <div className="grid gap-2">
      {erreur && <p className="text-xs text-pink">{erreur}</p>}
      {restantes.slice(0, compact ? 5 : undefined).map((v) => (
        <div key={v.id} className="flex flex-wrap items-center gap-2 rounded-card border border-border bg-surface px-3 py-2.5">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-title">{v.label}{v.pourAutrui && <span className="ml-2 align-middle"><Badge tone="violet">pour {v.assigne}</Badge></span>}</p>
            <p className="truncate text-xs text-text">
              {v.contexte && <Link href={v.contexte.href} className="underline-offset-2 hover:underline">{v.contexte.texte}</Link>}
              {v.contexte && " · "}{v.createdAt}{v.commentaire && ` · ${v.commentaire}`}
            </p>
          </div>
          <div className="flex gap-1.5">
            <button type="button" disabled={pending} onClick={() => decider(v, "VALIDEE")} className="inline-flex h-8 items-center gap-1 rounded-full bg-green px-3 text-xs font-semibold text-bg disabled:opacity-50"><CheckIcon size={14} aria-hidden /> Valider</button>
            <button type="button" disabled={pending} onClick={() => decider(v, "REFUSEE")} className="inline-flex h-8 items-center gap-1 rounded-full border border-border px-3 text-xs font-semibold text-title hover:border-pink hover:text-pink disabled:opacity-50"><XIcon size={14} aria-hidden /> Refuser</button>
          </div>
        </div>
      ))}
      {compact && restantes.length > 5 && <Link href="/admin/validations" className="text-xs text-text underline-offset-2 hover:underline">Voir les {restantes.length} validations</Link>}

      {fenetre && f?.lienManquant && (
        <Dialog title="Lien de prévisualisation manquant" onClose={() => setFenetre(null)}>
          <p className="text-sm text-text-strong">La maquette de <span className="font-semibold text-title">{f.site}</span> ({f.client}) ne peut pas être validée : le lien de prévisualisation (préprod) du site n’est pas renseigné. C’est ce lien que le client ouvrira pour voir sa maquette.</p>
          <p className="mt-2 text-sm text-text">Renseignez-le sur la fiche du site, champ « Lien préprod », enregistrez, puis revenez valider.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={`/admin/sites/${f.siteId}`} className="inline-flex h-10 items-center rounded-card bg-title px-4 text-sm font-semibold text-bg">Ouvrir la fiche du site</Link>
            <button type="button" onClick={() => setFenetre(null)} className="inline-flex h-10 items-center rounded-card border border-border px-4 text-sm text-title">Fermer</button>
          </div>
        </Dialog>
      )}
      {mail.fenetre}
      {fenetre && f && !f.lienManquant && f.dernier && !mail.fenetre && (
        <Dialog title="Envoyer la maquette au client ?" onClose={() => { setFenetre(null); mail.setErreur(null); }}>
          <p className="text-sm text-text-strong">Vous êtes le dernier à valider la maquette V{f.version} de <span className="font-semibold text-title">{f.site}</span> ({f.client}).</p>
          <p className="mt-2 text-sm text-text">Si vous l’envoyez maintenant : le lien de la maquette devient visible dans son espace client, il reçoit une notification, et le mail « Maquette prête » part{f.destinataires.length ? <> à <span className="text-text-strong">{f.destinataires.join(", ")}</span></> : <span className="text-pink"> (aucun destinataire avec un e-mail pour l’instant : le mail restera à envoyer)</span>}.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" disabled={pending || mail.charge} onClick={() => { const id = fenetre.id; mail.ouvrir({ kind: "maquette", siteId: f.siteId }, () => envoyer(id, "VALIDEE", null, true), "Confirmer : valider et envoyer au client"); }} className="inline-flex h-10 items-center gap-1.5 rounded-card bg-title px-4 text-sm font-semibold text-bg disabled:opacity-50"><SendIcon size={14} aria-hidden /> {mail.charge ? "Préparation de l’aperçu…" : pending ? "Envoi…" : "Voir le mail, puis valider et envoyer"}</button>
            <button type="button" disabled={pending} onClick={() => envoyer(fenetre.id, "VALIDEE", null, false)} className="inline-flex h-10 items-center rounded-card border border-border px-4 text-sm text-title disabled:opacity-50">Valider sans envoyer</button>
            <button type="button" disabled={pending} onClick={() => setFenetre(null)} className="inline-flex h-10 items-center px-2 text-sm text-text hover:text-title">Annuler</button>
          </div>
          {mail.erreur && <p role="alert" className="mt-2 text-xs text-pink">{mail.erreur}</p>}
          <p className="mt-3 text-xs text-muted">« Valider sans envoyer » : rien ne part. Le bouton « Envoyer maquette » reste sur la fiche du site.</p>
        </Dialog>
      )}
    </div>
  );
}
