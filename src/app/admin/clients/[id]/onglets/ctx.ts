import type { CurrentUser } from "@/lib/auth";

/** Contexte commun aux onglets de la fiche client. */
export type Ctx = { clientId: string; me: CurrentUser; finance: boolean; externe: boolean; sp: { canal?: string; site?: string; qui?: string; periode?: string; contact?: string; vue?: string } };
export const lien = (clientId: string, onglet: string) => `/admin/clients/${clientId}?onglet=${onglet}`;

/** Onglets des sous-pages de la fiche (maquette V5.5 : la vue d’ensemble n’en affiche aucun, les sous-pages les listent soulignés). */
export const ONGLETS = [
  ["apercu", "Vue d’ensemble"], ["contacts", "Contacts"], ["sites", "Prestations & marketing"], ["taches", "Tâches & RDV"], ["demandes", "Demandes"],
  ["activite", "Historique"], ["emails", "Emails"], ["appels", "Appels"], ["documents", "Documents"], ["contrats", "Facturation"], ["intelligence", "Intelligence client"],
  ["satisfaction", "Satisfaction"], ["compte", "Compte"], ["reglages", "Réglages du client"],
] as const;
export type Onglet = (typeof ONGLETS)[number][0];
