import { requireClientContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { HeaderDa2, BottomNavDa2 } from "@/components/nav/da2";
import { NavTracker } from "@/components/ui/back-link";

/** Espace client, nouvelle DA : le wrapper .da2 pose la palette crème, l'en-tête et la barre du bas de la maquette validée. */
export default async function ClientLayout({ children }: { children: React.ReactNode }) {
  const { user, client } = await requireClientContext();
  const nonLues = await prisma.notification.count({ where: { clientId: client.id, readAt: null } });

  return (
    <div className="da2 flex min-h-dvh flex-1 flex-col">
      <NavTracker />
      <HeaderDa2 avatarUrl={user.avatarUrl} nonLues={nonLues} />
      {children}
      <BottomNavDa2 />
    </div>
  );
}
