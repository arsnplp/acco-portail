"use client";

import { useActionState } from "react";
import { ArrowRight, UserPlus } from "lucide-react";
import { recommendContact, type RefState } from "./actions";
import { Field, Input, FormError } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";

/** Ligne « Recommander un contact » (nouvelle DA) : se déplie en formulaire. */
export function RecommendForm() {
  const [state, action] = useActionState<RefState, FormData>(recommendContact, {});
  return (
    <details className="group overflow-hidden rounded-[22px] bg-surface shadow-[0_2px_14px_rgba(17,17,17,0.05)]" key={state.ok ? "ok" : "form"}>
      <summary className="flex cursor-pointer list-none items-center gap-3 p-3 [&::-webkit-details-marker]:hidden">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-[#d3f4e0] text-[#0c7a3f]"><UserPlus size={22} strokeWidth={1.8} /></span>
        <span className="h-9 w-px bg-border" aria-hidden />
        <span className="min-w-0 flex-1"><span className="block text-[16px] font-extrabold leading-tight text-title">Recommander un contact</span><span className="mt-0.5 block text-[13px] leading-snug text-text">On l’appelle de votre part, en douceur.</span></span>
        <ArrowRight size={20} strokeWidth={2.2} className="shrink-0 text-title transition-transform group-open:rotate-90" />
      </summary>
      <form action={action} className="space-y-3 border-t border-border p-4">
        <Field label="Son nom ou son commerce"><Input name="contactName" required placeholder="Le fleuriste d’en face" className="rounded-full" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Téléphone"><Input name="contactPhone" inputMode="tel" className="rounded-full" /></Field>
          <Field label="Email"><Input name="contactEmail" type="email" className="rounded-full" /></Field>
        </div>
        <Field label="Un mot pour nous" hint="(facultatif)"><Input name="note" placeholder="Il cherche un site depuis des mois" className="rounded-full" /></Field>
        <FormError message={state.error} />
        <SubmitButton className="h-12 w-full rounded-full! bg-[#111111] text-[15px] font-bold text-white">Envoyer la recommandation</SubmitButton>
      </form>
      {state.ok && <p className="border-t border-border p-4 text-sm font-semibold text-green">Merci ! On s’en occupe et on vous tient au courant ici.</p>}
    </details>
  );
}
