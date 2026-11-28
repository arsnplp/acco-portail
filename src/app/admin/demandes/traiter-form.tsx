"use client";

import { useActionState } from "react";
import { FormError, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { traiterDemande, type DemandeAdminState } from "./actions";

/** Note interne + état en un clic (Admin → Demandes et fiche client). */
export function TraiterDemandeForm({ id, statut, note }: { id: string; statut: string; note: string | null }) {
  const [state, action] = useActionState<DemandeAdminState, FormData>(traiterDemande.bind(null, id), {});
  return (
    <form action={action} className="mt-2 space-y-2">
      <Textarea name="note" defaultValue={note ?? ""} placeholder="Note interne : ce qui a été dit au client, la suite prévue…" className="min-h-12 text-sm" />
      <div className="flex flex-wrap gap-2">
        {statut === "A_TRAITER" && <SubmitButton size="sm" name="statut" value="EN_COURS" pendingLabel="…">Je m’en occupe</SubmitButton>}
        {statut !== "TRAITEE" && <SubmitButton size="sm" variant={statut === "A_TRAITER" ? "secondary" : "primary"} name="statut" value="TRAITEE" pendingLabel="…">Marquer traitée</SubmitButton>}
        {statut === "EN_COURS" && <SubmitButton size="sm" variant="secondary" name="statut" value="EN_COURS" pendingLabel="…">Enregistrer la note</SubmitButton>}
        {statut === "TRAITEE" && <SubmitButton size="sm" variant="secondary" name="statut" value="A_TRAITER" pendingLabel="…">Rouvrir</SubmitButton>}
      </div>
      <FormError message={state.error} />
      {state.ok && <p className="text-xs text-green">{state.ok}</p>}
    </form>
  );
}
