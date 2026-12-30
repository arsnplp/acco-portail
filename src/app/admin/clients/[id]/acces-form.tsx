"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { SendIcon } from "lucide-react";
import { Field, FormError, Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { ajouterAcces, sendInvitation, type ActionState } from "../actions";
import { genererMotDePasse } from "@/lib/generer-mot-de-passe";

/**
 * Donner l'accès à l'espace client. E-mail et prénom sont pré-remplis avec ceux du contact principal (sinon de la fiche),
 * et un mot de passe temporaire est proposé : il suffit de cliquer. Le mail « Espace client » part avec ses identifiants ;
 * à sa première connexion, le client choisit son propre mot de passe.
 */
export function AccesForm({ clientId, contacts, defaut }: { clientId: string; contacts: { email: string; prenom: string | null }[]; defaut?: { email: string | null; prenom: string | null } }) {
  const [key, setKey] = useState(0);
  const [mdp, setMdp] = useState("");
  // Mot de passe temporaire proposé d'office (après le premier rendu, pour que serveur et navigateur affichent la même chose).
  useEffect(() => { setMdp(genererMotDePasse()); }, [key]);
  const [state, action] = useActionState<ActionState & { ok?: string; cree?: boolean }, FormData>(async (prev, fd) => { const r = await ajouterAcces(clientId, prev, fd); if (!r.error || r.cree) setKey((k) => k + 1); return r; }, {});
  return (
    <form key={key} action={action} className="space-y-3 rounded-card border border-border bg-surface p-4">
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="E-mail du client (son identifiant)"><Input name="email" type="email" required list="acces-emails" defaultValue={key === 0 ? defaut?.email ?? "" : ""} placeholder="gerant@entreprise.fr" /></Field>
        <Field label="Prénom"><Input name="firstName" defaultValue={key === 0 ? defaut?.prenom ?? "" : ""} placeholder="Camille" /></Field>
      </div>
      {key === 0 && !defaut?.email && <p className="text-xs text-pink">Aucun e-mail enregistré pour ce client : saisissez-le ici, ou complétez d’abord le contact principal.</p>}
      <datalist id="acces-emails">{contacts.map((c) => <option key={c.email} value={c.email}>{c.prenom ?? ""}</option>)}</datalist>
      <Field label="Mot de passe temporaire" hint="envoyé dans le mail ; il le remplace par le sien à sa première connexion">
        <div className="flex items-center gap-2">
          <Input name="password" type="text" autoComplete="off" value={mdp} onChange={(e) => setMdp(e.target.value)} placeholder="8 caractères, lettres et chiffres" />
          <button type="button" onClick={() => setMdp(genererMotDePasse())} className="h-11 shrink-0 rounded-card border border-border px-3 text-sm text-title hover:bg-surface-2">Autre</button>
        </div>
      </Field>
      <label className="flex items-center gap-2 text-xs text-text-strong"><input type="checkbox" name="inviter" defaultChecked className="size-4" /> {mdp ? "Envoyer tout de suite le mail « Espace client » avec son identifiant et ce mot de passe temporaire" : "Envoyer tout de suite le mail avec un lien pour choisir son mot de passe"}</label>
      <FormError message={state.error} />
      {state.ok && <p className="text-xs text-green">{state.ok}</p>}
      <SubmitButton size="sm" pendingLabel="Envoi…"><SendIcon size={14} aria-hidden /> Créer son espace et envoyer le mail</SubmitButton>
    </form>
  );
}

/** (Re)envoie le mail « Espace client » avec un lien de connexion. « Mail envoyé » seulement si Resend l'a accepté ; sinon l'erreur s'affiche et le bouton reste disponible. */
export function RenvoyerLienButton({ clientId, userId, dejaEnvoye = true }: { clientId: string; userId: string; dejaEnvoye?: boolean }) {
  const [pending, start] = useTransition();
  const [r, setR] = useState<{ ok?: string; error?: string }>({});
  return (
    <div className="flex flex-col items-end gap-1">
      <button type="button" disabled={pending || !!r.ok} onClick={() => start(async () => { setR({}); setR(await sendInvitation(clientId, userId).catch(() => ({ error: "Le mail n’est pas parti (erreur réseau). Réessayez." }))); })} className="inline-flex h-9 items-center gap-1.5 rounded-card border border-border px-3 text-xs font-semibold text-title hover:border-text disabled:opacity-60">
        <SendIcon size={13} aria-hidden /> {r.ok ? "Mail envoyé" : pending ? "Envoi…" : r.error ? "Réessayer l’envoi" : dejaEnvoye ? "Renvoyer le mail d’accès" : "Envoyer le mail d’accès"}
      </button>
      {r.error && <p role="alert" className="max-w-xs text-right text-xs text-pink">{r.error}</p>}
    </div>
  );
}
