"use client";

import { useActionState, useState } from "react";
import { CalendarIcon, CheckIcon, MapPinIcon, PhoneIcon, VideoIcon, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { FormError } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { demanderRdv, type RdvState } from "../actions";

const FORMATS: { k: string; l: string; a: string; icon: LucideIcon }[] = [
  { k: "visio", l: "Visioconférence", a: "Un lien Google Meet", icon: VideoIcon },
  { k: "tel", l: "Téléphone", a: "On vous appelle", icon: PhoneIcon },
  { k: "presentiel", l: "En présentiel", a: "Selon disponibilité", icon: MapPinIcon },
];
const CHAMP = "w-full rounded-[22px] border border-border bg-surface px-5 text-[17px] text-title shadow-[0_2px_14px_rgba(17,17,17,0.05)] outline-none placeholder:text-text/70 focus:border-title";

/** Trois champs : date souhaitée, format (trois cartes), motif. La demande est transmise à l'équipe, le conseiller confirme le créneau par e-mail. */
export function RdvForm({ minDate }: { minDate: string }) {
  const [state, action] = useActionState<RdvState, FormData>(demanderRdv, {});
  const [format, setFormat] = useState("visio");
  if (state.ok) return <div className="rounded-[22px] border-2 border-green bg-[#d3f4e0] p-4 text-[15px] font-semibold text-[#0c7a3f]">{state.ok}</div>;
  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="format" value={format} />
      <div>
        <label htmlFor="rdv-date" className="mb-2.5 flex items-baseline gap-3 whitespace-nowrap"><span className="shrink-0 text-[18px] font-extrabold text-title">Date souhaitée</span><span className="truncate text-[11px] text-text">Votre conseiller vous propose un horaire précis confirmé ensuite.</span></label>
        <div className="relative">
          <input id="rdv-date" type="date" name="date" min={minDate} required className={cn(CHAMP, "h-[58px] appearance-none pr-14 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-4 [&::-webkit-calendar-picker-indicator]:size-6 [&::-webkit-calendar-picker-indicator]:opacity-0")} />
          <CalendarIcon aria-hidden size={22} strokeWidth={1.8} className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 text-title" />
        </div>
      </div>
      <div>
        <p className="mb-2.5 text-[18px] font-extrabold text-title">Format</p>
        <div className="grid grid-cols-3 gap-2.5">
          {FORMATS.map(({ k, l, a, icon: Icon }) => { const actif = format === k; return (
            <button key={k} type="button" onClick={() => setFormat(k)} aria-pressed={actif} className={cn("relative min-h-[128px] overflow-hidden rounded-[18px] border-2 px-2.5 pb-4 pt-3.5 text-left transition-colors", actif ? "border-yellow bg-[#fdf6dc]" : "border-border bg-surface shadow-[0_2px_14px_rgba(17,17,17,0.05)]")}>
              {actif && <span className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-full bg-yellow text-title"><CheckIcon size={14} strokeWidth={3} /></span>}
              <Icon size={26} strokeWidth={1.8} className="text-title" />
              <span className="mt-3 block whitespace-nowrap text-[12px] font-extrabold leading-tight tracking-[-0.02em] text-title">{l}</span>
              <span className="mt-1 block text-[11.5px] leading-snug text-text">{a}</span>
              {actif && <span aria-hidden className="da2-rainbow absolute bottom-0 left-1/2 h-[4px] w-[70%] -translate-x-1/2 rounded-full" />}
            </button>
          ); })}
        </div>
      </div>
      <div>
        <label htmlFor="rdv-motif" className="mb-2.5 block text-[18px] font-extrabold text-title">De quoi voulez-vous parler ?</label>
        <textarea id="rdv-motif" name="motif" required maxLength={1000} placeholder="Ex. faire le point sur mes résultats, préparer les fêtes, une idée de nouveau service…" className={cn(CHAMP, "min-h-[150px] resize-y py-4 leading-snug")} />
      </div>
      <FormError message={state.error} />
      <div className="relative">
        <SubmitButton className="h-[58px] w-full rounded-full! bg-[#111111] text-[18px] font-bold text-white" pendingLabel="Envoi…">Demander ce rendez-vous</SubmitButton>
        <span aria-hidden className="da2-rainbow pointer-events-none absolute bottom-0 left-1/2 h-[4px] w-[46%] -translate-x-1/2 rounded-full" />
      </div>
    </form>
  );
}
