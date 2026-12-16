"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlusIcon, XIcon } from "lucide-react";
import { MAX_IMAGES_ARTICLE } from "@/lib/blog-images";

/** Réduit une photo de téléphone (2000 px au plus, JPEG) avant l'envoi : plus rapide, et sous la limite du formulaire. */
async function reduire(f: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(f, { imageOrientation: "from-image" });
    const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    if (k === 1 && f.size < 900_000) return f;
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.85));
    return blob && blob.size < f.size ? new File([blob], f.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }) : f;
  } catch {
    return f; // format que le navigateur ne sait pas lire : envoyé tel quel
  }
}

/** Champ d'images d'un formulaire client (commande d'article, création Studio) : jusqu'à 5 photos, avec aperçu et retrait une à une. */
export function ImagesChamp({ name = "images", titre = "Images", invite = "Ajouter des photos à utiliser dans l’article" }: { name?: string; titre?: string; invite?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [images, setImages] = useState<{ file: File; apercu: string }[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);

  // Le champ du formulaire porte toujours exactement la liste affichée.
  useEffect(() => {
    if (!input.current) return;
    const dt = new DataTransfer();
    images.forEach((i) => dt.items.add(i.file));
    input.current.files = dt.files;
  }, [images]);
  // Après l'envoi, le formulaire est remis à zéro : la liste aussi.
  useEffect(() => {
    const form = input.current?.form;
    if (!form) return;
    const vider = () => setImages((l) => { l.forEach((i) => URL.revokeObjectURL(i.apercu)); return []; });
    form.addEventListener("reset", vider);
    return () => form.removeEventListener("reset", vider);
  }, []);

  async function ajouter(choisies: File[]) {
    const photos = choisies.filter((f) => f.type.startsWith("image/"));
    const place = MAX_IMAGES_ARTICLE - images.length;
    setMessage(photos.length > place ? `${MAX_IMAGES_ARTICLE} images au maximum : les suivantes n’ont pas été ajoutées.` : photos.length < choisies.length ? "Seules les images sont acceptées." : null);
    if (place <= 0 || !photos.length) return;
    setOccupe(true);
    const pretes = await Promise.all(photos.slice(0, place).map(reduire));
    setImages((l) => [...l, ...pretes.map((file) => ({ file, apercu: URL.createObjectURL(file) }))].slice(0, MAX_IMAGES_ARTICLE));
    setOccupe(false);
  }

  return (
    <div>
      <p className="text-sm font-medium text-text-strong">{titre} <span className="font-normal text-text">(facultatif, {MAX_IMAGES_ARTICLE} au maximum)</span></p>
      {images.length > 0 && (
        <ul className="mt-2 grid grid-cols-5 gap-2">
          {images.map((i, n) => (
            <li key={i.apercu} className="relative aspect-square overflow-hidden rounded-lg border border-border bg-surface-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={i.apercu} alt={`Image ${n + 1}`} className="size-full object-cover" />
              <button type="button" aria-label={`Retirer l’image ${n + 1}`} onClick={() => { URL.revokeObjectURL(i.apercu); setImages((l) => l.filter((x) => x !== i)); setMessage(null); }} className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-full bg-title/80 text-bg"><XIcon size={13} /></button>
            </li>
          ))}
        </ul>
      )}
      {images.length < MAX_IMAGES_ARTICLE && (
        <label className="mt-2 flex cursor-pointer items-center gap-3 rounded-card border border-dashed border-border px-4 py-3 text-sm text-text hover:border-text">
          <ImagePlusIcon size={18} strokeWidth={1.5} />
          <span>{occupe ? "Préparation…" : images.length ? `Ajouter une image (${images.length}/${MAX_IMAGES_ARTICLE})` : invite}</span>
          <input type="file" multiple accept="image/*" className="sr-only" disabled={occupe} onChange={(e) => { const f = [...(e.currentTarget.files ?? [])]; e.currentTarget.value = ""; void ajouter(f); }} />
        </label>
      )}
      <input ref={input} type="file" name={name} multiple hidden tabIndex={-1} aria-hidden />
      {message && <p role="status" className="mt-1.5 text-xs text-pink">{message}</p>}
    </div>
  );
}
