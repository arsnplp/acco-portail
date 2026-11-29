/* eslint-disable @next/next/no-img-element */
"use client";

import { useActionState, useState } from "react";
import { cn } from "@/lib/cn";
import { Field, FormError, Input, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { FileTextIcon } from "lucide-react";
import { demanderCreation, type CreationState } from "../actions";

const FORMATS: { nom: string; detail: string; image?: string }[] = [
  { nom: "Publication", detail: "Carré · 1080 × 1080", image: "/studio/format-publication.jpg" }, { nom: "Flyer", detail: "A5 · recto", image: "/studio/format-flyer.jpg" }, { nom: "Affiche", detail: "A4", image: "/studio/format-affiche.jpg" },
  { nom: "Story", detail: "1080 × 1920", image: "/studio/format-story.jpg" }, { nom: "Texte de publication", detail: "Légende et idées" },
];

export function CreerForm({ formatInitial = null, titreInitial = "" }: { formatInitial?: string | null; titreInitial?: string }) {
  const [format, setFormat] = useState<string | null>(FORMATS.some((f) => f.nom === formatInitial) ? formatInitial : null);
  const [state, action] = useActionState<CreationState, FormData>(demanderCreation, {});
  if (state.ok) return <div className="rounded-[22px] bg-[#d3f4e0] p-4 text-sm font-semibold text-[#0c7a3f]">{state.ok}</div>;
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="format" value={format ?? ""} />
      <div className="grid grid-cols-2 gap-3">
        {FORMATS.map((f) => (
          <button key={f.nom} type="button" onClick={() => setFormat(f.nom)} aria-pressed={format === f.nom} className={cn("rounded-[22px] bg-surface p-2 pb-3 text-left shadow-[0_2px_14px_rgba(17,17,17,0.05)] transition-shadow", format === f.nom ? "ring-2 ring-title" : "", !f.image && "col-span-2")}>
            {f.image ? (
              <img src={f.image} alt="" className={cn("aspect-square w-full rounded-[16px] object-cover", f.nom === "Publication" && "object-left")} loading="lazy" />
            ) : (
              <span className="flex h-20 items-center justify-center rounded-[16px] bg-[#fdefb4] text-title"><FileTextIcon size={30} strokeWidth={1.6} /></span>
            )}
            <p className="mt-2.5 px-1 text-[18px] font-extrabold leading-tight text-title">{f.nom}</p>
            <p className="px-1 text-[13px] text-text">{f.detail}</p>
          </button>
        ))}
      </div>
      {format && (
        <div className="rounded-[22px] bg-surface p-4 shadow-[0_2px_14px_rgba(17,17,17,0.05)]">
          <h2 className="text-[20px] font-extrabold text-title">Créer : {format}.</h2>
          <p className="mb-3 text-sm text-text">Votre univers de marque sera appliqué. Décrivez votre idée, votre équipe ACCO vous propose une création.</p>
          <Field label="Titre du support"><Input name="titre" required defaultValue={titreInitial} placeholder="Ex. Collection de Noël" /></Field>
          <div className="mt-3"><Field label="Décrivez votre idée"><Textarea name="idee" required placeholder="Message, style, offre, dates…" className="min-h-24" /></Field></div>
          <FormError message={state.error} />
          <SubmitButton className="mt-3 h-12 w-full rounded-full bg-[#111111] text-[15px] font-bold text-white" pendingLabel="Envoi…">Demander cette création</SubmitButton>
        </div>
      )}
    </form>
  );
}
