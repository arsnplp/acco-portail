"use client";

import { useActionState, useState, useTransition } from "react";
import type { ProjectStep, SiteStatus } from "@prisma/client";
import { updateSite, addHistoryEntry, supprimerAssetRequest, reprendreCapture, type ActionState } from "../actions";
import { Field, Input, Select, Textarea, FormError } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Button } from "@/components/ui/button";
import { SectionTitle } from "@/components/ui/card";
import { PROJECT_STEPS } from "@/lib/labels";
import { CameraIcon, PlusIcon, SettingsIcon, Trash2Icon } from "lucide-react";

type SiteInfo = { id: string; name: string; url: string | null; previewUrl: string | null; screenshotUrl: string | null; status: SiteStatus; projectStep: ProjectStep; searchConsoleProp: string | null; repoUrl: string | null; repoBranch: string | null; repoRoot: string | null; developpeurId: string | null; deadlineV1: string; deadlineV2: string; deadlineLivraison: string };

export function SiteForms({ site, gestion = false, datesOk = false, properties = [], devs = [] }: { site: SiteInfo; gestion?: boolean; datesOk?: boolean; properties?: string[]; devs?: { id: string; name: string }[] }) {
  const [s1, a1] = useActionState<ActionState, FormData>(updateSite.bind(null, site.id), {});
  const [s2, a2] = useActionState<ActionState, FormData>(addHistoryEntry.bind(null, site.id), {});
  return (
    <>
      <SectionTitle icon={SettingsIcon}>Paramètres du site</SectionTitle>
      <form action={a1} className="space-y-3 rounded-card border border-border bg-surface p-4">
        <Field label="Nom"><Input name="name" defaultValue={site.name} required /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Statut">
            <Select name="status" defaultValue={site.status}>
              <option value="EN_CREATION">En création</option>
              <option value="EN_LIGNE">En ligne</option>
              <option value="SUSPENDU">Suspendu</option>
            </Select>
          </Field>
          <Field label="Étape du projet">
            <Select name="projectStep" defaultValue={site.projectStep}>
              {PROJECT_STEPS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
            </Select>
          </Field>
          <Field label="Développeur attitré">
            <Select name="developpeurId" defaultValue={site.developpeurId ?? ""}><option value="">Personne</option>{devs.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select>
          </Field>
          <div className="grid grid-cols-3 gap-2">
            <Field label="Deadline V1"><Input name="deadlineV1" type="date" defaultValue={site.deadlineV1} disabled={!datesOk} className="px-2 text-sm" /></Field>
            <Field label="Deadline V2"><Input name="deadlineV2" type="date" defaultValue={site.deadlineV2} disabled={!datesOk} className="px-2 text-sm" /></Field>
            <Field label="Livraison"><Input name="deadlineLivraison" type="date" defaultValue={site.deadlineLivraison} disabled={!datesOk} className="px-2 text-sm" /></Field>
          </div>
          {datesOk ? <Field label="Motif du changement de dates" hint="tracé avec l’ancienne et la nouvelle date"><Input name="motifDates" placeholder="Retard client, charge…" /></Field> : <p className="self-end text-xs text-muted">Dates de production : modifiables par Arsène seulement (droit « dates de production »).</p>}
          <Field label="URL de production"><Input name="url" defaultValue={site.url ?? ""} placeholder="https://" /></Field>
          <Field label="Lien préprod"><Input name="previewUrl" defaultValue={site.previewUrl ?? ""} placeholder="https://" /></Field>
          {gestion && <>
          <Field label="Propriété Search Console">
            <Input name="searchConsoleProp" list="sc-properties" defaultValue={site.searchConsoleProp ?? ""} placeholder="sc-domain:monsite.fr" />
            <datalist id="sc-properties">{properties.map((p) => <option key={p} value={p} />)}</datalist>
          </Field>
          </>}
        </div>
        <Field label="Image de la carte du site (facultatif)" hint="vide = capture automatique du haut du site, refaite chaque semaine"><Input name="screenshotUrl" defaultValue={site.screenshotUrl ?? ""} placeholder="https://" /></Field>
        {site.url && site.status !== "EN_CREATION" && <ReprendreCapture siteId={site.id} />}
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Dépôt GitHub (pour Claude)"><Input name="repoUrl" defaultValue={site.repoUrl ?? ""} placeholder="https://github.com/arsnplp/monsite.git" /></Field>
          <Field label="Branche publiée"><Input name="repoBranch" defaultValue={site.repoBranch ?? ""} placeholder="main" /></Field>
          <Field label="Dossier servi en ligne"><Input name="repoRoot" defaultValue={site.repoRoot ?? ""} placeholder="vide = racine du dépôt" /></Field>
        </div>
        <p className="text-xs text-muted">Passer en « En ligne » enregistre la mise en ligne dans l’historique et prévient le client.{gestion && " Si la propriété Search Console est vide, elle est retrouvée depuis le domaine de l’URL, puis 12 mois de chiffres sont récupérés automatiquement."}</p>
        <FormError message={s1.error} />
        <div className="flex items-center gap-3">
          <SubmitButton size="sm">Enregistrer</SubmitButton>
          {s1.ok && <span className="text-sm text-green">Enregistré</span>}
        </div>
      </form>

      <SectionTitle icon={PlusIcon}>Ajouter à l’historique</SectionTitle>
      <form action={a2} className="space-y-3 rounded-card border border-border bg-surface p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Type">
            <Select name="kind" defaultValue="INTERVENTION"><option value="INTERVENTION">Intervention</option><option value="CREATION">Récap de création</option></Select>
          </Field>
          <Field label="Date"><Input name="happenedAt" type="date" /></Field>
          <Field label="Titre"><Input name="title" required placeholder="Horaires mis à jour" /></Field>
        </div>
        <Field label="Description" hint="(facultatif)"><Input name="description" /></Field>
        <Field label="Détails" hint="(une ligne par puce)"><Textarea name="items" placeholder={"5 pages créées\nSEO technique\nSitemap"} /></Field>
        <FormError message={s2.error} />
        <div className="flex items-center gap-3">
          <SubmitButton size="sm" variant="secondary">Ajouter</SubmitButton>
          {s2.ok && <span className="text-sm text-green">Ajouté</span>}
        </div>
      </form>
    </>
  );
}

/** Poubelle d'un élément demandé au client (avec confirmation). */
export function SupprimerElementButton({ siteId, assetId, label, recu }: { siteId: string; assetId: string; label: string; recu: boolean }) {
  const [pending, start] = useTransition();
  const question = recu ? `Retirer « ${label} » ? Le fichier déjà envoyé par le client sera aussi supprimé.` : `Retirer « ${label} » des éléments demandés au client ?`;
  return (
    <button type="button" disabled={pending} onClick={() => confirm(question) && start(() => supprimerAssetRequest(siteId, assetId))} aria-label={`Retirer ${label}`} title="Retirer cette demande" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border text-text hover:border-pink hover:text-pink disabled:opacity-60"><Trash2Icon size={15} /></button>
  );
}

/** Refait la capture du haut du site (carte « Mes services » de l'espace client), par exemple après une refonte du header. Bouton simple : il vit dans le formulaire du site. */
function ReprendreCapture({ siteId }: { siteId: string }) {
  const [pending, start] = useTransition();
  const [etat, setEtat] = useState<ActionState>({});
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" variant="secondary" size="sm" disabled={pending} onClick={() => start(async () => setEtat(await reprendreCapture(siteId)))}><CameraIcon size={14} className="mr-1.5" /> {pending ? "Capture en cours…" : "Reprendre la capture"}</Button>
      {etat.ok && !pending && <span className="text-xs text-green">Capture à jour dans l’espace client.</span>}
      <FormError message={etat.error} />
    </div>
  );
}
