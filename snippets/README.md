# Brancher le formulaire d'un site client sur l'app ACCO

Les demandes (devis, rendez-vous, question) envoyées depuis le site d'un client arrivent dans **son espace client → Mes services → Site → onglet Demandes**, avec notification dans l'app et e-mail. Le client peut appeler, répondre, marquer « Traitée » ou « Devenu client ».

## Comment ça marche

- **Une clé par site.** Chaque site créé dans l'app a sa propre clé (`siteKey`), générée automatiquement. L'adresse d'envoi est `https://app.acco-lab.fr/api/forms/<clé>`.
- **Un client avec plusieurs sites** a donc plusieurs clés, une par site. Chaque demande arrive sur le bon site, dans l'onglet Demandes de ce site. Aucun risque de mélange.
- **Un site avec plusieurs formulaires** (devis, contact, rappel) : tous envoient vers la même adresse, seul le champ `type` change.
- Aucun secret dans le code du site : l'adresse suffit. Si la clé fuit, on peut la régénérer côté admin et il suffit de la remplacer dans le site.

## L'ordre à suivre

1. **Dans l'app** : créer le client, puis son site (Admin → Clients → le client → ajouter un site). La clé est créée en même temps.
2. **Sur la fiche du site** (Admin → Sites → le site → « Clé formulaire ») : copier le **prompt pour Claude** ou le **snippet HTML**, la clé est déjà renseignée.
3. **Dans le dépôt du site**, avec Claude Code : coller le prompt. Claude branche le ou les formulaires existants sans changer le style.
4. **Tester** : envoyer une demande depuis le site, ou en ligne de commande :

   ```bash
   curl -X POST https://app.acco-lab.fr/api/forms/<clé> -d name=Test -d phone=0600000000 -d "type=Demande de devis" -d "message=Bonjour, je voudrais un devis"
   ```

   La demande apparaît dans l'onglet Demandes du client et il reçoit l'e-mail.

## Fichiers de ce dossier

- `formulaire-acco.html` : formulaire complet HTML + JS sans dépendance, pour un site statique. Remplacer `SITE_KEY`.
- `AccoForm.tsx` : composant React / Next.js. `<AccoForm siteKey="…" turnstileSiteKey="…" />`.

## Contrat de l'API

Point d'entrée : `POST https://app.acco-lab.fr/api/forms/<siteKey>` (JSON ou `multipart/form-data`). CORS ouvert, donc appelable depuis n'importe quel site.

| Champ | Obligatoire | Note |
| --- | --- | --- |
| `name` | oui | |
| `message` | oui | |
| `email`, `phone` | non | à prévoir dans le formulaire pour pouvoir rappeler |
| `type` | non | « Demande de devis », « Rendez-vous », « Question »… |
| `pageUrl` | non | `location.href`, pour savoir d'où vient la demande |
| `website` | non | champ piège caché : doit rester vide |
| `cf-turnstile-response` | si Turnstile activé | jeton Cloudflare Turnstile (Paramètres → anti-spam) |

Réponses : `{ ok: true, id }` · `400` champ manquant · `403` captcha refusé · `429` trop d'envois (5 par 10 min et par IP) · `404` clé inconnue ou site suspendu.
