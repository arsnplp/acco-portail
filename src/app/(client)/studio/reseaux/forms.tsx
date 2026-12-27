"use client";

import { useActionState, useState, useTransition } from "react";
import { CheckIcon, PencilIcon } from "lucide-react";
import { demanderModification, proposerIdee, validerPost, type EtatClientRS } from "./actions";

const Msg = ({ s }: { s: EtatClientRS | null }) => (s?.ok || s?.error ? <p className={`mt-2 text-[13px] font-semibold ${s.error ? "text-pink" : "text-green"}`}>{s.error ?? s.ok}</p> : null);

/** Valider le post, ou demander une modification avec un commentaire. */
export function ValidationPost({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const [ouvert, setOuvert] = useState(false);
  const [msg, setMsg] = useState<EtatClientRS | null>(null);
  const [s, action, envoi] = useActionState<EtatClientRS, FormData>(demanderModification.bind(null, id), {});
  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pending} onClick={() => start(async () => setMsg(await validerPost(id)))} className="inline-flex h-11 items-center gap-1.5 rounded-full bg-title px-5 text-[14px] font-bold text-bg disabled:opacity-50"><CheckIcon size={16} /> {pending ? "…" : "Je valide"}</button>
        <button type="button" onClick={() => setOuvert((o) => !o)} aria-expanded={ouvert} className="inline-flex h-11 items-center gap-1.5 rounded-full border border-border px-5 text-[14px] font-bold text-title"><PencilIcon size={15} /> Demander une modification</button>
      </div>
      {ouvert && (
        <form action={action} className="mt-3 grid gap-2">
          <textarea name="commentaire" required rows={3} placeholder="Ce qu’il faut changer : le texte, la photo, la date…" className="w-full rounded-[14px] border border-border bg-surface p-3 text-[14px] text-title outline-none focus:border-blue" />
          <button type="submit" disabled={envoi} className="inline-flex h-10 w-fit items-center rounded-full bg-title px-4 text-[13px] font-bold text-bg disabled:opacity-50">{envoi ? "…" : "Envoyer à mon équipe"}</button>
        </form>
      )}
      <Msg s={msg} /><Msg s={s} />
    </div>
  );
}

export function ProposerIdee() {
  const [key, setKey] = useState(0);
  const [s, action, pending] = useActionState<EtatClientRS, FormData>(async (p, fd) => { const r = await proposerIdee(p, fd); if (r.ok) setKey((k) => k + 1); return r; }, {});
  return (
    <>
      <form key={key} action={action} className="mt-3 grid gap-2">
        <textarea name="idee" required rows={3} placeholder="Une promo, un événement, une nouveauté à annoncer…" className="w-full rounded-[14px] border border-border bg-surface p-3 text-[14px] text-title outline-none focus:border-blue" />
        <button type="submit" disabled={pending} className="inline-flex h-10 w-fit items-center rounded-full bg-title px-4 text-[13px] font-bold text-bg disabled:opacity-50">{pending ? "…" : "Envoyer mon idée"}</button>
      </form>
      <Msg s={s} />
    </>
  );
}
