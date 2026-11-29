"use client";

import { useActionState, useState } from "react";
import type { DifficulteType } from "@prisma/client";
import { CreditCardIcon, MessageCircleIcon, MonitorIcon, TriangleAlertIcon, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { Field, FormError, Select, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { DELAI_REPONSE, DIFFICULTE_TYPE } from "@/lib/difficultes-labels";
import { signalerDifficulteAction, type DifficulteState } from "./actions";

/** Icône et couleur des petits traits de chaque type (couleurs ACCO). */
const STYLE: Record<DifficulteType, { icon: LucideIcon; trait: string }> = {
  SITE_EN_PANNE: { icon: MonitorIcon, trait: "bg-green" },
  ERREUR_SITE: { icon: TriangleAlertIcon, trait: "bg-yellow" },
  FACTURE: { icon: CreditCardIcon, trait: "bg-yellow" },
  AUTRE: { icon: MessageCircleIcon, trait: "bg-green" },
};

/** Formulaire volontairement court : un type (quatre cartes), le site concerné s'il y en a plusieurs, un message. */
export function DifficulteForm({ sites, siteId }: { sites: { id: string; name: string }[]; siteId?: string | null }) {
  const [state, action] = useActionState<DifficulteState, FormData>(signalerDifficulteAction, {});
  const [type, setType] = useState<DifficulteType>("SITE_EN_PANNE");
  const types = Object.entries(DIFFICULTE_TYPE) as [DifficulteType, { label: string; aide: string }][];
  if (state.ok) return <div className="rounded-[22px] border-2 border-green bg-[#d3f4e0] p-4 text-[15px] font-semibold text-[#0c7a3f]">{state.ok} Réponse attendue {DELAI_REPONSE[type]}. Vous serez prévenu ici et par email.</div>;
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="type" value={type} />
      <div className="grid grid-cols-2 gap-3">
        {types.map(([k, t]) => { const { icon: Icon, trait } = STYLE[k]; const actif = type === k; return (
          <button key={k} type="button" onClick={() => setType(k)} aria-pressed={actif} className={cn("relative min-h-[160px] overflow-hidden rounded-[22px] border-2 p-4 text-left transition-colors", actif ? "border-green bg-[#eefbf3]" : "border-border bg-surface")}>
            {actif && <span aria-hidden className="absolute -right-10 -top-10 size-[96px] rounded-full bg-[#d3f4e0]" />}
            <span className="relative block">
              <span className="relative inline-block">
                <Icon size={34} strokeWidth={1.7} className="text-title" />
                <span aria-hidden className={cn("absolute -right-3 -top-1 h-3.5 w-[3px] rotate-[25deg] rounded-full", trait)} />
                <span aria-hidden className={cn("absolute -right-5 top-1.5 h-3.5 w-[3px] rotate-[60deg] rounded-full", trait)} />
              </span>
              <span className="mt-3 block text-[18px] font-extrabold leading-[1.15] tracking-[-0.02em] text-title">{t.label}</span>
              <span className="mt-1.5 block text-[14px] leading-snug text-text">{t.aide}</span>
            </span>
          </button>
        ); })}
      </div>
      {sites.length > 1 && <Field label="Site concerné"><Select name="siteId" defaultValue={siteId ?? ""} className="rounded-full"><option value="">— Aucun en particulier</option>{sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>}
      {sites.length === 1 && <input type="hidden" name="siteId" value={sites[0].id} />}
      <Textarea name="message" required maxLength={2000} placeholder="Dites-nous ce qui se passe, avec vos mots. Vous pourrez nous envoyer une capture d’écran par e-mail." className="min-h-[150px] rounded-[22px] px-4 py-3.5 text-[15px]" />
      <p className="text-[14px] text-text">Réponse {DELAI_REPONSE[type]}.</p>
      <FormError message={state.error} />
      <SubmitButton className="h-14 w-full rounded-full! bg-[#111111] text-[17px] font-bold text-white" pendingLabel="Envoi…">Envoyer</SubmitButton>
    </form>
  );
}
