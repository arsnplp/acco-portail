import { requireTeam } from "@/lib/auth";
import { requireClientAcces } from "@/lib/perimetre";
import { EspaceBranding } from "./branding";

export const metadata = { title: "Branding" };

/** Espace Branding du client : contrôle d’accès puis la DA du site choisi (./branding.tsx). */
export default async function BrandingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ site?: string; vue?: string }> }) {
  const me = await requireTeam();
  const { id } = await params;
  await requireClientAcces(me, id);
  const sp = await searchParams;
  return <EspaceBranding me={me} id={id} siteChoisi={sp.site} vue={sp.vue} />;
}
