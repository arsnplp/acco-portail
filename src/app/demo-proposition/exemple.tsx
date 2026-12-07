"use client";

import { Proposition } from "@/components/crm/proposition";

async function analyserExemple() {
  return { data: [{
    question: "Quels résultats souhaitez-vous obtenir ?",
    choix: ["Recevoir plus de demandes directes", "Améliorer la visibilité à Aix-en-Provence"],
  }] };
}

async function redigerExemple(_societe: string, _notes: string, precisions: string) {
  return { data: {
    situation: "Vous lancez une activité de traiteur événementiel à Aix-en-Provence. Vous avez créé un premier site pour présenter vos prestations. Votre présence en ligne peut mieux rendre compte de votre savoir-faire.",
    objectifs: ["Mettre en valeur vos prestations et aider les organisateurs à vous trouver et à prendre contact.", precisions.replace(/^Quels résultats souhaitez-vous obtenir \? /, "")].filter(Boolean).join("\n\n"),
    solutions: "Nous proposons un site adapté au mobile, une séance avec un photographe et un accompagnement sur votre visibilité locale, avec la gestion de votre fiche Google et le référencement naturel du site.",
  } };
}

export function Exemple() {
  return (
      <Proposition
        societe="Atelier des Oliviers"
        notesInitiales="Traiteur événementiel à Aix-en-Provence. Premier site créé en interne. Besoin d’une présence plus professionnelle et d’une meilleure visibilité. Proposition : site adapté au mobile, séance photo, fiche Google et SEO."
        analyserAction={analyserExemple}
        redigerAction={redigerExemple}
      />
  );
}
