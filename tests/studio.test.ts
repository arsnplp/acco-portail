import { describe, it, expect, vi } from "vitest";
import sharp from "sharp";
vi.mock("@/lib/settings", () => ({ featureEnabled: async () => false, getSecret: async () => null }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseAdmin: () => ({}) }));
import { lireBrief, lirePhotos, preparerPhotos, promptDirecteurArtistique, promptImage, composerFinal, estLogoClair, FORMATS_STUDIO, type BriefDA } from "@/lib/studio";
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
  const brute = (w: number, h: number, fond = "#ffffff") => sharp({ create: { width: w, height: h, channels: 3, background: fond } }).png().toBuffer();
  const logo = (r = 255, g = 0, b = 0) => sharp({ create: { width: 400, height: 200, channels: 4, background: { r, g, b, alpha: 1 } } }).png().toBuffer();

  for (const format of ["Publication", "Story", "Flyer", "Affiche"] as const) {
    it(`${format} : dimensions finales exactes`, async () => {
      const [tw, th] = FORMATS_STUDIO[format].taille.split("x").map(Number);
      const out = await composerFinal(await brute(tw, th), format, { fonce: await logo(), clair: null });
      const meta = await sharp(out).metadata();
      expect([meta.width, meta.height]).toEqual(FORMATS_STUDIO[format].final);
      expect(meta.format).toBe("jpeg");
    });
  }

  it("le logo est collé en haut à gauche, dans la marge", async () => {
    const out = await composerFinal(await brute(1024, 1024), "Publication", { fonce: await logo(), clair: null });
    const { data, info } = await sharp(out).raw().toBuffer({ resolveWithObject: true });
    const px = (x: number, y: number) => { const i = (y * info.width + x) * info.channels; return [data[i], data[i + 1], data[i + 2]]; };
    const [r, g] = px(Math.round(1080 * 0.05) + 10, Math.round(1080 * 0.05) + 10);
    expect(r).toBeGreaterThan(200); expect(g).toBeLessThan(60);
    const [r2, g2] = px(1000, 1000);
    expect(r2).toBeGreaterThan(200); expect(g2).toBeGreaterThan(200);
  });

  it("fond foncé : la version claire du logo est choisie, fond clair : la version normale", async () => {
    const logos = { fonce: await logo(255, 0, 0), clair: await logo(0, 0, 255) };
    const pixel = async (fond: string) => {
      const out = await composerFinal(await brute(1024, 1024, fond), "Publication", logos);
      const { data, info } = await sharp(out).raw().toBuffer({ resolveWithObject: true });
      const i = ((Math.round(1080 * 0.05) + 10) * info.width + Math.round(1080 * 0.05) + 10) * info.channels;
      return [data[i], data[i + 2]];
    };
    const [rFonce, bFonce] = await pixel("#111111");
    expect(bFonce).toBeGreaterThan(200); expect(rFonce).toBeLessThan(60);
    const [rClair, bClair] = await pixel("#f3efea");
    expect(rClair).toBeGreaterThan(200); expect(bClair).toBeLessThan(60);
  });

  it("versions claires reconnues à leur nom", () => {
    expect(estLogoClair("logo-acco-blanc.png")).toBe(true);
    expect(estLogoClair("Logo Négatif.svg")).toBe(true);
    expect(estLogoClair("logo-white.png")).toBe(true);
    expect(estLogoClair("logo-acco.png")).toBe(false);
  });
});

describe("Studio : photos jointes", () => {
  it("sans photo, les prompts ne changent pas ; avec, ils demandent de construire le visuel à partir d'elles", () => {
    expect(promptDirecteurArtistique(ctx, "Publication", "Titre", "Idée").user).not.toContain("PHOTOS DU CLIENT");
    expect(promptImage(brief, "Publication")).not.toContain("CLIENT PHOTOS");
    const da = promptDirecteurArtistique(ctx, "Publication", "Titre", "Idée", 3).user;
    expect(da).toContain("Le client a joint 3 photos");
    expect(da).toContain("Photo 1, Photo 2…");
    expect(promptDirecteurArtistique(ctx, "Publication", "Titre", "Idée", 1).user).toContain("Le client a joint 1 photo (");
    expect(promptImage(brief, "Publication", 2)).toContain("CLIENT PHOTOS: 2 real photos are attached");
    expect(promptImage(brief, "Publication", 1)).toContain("CLIENT PHOTOS: 1 real photo is attached");
  });
  it("lecture de la colonne photos : 5 au plus, entrées invalides écartées", () => {
    expect(lirePhotos(null)).toEqual([]);
    expect(lirePhotos("x")).toEqual([]);
    const sept = Array.from({ length: 7 }, (_, i) => ({ path: `studio/c/photos/${i}.jpg`, nom: `${i}.jpg`, type: "image/jpeg" }));
    expect(lirePhotos([null, { nom: "sans chemin" }, ...sept])).toHaveLength(5);
    expect(lirePhotos([{ path: "a.jpg" }])).toEqual([{ path: "a.jpg", nom: "photo", type: "image/jpeg" }]);
  });
  it("photos préparées pour l'IA : JPEG de 1536 px au plus, les illisibles sont ignorées", async () => {
    const grande = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: "#c84" } }).png().toBuffer();
    const pretes = await preparerPhotos([grande, null, Buffer.from("pas une image")]);
    expect(pretes).toHaveLength(1);
    const m = await sharp(pretes[0]).metadata();
    expect([m.format, m.width, m.height]).toEqual(["jpeg", 1536, 1024]);
  });
});

describe("Studio : modèle choisi", () => {
  it("sans modèle, aucune section modèle ; avec, les deux prompts demandent de reprendre le modèle (image 1) adapté à la demande", () => {
    expect(promptDirecteurArtistique(ctx, "Publication", "Noël", "Bûches").user).not.toContain("MODÈLE À REPRENDRE");
    expect(promptImage(brief, "Publication")).not.toContain("REFERENCE TEMPLATE");
    const { user } = promptDirecteurArtistique(ctx, "Story", "Noël", "Bûches", 2, { titre: "Carrousel poire" });
    expect(user).toContain("MODÈLE À REPRENDRE");
    expect(user).toContain("« Carrousel poire »");
    expect(user).toContain("PREMIÈRE image jointe ci-dessous, avant ses photos");
    expect(user).toContain("ne recopie jamais le texte du modèle");
    expect(user).toContain("après le modèle, dans l'ordre : Photo 1");
    const img = promptImage(brief, "Story", 2, true);
    expect(img).toContain("REFERENCE TEMPLATE: the FIRST attached image");
    expect(img).toContain("Reproduce it faithfully");
    expect(img).toContain("attached after the template");
  });
});

describe("Studio : retouche", () => {
  it("demande une seule modification et garde le reste", async () => {
    const { promptRetouche } = await import("@/lib/studio");
    const p = promptRetouche("fond vert sapin");
    expect(p).toContain("«fond vert sapin»");
    expect(p).toMatch(/ONE change only/);
    expect(p).toMatch(/never draw or add any logo/);
    expect(promptRetouche("x", true)).toMatch(/logo badge in the top-left corner must stay/);
  });
});
