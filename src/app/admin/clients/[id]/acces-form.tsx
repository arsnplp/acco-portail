"use client";

import { useActionState, useState, useTransition } from "react";
import { SendIcon } from "lucide-react";
import { Field, FormError, Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { ajouterAcces, sendInvitation, type ActionState } from "../actions";
import { genererMotDePasse } from "@/lib/generer-mot-de-passe";

/** Donner l'accès à l'espace client : e-mail, prénom et, au choix, un mot de passe. Le compte est créé et le mail part tout de suite (identifiants, ou lien de connexion sans mot de passe). */
export function AccesForm({ clientId, contacts }: { clientId: string; contacts: { email: string; prenom: string | null }[] }) {
  const [key, setKey] = useState(0);
  const [mdp, setMdp] = useState("");
  const [state, action] = useActionState<ActionState & { ok?: string }, FormData>(async (prev, fd) => { const r = await ajouterAcces(clientId, prev, fd); if (!r.error) { setKey((k) => k + 1); setMdp(""); } return r; }, {});
  return (
    <form key={key} action={action} className="space-y-2 rounded-card border border-border bg-surface p-4">
      <div className="grid grid-cols-2 gap-2">
        <Field label="E-mail de la personne"><Input name="email" type="email" required list="acces-emails" placeholder="gerant@entreprise.fr" /></Field>
        <Field label="Prénom"><Input name="firstName" placeholder="Camille" /></Field>
      </div>
      <datalist id="acces-emails">{contacts.map((c) => <option key={c.email} value={c.email}>{c.prenom ?? ""}</option>)}</datalist>
      <Field label="Mot de passe" hint="(facultatif) vous le choisissez, il lui est envoyé avec son e-mail. Vide : il reçoit un lien pour choisir le sien.">
        <div className="flex items-center gap-2">
          <Input name="password" type="text" autoComplete="off" value={mdp} onChange={(e) => setMdp(e.target.value)} placeholder="8 caractères, lettres et chiffres" />
          <button type="button" onClick={() => setMdp(genererMotDePasse())} className="h-11 shrink-0 rounded-card border border-border px-3 text-sm text-title hover:bg-surface-2">Générer</button>
        </div>
      </Field>
      <label className="flex items-center gap-2 text-xs text-text-strong"><input type="checkbox" name="inviter" defaultChecked className="size-4" /> {mdp ? "Envoyer tout de suite le mail « Espace client » avec ses identifiants (e-mail et mot de passe)" : "Envoyer tout de suite l’e-mail avec le lien de connexion"}</label>
      <FormError message={state.error} />
      {state.ok && <p className="text-xs text-green">{state.ok}</p>}
      <SubmitButton size="sm" pendingLabel="…">Donner l’accès</SubmitButton>
    </form>
  );
}

/** (Re)envoie le mail « Espace client » avec un lien de connexion qui fait choisir son mot de passe. */
export function RenvoyerLienButton({ clientId, userId, dejaEnvoye = true }: { clientId: string; userId: string; dejaEnvoye?: boolean }) {
  const [pending, start] = useTransition();
  const [ok, setOk] = useState(false);
  return <button type="button" disabled={pending || ok} onClick={() => start(async () => { await sendInvitation(clientId, userId); setOk(true); })} className="inline-flex h-9 items-center gap-1.5 rounded-card border border-border px-3 text-xs font-semibold text-title hover:border-text disabled:opacity-60"><SendIcon size={13} aria-hidden /> {ok ? "Mail envoyé" : pending ? "Envoi…" : dejaEnvoye ? "Renvoyer le mail d’accès" : "Envoyer le mail d’accès"}</button>;
}
