/* eslint-disable @next/next/no-img-element */
"use client";

import { useActionState, useState } from "react";
import { cn } from "@/lib/cn";
import { Field, FormError, Input, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { ImagesChamp } from "@/components/client/images-champ";
import { demanderCreation, genererAvecDA, type CreationState } from "../actions";
import { ChoixModele, type ModeleChoix } from "./modeles";

const FORMATS: { nom: string; detail: string; image: string }[] = [
  { nom: "Publication", detail: "Carré · 1080 × 1080", image: "/studio/format-publication.jpg" }, { nom: "Flyer", detail: "A5 · recto", image: "/studio/format-flyer.jpg" }, { nom: "Affiche", detail: "A4", image: "/studio/format-affiche.jpg" },
  { nom: "Story", detail: "1080 × 1920", image: "/studio/format-story.jpg" },
];

type Props = { formatInitial?: string | null; titreInitial?: string; ia: { actif: boolean; reste: number; quota: number }; marques: { id: string; name: string }[]; modeles: ModeleChoix[] };

export function CreerForm({ formatInitial = null, titreInitial = "", ia, marques, modeles }: Props) {
  const [format, setFormat] = useState<string | null>(FORMATS.some((f) => f.nom === formatInitial) ? formatInitial : null);
  const [envoi, actionEquipe] = useActionState<CreationState, FormData>(demanderCreation, {});
  const [gen, actionIA] = useActionState<CreationState, FormData>(genererAvecDA, {});
  if (envoi.ok) return <div className="rounded-[22px] bg-[#d3f4e0] p-4 text-sm font-semibold text-[#0c7a3f]">{envoi.ok}</div>;
  const peutGenerer = ia.actif && ia.reste > 0;
  return (
    <form className="space-y-4">
      <input type="hidden" name="format" value={format ?? ""} />
      <div className="grid grid-cols-2 gap-3">
        {FORMATS.map((f) => (
          <button key={f.nom} type="button" onClick={() => setFormat(f.nom)} aria-pressed={format === f.nom} className={cn("rounded-[22px] bg-surface p-2 pb-3 text-left shadow-[0_2px_14px_rgba(17,17,17,0.05)] transition-shadow", format === f.nom ? "ring-2 ring-title" : "")}>
            <img src={f.image} alt="" className={cn("aspect-square w-full rounded-[16px] object-cover", f.nom === "Publication" && "object-left")} loading="lazy" />
            <p className="mt-2.5 px-1 text-[18px] font-extrabold leading-tight text-title">{f.nom}</p>
            <p className="px-1 text-[13px] text-text">{f.detail}</p>
          </button>
        ))}
      </div>
      {format && (
        <div className="rounded-[22px] bg-surface p-4 shadow-[0_2px_14px_rgba(17,17,17,0.05)]">
          <h2 className="text-[20px] font-extrabold text-title">Créer : {format}.</h2>
          <p className="mb-3 text-sm text-text">Votre univers de marque est appliqué : couleurs, typographies, ton et logo. Décrivez votre idée simplement.</p>
          {marques.length > 1 && (
            <div className="mb-3">
              <Field label="Univers de marque">
                <select name="siteId" defaultValue={marques[0].id} className="h-11 w-full rounded-card border border-border bg-bg px-3 text-sm text-title">
                  {marques.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </Field>
            </div>
          )}
          {marques.length === 1 && <input type="hidden" name="siteId" value={marques[0].id} />}
          <Field label="Titre du support"><Input name="titre" required defaultValue={titreInitial} placeholder="Ex. Collection de Noël" /></Field>
          <div className="mt-3"><Field label="Décrivez votre idée"><Textarea name="idee" required placeholder="Message, offre, dates, ambiance… Ex. « Nouvelle carte d’hiver, plats mijotés, à partir du 15 décembre »" className="min-h-24" /></Field></div>
          <div className="mt-3"><ChoixModele modeles={modeles} /></div>
          <div className="mt-3"><ImagesChamp name="photos" titre="Vos photos" invite="Ajouter vos photos (produit, lieu, équipe) à utiliser dans le visuel" /></div>
          <FormError message={gen.error ?? envoi.error} />
          {ia.actif && (
            <>
              <SubmitButton formAction={actionIA} disabled={!peutGenerer} className="mt-3 h-12 w-full rounded-full bg-[#111111] text-[15px] font-bold text-white" pendingLabel="Un instant…">Générer avec ma DA</SubmitButton>
              <p className="mt-1.5 text-center text-xs text-text">{peutGenerer ? `Une proposition prête à télécharger en moins d’une minute · ${ia.reste} création${ia.reste > 1 ? "s" : ""} restante${ia.reste > 1 ? "s" : ""} ce mois-ci` : `Vos ${ia.quota} créations du mois sont utilisées : votre équipe peut s’en charger.`}</p>
            </>
          )}
          <SubmitButton formAction={actionEquipe} className={cn("mt-3 h-12 w-full rounded-full text-[15px] font-bold", ia.actif ? "border border-title bg-transparent text-title" : "bg-[#111111] text-white")} pendingLabel="Un instant…">{ia.actif ? "Envoyer une demande à l’équipe" : "Demander cette création"}</SubmitButton>
          {ia.actif && <p className="mt-1.5 text-center text-xs text-text">Une création sur mesure, réalisée par votre équipe ACCO.</p>}
        </div>
      )}
    </form>
  );
}
