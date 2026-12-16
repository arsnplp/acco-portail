import { describe, expect, it } from "vitest";
import { MAILS_ETAPE, rendreMailEtape, varsExemple, type MailEtape } from "@/lib/emails/acco";

const TYPES = Object.keys(MAILS_ETAPE) as MailEtape[];
/** Compte les balises ouvrantes et fermantes d'un élément (hors commentaires conditionnels Outlook). */
const balises = (html: string, tag: string) => {
  const sansMso = html.replace(/<!--\[if mso\]>[\s\S]*?<!\[endif\]-->/g, "");
  return [(sansMso.match(new RegExp(`<${tag}[\\s>]`, "g")) ?? []).length, (sansMso.match(new RegExp(`</${tag}>`, "g")) ?? []).length];
};

describe("mails d'étape (gabarits de Bilel)", () => {
  it.each(TYPES)("%s : gabarit complet, sans variable oubliée ni script", (type) => {
    const { subject, html, text } = rendreMailEtape(type, varsExemple(type));
    expect(subject.length).toBeGreaterThan(5);
    expect(html.startsWith("<!DOCTYPE html")).toBe(true);
    expect(html.endsWith("</body></html>")).toBe(true);
    expect(html).toContain("Bonjour Camille,");
    expect(html).toContain("L'équipe ACCO");
    expect(html).toContain(MAILS_ETAPE[type].visuel);
    expect(html + text).not.toMatch(/<<|>>|&lt;&lt;|\{\{|undefined|null/);
    expect(html).not.toMatch(/<script|—/);
    for (const tag of ["table", "tbody", "tr", "td", "a", "span"]) { const [o, f] = balises(html, tag); expect([tag, o]).toEqual([tag, f]); }
  });

  it("personnalise le prénom, le conseiller et échappe le HTML", () => {
    const { html } = rendreMailEtape("bienvenue", { prenom: "Zoé <b>", conseiller: "Lucas" });
    expect(html).toContain("Bonjour Zoé &lt;b&gt;,");
    expect(html).toContain("Votre conseiller, Lucas, restera");
    expect(rendreMailEtape("bienvenue", {}).html).toContain("Bonjour,");
    expect(rendreMailEtape("bienvenue", {}).html).toContain("Votre conseiller restera");
  });

  it("rendez-vous : date, heure, lieu et objet", () => {
    const { html, text } = rendreMailEtape("rdv_confirmation", { prenom: "Marie", conseiller: "Bilel", lien: "https://app.acco-lab.fr/accompagnement", rdv: { date: "mardi 15 décembre 2026", heure: "14h30", lieu: "Visio", objet: "Point de suivi" } });
    expect(html).toContain("rendez-vous avec Bilel.");
    expect(text).toContain("Date : mardi 15 décembre 2026\nHeure : 14h30\nLieu : Visio\nObjet du rendez-vous : Point de suivi");
    expect(html).toContain('href="https://app.acco-lab.fr/accompagnement"');
  });

  it("espace client : identifiants (e-mail et mot de passe) quand l'équipe a défini le mot de passe", () => {
    const { html, text } = rendreMailEtape("espace_client", { prenom: "Léa", lien: "https://app.acco-lab.fr/connexion", identifiants: { email: "lea@exemple.fr", motDePasse: "Abc<123>x" } });
    expect(text).toContain("Adresse e-mail : lea@exemple.fr\nMot de passe provisoire : Abc<123>x");
    expect(html).toContain("Abc&lt;123&gt;x");
    expect(html).toContain('href="https://app.acco-lab.fr/connexion"');
    expect(rendreMailEtape("espace_client", { prenom: "Léa" }).html).not.toContain("Mot de passe");
  });

  it("boutons : lien fourni, lien d'avis par défaut, version de la maquette", () => {
    expect(rendreMailEtape("site_pret", { lien: "https://exemple.fr" }).html).toContain('href="https://exemple.fr"');
    expect(rendreMailEtape("demande_avis", {}).html).toContain("https://g.page/r/");
    expect(rendreMailEtape("maquette", { version: 1 }).html).toContain("la première version de votre site");
    const v2 = rendreMailEtape("maquette", { version: 2 });
    expect(v2.html).toContain("la nouvelle version de votre site");
    expect(v2.subject).toContain("nouvelle version");
  });
});
