import { describe, expect, it } from "vitest";
import { articlesParus } from "@/lib/blog-site";

const SITE = "https://exemple.fr";
const a = (titre: string, chemin: string, date: string) => ({ titre, url: `${SITE}/${chemin}`, date });

describe("articlesParus", () => {
  it("garde les articles parus et écarte ceux à venir", () => {
    const json = { articles: [a("Demain", "demain.html", "2026-12-17"), a("Aujourd'hui", "jour.html", "2026-12-16"), a("Avant", "avant.html", "2026-12-01")] };
    expect(articlesParus(json, SITE, "2026-12-16").map((x) => x.titre)).toEqual(["Aujourd'hui", "Avant"]);
  });
  it("écarte les adresses hors du site, les doublons et les entrées incomplètes", () => {
    const json = { articles: [{ titre: "Ailleurs", url: "https://autre.fr/x.html", date: "2026-12-01" }, { titre: "Script", url: "javascript:alert(1)", date: "2026-12-01" }, a("Bon", "bon.html", "2026-12-01"), a("Bon bis", "bon.html", "2026-12-01"), a("", "vide.html", "2026-12-01"), a("Sans date", "sd.html", "hier"), null] };
    expect(articlesParus(json, SITE, "2026-12-16")).toEqual([{ titre: "Bon", url: `${SITE}/bon.html`, date: "2026-12-01" }]);
  });
  it("renvoie une liste vide pour un contenu inattendu", () => {
    expect(articlesParus(null, SITE)).toEqual([]);
    expect(articlesParus({ articles: "non" }, SITE)).toEqual([]);
    expect(articlesParus({ articles: [a("X", "x.html", "2026-12-01")] }, "pas une adresse")).toEqual([]);
  });
});
