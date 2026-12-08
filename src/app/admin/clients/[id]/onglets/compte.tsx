import { KeyRoundIcon } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { SectionTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { fmtDayTime } from "@/lib/crm";
import { fmtDate } from "@/lib/format";
import { AccesForm, RenvoyerLienButton } from "../acces-form";
import { dedupe } from "./apercu";
import type { Ctx } from "./ctx";

/**
 * Onglet Compte : le ou les comptes qui ouvrent l'espace client de ce client (e-mail, dernière connexion).
 * Pas de compte : on le crée ici (e-mail + mot de passe choisi, ou lien de connexion). Déjà un compte : on le voit, on ne le recrée pas.
 */
export async function CompteOnglet({ clientId }: Ctx) {
  const [membres, invitations, connexions, client] = await Promise.all([
    prisma.clientMembership.findMany({ where: { clientId }, include: { user: { select: { id: true, email: true, firstName: true, lastName: true, createdAt: true } } }, orderBy: { createdAt: "asc" } }),
    prisma.invitation.findMany({ where: { clientId }, orderBy: { createdAt: "desc" }, select: { email: true, createdAt: true } }),
    prisma.loginLog.groupBy({ by: ["userId"], where: { clientId }, _max: { at: true }, _count: { _all: true } }),
    prisma.client.findUniqueOrThrow({ where: { id: clientId }, select: { contacts: { orderBy: [{ principal: "desc" }, { createdAt: "asc" }] }, crmProspect: { select: { contacts: { orderBy: [{ principal: "desc" }, { createdAt: "asc" }] } } } } }),
  ]);
  const dejaUnCompte = new Set(membres.map((m) => m.user.email.toLowerCase()));
  const contacts = dedupe([...client.contacts, ...(client.crmProspect?.contacts ?? [])]).filter((c) => c.email && !dejaUnCompte.has(c.email.toLowerCase())).map((c) => ({ email: c.email!, prenom: c.prenom }));
  return (
    <div className="max-w-3xl space-y-4">
      <SectionTitle icon={KeyRoundIcon}>Compte de l’espace client</SectionTitle>
      {membres.length === 0 ? (
        <>
          <p className="rounded-card border border-pink/40 bg-surface px-4 py-3 text-sm text-pink">Ce client n’a pas encore de compte : personne ne peut se connecter à son espace. Créez-le ci-dessous.</p>
          <AccesForm clientId={clientId} contacts={contacts} />
        </>
      ) : (
        <>
          <ul className="divide-y divide-border rounded-card border border-border bg-surface">
            {membres.map((m) => {
              const inv = invitations.find((i) => i.email === m.user.email);
              const cx = connexions.find((c) => c.userId === m.user.id);
              return (
                <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-medium text-title"><span className="truncate">{[m.user.firstName, m.user.lastName].filter(Boolean).join(" ") || m.user.email}</span><Badge tone={cx ? "green" : "neutral"}>{cx ? "Compte actif" : "Jamais connecté"}</Badge></p>
                    <p className="truncate text-xs text-text">Identifiant : <span className="text-text-strong">{m.user.email}</span> · {m.role === "OWNER" ? "compte principal" : "membre"} · créé le {fmtDate(m.createdAt)}</p>
                    <p className="truncate text-xs text-text">{cx?._max.at ? `Dernière connexion ${fmtDayTime(cx._max.at)} (${cx._count._all} en tout)` : "Aucune connexion enregistrée"} · {inv ? `dernier mail d’accès envoyé le ${fmtDate(inv.createdAt)}` : "aucun mail d’accès envoyé"}</p>
                  </div>
                  <RenvoyerLienButton clientId={clientId} userId={m.user.id} />
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-text">Ce client a déjà un compte : il n’y a pas à en recréer un. Mot de passe perdu ? « Envoyer le lien de connexion » lui envoie un lien pour se connecter et en choisir un nouveau.</p>
          <details className="text-sm">
            <summary className="cursor-pointer text-text hover:text-title">Donner l’accès à une autre personne de cette entreprise (associé, assistante…)</summary>
            <div className="mt-2"><AccesForm clientId={clientId} contacts={contacts} /></div>
          </details>
        </>
      )}
    </div>
  );
}
