import { describe, it, expect, vi } from "vitest";
vi.mock("@/lib/settings", () => ({ featureEnabled: async () => false, getSecret: async () => null }));
import { lireFormulaire, formulaireVide, resumeFormulaire, libelleChamp } from "@/lib/forms";

const lire = (o: Record<string, unknown> | [string, unknown][]) => lireFormulaire(Array.isArray(o) ? o : Object.entries(o));

describe("lecture souple des formulaires", () => {
  it("format ACCO d'origine", () => {
    const f = lire({ name: "Julie", email: "julie@ex.fr", phone: "06 12 34 56 78", type: "Demande de devis", message: "Bonjour", pageUrl: "https://site.fr/contact", website: "" });
    expect(f).toMatchObject({ name: "Julie", email: "julie@ex.fr", phone: "06 12 34 56 78", type: "Demande de devis", message: "Bonjour", pageUrl: "https://site.fr/contact", piege: false, champs: [] });
  });

  it("noms français, prénom + nom, champs en plus gardés dans l'ordre", () => {
    const f = lire({ prenom: "Karim", nom: "Benali", Téléphone: "0612345678", courriel: "k@ex.fr", formulaire: "Rendez-vous", date_souhaitee: "12/01", adresse: "3 rue X", commentaire: "Fuite" });
    expect(f.name).toBe("Karim Benali");
    expect(f.phone).toBe("0612345678");
    expect(f.email).toBe("k@ex.fr");
    expect(f.type).toBe("Rendez-vous");
    expect(f.message).toBe("Fuite");
    expect(f.champs).toEqual([{ label: "Date souhaitee", valeur: "12/01" }, { label: "Adresse", valeur: "3 rue X" }]);
  });

  it("sans message ni nom : demande valable, nom tiré de l'email", () => {
    const f = lire({ "your-email": "a@b.fr", prestation: "Coupe" });
    expect(f.name).toBe("a@b.fr");
    expect(f.message).toBe("");
    expect(f.champs).toEqual([{ label: "Prestation", valeur: "Coupe" }]);
    expect(formulaireVide(f)).toBe(false);
    expect(resumeFormulaire(f)).toBe("Prestation : Coupe");
  });

  it("champs aux noms inconnus : email et téléphone reconnus à leur contenu", () => {
    const f = lire({ field_1: "Marie", field_2: "marie@ex.fr", field_3: "+33 6 12 34 56 78" });
    expect(f.email).toBe("marie@ex.fr");
    expect(f.phone).toBe("+33 6 12 34 56 78");
    expect(f.champs).toEqual([{ label: "Field 1", valeur: "Marie" }]);
  });

  it("cases à cocher : valeurs regroupées ; champs techniques ignorés", () => {
    const f = lire([["nom", "Léa"], ["services[]", "Ongles"], ["services[]", "Cils"], ["_wpcf7", "12"], ["g-recaptcha-response", "x"], ["submit", "Envoyer"], ["_redirect", "https://site.fr/merci"]]);
    expect(f.champs).toEqual([{ label: "Services", valeur: "Ongles, Cils" }]);
    expect(f.redirection).toBe("https://site.fr/merci");
  });

  it("champ piège rempli = robot ; formulaire vide refusé", () => {
    expect(lire({ name: "Bot", website: "http://spam" }).piege).toBe(true);
    expect(formulaireVide(lire({ submit: "Envoyer" }))).toBe(true);
  });

  it("libellés lisibles", () => {
    expect(libelleChamp("dateSouhaitee")).toBe("Date souhaitee");
    expect(libelleChamp("nombre-de-personnes")).toBe("Nombre de personnes");
  });
});
