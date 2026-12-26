import type { CurrentUser } from "@/lib/auth";

/** Contexte commun aux onglets de la fiche client. */
export type Ctx = { clientId: string; me: CurrentUser; finance: boolean; externe: boolean; sp: { canal?: string; site?: string; qui?: string; periode?: string; contact?: string } };
export const lien = (clientId: string, onglet: string) => `/admin/clients/${clientId}?onglet=${onglet}`;

/** Onglets principaux (charte V5.5) : ce qui concerne le client entier. Le reste (compte, tâches, demandes, satisfaction) reste accessible en second. */
export const ONGLETS = [
  ["apercu", "Vue d’ensemble"], ["contacts", "Contacts"], ["documents", "Documents"], ["sites", "Prestations & marketing"], ["activite", "Emails / appels"],
  ["contrats", "Facturation"], ["intelligence", "Intelligence client"],
  ["taches", "Tâches & RDV"], ["demandes", "Demandes"], ["compte", "Compte"], ["satisfaction", "Satisfaction"], ["emails", "Emails"], ["appels", "Appels"],
] as const;
/** Onglets montés en pastilles ; les suivants apparaissent en liens discrets à droite. */
export const ONGLETS_PRINCIPAUX = ["apercu", "contacts", "documents", "sites", "activite", "contrats", "intelligence"] as const;
export type Onglet = (typeof ONGLETS)[number][0];
