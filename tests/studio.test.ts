import { describe, it, expect, vi } from "vitest";
import sharp from "sharp";
vi.mock("@/lib/settings", () => ({ featureEnabled: async () => false, getSecret: async () => null }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseAdmin: () => ({}) }));
import { lireBrief, promptDirecteurArtistique, promptImage, composerFinal, FORMATS_STUDIO, type BriefDA } from "@/lib/studio";
import { lireCharte } from "@/lib/charte";

const charte = lireCharte({ couleurs: [{ nom: "Vert sauge", hex: "#586B50", usage: "titres" }, { nom: "Crème", hex: "#F4EDE1", usage: "fonds" }], policeTitres: "Poppins", ton: "chaleureux, simple", eviter: "jargon", adjectifs: ["Artisanale", "Chaleureuse"] });
const ctx = { nom: "Boulangerie Dupont", secteur: "Boulangerie", ville: "Lyon", charte };
const brief: BriefDA = { titre: "Pain d’hiver", sous_titre: "Dès le 15 décembre", composition: "Full-bleed photo, flat cream block bottom", photo: "Rustic loaves on a wooden counter", couleurs: { dominante: "#586b50", secondaire: "#f4ede1", accent: "" }, typo: "very bold geometric sans-serif", zone_logo: "top left" };

describe("Studio : prompts", () => {
  it("le directeur artistique reçoit la DA, le format et la demande", () => {
    const { system, user } = promptDirecteurArtistique(ctx, "Flyer", "Noël", "Bûches de Noël artisanales");
    expect(system).toContain("jamais généré par une IA");
    expect(system).toContain("Lyon");
    expect(user).toContain("Vert sauge #586b50 (titres)");
    expect(user).toContain("Poppins");
    expect(user).toContain("Artisanale, Chaleureuse");
    expect(user).toContain("FORMAT : Flyer (A5 vertical");
    expect(user).toContain("Bûches de Noël artisanales");
  });

  it("le prompt image contient textes exacts, palette, règles du format et anti-cliché", () => {
    const p = promptImage(brief, "Story");
    expect(p).toContain('Headline: "Pain d’hiver"');
    expect(p).toContain('Subline: "Dès le 15 décembre"');
    expect(p).toContain("dominant #586b50, secondary #f4ede1");
    expect(p).not.toContain("accent");
    expect(p).toContain("top 14%");
    expect(p).toContain("No lens flares");
    expect(p).toContain("Do not draw any logo");
  });

  it("brief : refus transmis, valeurs nettoyées, titre obligatoire", () => {
    expect(lireBrief({ refus: "Hors de votre activité." })).toEqual({ refus: "Hors de votre activité." });
    const b = lireBrief({ titre: "Soldes", couleurs: { dominante: "rouge" } }) as BriefDA;
    expect(b.couleurs.dominante).toBe("#111111");
    expect(b.typo).toBe("very bold geometric sans-serif");
    expect(() => lireBrief({})).toThrow();
  });
});

describe("Studio : image finale", () => {
  const brute = (w: number, h: number) => sharp({ create: { width: w, height: h, channels: 3, background: "#ffffff" } }).png().toBuffer();
  const logo = () => sharp({ create: { width: 400, height: 200, channels: 4, background: { r: 255, g: 0, b: 0, alpha: 1 } } }).png().toBuffer();

  for (const format of ["Publication", "Story", "Flyer", "Affiche"] as const) {
    it(`${format} : dimensions finales exactes`, async () => {
      const [tw, th] = FORMATS_STUDIO[format].taille.split("x").map(Number);
      const out = await composerFinal(await brute(tw, th), format, await logo());
      const meta = await sharp(out).metadata();
      expect([meta.width, meta.height]).toEqual(FORMATS_STUDIO[format].final);
      expect(meta.format).toBe("jpeg");
    });
  }

  it("le logo est collé en haut à gauche, dans la marge", async () => {
    const out = await composerFinal(await brute(1024, 1024), "Publication", await logo());
    const { data, info } = await sharp(out).raw().toBuffer({ resolveWithObject: true });
    const px = (x: number, y: number) => { const i = (y * info.width + x) * info.channels; return [data[i], data[i + 1], data[i + 2]]; };
    const [r, g] = px(Math.round(1080 * 0.05) + 10, Math.round(1080 * 0.05) + 10);
    expect(r).toBeGreaterThan(200); expect(g).toBeLessThan(60);
    const [r2, g2] = px(1000, 1000);
    expect(r2).toBeGreaterThan(200); expect(g2).toBeGreaterThan(200);
  });
});
