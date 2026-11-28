"use client";

import { useActionState, useState, useTransition } from "react";
import { SendIcon } from "lucide-react";
import { Field, FormError, Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { ajouterAcces, sendInvitation, type ActionState } from "../actions";

/** Donner l'accès à l'espace client : e-mail et prénom, le compte est créé et l'e-mail avec le lien de connexion part tout de suite. */
export function AccesForm({ clientId, contacts }: { clientId: string; contacts: { email: string; prenom: string | null }[] }) {
  const [key, setKey] = useState(0);
  const [state, action] = useActionState<ActionState & { ok?: string }, FormData>(async (prev, fd) => { const r = await ajouterAcces(clientId, prev, fd); if (!r.error) setKey((k) => k + 1); return r; }, {});
  return (
    <form key={key} action={action} className="space-y-2 rounded-card border border-border bg-surface p-4">
      <div className="grid grid-cols-2 gap-2">
        <Field label="E-mail de la personne"><Input name="email" type="email" required list="acces-emails" placeholder="gerant@entreprise.fr" /></Field>
        <Field label="Prénom"><Input name="firstName" placeholder="Camille" /></Field>
      </div>
      <datalist id="acces-emails">{contacts.map((c) => <option key={c.email} value={c.email}>{c.prenom ?? ""}</option>)}</datalist>
      <label className="flex items-center gap-2 text-xs text-text-strong"><input type="checkbox" name="inviter" defaultChecked className="size-4" /> Envoyer tout de suite l’e-mail avec le lien de connexion</label>
      <FormError message={state.error} />
      {state.ok && <p className="text-xs text-green">{state.ok}</p>}
      <SubmitButton size="sm" pendingLabel="…">Donner l’accès</SubmitButton>
    </form>
  );
}

export function RenvoyerLienButton({ clientId, userId }: { clientId: string; userId: string }) {
  const [pending, start] = useTransition();
  const [ok, setOk] = useState(false);
  return <button type="button" disabled={pending} onClick={() => start(async () => { await sendInvitation(clientId, userId); setOk(true); })} className="inline-flex items-center gap-1 text-xs text-text hover:text-title disabled:opacity-50"><SendIcon size={12} /> {ok ? "Lien envoyé" : pending ? "Envoi…" : "Envoyer le lien de connexion"}</button>;
}
