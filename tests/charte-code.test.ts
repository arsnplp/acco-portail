import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
import { CHARTE_VIDE, codeCharte, lireCodeCharte, promptChatCharte } from "@/lib/charte";

const da = { ...CHARTE_VIDE, couleurs: [{ nom: "Crème", hex: "#f3efea", usage: "fonds" }], policeTitres: "Poppins", espritTexte: "Une marque chaleureuse — « directe » et élégante", adjectifs: ["Proche", "Énergique"], densite: "aere", mode: "clair" };

describe("code DA", () => {
  it("aller-retour sans perte (accents compris)", () => {
    const code = codeCharte(da);
    expect(code.startsWith("ACCO-DA1:")).toBe(true);
    expect(lireCodeCharte(code)).toEqual(da);
  });
  it("accepte la réponse JSON de ChatGPT, même entourée d'un bloc ```json", () => {
    const rep = "Voici :\n```json\n" + JSON.stringify({ ...da, densite: "inconnu" }) + "\n```";
    const lue = lireCodeCharte(rep)!;
    expect(lue.policeTitres).toBe("Poppins");
    expect(lue.densite).toBe("");
  });
  it("refuse un texte illisible", () => {
    expect(lireCodeCharte("bonjour")).toBeNull();
    expect(lireCodeCharte("ACCO-DA1:%%%")).toBeNull();
  });
  it("le prompt contient le client et le format attendu", () => {
    const p = promptChatCharte({ client: "Fleurs & Co", site: "fleurs.fr", secteur: "Fleuriste" }, CHARTE_VIDE);
    expect(p).toContain("Fleurs & Co");
    expect(p).toContain("\"policeTitres\"");
  });
});
