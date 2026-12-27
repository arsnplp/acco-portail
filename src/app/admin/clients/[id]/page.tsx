import { requireTeam } from "@/lib/auth";
import { requireClientAcces } from "@/lib/perimetre";
import { FicheClient, type FicheSP } from "./fiche";

/** Fiche client : contrôle d’accès, puis la fiche (./fiche.tsx). Les externes n’y accèdent que pour les clients de leurs projets. */
export default async function ClientDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<FicheSP> }) {
  const me = await requireTeam();
  const { id } = await params;
  const sp = await searchParams;
  await requireClientAcces(me, id);
  return <FicheClient me={me} id={id} sp={sp} />;
}
