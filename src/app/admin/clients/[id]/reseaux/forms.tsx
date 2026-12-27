"use client";

import { useActionState, useState, useTransition } from "react";
import { CheckIcon, PlusIcon, SendIcon, Trash2Icon, Undo2Icon } from "lucide-react";
import { FormError } from "@/components/ui/field";
import { ACCES_RESEAUX_LABEL, RESEAUX, type AccesReseaux, type Post, type Reseau } from "@/lib/reseaux";
import { ajouterDemande, changerStatutPost, enregistrerPost, enregistrerReglages, marquerDemande, type EtatRS } from "./actions";

const champ = "min-w-0 flex-1 rounded-[9px] border border-[#dee1ea] bg-white px-3 py-2.5 text-[12px] text-[#0b0b0b] outline-none focus:border-[#2458f5]";
const label = "mb-1 block text-[11px] font-bold text-[#626b7e]";
const Ok = ({ s }: { s: EtatRS }) => (s.ok ? <p className="mt-2 text-[11px] font-bold text-[#256a36]">{s.ok}</p> : <FormError message={s.error} />);

/** Nouveau post (post absent) ou modification d'un post du planning. */
export function FormPost({ clientId, post, creations, reseauxParDefaut }: { clientId: string; post?: Post; creations: { id: string; titre: string }[]; reseauxParDefaut: Reseau[] }) {
  const [key, setKey] = useState(0);
  const [s, action, pending] = useActionState<EtatRS, FormData>(async (p, fd) => { const r = await enregistrerPost(clientId, post?.id ?? null, p, fd); if (r.ok && !post) setKey((k) => k + 1); return r; }, {});
  const coches = post?.reseaux ?? reseauxParDefaut;
  return (
    <form key={key} action={action} className="mt-3 space-y-2.5">
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {RESEAUX.map(([k, l]) => <label key={k} className="inline-flex items-center gap-1.5 text-[12px] font-bold"><input type="checkbox" name="reseaux" value={k} defaultChecked={coches.includes(k)} className="size-4 accent-[#121316]" /> {l}</label>)}
      </div>
      <textarea name="texte" rows={4} required defaultValue={post?.texte ?? ""} placeholder="Texte du post (légende, hashtags…)" className={`${champ} w-full resize-y`} />
      <div className="flex flex-wrap items-end gap-2">
        <div><span className={label}>Prévu le</span><input name="prevuLe" type="date" defaultValue={post?.prevuLe ?? ""} aria-label="Prévu le" className="w-[150px] rounded-[9px] border border-[#dee1ea] bg-white px-2 py-2.5 text-[11px] text-[#626a77]" /></div>
        <div className="min-w-[200px] flex-1"><span className={label}>Visuel (image ou vidéo)</span><input name="visuel" type="file" accept="image/*,video/*" className="w-full text-[11px] file:mr-2 file:rounded-[7px] file:border-0 file:bg-[#f0f3ff] file:px-3 file:py-1.5 file:text-[11px] file:font-bold file:text-[#2458f5]" /></div>
        {creations.length > 0 && <div className="min-w-[180px] flex-1"><span className={label}>ou une création du Studio</span><select name="creationId" defaultValue="" className={`${champ} w-full`}><option value="">—</option>{creations.map((c) => <option key={c.id} value={c.id}>{c.titre}</option>)}</select></div>}
      </div>
      {post?.visuel && <label className="inline-flex items-center gap-1.5 text-[11px] text-[#626b7e]"><input type="checkbox" name="retirerVisuel" className="accent-[#b73035]" /> Retirer le visuel actuel ({post.visuel.nom})</label>}
      <div><button type="submit" disabled={pending} className="acco-addbtn disabled:opacity-50">{post ? "Enregistrer" : <><PlusIcon size={15} /> Ajouter au planning</>}</button></div>
      <Ok s={s} />
    </form>
  );
}

export function ActionsPost({ clientId, post, validationClient }: { clientId: string; post: Post; validationClient: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<EtatRS | null>(null);
  const faire = (a: Parameters<typeof changerStatutPost>[2]) => start(async () => setMsg(await changerStatutPost(clientId, post.id, a)));
  const bouton = "inline-flex items-center gap-1 rounded-[9px] px-3 py-1.5 text-[11px] font-extrabold disabled:opacity-50";
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {(post.statut === "A_PREPARER" || post.statut === "A_MODIFIER") && (
        <button type="button" disabled={pending} onClick={() => faire("PRET")} className={`${bouton} bg-[#121316] text-white`}>{validationClient ? <><SendIcon size={12} /> {post.statut === "A_MODIFIER" ? "Renvoyer au client" : "Envoyer au client"}</> : "Marquer prêt"}</button>
      )}
      {post.statut !== "PUBLIE" && <button type="button" disabled={pending} onClick={() => (post.statut === "PRET" || confirm(post.statut === "A_VALIDER" ? "Le client n’a pas encore validé ce post. Le marquer publié quand même ?" : "Marquer ce post comme publié ?")) && faire("PUBLIE")} className={`${bouton} bg-[#d7f5df] text-[#256a36]`}><CheckIcon size={12} /> Marquer publié</button>}
      {post.statut !== "A_PREPARER" && <button type="button" disabled={pending} onClick={() => faire("A_PREPARER")} title="Remettre en préparation" aria-label="Remettre en préparation" className="acco-shortcut-edit mt-0 size-8 w-8 rounded-full"><Undo2Icon size={14} /></button>}
      <button type="button" disabled={pending} onClick={() => confirm("Supprimer ce post ?") && faire("SUPPRIMER")} title="Supprimer" aria-label="Supprimer" className="acco-shortcut-edit mt-0 size-8 w-8 rounded-full"><Trash2Icon size={14} /></button>
      {msg?.error && <span className="text-[11px] text-[#b73035]">{msg.error}</span>}
    </div>
  );
}

export function NouvelleDemande({ clientId }: { clientId: string }) {
  const [key, setKey] = useState(0);
  const [s, action, pending] = useActionState<EtatRS, FormData>(async (p, fd) => { const r = await ajouterDemande(clientId, p, fd); if (r.ok) setKey((k) => k + 1); return r; }, {});
  return (
    <>
      <form key={key} action={action} className="acco-quicktask">
        <input type="text" name="titre" required placeholder="Ex. : annoncer la promo de janvier, la fermeture pour congés…" aria-label="Nouvelle demande" />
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

export function FormReglages({ clientId, comptes, acces, rythme, validationClient, prestataireId, membres }: { clientId: string; comptes: Partial<Record<Reseau, string>>; acces: AccesReseaux; rythme: number; validationClient: boolean; prestataireId: string | null; membres: { id: string; nom: string }[] }) {
  const [s, action, pending] = useActionState<EtatRS, FormData>(enregistrerReglages.bind(null, clientId), {});
  return (
    <form action={action} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {RESEAUX.map(([k, l]) => <div key={k}><label className={label} htmlFor={`rs-${k}`}>Compte {l}</label><input id={`rs-${k}`} name={`compte_${k}`} type="url" defaultValue={comptes[k] ?? ""} placeholder={`https://www.${k}.com/…`} className={`${champ} w-full`} /></div>)}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div><label className={label} htmlFor="rs-acces">Accès d’Acco aux comptes</label>
          <select id="rs-acces" name="acces" defaultValue={acces} className={`${champ} w-full`}>{(Object.keys(ACCES_RESEAUX_LABEL) as AccesReseaux[]).map((k) => <option key={k} value={k}>{ACCES_RESEAUX_LABEL[k]}</option>)}</select></div>
        <div><label className={label} htmlFor="rs-rythme">Posts prévus par mois</label><input id="rs-rythme" name="rythme" type="number" min={0} max={60} defaultValue={rythme || ""} placeholder="ex. 8" className={`${champ} w-full`} /></div>
        <div><label className={label} htmlFor="rs-presta">Qui gère les réseaux</label>
          <select id="rs-presta" name="prestataireId" defaultValue={prestataireId ?? ""} className={`${champ} w-full`}><option value="">Personne</option>{membres.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}</select></div>
      </div>
      <label className="flex items-start gap-2 text-[13px]"><input type="checkbox" name="validationClient" defaultChecked={validationClient} className="mt-0.5 size-4 accent-[#121316]" /><span><b>Le client valide les posts avant publication</b><br /><span className="text-[12px] text-[#626b7e]">Il est prévenu et valide, ou demande une modification, depuis son espace (Studio → Mes réseaux sociaux).</span></span></label>
      <p className="text-[11px] text-[#788092]">Ne notez jamais de mot de passe ici : seul le type d’accès est enregistré.</p>
      <button type="submit" disabled={pending} className="acco-addbtn disabled:opacity-50">Enregistrer</button>
      <Ok s={s} />
    </form>
  );
}
