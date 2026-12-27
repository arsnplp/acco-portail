import { requireTeam } from "@/lib/auth";
import { requireClientAcces } from "@/lib/perimetre";
import { ReseauxResume } from "./resume";

export const metadata = { title: "Réseaux sociaux" };

/** Étape intermédiaire « Réseaux sociaux » : contrôle d’accès puis le résumé (./resume.tsx). */
export default async function ReseauxPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireTeam();
  const { id } = await params;
  await requireClientAcces(me, id);
  return <ReseauxResume id={id} />;
}
