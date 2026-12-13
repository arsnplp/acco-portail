import { requireClientContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { HeaderDa2, BottomNavDa2 } from "@/components/nav/da2";
import { NavTracker } from "@/components/ui/back-link";
import { quitterEspaceClient } from "@/app/apercu/actions";

/** Espace client, nouvelle DA : le wrapper .da2 pose la palette crème, l'en-tête et la barre du bas de la maquette validée. */
export default async function ClientLayout({ children }: { children: React.ReactNode }) {
  const { user, client, apercu } = await requireClientContext();
  const nonLues = await prisma.notification.count({ where: { clientId: client.id, readAt: null } });

  return (
    <div className="da2 flex min-h-dvh flex-1 flex-col">
      <NavTracker />
      {apercu && (
        <div className="bg-title text-bg" style={{ paddingTop: "env(safe-area-inset-top)" }}>
          <form action={quitterEspaceClient} className="mx-auto flex max-w-lg items-center gap-3 px-4 py-2 text-sm">
            <span className="min-w-0 flex-1 truncate">Vous voyez l’espace de <strong>{client.name}</strong></span>
            <button type="submit" className="shrink-0 rounded-full bg-yellow px-3 py-1 text-xs font-semibold text-title">Revenir à la fiche</button>
          </form>
        </div>
      )}
      <HeaderDa2 avatarUrl={user.avatarUrl} nonLues={nonLues} />
      {children}
      <BottomNavDa2 />
    </div>
  );
}
