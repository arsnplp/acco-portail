import { requireClientContext } from "@/lib/auth";
import { initials } from "@/lib/auth";
import { Header } from "@/components/nav/header";
import { BottomNav, CLIENT_NAV } from "@/components/nav/bottom-nav";
import { NavTracker } from "@/components/ui/back-link";

export default async function ClientLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireClientContext();

  return (
    <>
      <NavTracker />
      <Header initials={initials(user)} avatarUrl={user.avatarUrl} />
      {children}
      <BottomNav items={CLIENT_NAV}  />
    </>
  );
}
