import { requireTeam } from "@/lib/auth";
import { requireClientAcces } from "@/lib/perimetre";
import { FicheGoogleResume } from "./resume";

export const metadata = { title: "Fiche Google" };

/** Étape intermédiaire « Fiche Google » : contrôle d’accès puis le résumé (./resume.tsx). */
export default async function FicheGooglePage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireTeam();
  const { id } = await params;
  await requireClientAcces(me, id);
  return <FicheGoogleResume id={id} />;
}
