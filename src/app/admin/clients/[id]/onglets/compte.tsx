import { KeyRoundIcon } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { SectionTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { fmtDayTime } from "@/lib/crm";
import { fmtDate } from "@/lib/format";
import { AccesForm, RenvoyerLienButton } from "../acces-form";
import { ETAT_ESPACE, etatEspaceClient } from "@/lib/espace-client";
import { dedupe } from "./apercu";
import type { Ctx } from "./ctx";

/**
 * Onglet Compte : le ou les comptes qui ouvrent l'espace client de ce client (e-mail, dernière connexion).
 * Pas de compte : on le crée ici (e-mail + mot de passe choisi, ou lien de connexion). Déjà un compte : on le voit, on ne le recrée pas.
 */
export async function CompteOnglet({ clientId }: Ctx) {
  const [{ etat, comptes }, client] = await Promise.all([
    etatEspaceClient(clientId),
    prisma.client.findUniqueOrThrow({ where: { id: clientId }, select: { email: true, contacts: { orderBy: [{ principal: "desc" }, { createdAt: "asc" }] }, crmProspect: { select: { contacts: { orderBy: [{ principal: "desc" }, { createdAt: "asc" }] } } } } }),
  ]);
  const dejaUnCompte = new Set(comptes.map((c) => c.email.toLowerCase()));
  const contacts = dedupe([...client.contacts, ...(client.crmProspect?.contacts ?? [])]).filter((c) => c.email && !dejaUnCompte.has(c.email.toLowerCase())).map((c) => ({ email: c.email!, prenom: c.prenom }));
  const tous = dedupe([...client.contacts, ...(client.crmProspect?.contacts ?? [])]);
  const principal = tous.find((c) => c.principal && c.email) ?? tous.find((c) => c.email) ?? null;
  const defaut = { email: principal?.email ?? client.email ?? null, prenom: principal?.prenom ?? null };
  const TON = { red: "pink", orange: "yellow", green: "green" } as const;
  return (
    <div className="max-w-3xl space-y-4">
      <SectionTitle icon={KeyRoundIcon} action={<Badge tone={TON[ETAT_ESPACE[etat].ton]}>{ETAT_ESPACE[etat].label}</Badge>}>Compte de l’espace client</SectionTitle>
      {comptes.length === 0 ? (
        <>
          <p className="rounded-card border border-pink/40 bg-surface px-4 py-3 text-sm text-pink">Ce client n’a pas encore de compte : personne ne peut se connecter à son espace. E-mail et prénom sont repris de la fiche et un mot de passe temporaire est proposé : vérifiez, puis cliquez sur « Voir le mail avant de l’envoyer » : le mail ne part qu’après votre confirmation.</p>
          <AccesForm clientId={clientId} contacts={contacts} defaut={defaut} />
        </>
      ) : (
        <>
          <ul className="divide-y divide-border rounded-card border border-border bg-surface">
            {comptes.map((c) => (
              <li key={c.userId} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-medium text-title"><span className="truncate">{c.nom || c.email}</span><Badge tone={TON[ETAT_ESPACE[c.etat].ton]}>{ETAT_ESPACE[c.etat].court}</Badge></p>
                  <p className="truncate text-xs text-text">Identifiant : <span className="text-text-strong">{c.email}</span> · {c.principal ? "compte principal" : "membre"} · créé le {fmtDate(c.creeLe)}</p>
                  <p className="truncate text-xs text-text">
                    {c.mailEnvoyeLe ? `Mail d’accès envoyé le ${fmtDayTime(c.mailEnvoyeLe)}` : c.derniereTentative && !c.echecEnvoi ? `Mail d’accès tenté le ${fmtDate(c.derniereTentative)} (envoi non confirmé)` : "Aucun mail d’accès envoyé"}
                    {" · "}{c.derniereConnexion ? `dernière connexion ${fmtDayTime(c.derniereConnexion)}${c.connexions ? ` (${c.connexions} sur 6 mois)` : ""}` : "jamais connecté"}
                    {c.etat === "PROVISOIRE" ? " · utilise encore le mot de passe provisoire" : c.etat === "ACTIF" ? " · a choisi son mot de passe" : ""}
                  </p>
                  {c.echecEnvoi && c.derniereTentative && <p className="text-xs text-pink">Dernière tentative le {fmtDayTime(c.derniereTentative)} : échec ({c.echecEnvoi}). Renvoyez le mail.</p>}
                </div>
                <RenvoyerLienButton clientId={clientId} userId={c.userId} dejaEnvoye={!!c.mailEnvoyeLe} />
              </li>
            ))}
          </ul>
          <p className="text-xs text-text">{etat === "INVITE" ? "Le compte existe mais personne ne s’est encore connecté : renvoyez le mail d’accès s’il ne l’a pas reçu ou si le lien a expiré (valable 1 heure). Il pourra aussi utiliser « Mot de passe oublié » sur la page de connexion." : "Mot de passe perdu ? « Renvoyer le mail d’accès » lui envoie un lien pour se connecter et en choisir un nouveau."}</p>
          <details className="text-sm">
            <summary className="cursor-pointer text-text hover:text-title">Donner l’accès à une autre personne de cette entreprise (associé, assistante…)</summary>
            <div className="mt-2"><AccesForm clientId={clientId} contacts={contacts} /></div>
          </details>
        </>
      )}
    </div>
  );
}
