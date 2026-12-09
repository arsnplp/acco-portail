"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon } from "lucide-react";

/** Fiche site → Clé formulaire : le snippet prêt à coller, et un prompt pour Claude Code dans le dépôt du site, avec la clé déjà renseignée. */
export function PromptFormulaire({ clientName, siteName, endpoint, snippet, turnstileSiteKey }: { clientName: string; siteName: string; endpoint: string; snippet: string; turnstileSiteKey: string | null }) {
  const [ok, setOk] = useState<"prompt" | "snippet" | null>(null);
  const prompt = `Branche tous les formulaires de ce site sur la plateforme ACCO.

Client : ${clientName}
Site : ${siteName}
Adresse d'envoi (la même pour tous les formulaires du site) :
${endpoint}

Avant de toucher au code : cette adresse envoie les demandes dans l'espace client de « ${clientName} », et nulle part ailleurs. Vérifie que le dépôt où tu travailles est bien le site de ce client (nom de l'enseigne, textes, domaine). Si ce n'est pas le cas, ne branche rien et dis-le : il faut reprendre le prompt sur la fiche du bon site.

L'adresse accepte n'importe quel formulaire : garde les champs tels qu'ils sont, avec leurs noms actuels (nom, prénom, téléphone, email, date, prestation…). Tous les champs envoyés seront affichés au client. Ne change pas le style du site.

Pour chaque formulaire :
1. Ajoute un champ caché qui nomme le formulaire, par exemple <input type="hidden" name="formulaire" value="Demande de devis">. Mets un nom différent par formulaire (« Contact », « Rendez-vous », « Devis »…) : c'est ce qui permet au client de les trier.
2. Ajoute un champ anti-robot caché, laissé vide : <input type="text" name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">.
${turnstileSiteKey ? `3. Captcha Cloudflare Turnstile : charge https://challenges.cloudflare.com/turnstile/v0/api.js et ajoute <div class="cf-turnstile" data-sitekey="${turnstileSiteKey}"></div> dans le formulaire.\n` : ""}
Envoi, au choix selon le site :
- Le plus simple (HTML) : <form action="${endpoint}" method="POST">. Après l'envoi, le visiteur voit une page « Merci ! » avec un bouton « Revenir au site ». Pour l'envoyer plutôt vers une page du site, ajoute <input type="hidden" name="_redirect" value="https://…/merci">.
- En JavaScript (pour rester sur la page) : fetch POST vers l'adresse avec new FormData(form). Réponse JSON { ok: true } ; sinon { ok: false, error } (400 formulaire vide, 403 captcha refusé, 429 trop d'envois). En cas de succès, affiche « Merci ! Nous vous répondons très vite. » et vide le formulaire${turnstileSiteKey ? " puis window.turnstile.reset()" : ""} ; sinon affiche l'erreur.

Si le formulaire passait par un autre service (Formspree, EmailJS, Netlify Forms, mail PHP…), remplace cet envoi par celui-ci.
Ne mets aucune clé ni secret dans le code : l'adresse suffit.`;
  const copier = async (texte: string, quoi: "prompt" | "snippet") => { try { await navigator.clipboard.writeText(texte); setOk(quoi); setTimeout(() => setOk(null), 2000); } catch { /* sélection manuelle */ } };
  const btn = "inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-semibold text-title hover:border-text";
  return (
    <div className="mt-3 space-y-3">
      <details className="rounded-card border border-border">
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-title">Prompt à coller à Claude dans le dépôt du site</summary>
        <div className="space-y-2 border-t border-border p-4">
          <p className="text-sm font-semibold text-title">Les demandes arriveront dans l’espace client de {clientName}, site {siteName}.</p>
          <p className="text-xs text-text">À faire au moment de la mise en ligne (case de la checklist), pas sur la maquette : 1. coller ce prompt dans Claude Code, dans le dépôt de ce site · 2. une fois le site en ligne, envoyer un formulaire de test depuis le vrai domaine (une tâche est créée à la livraison) : la demande apparaît dans l’onglet Demandes du site, côté client, avec tous ses champs.</p>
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
