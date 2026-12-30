"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { EyeIcon, SendIcon } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, Input } from "@/components/ui/field";
import { ajouterAcces, apercuMailAcces, sendInvitation, type ActionState } from "../actions";
import { genererMotDePasse } from "@/lib/generer-mot-de-passe";

type Apercu = { de?: string; a?: string; objet?: string; html?: string; lienPersonnel?: boolean; error?: string };

/** Fenêtre d'aperçu du mail : expéditeur, destinataire, objet, le mail tel qu'il sera reçu ; rien ne part avant « Confirmer et envoyer ». */
function ApercuMail({ apercu, onClose, onConfirm, envoi }: { apercu: Apercu; onClose: () => void; onConfirm: () => void; envoi: boolean }) {
  return (
    <Dialog title="Aperçu du mail avant envoi" onClose={onClose} size="lg">
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-text">De</dt><dd className="font-medium text-title">{apercu.de}</dd>
        <dt className="text-text">À</dt><dd className="font-semibold text-title">{apercu.a}</dd>
        <dt className="text-text">Objet</dt><dd className="font-medium text-title">{apercu.objet}</dd>
      </dl>
      {apercu.lienPersonnel && <p className="mt-2 text-xs text-text">Le bouton du mail contiendra un lien de connexion personnel, créé au moment de l’envoi et valable 1 heure.</p>}
      <iframe title="Aperçu du mail" srcDoc={apercu.html} sandbox="allow-same-origin" className="mt-3 h-[60vh] w-full rounded-card border border-border bg-white" />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={onConfirm} disabled={envoi} className="inline-flex h-10 items-center gap-2 rounded-card bg-title px-4 text-sm font-semibold text-bg hover:opacity-90 disabled:opacity-50"><SendIcon size={15} aria-hidden /> {envoi ? "Envoi…" : `Confirmer et envoyer à ${apercu.a}`}</button>
        <button type="button" onClick={onClose} className="h-10 px-3 text-sm text-text hover:text-title">Modifier avant d’envoyer</button>
      </div>
    </Dialog>
  );
}

/**
 * Donner l'accès à l'espace client. E-mail et prénom sont pré-remplis avec ceux du contact principal (sinon de la fiche),
 * et un mot de passe temporaire est proposé : il suffit de cliquer. Le mail « Espace client » part avec ses identifiants ;
 * à sa première connexion, le client choisit son propre mot de passe.
 */
export function AccesForm({ clientId, contacts, defaut }: { clientId: string; contacts: { email: string; prenom: string | null }[]; defaut?: { email: string | null; prenom: string | null } }) {
  const [key, setKey] = useState(0);
  const [mdp, setMdp] = useState("");
  // Mot de passe temporaire proposé d'office (après le premier rendu, pour que serveur et navigateur affichent la même chose).
  useEffect(() => { setMdp(genererMotDePasse()); }, [key]);
  const [state, action, envoi] = useActionState<ActionState & { ok?: string; cree?: boolean }, FormData>(async (prev, fd) => { const r = await ajouterAcces(clientId, prev, fd); setApercu(null); if (!r.error || r.cree) setKey((k) => k + 1); return r; }, {});
  const form = useRef<HTMLFormElement>(null);
  const [apercu, setApercu] = useState<Apercu | null>(null);
  const [erreurApercu, setErreurApercu] = useState<string | null>(null);
  const [charge, start] = useTransition();
  const [inviter, setInviter] = useState(true);
  // Mail coché : d'abord l'aperçu, l'envoi ne part qu'à la confirmation. Sans mail : création directe.
  const valider = () => {
    const f = form.current;
    if (!f || !f.reportValidity()) return;
    const fd = new FormData(f);
    if (fd.get("inviter") !== "on") { f.requestSubmit(); return; }
    setErreurApercu(null);
    start(async () => {
      const r = await apercuMailAcces(clientId, { email: String(fd.get("email") ?? ""), prenom: String(fd.get("firstName") ?? ""), motDePasse: String(fd.get("password") ?? "") });
      if (r.error) setErreurApercu(r.error); else setApercu(r);
    });
  };
  return (
    <form ref={form} key={key} action={action} className="space-y-3 rounded-card border border-border bg-surface p-4">
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="E-mail du client (son identifiant)"><Input name="email" type="email" required list="acces-emails" defaultValue={key === 0 ? defaut?.email ?? "" : ""} placeholder="gerant@entreprise.fr" /></Field>
        <Field label="Prénom"><Input name="firstName" defaultValue={key === 0 ? defaut?.prenom ?? "" : ""} placeholder="Camille" /></Field>
      </div>
      {key === 0 && !defaut?.email && <p className="text-xs text-pink">Aucun e-mail enregistré pour ce client : saisissez-le ici, ou complétez d’abord le contact principal.</p>}
      <datalist id="acces-emails">{contacts.map((c) => <option key={c.email} value={c.email}>{c.prenom ?? ""}</option>)}</datalist>
      <Field label="Mot de passe temporaire" hint="envoyé dans le mail ; il le remplace par le sien à sa première connexion">
        <div className="flex items-center gap-2">
          <Input name="password" type="text" autoComplete="off" value={mdp} onChange={(e) => setMdp(e.target.value)} placeholder="8 caractères, lettres et chiffres" />
          <button type="button" onClick={() => setMdp(genererMotDePasse())} className="h-11 shrink-0 rounded-card border border-border px-3 text-sm text-title hover:bg-surface-2">Autre</button>
        </div>
      </Field>
      <label className="flex items-center gap-2 text-xs text-text-strong"><input type="checkbox" name="inviter" defaultChecked onChange={(e) => setInviter(e.target.checked)} className="size-4" /> {mdp ? "Envoyer tout de suite le mail « Espace client » avec son identifiant et ce mot de passe temporaire" : "Envoyer tout de suite le mail avec un lien pour choisir son mot de passe"}</label>
      <FormError message={erreurApercu ?? state.error} />
      {state.ok && <p className="text-xs text-green">{state.ok}</p>}
      <button type="button" onClick={valider} disabled={charge || envoi} className="inline-flex h-9 items-center gap-2 rounded-card bg-title px-3.5 text-sm font-semibold text-bg hover:opacity-90 disabled:opacity-50">
        {inviter ? <EyeIcon size={14} aria-hidden /> : null} {charge ? "Préparation de l’aperçu…" : envoi ? "Création…" : inviter ? "Voir le mail avant de l’envoyer" : "Créer son espace sans envoyer de mail"}
      </button>
      {apercu && <ApercuMail apercu={apercu} envoi={envoi} onClose={() => setApercu(null)} onConfirm={() => form.current?.requestSubmit()} />}
    </form>
  );
}

/**
 * (Re)envoie le mail « Espace client » avec un lien de connexion, après aperçu. « Mail envoyé » seulement si Resend l'a accepté ;
 * sinon l'erreur s'affiche et le bouton reste disponible.
 */
export function RenvoyerLienButton({ clientId, userId, dejaEnvoye = true }: { clientId: string; userId: string; dejaEnvoye?: boolean }) {
  const [pending, start] = useTransition();
  const [r, setR] = useState<{ ok?: string; error?: string }>({});
  const [apercu, setApercu] = useState<Apercu | null>(null);
  const ouvrir = () => start(async () => { setR({}); const a = await apercuMailAcces(clientId, { userId }); if (a.error) setR({ error: a.error }); else setApercu(a); });
  const envoyer = () => start(async () => { setR(await sendInvitation(clientId, userId).catch(() => ({ error: "Le mail n’est pas parti (erreur réseau). Réessayez." }))); setApercu(null); });
  return (
    <div className="flex flex-col items-end gap-1">
      <button type="button" disabled={pending || !!r.ok} onClick={ouvrir} className="inline-flex h-9 items-center gap-1.5 rounded-card border border-border px-3 text-xs font-semibold text-title hover:border-text disabled:opacity-60">
        <SendIcon size={13} aria-hidden /> {r.ok ? "Mail envoyé" : pending && !apercu ? "Préparation…" : r.error ? "Réessayer l’envoi" : dejaEnvoye ? "Renvoyer le mail d’accès" : "Envoyer le mail d’accès"}
      </button>
      {r.error && <p role="alert" className="max-w-xs text-right text-xs text-pink">{r.error}</p>}
      {apercu && <ApercuMail apercu={apercu} envoi={pending} onClose={() => setApercu(null)} onConfirm={envoyer} />}
    </div>
  );
}
