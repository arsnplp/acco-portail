export const MAX_IMAGES_ARTICLE = 5;
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

/** Images d'une commande d'article : uniquement des photos (JPEG, PNG, WebP, HEIC), non vides, 5 au plus. */
export function imagesCommande(valeurs: unknown[]): File[] {
  return valeurs.filter((f): f is File => f instanceof File && f.size > 0 && TYPES.includes(f.type)).slice(0, MAX_IMAGES_ARTICLE);
}

/** Phrase ajoutée aux consignes de rédaction ou de publication quand le client a fourni des images. */
export function mentionImages(n: number) {
  return n > 0 ? `Le client a fourni ${n} image${n > 1 ? "s" : ""} pour illustrer cet article.` : "";
}
