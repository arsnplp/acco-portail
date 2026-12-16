import { describe, expect, it } from "vitest";
import { MAX_IMAGES_ARTICLE, imagesCommande, mentionImages } from "@/lib/blog-images";
import { consignesPublication, piecesJointes } from "@/lib/blog";

const photo = (nom: string, type = "image/jpeg", taille = 10) => new File([new Uint8Array(taille)], nom, { type });

describe("imagesCommande", () => {
  it("garde 5 images au plus", () => {
    const sept = Array.from({ length: 7 }, (_, i) => photo(`p${i}.jpg`));
    expect(MAX_IMAGES_ARTICLE).toBe(5);
    expect(imagesCommande(sept).map((f) => f.name)).toEqual(["p0.jpg", "p1.jpg", "p2.jpg", "p3.jpg", "p4.jpg"]);
  });
  it("écarte ce qui n'est pas une photo, les fichiers vides et les champs texte", () => {
    const r = imagesCommande([photo("ok.png", "image/png"), photo("doc.pdf", "application/pdf"), photo("dessin.svg", "image/svg+xml"), photo("vide.jpg", "image/jpeg", 0), "texte", null, photo("ok.webp", "image/webp")]);
    expect(r.map((f) => f.name)).toEqual(["ok.png", "ok.webp"]);
  });
});

describe("images à la publication", () => {
  const article = { titre: "Mon article", contenu: "# Mon article", motsCles: null };
  it("les consignes parlent des images seulement s'il y en a", () => {
    expect(consignesPublication(article, "https://exemple.fr")).not.toContain(".acco-demande");
    const avec = consignesPublication({ ...article, images: [1, 2] }, "https://exemple.fr");
    expect(avec).toContain("Le client a fourni 2 images");
    expect(avec).toContain(".acco-demande/");
  });
  it("les images deviennent les pièces jointes de la demande", () => {
    expect(piecesJointes([{ storagePath: "s/articles/1-a.jpg", fileName: "a.jpg", mimeType: "image/jpeg", id: "x", articleId: "y" } as never])).toEqual([{ storagePath: "s/articles/1-a.jpg", fileName: "a.jpg", mimeType: "image/jpeg" }]);
    expect(mentionImages(0)).toBe("");
    expect(mentionImages(1)).toBe("Le client a fourni 1 image pour illustrer cet article.");
  });
});
