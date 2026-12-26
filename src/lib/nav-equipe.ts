import type { Role } from "@prisma/client";
import { canAccess } from "@/lib/roles";
import type { LienNav } from "@/components/nav/topbar";

/** Pages ouvertes aux prestataires et spécialistes (section 13), comme dans le layout admin qui bloque les autres. */
const EXTERNE_OK = ["/admin/suivi", "/admin/clients", "/admin/sites", "/admin/production", "/admin/modifications", "/admin/messages", "/admin/validations", "/admin/taches", "/admin/blog"];

const TOUS: Array<LienNav & { module: "suivi" | "prospection" }> = [
  { href: "/admin/suivi", label: "Tableau de bord", module: "suivi" },
  { href: "/admin/clients", label: "Clients", module: "suivi" },
  { href: "/admin/production", label: "Production", module: "suivi" },
  { href: "/admin/sites", label: "Sites", module: "suivi", hint: "Tous les sites, en création et en ligne" },
  { href: "/admin/demandes", label: "Demandes", module: "suivi", hint: "Demandes des clients à traiter et attribuer" },
  { href: "/admin/modifications", label: "Modifications", module: "suivi", hint: "Demandes de modification des sites" },
  { href: "/admin/validations", label: "Validations", module: "suivi", hint: "Maquettes, briefs et mises en ligne à valider" },
  { href: "/admin/taches", label: "Tâches", module: "suivi", hint: "Les tâches de l’équipe, client par client" },
  { href: "/admin/blog", label: "Blogs", module: "suivi", hint: "Briefs, rédaction et validations des articles" },
  { href: "/admin/messages", label: "Messages", module: "suivi", hint: "Conversations avec les clients" },
  { href: "/admin/contrats", label: "Contrats", module: "prospection", hint: "Contrats et devis, signatures" },
  { href: "/admin/campagnes", label: "Campagnes", module: "prospection", hint: "Mails groupés aux clients" },
  { href: "/admin/offres", label: "Offres", module: "prospection", hint: "Catalogue des prestations" },
  { href: "/admin/commandes", label: "Commandes", module: "prospection", hint: "Commandes passées depuis l’espace client" },
  { href: "/admin/recommandations", label: "Recommandations", module: "prospection", hint: "Parrainages des clients" },
  { href: "/admin/documents", label: "Documents", module: "suivi", hint: "Tous les documents des clients" },
];
/** Ordre des commerciaux (Bilel, Lucas, alternants) : seulement ce dont ils ont besoin. */
const ORDRE_COMMERCIAL = ["/admin/suivi", "/admin/taches", "/admin/clients", "/admin/demandes", "/admin/production", "/admin/contrats", "/admin/commandes", "/admin/recommandations", "/admin/documents", "/admin/validations", "/admin/messages"];

/** Onglets de l'équipe : trois principaux dans la barre noire, le reste dans « Plus ». L'accueil (choix de l'espace) reste en fin de liste. */
export function navEquipe({ role, externe, commercial }: { role: Role; externe: boolean; commercial: boolean }): { principaux: LienNav[]; plus: LienNav[] } {
  let liens: LienNav[] = commercial
    ? ORDRE_COMMERCIAL.map((h) => TOUS.find((l) => l.href === h)!).filter(Boolean)
    : TOUS.filter((l) => canAccess(role, l.module) && (!externe || EXTERNE_OK.includes(l.href)));
  liens = liens.map(({ href, label, hint }) => ({ href, label, hint }));
  return { principaux: liens.slice(0, 3), plus: [...liens.slice(3), { href: "/admin", label: "Accueil", exact: true, hint: "Choix de l’espace de travail" }] };
}

/** Onglets du CRM (Prospection) dans la barre noire ; mêmes pages et mêmes droits que la barre du bas sur téléphone (crm-nav). */
export function navCrm({ admin, direction }: { admin: boolean; direction: boolean }): { principaux: LienNav[]; plus: LienNav[] } {
  return {
    principaux: [
      { href: "/crm", label: "Ma journée", exact: true },
      { href: "/crm/pipeline", label: "Pipeline" },
      { href: "/crm/calendrier", label: "Calendrier" },
    ],
    plus: [
      { href: "/crm/prospects/nouveau", label: "Nouveau prospect", hint: "Ajouter une fiche prospect" },
      { href: "/crm/prospects", label: "Tous les prospects", exact: true, hint: "Filtres avancés, repêchage, actions en masse" },
      { href: "/crm/liens", label: "Liens de paiement", hint: "Offres et paliers client référence, à copier en un clic" },
      { href: "/crm/bilan", label: "Mon bilan", hint: "Mes résultats face à mes objectifs, mes comptes rendus" },
      { href: "/crm/stats", label: "Stats", hint: "Chiffres de l’équipe et graphiques" },
      ...(direction ? [
        { href: "/crm/leads", label: "Coffre à leads", hint: "Direction : générer et utiliser des listes" },
        { href: "/crm/historique", label: "Historique", hint: "Tous les échanges notés" },
        { href: "/crm/signalements", label: "Signalements", hint: "Direction : demandes aux commerciaux, en cours et faites" },
      ] : []),
      ...(admin ? [{ href: "/crm/equipe", label: "Équipe", hint: "Comptes, rôles, droits et délégations" }] : []),
      { href: "/crm/parametres", label: "Mes paramètres", hint: "Objectifs, signature, préférences" },
    ],
  };
}
