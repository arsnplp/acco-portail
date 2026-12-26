import { requireProspection, initials } from "@/lib/auth";
import { CrmBottomNav } from "./crm-nav";
import { TeamTopbar } from "@/components/nav/team-topbar";
import { navCrm } from "@/lib/nav-equipe";
import { Rappels } from "./rappels";
import { can } from "@/lib/permissions";
import { AircallDock } from "@/components/crm/aircall-dock";

/** Espace Commercial (CRM) : séparé du reste de l'admin, ouvert à l'équipe (admins et commerciaux). */
export default async function CrmLayout({ children }: { children: React.ReactNode }) {
  const user = await requireProspection();
  const admin = user.role === "ADMIN";
  const droits = { admin: can(user, "equipe"), direction: can(user, "pilotage") };
  return (
    <div className="min-h-dvh bg-bg pb-[calc(var(--nav-h)+env(safe-area-inset-bottom)+16px)] sm:pb-10">
      <TeamTopbar user={user} initiales={initials(user)} {...navCrm({ admin: droits.admin, direction: !!droits.direction })} direction={!!droits.direction} compteHref={admin ? "/admin/parametres" : "/crm/parametres"} />
      {children}
      <CrmBottomNav admin={droits} />
      <Rappels />
      <AircallDock />
    </div>
  );
}
