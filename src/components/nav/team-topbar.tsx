import Link from "next/link";
import { ChartNoAxesCombinedIcon, TargetIcon, UsersRoundIcon } from "lucide-react";
import type { Role } from "@prisma/client";
import { Topbar, type AppNav, type LienNav } from "@/components/nav/topbar";
import { MessagesIcon } from "@/components/nav/messages-icon";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { Avatar } from "@/components/ui/avatar";
import { getTheme } from "@/lib/theme";
import { canAccess } from "@/lib/roles";

type U = Parameters<typeof MessagesIcon>[0]["user"] & { role: Role; avatarUrl: string | null };

/** Barre noire de l'équipe, commune au Suivi et au CRM : applications, onglets du module, messages, mode jour/nuit, compte. */
export async function TeamTopbar({ user, initiales, principaux, plus, direction, compteHref, externe }: { user: U; initiales: string; principaux: LienNav[]; plus: LienNav[]; direction: boolean; compteHref: string; externe?: boolean }) {
  const theme = await getTheme();
  const apps: AppNav[] = [
    { href: "/admin/suivi", label: "Suivi client", icon: <UsersRoundIcon size={18} strokeWidth={1.7} />, actif: "suivi" },
    ...(!externe && canAccess(user.role, "prospection") ? [{ href: "/crm", label: "Prospection", icon: <TargetIcon size={18} strokeWidth={1.7} />, actif: "prospection" as const }] : []),
    ...(direction ? [{ href: "/admin/pilotage", label: "Pilotage", icon: <ChartNoAxesCombinedIcon size={18} strokeWidth={1.7} />, actif: "pilotage" as const }] : []),
  ];
  return (
    <Topbar apps={apps} principaux={principaux} plus={plus} outils={<>
      <MessagesIcon user={user} />
      <ThemeToggle initial={theme} />
      <Link href={compteHref} aria-label="Paramètres" title="Paramètres" className="rounded-full"><Avatar initials={initiales} src={user.avatarUrl} size={38} className="border-white bg-white font-bold text-black" /></Link>
    </>} />
  );
}
