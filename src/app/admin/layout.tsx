import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireTeam, initials } from "@/lib/auth";
import { can, estExterne } from "@/lib/permissions";
import { estCommercial } from "@/lib/roles";
import { TeamTopbar } from "@/components/nav/team-topbar";
import { navEquipe } from "@/lib/nav-equipe";
import { AircallDock } from "@/components/crm/aircall-dock";
import { NavTracker } from "@/components/ui/back-link";

/** Pages ouvertes aux prestataires et spécialistes (section 13) : leurs projets, la production, les validations qu'on leur confie, leurs paramètres. */
const EXTERNE_OK = ["/admin/suivi", "/admin/clients", "/admin/sites", "/admin/production", "/admin/modifications", "/admin/messages", "/admin/validations", "/admin/parametres", "/admin/taches", "/admin/blog"];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireTeam();
  const externe = estExterne(user);
  if (externe) {
    const pathname = (await headers()).get("x-pathname") ?? "";
    if (pathname && pathname !== "/admin" && !EXTERNE_OK.some((p) => pathname === p || pathname.startsWith(p + "/"))) redirect("/admin/suivi");
  }
  return (
    <>
      <NavTracker />
      <TeamTopbar user={user} initiales={initials(user)} {...navEquipe({ role: user.role, externe, commercial: estCommercial(user) })} direction={can(user, "pilotage")} compteHref="/admin/parametres" externe={externe} />
      {children}
      {!externe && <AircallDock />}
    </>
  );
}
