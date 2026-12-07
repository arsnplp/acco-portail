import { notFound } from "next/navigation";
import { Proposition } from "@/components/crm/proposition";

function verifierModeLocal() {
  if (process.env.NODE_ENV !== "development") notFound();
}

async function analyserExemple() {
  "use server";
  verifierModeLocal();
  return { data: [{
    question: "Quel résultat doit passer en priorité ?",
    choix: ["Recevoir plus de demandes directes", "Améliorer la visibilité à Aix-en-Provence"],
  }] };
}

async function redigerExemple(_societe: string, _notes: string, precisions: string) {
  "use server";
  verifierModeLocal();
  return { data: {
    situation: "Vous lancez une activité de traiteur événementiel à Aix-en-Provence. Vous avez créé un premier site pour présenter vos prestations. Votre présence en ligne peut mieux rendre compte de votre savoir-faire.",
    objectifs: ["Mettre en valeur vos prestations et aider les organisateurs à vous trouver et à prendre contact.", precisions].filter(Boolean).join("\n\n"),
    solutions: "Nous proposons un site adapté au mobile, une séance avec un photographe et un accompagnement sur votre visibilité locale, avec la gestion de votre fiche Google et le référencement naturel du site.",
  } };
}

export default function DemoPropositionPage() {
  verifierModeLocal();
  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 px-4 py-8">
      <h1 className="text-3xl font-semibold">Atelier des Oliviers</h1>
      <p className="text-sm text-text">Prospect fictif · Cet aperçu utilise un brouillon d’exemple pour tester le parcours.</p>
      <Proposition
        societe="Atelier des Oliviers"
        notesInitiales="Traiteur événementiel à Aix-en-Provence. Premier site créé en interne. Besoin d’une présence plus professionnelle et d’une meilleure visibilité. Proposition : site adapté au mobile, séance photo, fiche Google et SEO."
        analyserAction={analyserExemple}
        redigerAction={redigerExemple}
      />
    </main>
  );
}
