"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon } from "lucide-react";

/** Fiche site → Clé formulaire : le snippet prêt à coller, et un prompt pour Claude Code dans le dépôt du site, avec la clé déjà renseignée. */
export function PromptFormulaire({ siteName, endpoint, snippet, turnstileSiteKey }: { siteName: string; endpoint: string; snippet: string; turnstileSiteKey: string | null }) {
  const [ok, setOk] = useState<"prompt" | "snippet" | null>(null);
  const prompt = `Branche le formulaire de contact de ce site (${siteName}) sur la plateforme ACCO.

Chaque envoi du formulaire doit faire une requête POST vers :
${endpoint}

Champs à envoyer (multipart/form-data ou JSON) :
- name (obligatoire) : nom du visiteur
- message (obligatoire) : son message
- email, phone : facultatifs mais à prévoir dans le formulaire
- type : l'objet, parmi « Demande de devis », « Rendez-vous », « Question »
- pageUrl : l'URL de la page d'où part l'envoi (location.href)
- website : champ caché anti-robot, à laisser vide (hors écran, tabindex -1)
${turnstileSiteKey ? `- cf-turnstile-response : jeton Cloudflare Turnstile ; charge https://challenges.cloudflare.com/turnstile/v0/api.js et ajoute <div class="cf-turnstile" data-sitekey="${turnstileSiteKey}"></div> dans le formulaire` : "- pas de captcha à prévoir pour l'instant"}

Réponse : JSON { ok: true } en cas de succès, sinon { ok: false, error } (400 champ manquant, 403 captcha refusé, 429 trop d'envois).
Après un succès : affiche « Merci ! Nous vous répondons très vite. », vide le formulaire${turnstileSiteKey ? " et réinitialise Turnstile (window.turnstile.reset())" : ""}. En cas d'erreur, affiche le message renvoyé.
Garde le style actuel du site : ne change que l'envoi. Si le site a plusieurs formulaires (devis, contact, rappel), branche-les tous sur cette adresse en adaptant « type ».
Ne mets aucune autre clé ni secret dans le code : l'adresse ci-dessus suffit.`;
  const copier = async (texte: string, quoi: "prompt" | "snippet") => { try { await navigator.clipboard.writeText(texte); setOk(quoi); setTimeout(() => setOk(null), 2000); } catch { /* sélection manuelle */ } };
  const btn = "inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-semibold text-title hover:border-text";
  return (
    <div className="mt-3 space-y-3">
      <details className="rounded-card border border-border">
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-title">Prompt à coller à Claude dans le dépôt du site</summary>
        <div className="space-y-2 border-t border-border p-4">
          <p className="text-xs text-text">Ordre : 1. créer le client et son site ici (la clé est créée avec le site) · 2. coller ce prompt dans Claude Code, dans le dépôt du site · 3. tester un envoi : la demande apparaît dans l’onglet Demandes du client.</p>
          <textarea readOnly value={prompt} className="h-56 w-full rounded-card border border-border bg-bg p-3 font-mono text-xs leading-relaxed text-text-strong" />
          <button type="button" onClick={() => copier(prompt, "prompt")} className={btn}>{ok === "prompt" ? <><CheckIcon size={14} /> Copié</> : <><CopyIcon size={14} /> Copier le prompt</>}</button>
        </div>
      </details>
      <details className="rounded-card border border-border">
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-title">Snippet HTML prêt à coller (clé déjà renseignée)</summary>
        <div className="space-y-2 border-t border-border p-4">
          <pre className="max-h-72 overflow-auto rounded-sm border border-border bg-bg p-3 text-[11px] leading-relaxed text-text-strong">{snippet}</pre>
          <button type="button" onClick={() => copier(snippet, "snippet")} className={btn}>{ok === "snippet" ? <><CheckIcon size={14} /> Copié</> : <><CopyIcon size={14} /> Copier le snippet</>}</button>
          <p className="text-xs text-muted">Version complète (HTML et composant React) dans le dossier <code>snippets/</code> du projet.</p>
        </div>
      </details>
    </div>
  );
}
