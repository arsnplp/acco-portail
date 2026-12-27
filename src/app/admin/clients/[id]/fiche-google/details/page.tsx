import { requireTeam } from "@/lib/auth";
import { requireClientAcces } from "@/lib/perimetre";
import { FicheGoogleEspace } from "../espace";

export const metadata = { title: "Fiche Google" };

/** Espace de travail « Fiche Google » : contrôle d’accès puis l’espace (../espace.tsx). */
export default async function FicheGoogleDetails({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ onglet?: string }> }) {
  const me = await requireTeam();
  const { id } = await params;
  const sp = await searchParams;
  await requireClientAcces(me, id);
  return <FicheGoogleEspace me={me} id={id} sp={sp} />;
}
