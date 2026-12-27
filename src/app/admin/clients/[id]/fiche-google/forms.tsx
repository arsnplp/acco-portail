"use client";

import { useActionState, useState, useTransition } from "react";
import { CheckIcon, PlusIcon, RefreshCwIcon, SparklesIcon, Trash2Icon, Undo2Icon } from "lucide-react";
import { FormError } from "@/components/ui/field";
import type { AccesAcco, CleChecklist, ModeReponse } from "@/lib/fiche-google";
import {
  ajouterDemande, ajouterPublication, changerMode, cocherChecklist, enregistrerReglages, marquerDemande, marquerPublication,
  proposerReponseIA, publierReponse, synchroniserAvis, type EtatFG,
} from "./actions";

const champ = "min-w-0 flex-1 rounded-[9px] border border-[#dee1ea] bg-white px-3 py-2.5 text-[12px] text-[#0b0b0b] outline-none focus:border-[#2458f5]";
const Ok = ({ s }: { s: EtatFG }) => (s.ok ? <p className="mt-2 text-[11px] font-bold text-[#256a36]">{s.ok}</p> : <FormError message={s.error} />);

export function CaseChecklist({ clientId, cle, fait }: { clientId: string; cle: CleChecklist; fait: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} aria-pressed={fait} aria-label={fait ? "Décocher" : "Cocher"} onClick={() => start(() => cocherChecklist(clientId, cle, !fait))}
      className={`flex size-[18px] shrink-0 items-center justify-center rounded-[4px] border-2 disabled:opacity-40 ${fait ? "border-[#22a45b] bg-[#22a45b] text-white" : "border-[#6b7280] bg-white hover:border-[#22a45b]"}`}>
      {fait && <CheckIcon size={12} strokeWidth={3} />}
    </button>
  );
}

export function BasculeMode({ clientId, mode }: { clientId: string; mode: ModeReponse }) {
  const [pending, start] = useTransition();
  return (
    <div className="acco-task-switch" aria-label="Mode de réponse aux avis">
      {(["MANUEL", "AUTO"] as const).map((m) => (
        <button key={m} type="button" disabled={pending || m === mode} onClick={() => {
          if (m === "AUTO" && !confirm("Mode automatique : chaque nouvel avis (moins de 30 jours) recevra la réponse rédigée par l’IA, publiée sur Google sans relecture. Activer ?")) return;
          start(() => changerMode(clientId, m));
        }} className={`px-3 py-[7px] text-[11px] font-extrabold ${m === mode ? "bg-[#121316] text-white" : ""}`}>{m === "AUTO" ? "Automatique" : "Manuel"}</button>
      ))}
    </div>
  );
}

export function BoutonSynchro({ clientId }: { clientId: string }) {
  const [s, action, pending] = useActionState<EtatFG, FormData>(() => synchroniserAvis(clientId), {});
  return (
    <form action={action} className="flex items-center gap-2">
      <button type="submit" disabled={pending} className="acco-headlink disabled:opacity-50"><RefreshCwIcon size={13} className={pending ? "animate-spin" : ""} /> Synchroniser</button>
      {(s.ok || s.error) && <span className={`text-[11px] ${s.error ? "text-[#b73035]" : "text-[#256a36]"}`}>{s.ok ?? s.error}</span>}
    </form>
  );
}

export function ReponseAvis({ clientId, reviewId, suggestion }: { clientId: string; reviewId: string; suggestion: string | null }) {
  const [s, action, pending] = useActionState<EtatFG, FormData>(publierReponse.bind(null, clientId, reviewId), {});
  const [ia, startIA] = useTransition();
  return (
    <form action={action} className="mt-2">
      <textarea key={suggestion ?? ""} name="reponse" defaultValue={suggestion ?? ""} rows={3} required placeholder="Votre réponse…" className={`${champ} w-full resize-y`} />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="submit" disabled={pending} className="acco-addbtn disabled:opacity-50">Publier la réponse</button>
        <button type="button" disabled={ia} onClick={() => startIA(() => proposerReponseIA(clientId, reviewId))} className="acco-minorlink disabled:opacity-50"><SparklesIcon size={13} /> {ia ? "Rédaction…" : "Proposer avec l’IA"}</button>
      </div>
      <Ok s={s} />
    </form>
  );
}

export function NouvellePublication({ clientId }: { clientId: string }) {
  const [key, setKey] = useState(0);
  const [s, action, pending] = useActionState<EtatFG, FormData>(async (p, fd) => { const r = await ajouterPublication(clientId, p, fd); if (r.ok) setKey((k) => k + 1); return r; }, {});
  return (
    <form key={key} action={action} className="mt-3 space-y-2">
      <div className="flex flex-wrap gap-2">
        <input name="titre" required placeholder="Sujet de la publication (offre, nouveauté, événement…)" className={champ} />
        <input name="prevueLe" type="date" aria-label="Prévue le" className="w-[150px] rounded-[9px] border border-[#dee1ea] bg-white px-2 py-2.5 text-[11px] text-[#626a77]" />
      </div>
      <textarea name="texte" rows={2} placeholder="Texte (facultatif)" className={`${champ} w-full resize-y`} />
      <button type="submit" disabled={pending} className="acco-addbtn disabled:opacity-50"><PlusIcon size={15} /> Ajouter au planning</button>
      <Ok s={s} />
    </form>
  );
}

export function ActionsPublication({ clientId, id, publiee }: { clientId: string; id: string; publiee: boolean }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex shrink-0 gap-1.5">
      {publiee
        ? <button type="button" disabled={pending} onClick={() => start(() => marquerPublication(clientId, id, "A_FAIRE"))} title="Remettre à faire" aria-label="Remettre à faire" className="acco-shortcut-edit mt-0 size-8 w-8 rounded-full"><Undo2Icon size={14} /></button>
        : <button type="button" disabled={pending} onClick={() => start(() => marquerPublication(clientId, id, "PUBLIEE"))} className="rounded-[9px] bg-[#d7f5df] px-3 py-1.5 text-[11px] font-extrabold text-[#256a36] disabled:opacity-50">Marquer publiée</button>}
      <button type="button" disabled={pending} onClick={() => confirm("Supprimer cette publication ?") && start(() => marquerPublication(clientId, id, "SUPPRIMER"))} title="Supprimer" aria-label="Supprimer" className="acco-shortcut-edit mt-0 size-8 w-8 rounded-full"><Trash2Icon size={14} /></button>
    </div>
  );
}

export function NouvelleDemande({ clientId }: { clientId: string }) {
  const [key, setKey] = useState(0);
  const [s, action, pending] = useActionState<EtatFG, FormData>(async (p, fd) => { const r = await ajouterDemande(clientId, p, fd); if (r.ok) setKey((k) => k + 1); return r; }, {});
  return (
    <>
      <form key={key} action={action} className="acco-quicktask">
        <input type="text" name="titre" required placeholder="Ex. : changer les horaires de Noël, ajouter les photos du nouveau local…" aria-label="Nouvelle demande" />
        <button type="submit" disabled={pending} className="acco-addbtn disabled:opacity-50"><PlusIcon size={15} /> Ajouter</button>
      </form>
      <Ok s={s} />
    </>
  );
}

export function CaseDemande({ clientId, id, fait }: { clientId: string; id: string; fait: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} aria-pressed={fait} aria-label={fait ? "Rouvrir" : "Marquer traitée"} onClick={() => start(() => marquerDemande(clientId, id, !fait))}
      className={`flex size-[18px] shrink-0 items-center justify-center rounded-[4px] border-2 disabled:opacity-40 ${fait ? "border-[#22a45b] bg-[#22a45b] text-white" : "border-[#6b7280] bg-white hover:border-[#22a45b]"}`}>
      {fait && <CheckIcon size={12} strokeWidth={3} />}
    </button>
  );
}

export function FormReglages({ clientId, gmbUrl, acces, prestataireId, locationId, fiches, membres }: { clientId: string; gmbUrl: string | null; acces: AccesAcco; prestataireId: string | null; locationId: string | null; fiches: { id: string; nom: string }[]; membres: { id: string; nom: string }[] }) {
  const [s, action, pending] = useActionState<EtatFG, FormData>(enregistrerReglages.bind(null, clientId), {});
  const label = "mb-1 block text-[11px] font-bold text-[#626b7e]";
  return (
    <form action={action} className="space-y-4">
      <div><label className={label} htmlFor="fg-url">Lien de la fiche Google</label><input id="fg-url" name="gmbUrl" type="url" defaultValue={gmbUrl ?? ""} placeholder="https://maps.app.goo.gl/… ou https://g.page/…" className={`${champ} w-full`} /></div>
      <div><label className={label} htmlFor="fg-loc">Fiche Google reliée (source des avis)</label>
        {fiches.length > 0
          ? <select id="fg-loc" name="googleLocationId" defaultValue={locationId ?? ""} className={`${champ} w-full`}><option value="">Aucune</option>{fiches.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}{locationId && !fiches.some((f) => f.id === locationId) && <option value={locationId}>{locationId}</option>}</select>
          : <input id="fg-loc" name="googleLocationId" defaultValue={locationId ?? ""} placeholder="accounts/…/locations/… (liste disponible une fois l’API branchée)" className={`${champ} w-full`} />}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className={label} htmlFor="fg-acces">Accès d’Acco à la fiche</label>
          <select id="fg-acces" name="acces" defaultValue={acces} className={`${champ} w-full`}><option value="AUCUN">Pas encore d’accès</option><option value="GESTIONNAIRE">Acco est gestionnaire</option><option value="PROPRIETAIRE">Acco est propriétaire</option></select></div>
        <div><label className={label} htmlFor="fg-presta">Qui travaille sur la fiche</label>
          <select id="fg-presta" name="prestataireId" defaultValue={prestataireId ?? ""} className={`${champ} w-full`}><option value="">Personne</option>{membres.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}</select></div>
      </div>
      <button type="submit" disabled={pending} className="acco-addbtn disabled:opacity-50">Enregistrer</button>
      <Ok s={s} />
    </form>
  );
}
