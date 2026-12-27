import { requireTeam } from "@/lib/auth";
import { requireClientAcces } from "@/lib/perimetre";
import { ReseauxEspace } from "../espace";

export const metadata = { title: "Réseaux sociaux" };

/** Espace de travail « Réseaux sociaux » : contrôle d’accès puis l’espace (../espace.tsx). */
export default async function ReseauxDetails({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ onglet?: string }> }) {
  const me = await requireTeam();
  const { id } = await params;
  const sp = await searchParams;
  await requireClientAcces(me, id);
  return <ReseauxEspace me={me} id={id} sp={sp} />;
}
