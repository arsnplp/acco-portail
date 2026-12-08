"use client";

import { useActionState, useState } from "react";
import { createClient, type ActionState } from "../actions";
import { Field, Input, FormError } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";

/** Mot de passe lisible au téléphone : 12 caractères sans 0/O, 1/l/I, avec au moins une lettre et un chiffre. */
function genererMotDePasse() {
  const lettres = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ", chiffres = "23456789";
  const tirage = new Uint32Array(12);
  crypto.getRandomValues(tirage);
  const c = Array.from(tirage, (n, i) => (i % 4 === 3 ? chiffres[n % chiffres.length] : lettres[n % lettres.length]));
  return c.join("");
}

export function NewClientForm() {
  const [state, action] = useActionState<ActionState, FormData>(createClient, {});
  const [mdp, setMdp] = useState("");
  return (
    <form action={action} className="space-y-6">
      <section className="space-y-4">
        <h2 className="text-base">Entreprise</h2>
        <Field label="Nom de l’entreprise"><Input name="name" required placeholder="Boulangerie Dupont" /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Téléphone"><Input name="phone" inputMode="tel" /></Field>
          <Field label="Email de l’entreprise"><Input name="email" type="email" /></Field>
        </div>
        <Field label="Adresse"><Input name="address" /></Field>
        <Field label="SIREN" hint="(facultatif)"><Input name="siren" /></Field>
      </section>
      <section className="space-y-4">
        <h2 className="text-base">Gérant (compte principal)</h2>
        <p className="text-sm text-text">Le compte est créé tout de suite. Avec un mot de passe, le gérant peut se connecter aussitôt avec son email ; sans mot de passe, rien ne part et le lien de connexion s’envoie plus tard depuis la fiche (Contacts).</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Prénom"><Input name="ownerFirstName" required /></Field>
          <Field label="Nom"><Input name="ownerLastName" /></Field>
        </div>
        <Field label="Email du gérant"><Input name="ownerEmail" type="email" required /></Field>
        <Field label="Mot de passe de son espace client" hint="(facultatif) 8 caractères minimum, des lettres et au moins un chiffre">
          <div className="flex items-center gap-2">
            <Input name="ownerPassword" type="text" autoComplete="off" value={mdp} onChange={(e) => setMdp(e.target.value)} placeholder="Laisser vide pour envoyer un lien plus tard" />
            <button type="button" onClick={() => setMdp(genererMotDePasse())} className="h-11 shrink-0 rounded-card border border-border px-3 text-sm text-title hover:bg-surface">Générer</button>
          </div>
        </Field>
        {mdp && (
          <label className="flex items-start gap-2 text-sm text-text-strong">
            <input type="checkbox" name="envoyerIdentifiants" defaultChecked className="mt-0.5 size-4" />
            <span>Envoyer tout de suite au gérant le mail « Espace client » avec ses identifiants (son email et ce mot de passe)</span>
          </label>
        )}
      </section>
      <FormError message={state.error} />
      <SubmitButton size="lg">Créer le client</SubmitButton>
    </form>
  );
}
