import { notFound } from "next/navigation";
import { Exemple } from "./exemple";

function verifierModeLocal() {
  if (process.env.NODE_ENV !== "development") notFound();
}

export default function DemoPropositionPage() {
  verifierModeLocal();
  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 px-4 py-8">
      <h1 className="text-3xl font-semibold">Atelier des Oliviers</h1>
      <p className="text-sm text-text">Prospect fictif · Cet aperçu utilise un brouillon d’exemple pour tester le parcours.</p>
      <Exemple />
    </main>
  );
}
