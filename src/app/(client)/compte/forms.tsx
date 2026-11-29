"use client";

import { useActionState } from "react";
import type { NotificationPreference } from "@prisma/client";
import { setOptOutCommercial, updateCompany, updateProfile, updateNotificationPrefs, uploadLogoClient, type ActionState } from "./actions";
import { Field, Input, FormError } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Toggle } from "@/components/ui/toggle";
import { CarteDa2, PILULE } from "@/components/client/da2-ui";
import { ChevronRight, Pencil, Upload } from "lucide-react";

export function CompanyForm({ client, editable }: { client: { name: string; address: string | null; phone: string | null; email: string | null }; editable: boolean }) {
  const [state, action] = useActionState<ActionState, FormData>(updateCompany, {});
  if (!editable) {
    return <CarteDa2 coin="bleu" className="p-4"><p className="text-[20px] font-extrabold text-title">{client.name}</p><p className="mt-1 text-[14px] text-text">{client.address ?? "Adresse non renseignée"}</p><p className="text-[14px] text-text">{client.phone ?? ""}</p></CarteDa2>;
  }
  return (
    <details className="relative overflow-hidden rounded-[22px] bg-surface shadow-[0_2px_14px_rgba(17,17,17,0.05)]">
      <summary className="relative flex cursor-pointer list-none items-start justify-between gap-3 overflow-hidden p-4 [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="pointer-events-none absolute -bottom-10 -right-10 size-[96px] rounded-full bg-[#d3f4e0]" /><span className="relative min-w-0"><span className="block text-[20px] font-extrabold text-title">{client.name}</span><span className="mt-0.5 block text-[14px] text-text">{client.address ?? "Adresse non renseignée"} · {client.phone ?? "téléphone non renseigné"}</span><span className="mt-2 flex items-center gap-2 text-[13px] text-text"><Pencil size={15} strokeWidth={1.8} /> Toucher pour modifier</span></span><ChevronRight size={20} strokeWidth={2.2} className="relative mt-1 shrink-0 text-title" /></summary>
      <form action={action} className="relative space-y-3 border-t border-border p-4">
        <Field label="Nom de l’entreprise"><Input name="name" defaultValue={client.name} required /></Field>
        <Field label="Adresse"><Input name="address" defaultValue={client.address ?? ""} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Téléphone"><Input name="phone" inputMode="tel" defaultValue={client.phone ?? ""} /></Field>
          <Field label="Email"><Input name="email" type="email" defaultValue={client.email ?? ""} /></Field>
        </div>
        <FormError message={state.error} />
        <div className="flex items-center gap-3"><SubmitButton size="sm" className="rounded-full px-4">Enregistrer</SubmitButton>{state.ok && <span className="text-sm text-green">Enregistré</span>}</div>
      </form>
    </details>
  );
}

export function ProfileForm({ user }: { user: { firstName: string | null; lastName: string | null; email: string } }) {
  const [state, action] = useActionState<ActionState, FormData>(updateProfile, {});
  return (
    <form action={action} className="relative space-y-3 overflow-hidden rounded-[22px] bg-surface p-4 shadow-[0_2px_14px_rgba(17,17,17,0.05)]">
      <span aria-hidden className="pointer-events-none absolute -bottom-10 -right-10 size-[96px] rounded-full bg-[#d3f4e0]" />
      <div className="relative grid grid-cols-2 gap-3">
        <Field label="Prénom"><Input name="firstName" defaultValue={user.firstName ?? ""} required /></Field>
        <Field label="Nom"><Input name="lastName" defaultValue={user.lastName ?? ""} /></Field>
      </div>
      <p className="relative text-[14px] text-text">Email de connexion : {user.email}</p>
      <FormError message={state.error} />
      <div className="relative flex items-center gap-3"><SubmitButton size="sm" variant="secondary" className={PILULE}>Enregistrer</SubmitButton>{state.ok && <span className="text-sm text-green">Enregistré</span>}</div>
    </form>
  );
}

const PREFS: Array<[keyof NotificationPreference, string]> = [
  ["contactRequests", "Nouvelle demande de client"],
  ["reviews", "Nouvel avis"],
  ["changes", "Modification mise en ligne"],
  ["recaps", "Récap du mois"],
  ["messages", "Message de l’équipe"],
  ["documents", "Nouveau document"],
  ["offers", "Offres et promos"],
];

export function NotificationPrefsForm({ prefs }: { prefs: NotificationPreference | null }) {
  const get = (k: keyof NotificationPreference) => (prefs ? Boolean(prefs[k]) : true);
  return (
    <form action={updateNotificationPrefs} className="overflow-hidden rounded-[22px] bg-surface shadow-[0_2px_14px_rgba(17,17,17,0.05)]">
      <div className="grid grid-cols-2 gap-px border-b border-border">
        <Toggle name="pushEnabled" label="Sur mon téléphone" defaultChecked={get("pushEnabled")} />
        <Toggle name="emailEnabled" label="Par email" defaultChecked={get("emailEnabled")} />
      </div>
      <div className="divide-y divide-border">
        {PREFS.map(([k, label]) => <Toggle key={k} name={k} label={label} defaultChecked={get(k)} />)}
      </div>
      <div className="p-4"><SubmitButton size="sm" variant="secondary" className={PILULE}>Enregistrer</SubmitButton></div>
    </form>
  );
}


export function LogoClientForm({ editable, hasLogo }: { editable: boolean; hasLogo: boolean }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(uploadLogoClient, {});
  if (!editable) return <p className="text-sm text-text">{hasLogo ? "Votre logo" : "Pas encore de logo"}</p>;
  return (
    <form action={action} className="min-w-0 flex-1">
      <label className={`${PILULE} cursor-pointer`}>
        <Upload size={18} strokeWidth={2} /> {pending ? "Envoi…" : hasLogo ? "Changer le logo" : "Ajouter votre logo"}
        <input type="file" name="logo" accept="image/png,image/jpeg,image/svg+xml,image/webp" className="sr-only" disabled={pending} onChange={(e) => e.currentTarget.form?.requestSubmit()} />
      </label>
      <p className="mt-2 text-[14px] text-text">PNG, JPG, SVG ou WebP, 5 Mo max.</p>
      <FormError message={state.error} />
    </form>
  );
}
export function OptOutForm({ optOut }: { optOut: boolean }) {
  return (
    <form action={setOptOutCommercial} className="mt-3 overflow-hidden rounded-[22px] bg-surface shadow-[0_2px_14px_rgba(17,17,17,0.05)]">
      <Toggle name="optOut" label="Ne pas recevoir de messages commerciaux (nouveautés, offres). Les messages liés à votre site continuent." defaultChecked={optOut} />
      <div className="px-4 pb-4"><SubmitButton size="sm" variant="secondary" pendingLabel="…" className={PILULE}>Enregistrer</SubmitButton></div>
    </form>
  );
}
